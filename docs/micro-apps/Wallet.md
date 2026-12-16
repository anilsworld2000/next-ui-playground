# Wallet

## Route

The Wallet micro app is rooted at `/wallet` and uses `app/wallet/layout.tsx` with `DashboardLayout`.

## Sections

The sidebar currently links to overview, goals, stocks, mutual funds, banks, PPF, PF, asset allocation, and preferences. Goal-specific UI lives under `app/wallet/goals/` and uses shared table, control, drawer, and chart components.

## State and behavior

Wallet data is currently owned by route components and local files such as `assetAllocationPlan.json`. Goal creation and detail interactions are client-side. Printing is initiated from the goals page with `window.print()`.

Goal inputs and derived metrics are separated: route-owned stored goals retain only inputs and metadata, while pure functions under `app/wallet/goals/` derive projections and validate form state. Goal creation begins with a nine-template picker and continues in a single sectioned form with a sticky live projection; editing uses the same form with the goal type read-only. Currency formatting uses the `en-IN` locale.

The Goals page includes a portfolio summary that compares committed and required monthly SIPs against an optional, user-entered capacity, with persisted nominal/future or today's-money display settings.

Selecting a goal title in grid or list view opens a read-only detail drawer with assumptions, calculated values, warnings, and a yearly projection chart. Editing remains a separate pencil/action, and deletion continues to use the existing undo flow.

Goals are persisted in browser `localStorage` under `wallet.goals.v1` for the current implementation. Data is per-browser, has no cross-device synchronization, and is recoverable through export/import workflows.

## Maintenance

Update this document when Wallet routes, data ownership, persistence, print behavior, or shared component dependencies change.

See the [Wallet documentation set](wallet/README.md) for architecture, testing, and decision records.
