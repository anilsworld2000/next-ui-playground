# Wallet Decisions

## Local browser persistence

Wallet workflows use mock data or local files where applicable. Goals are stored in browser localStorage through the repository boundary; there is no remote API or database, and goal data does not synchronize across browsers or devices.

## Demo access and persistence boundary

Wallet login is a demo access gate: any visitor can create a session by choosing a name and role. It is not account authentication, and Admin has no extra permission today. The client user context receives the display name and email through a server action that reads the session server-side; it does not read the `HttpOnly` cookie. Top-nav sign-out invokes the server action that deletes the session cookie and redirects to `/login`.

No server-side persistence or API until real auth exists.

## Shared dashboard controls

Wallet reuses shared `DashboardLayout`, `WalletSectionLayout`, `DataGrid`, `ControlBar`, `Tabs`, charts, forms, drawers, and theme utilities to keep repeated dashboard behavior consistent.

## Partial implementation is explicit

The route catalog is broader than the implemented feature set. Placeholder pages and placeholder tabs are documented rather than treated as complete workflows.

## Editing limitations

Some stock edits are not fully persisted. Goal create/edit and inline edits use the localStorage repository.

## Goals domain model

Goals store inputs and metadata only. Target values, projections, percentages, required contributions, buckets, and status are derived through `computeGoalMetrics`; storing those derived values would allow stale calculations after an assumption changes. Goal calculations use decimal rates at the finance-library boundary, while stored and displayed percentages remain whole-number percentages.

## Goal status bands

Status is recalculated from goal metrics rather than persisted. `Completed` means saved percent is at least 100%, because the goal is already funded. For goals not yet completed, `On Track` requires projected percent of at least 90%, `Underfunded` requires at least 70%, and lower projections are `Off Track`; overdue goals are `Off Track`. The thresholds live together in `GOAL_STATUS_THRESHOLDS` in `goalMetrics.ts`.

## Goal amount and time assumptions

`costToday` represents today's money. Target inflation runs from `costYear` to `targetYear`, while saving years run from the current year to the target year; this separates the price-quote horizon from the investment horizon and matches the Excel tracker. Ongoing goals such as emergency reserves do not inflate automatically, so their amount must be refreshed manually. School fees use a rolling one-year buffer rather than funding all future annual fees up front.

Tax haircut is a one-time adjustment to the target calculation, not an annual deduction from expected return. Expected return remains the return assumption used by the projection and SIP calculations.

## Goals persistence

Persistence sits behind the async `GoalsRepository` interface. `LocalStorageGoalsRepository` is the current implementation; an HTTP API can replace it later without changing the UI. Local storage is per browser and does not sync across devices before that backend exists. Repository revisions support future conflict detection; optimistic hook updates roll back or expose conflicts when saves fail. JSON export/import is provided for data transfer.

Goal inputs are independent of the personal Excel tracker and are kept in sync by hand; JSON export helps transfer data but there is no automatic integration.

## Goals form workflow

Adding a goal starts with a template picker, then uses a single scrolling form. Shared `Tabs` is intentionally not used because hiding sections allowed incomplete submissions and obscured the live projection. The preview remains visible in a sticky drawer panel while the fields scroll. A Goals-local `CurrencyInput` wraps `FormInput` in text mode; the shared input API remains unchanged. Its amount parser accepts valid Indian and Western digit grouping with optional decimal fractions so values remain valid after live formatting. Edit mode starts with stored values marked as touched, and the drawer confirms before discarding edits. Focus trapping, focus restoration, and body-scroll locking remain route-owned.

## Goal progress snapshots

The card's current-value control provides a quick inline edit, while the list view retains its editable cell. Both route updates through the pure `recordValue` helper so value changes consistently append or replace a daily snapshot and retain only the latest 120 entries.

## Goals portfolio summary

The Goals summary remains route-owned and pure calculations live in `goalSummary.ts`. Monthly capacity is user-entered and has no default; totals by bucket make competition between goals visible without prescribing funding choices. The display basis is a persisted preference: target and projected values can be expressed in nominal future money or deflated to today's money per goal, while current savings and monthly SIPs are not deflated.

## Goal detail and projections

Goal detail is a route-owned, read-only drawer opened by card titles and list names; explicit edit controls remain separate. Its yearly projection chart reuses the already-installed Recharts library and the finance calculations used by goal metrics. The retirement calculator routes do not currently read URL query inputs, so prefilled calculator navigation is deferred until that contract exists.

## Documentation maintenance

Update the architecture, testing, and decision documents with implementation changes that affect this feature.
