# Wallet Architecture

## Route and shell

`app/wallet/layout.tsx` composes `DashboardLayout` and defines Wallet, Assets, and Settings navigation groups. Section routes commonly reuse `WalletSectionLayout` for headers and content.

Routes include overview, goals, stocks, mutual funds, banks, PPF, PF, asset allocation, and preferences.

## State and data ownership

Goals own filtering, sorting, view mode, and drawer interactions locally; persisted records are loaded through the repository-backed `useGoals` hook. Asset Allocation reads `assetAllocationPlan.json`, flattens nested portfolio data, and owns local search, filtering, sorting, and tab selection. Stocks uses shared `DataGrid` with mock rows. Shared `Tabs` may persist active tabs through `localStorage`.

The goals route uses a pure, framework-free domain layer under `app/wallet/goals/`. The `Goal` model stores inputs and metadata only; `computeGoalMetrics` derives the target, projections, percentages, required SIPs, bucket, and status rather than persisting calculated values. `goalForm.ts` validates string form state, `goalTemplates.ts` owns template data, `goalAmounts.ts` handles localized amount parsing and formatting (including correctly grouped decimal amounts), and `goalHistory.ts` creates bounded daily value-history patches. Framework-agnostic finance formulas remain in `lib/financeCalculations.ts`.

Goals persistence is accessed through `useGoals` and the async `GoalsRepository` interface. The current `LocalStorageGoalsRepository` stores a versioned snapshot under `wallet.goals.v1`; data is per-browser, with no cross-device sync until an HTTP backend exists. The hook hydrates in an effect, exposes optimistic add/edit/delete operations, and listens for cross-tab storage events. Repository injection is provided through `GoalsProvider`. JSON export/import is the current transfer path.

## Implemented workflows

Goals support grid/list views, search, status filtering, sorting, template-based creation, sectioned editing, live projections, deletion, derived calculations, and printing. The create flow begins with a nine-template picker; create and edit then use one validated scrolling form with a sticky projection panel. The drawer owns focus management, body-scroll locking, and its unsaved-changes guard. `CurrencyInput` wraps shared `FormInput` in text mode so Indian grouping and shorthand parsing stay local to Goals without changing the shared input API. Current-value updates on cards and in the list view share `recordValue`, which replaces same-day snapshots, keeps chronological order, and bounds history to 120 entries. The shared `Tabs` component is not used or modified by the goal form.

`GoalsSummary` aggregates targets, saved and projected values, committed and needed first-year SIPs, lump sums, and totals by safety/balanced/growth bucket. Monthly capacity and the nominal/real display basis are persisted in repository settings; no capacity is prefilled. Real-basis target and projection figures are deflated per goal using its inflation assumption, while saved balances and monthly SIPs remain nominal. The capacity editor and display-basis toggle are excluded from print output.

Goal titles in cards and list rows open the read-only `GoalDetailDrawer`; pencil/edit controls continue to open the form drawer. The detail drawer presents input assumptions, derived numbers, warnings, and a Recharts projection chart. `projectYearlyBalances` is pure and derives each year from the same finance-library lump-sum and SIP functions used by `computeGoalMetrics`. Value history is overlaid when at least two snapshots exist. The detail drawer uses the same portal, focus, Escape, backdrop, focus-restoration, and body-scroll behavior as the create/edit drawer.

The route-owned goal UI is split among `GoalCard`, `GoalsSummary`, `GoalCreate`/`GoalCreateForm`, `GoalDetailDrawer`, and `UndoToast`. The list view uses the shared `DataGrid`; its additive `interactiveContent` column option lets the goal-name renderer supply an accessible detail button without the grid's disabled cell wrapper. Existing columns retain their prior behavior.

Asset Allocation renders the Plan tab with flattened data. Stocks renders an editable/selectable/paginated grid that also exposes column visibility toggles and loading skeleton states via the shared `DataGrid` component.

## Incomplete sections

Overview, Mutual Funds, Banks, PPF, PF, and Preferences are largely placeholders. The Summary, Goals, and Actual sub-tabs within Asset Allocation are placeholders. Retirement calculator routes do not currently consume query-string inputs, so calculator prefill from Goal details is not implemented.

Update this document when Wallet routes, state boundaries, persistence, shared dependencies, or section maturity changes.
