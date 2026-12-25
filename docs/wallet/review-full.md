# Wallet repository review

> **Maintenance note:** Update this review report after every commit so that its findings, evidence, and validation results remain aligned with the repository.

Read-only repository review. No application, test, configuration, or package files were changed for this report.

## FINAL SUMMARY

**Routes by maturity:** 2 real, 2 mock, 6 placeholder (10 routes total, counting `/wallet` and its nine child routes).

**Five most serious risks**
1. Public login lets anyone choose `Admin` and creates a session without credential validation: [actions.ts](../../app/login/actions.ts#L7).
2. Client sign-out cannot clear the `HttpOnly` session cookie; the top nav calls the client function: [UserContext.tsx](../../app/hooks/UserContext.tsx#L56), [TopNavBar.tsx](../../app/components/NavBars/TopNavBar.tsx#L14).
3. Goal records, including financial values, are stored in browser `localStorage` without per-user separation: [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L49).
4. `NEXT_PUBLIC_GOALS_BACKEND=http` still selects `LocalStorageGoalsRepository`; the setting does not switch to a remote backend: [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L361).
5. Public mock stock rows use real company names and plausible prices, quantities, and portfolio values: [page.tsx](../../app/wallet/stocks/page.tsx#L18).

**Items needing a decision:** whether open demo login and self-selected Admin are intentional on the live deployment; whether finance-calculator pages should be private; whether Wallet goals should remain browser-local and shared within a browser profile; whether the backend environment switch is intended to work; and whether a goal's current value remains manually entered or should derive from linked holdings.

**Completeness:** All requested sections were reviewed. No requested section remains incomplete.

## SECTION 1 - Route table

| Route | Maturity | Data source | Implementing files |
|---|---|---|---|
| `/wallet` | Real (redirect) | None | [page.tsx](../../app/wallet/page.tsx#L3) redirects to `/wallet/overview`; [layout.tsx](../../app/wallet/layout.tsx#L7) supplies the shared shell and guard. |
| `/wallet/overview` | Placeholder | None | [page.tsx](../../app/wallet/overview/page.tsx#L1), [layout.tsx](../../app/wallet/overview/layout.tsx#L4). |
| `/wallet/goals` | Real | `localStorage` key `wallet.goals.v1`; sample seed in `sampleGoals.ts` when storage is empty | [page.tsx](../../app/wallet/goals/page.tsx#L67), [useGoals.tsx](../../app/wallet/goals/useGoals.tsx#L1), [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L227), [sampleGoals.ts](../../app/wallet/goals/sampleGoals.ts#L1). |
| `/wallet/stocks` | Mock | In-memory `MOCK_STOCKS` array | [page.tsx](../../app/wallet/stocks/page.tsx#L18), [layout.tsx](../../app/wallet/stocks/layout.tsx#L4). |
| `/wallet/mutual-funds` | Placeholder | None | [page.tsx](../../app/wallet/mutual-funds/page.tsx#L1), [layout.tsx](../../app/wallet/mutual-funds/layout.tsx#L4). |
| `/wallet/banks` | Placeholder | None | [page.tsx](../../app/wallet/banks/page.tsx#L1), [layout.tsx](../../app/wallet/banks/layout.tsx#L4). |
| `/wallet/ppf` | Placeholder | None | [page.tsx](../../app/wallet/ppf/page.tsx#L1), [layout.tsx](../../app/wallet/ppf/layout.tsx#L4). |
| `/wallet/pf` | Placeholder | None | [page.tsx](../../app/wallet/pf/page.tsx#L1), [layout.tsx](../../app/wallet/pf/layout.tsx#L4). |
| `/wallet/asset-allocation` | Mock (partial) | Local JSON: `assetAllocationPlan.json`; tab key `wallet.asset-allocation.activeTab` | [page.tsx](../../app/wallet/asset-allocation/page.tsx#L51), [assetAllocationPlan.json](../../app/wallet/asset-allocation/assetAllocationPlan.json#L1), [layout.tsx](../../app/wallet/asset-allocation/layout.tsx#L3). The Plan tab is implemented; Summary, Goals, and Actual are placeholder text. |
| `/wallet/preferences` | Placeholder | None | [page.tsx](../../app/wallet/preferences/page.tsx#L1), [layout.tsx](../../app/wallet/preferences/layout.tsx#L4). |

The route list is also reflected in [wallet Architecture.md](../micro-apps/wallet/Architecture.md#L7).

## SECTION 2 - Data model map

| Type / record | Fields | Persistence |
|---|---|---|
| `Goal` | `id`, `revision`, `name`, `type`, `riskProfile`, `costYear`, `targetYear`, `ongoing`, `costToday`, `postGoalYears`, `inflation`, `expectedReturn`, `stepUp`, `taxHaircut`, `monthlyInvestment`, `currentValue`, optional `invested`, `templateInputs`, `notes`, `valueHistory` (`date`, `value`), `createdAt`, `updatedAt` | Persisted in `wallet.goals.v1`; defined in [types.ts](../../app/wallet/goals/types.ts#L10). |
| `GoalSettings` | `monthlyCapacity`, `displayBasis` (`nominal` or `real`) | Persisted with the goals snapshot under `wallet.goals.v1`; [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L4). |
| `GoalsSnapshot` / `StoredGoalsState` | Snapshot: `goals`, `settings`. Stored state: `version`, `seeded`, `goals`, `settings` | Stored state is serialized under `wallet.goals.v1`; [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L9), [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L42). |
| `GoalMetrics` | Derived year/horizon flags, bucket, target, savings/SIP projections, percentages, gaps, required SIPs, `lumpSumNeededNow`, `safeRequiredSip`, status, warnings | In memory only; [types.ts](../../app/wallet/goals/types.ts#L40), calculated by [goalMetrics.ts](../../app/wallet/goals/goalMetrics.ts#L78). |
| `GoalRow` | Flattened goal name, monthly investment, current value, target/projection values, percentages, status, bucket, required SIP, target year, and source `goal`/`metrics` | In memory only; [goalRows.ts](../../app/wallet/goals/goalRows.ts#L4). |
| `GoalFormState` | String form state, including `currentValue`, `costToday`, `futureAmount`, `monthlyInvestment`, `invested`, and `revision`, plus form/helper inputs | In memory only; converted to/from `Goal` by [goalForm.ts](../../app/wallet/goals/goalForm.ts#L10). |
| `GoalValuePatch` | `currentValue`, `valueHistory` | In-memory patch; persisted when passed to the repository. [goalHistory.ts](../../app/wallet/goals/goalHistory.ts#L3). |
| `Stock` | `id`, `name`, `symbol`, `sector`, `price`, `change`, `avgCost`, `quantity`, `value` | In-memory mock array only; [page.tsx](../../app/wallet/stocks/page.tsx#L5). |
| Asset-allocation nodes: `PortfolioSchema`, `AllocationBucket`, `AssetClass`, `AssetDetail` | Portfolio version/date/buckets; bucket name/classes; class type/allocation/assets; asset name/allocation | Source is local JSON; flattened node types are in [types.ts](../../app/wallet/asset-allocation/types.ts#L1); source data is [assetAllocationPlan.json](../../app/wallet/asset-allocation/assetAllocationPlan.json#L1). |
| `AllocationRow` | `id`, bucket/class/asset names, class and asset distributions, global weight | Derived in memory from local JSON; [types.ts](../../app/wallet/asset-allocation/types.ts#L21), [page.tsx](../../app/wallet/asset-allocation/page.tsx#L25). |
| Shared calculation parameters/results | SIP, step-up SIP, corpus, SWP, and Monte Carlo parameter/result structures, including balances and withdrawals | In-memory calculation inputs/results only; [financeCalculations.ts](../../lib/financeCalculations.ts#L1). |
| Calculator form/results | `FutureValueFormValues`/`FutureValueResult`; SIP planner values/result; retirement corpus values/calculation; SWP form, yearly snapshot and result | In-memory form/model state; [futureValueModel.ts](../../app/finance-calculators/future-value/futureValueModel.ts#L16), [sipPlannerModel.ts](../../app/finance-calculators/sip-planner/sipPlannerModel.ts#L14), [retirementCorpusModel.ts](../../app/finance-calculators/retirement-corpus/retirementCorpusModel.ts#L24), [swpSimulatorModel.ts](../../app/finance-calculators/swp-simulator/swpSimulatorModel.ts#L10). |

No bank, mutual-fund, PF, or PPF holding model was found under Wallet; those pages are placeholders, as shown in the route table.

## SECTION 3 - Goals audit

| Check | Result | Evidence |
|---|---|---|
| a. `createGoalsRepository()` reads `NEXT_PUBLIC_GOALS_BACKEND` | **Yes** | It reads the variable at [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L361). Both the `"http"` branch and fallback return `LocalStorageGoalsRepository` ([same file](../../app/wallet/goals/goalsRepository.ts#L363)). |
| b. `goalMetrics.ts` exports `computeGoalMetrics`, returning `safeRequiredSip` and `lumpSumNeededNow`; both have tests | **Partial** | Export is at [goalMetrics.ts](../../app/wallet/goals/goalMetrics.ts#L78); both fields are calculated and returned there ([lines 174–203](../../app/wallet/goals/goalMetrics.ts#L174)). Neither field has a direct assertion in [goalMetrics.test.ts](../../app/wallet/goals/goalMetrics.test.ts). They are exercised indirectly in [goalSummary.test.ts](../../app/wallet/goals/goalSummary.test.ts#L52): safe-rate SIP is used in a summary assertion, and aggregate lump sum is checked at line 111. |
| c. Null-status card badge and empty-state create action | **Yes** | Card falls back to “Check inputs” at [GoalCard.tsx](../../app/wallet/goals/GoalCard.tsx#L156); empty state and create action are at [page.tsx](../../app/wallet/goals/page.tsx#L314). |
| d. `ControlBar` usage supports multiple sort keys; storage error notice appears | **Partial** | `SortButton` accepts an array of sort states at [SortButton.tsx](../../app/components/Buttons/SortButton.tsx#L9), but `ControlBar` has one `sortButtonConfig` ([ControlBar.tsx](../../app/components/UnifiedControlls/ControlBar.tsx#L7)), and the Goals page supplies only key `"name"` and takes only the first array entry ([page.tsx](../../app/wallet/goals/page.tsx#L387)). The storage-error notice is present when `syncError?.code === "storage"` at [page.tsx](../../app/wallet/goals/page.tsx#L306). |
| e. `InlineActionButtons` is a real component called with props; class names `text-md`, `flex-col-1`, `flex-cols-2` appear nowhere under `app/` | **Yes** | The file exports `InlineActionButton` (singular) with typed props at [InlineActionButtons.tsx](../../app/wallet/goals/InlineActionButtons.tsx#L3); it is called with props in [GoalCard.tsx](../../app/wallet/goals/GoalCard.tsx#L238). Searches under `app/` found none of the three class strings. |
| f. Goals layout removed/justified; duplicate status-color helper removed/justified; no `console.log` under Wallet | **No** | No `app/wallet/goals/layout.tsx` appeared in the Wallet file listing. `getGoalStatusColors` was not found under `app/`. But `console.log` remains at [stocks/page.tsx](../../app/wallet/stocks/page.tsx#L31). |
| g. `.gitattributes` and Prettier `endOfLine: "lf"` | **No** | `**/.gitattributes` and `**/*prettier*` searches returned no files; a repository search for `endOfLine` found no match. |
| h. Finance anchors have tests | **Yes for all listed anchors; only the step-up future-value anchor is checked to nearest rupee** | See details below. |
| i. Stored Goal has revision; listed edit round-trip fields tested | **Yes** | `Goal.revision` is in [types.ts](../../app/wallet/goals/types.ts#L12). `goalForm.test.ts` round-trips `riskProfile`, `postGoalYears`, `stepUp`, `currentValue`, `templateInputs`, and `valueHistory` ([lines 46–67](../../app/wallet/goals/goalForm.test.ts#L46)); the test fixture includes `revision: 3` ([line 16](../../app/wallet/goals/goalForm.test.ts#L16)). |
| j. Retirement-goal “Open in calculator” link; calculator URL-query handling | **Not implemented / not found** | No “Open in calculator” link or calculator navigation was found under `app/wallet/goals/`. Searches for `searchParams` and `useSearchParams` under `app/finance-calculators/` returned no matches. The Wallet docs also state this is deferred at [Architecture.md](../micro-apps/wallet/Architecture.md#L31). |

**Finance anchor test evidence and precision**

- Step-up SIP FV (`1,000/month`, 3 years, 10% step-up = `47,169`): tested to nearest rupee and independently simulated in [financeCalculations.test.ts](../../lib/financeCalculations.test.ts#L452).
- Retirement corpus (`1,680,000` annual cost, 22 inflation years, 26 drawdown years, 8% inflation, 6% haircut ≈ `148,548,127`): [financeCalculations.test.ts](../../lib/financeCalculations.test.ts#L396) allows 1%; [goalMetrics.test.ts](../../app/wallet/goals/goalMetrics.test.ts#L53) also checks it with coarse `toBeCloseTo(..., -5)` precision.
- Required flat SIP from zero (`20` years ≈ `150,162`): tested within 1% in [financeCalculations.test.ts](../../lib/financeCalculations.test.ts#L410), and also in [goalMetrics.test.ts](../../app/wallet/goals/goalMetrics.test.ts#L56) with `toBeCloseTo(..., -2)`.
- Required flat SIP after savings of `2,990,852` (≈ `120,998`): tested within 1% in [financeCalculations.test.ts](../../lib/financeCalculations.test.ts#L420), and in [goalMetrics.test.ts](../../app/wallet/goals/goalMetrics.test.ts#L54) with `toBeCloseTo(..., -2)`.
- Required step-up SIP from zero (≈ `75,437`): tested within 1% against `75,400` in [financeCalculations.test.ts](../../lib/financeCalculations.test.ts#L430), and in [goalMetrics.test.ts](../../app/wallet/goals/goalMetrics.test.ts#L57) with `toBeCloseTo(..., -2)`.
- Required step-up SIP after savings (≈ `60,785`): tested within 1% in [financeCalculations.test.ts](../../lib/financeCalculations.test.ts#L441), and in [goalMetrics.test.ts](../../app/wallet/goals/goalMetrics.test.ts#L55) with `toBeCloseTo(..., -2)`.

The five SIP anchors use a 1% tolerance in the shared calculation tests; the Goal metrics assertions use coarse negative precision. They do not establish a one-rupee bound. The step-up future-value anchor is the one explicitly rounded to the nearest rupee.

## SECTION 4 - Shared component and formula hygiene

### A. One-off equivalents alongside shared UI

- **Goals current-value card controls:** [GoalCard.tsx](../../app/wallet/goals/GoalCard.tsx#L173) uses a native input and native buttons for editing; shared `Card` is used, but these controls are not `FormInput`/`Button`.
- **Inline action control:** [InlineActionButtons.tsx](../../app/wallet/goals/InlineActionButtons.tsx#L17) renders a native button rather than the shared `Button`.
- **Goals summary:** [GoalsSummary.tsx](../../app/wallet/goals/GoalsSummary.tsx#L19) defines `SummaryTile` as a custom div-based tile rather than shared `Card`; it also uses native buttons and input for capacity/display-basis controls ([lines 87–109](../../app/wallet/goals/GoalsSummary.tsx#L87), [lines 225–236](../../app/wallet/goals/GoalsSummary.tsx#L225)).
- **Goal detail chart:** [GoalDetailDrawer.tsx](../../app/wallet/goals/GoalDetailDrawer.tsx#L323) uses Recharts `ResponsiveContainer`/`LineChart` directly instead of a chart wrapper in `app/components/Charts/`.
- **Goal form:** [GoalCreateForm.tsx](../../app/wallet/goals/GoalCreateForm.tsx#L17) does use shared `FormInput`, `Dropdown`, and `Button`; it also has specialized native input controls ([lines 374–416](../../app/wallet/goals/GoalCreateForm.tsx#L374)).
- **Intentional/shared cases:** Goals and Asset Allocation use shared `DataGrid`/`ControlBar`; Asset Allocation uses shared `Tabs` ([asset-allocation/page.tsx](../../app/wallet/asset-allocation/page.tsx#L189), [page.tsx](../../app/wallet/asset-allocation/page.tsx#L217)). Goal name cells supply an accessible native button as interactive grid content ([goals/page.tsx](../../app/wallet/goals/page.tsx#L145)). Goals intentionally does not use shared `Tabs`, as documented in [Architecture.md](../micro-apps/wallet/Architecture.md#L19).

### B. Finance formulas outside `lib/financeCalculations.ts`

- Goal targets for non-drawdown goals compound inflation and apply tax haircut directly in [goalMetrics.ts](../../app/wallet/goals/goalMetrics.ts#L116).
- Goal form converts a future-amount input back to today's amount directly in [goalForm.ts](../../app/wallet/goals/goalForm.ts#L382).
- Real-basis display deflates an amount directly in [goalSummary.ts](../../app/wallet/goals/goalSummary.ts#L28).
- Goal template cost formulas are local: emergency expenses × months, retirement monthly expense × 12 × buffer, and house price × down-payment percentage in [goalTemplates.ts](../../app/wallet/goals/goalTemplates.ts#L50).
- Future Value calculator computes total invested for a step-up SIP using a geometric-series formula and partial-year contribution in [futureValueModel.ts](../../app/finance-calculators/future-value/futureValueModel.ts#L78).
- SIP Planner calculates final-year monthly SIP with `monthlyAmount * (1 + stepUpRate)^(years - 1)` in [sipPlannerModel.ts](../../app/finance-calculators/sip-planner/sipPlannerModel.ts#L102).
- Asset Allocation computes global portfolio weight from class and asset percentages in [page.tsx](../../app/wallet/asset-allocation/page.tsx#L32).

The retirement corpus and stress-test models otherwise compose functions from the shared finance module; see [retirementCorpusModel.ts](../../app/finance-calculators/retirement-corpus/retirementCorpusModel.ts#L209) and [retirementStressTestModel.ts](../../app/finance-calculators/retirement-stress-test/retirementStressTestModel.ts#L148).

## SECTION 5 - What a goal would need to link to a holding

Today `currentValue` is a single manually entered number on each `Goal`; there is no holding identifier or holdings collection on the goal. It is persisted as part of the goal snapshot.

| File | Line(s) | Read or write | Purpose |
|---|---:|---|---|
| [types.ts](../../app/wallet/goals/types.ts#L32) | 32, 36 | Definition | `currentValue` amount and optional dated `valueHistory` snapshots. |
| [sampleGoals.ts](../../app/wallet/goals/sampleGoals.ts#L21) | 21, 42, 63 | Seed data | Initial sample values for emergency, vacation, and retirement goals. |
| [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L117) | 117–156 | Read/sanitize | Sanitizes stored history and current value; repository serializes the entire snapshot to `wallet.goals.v1` ([line 278](../../app/wallet/goals/goalsRepository.ts#L278)). |
| [goalForm.ts](../../app/wallet/goals/goalForm.ts#L185) | 185, 403–450 | Read/write | Loads current value into edit state, validates/parses it, and carries history through edits. |
| [GoalCreateForm.tsx](../../app/wallet/goals/GoalCreateForm.tsx#L444) | 444 | Read/write | Renders the create/edit current-savings field. |
| [goalHistory.ts](../../app/wallet/goals/goalHistory.ts#L5) | 5–22 | Write | `recordValue` updates current value, replaces same-day snapshot, sorts, and caps history at 120. |
| [GoalCard.tsx](../../app/wallet/goals/GoalCard.tsx#L83) | 83, 170–218 | Read/display/write trigger | Displays and edits current value; calls the parent callback to save changes. Card remains in print output; its action controls are print-hidden ([line 237](../../app/wallet/goals/GoalCard.tsx#L237)). |
| [goals/page.tsx](../../app/wallet/goals/page.tsx#L95) | 95, 170–194 | Write/display | Card callback calls `recordValue`; list column displays current value and list edits call `recordValue`. These goal rows are part of the printed page. |
| [goalMetrics.ts](../../app/wallet/goals/goalMetrics.ts#L28) | 28, 133, 183 | Read | Uses current value for projected savings, saved percentage, and safe-rate required SIP. |
| [goalRows.ts](../../app/wallet/goals/goalRows.ts#L8) | 8, 28 | Read/derived | Copies it into the list row model. |
| [goalSummary.ts](../../app/wallet/goals/goalSummary.ts#L70) | 70, 78 | Read/aggregate | Adds it to portfolio total saved and per-bucket saved totals. |
| [GoalsSummary.tsx](../../app/wallet/goals/GoalsSummary.tsx#L252) | 252 | Display | Renders `summary.totalSaved`; summary remains visible in print output. |
| [GoalDetailDrawer.tsx](../../app/wallet/goals/GoalDetailDrawer.tsx#L222) | 66–76, 181, 222, 386 | Display/chart | Shows current saved amount and plots history when there are at least two snapshots. The drawer is excluded from print by [page.tsx](../../app/wallet/goals/page.tsx#L445). |
| [goalForm.test.ts](../../app/wallet/goals/goalForm.test.ts#L46) | 46–67, 245–258 | Test | Tests current value and history through edit round trip/create-edit-save. |
| [goalHistory.test.ts](../../app/wallet/goals/goalHistory.test.ts#L29) | 29–103 | Test | Tests no-op, daily updates, ordering, and history limit. |
| [goalMetrics.test.ts](../../app/wallet/goals/goalMetrics.test.ts#L27) | 27, 47, 70, 140 | Test fixture | Supplies values to goal projection and metrics tests. |
| [goalRows.test.ts](../../app/wallet/goals/goalRows.test.ts#L22) | 22 | Test fixture | Supplies a current value for row-building tests. |
| [goalSummary.test.ts](../../app/wallet/goals/goalSummary.test.ts#L24) | 24–134 | Test | Tests aggregation, including `totalSaved`. |
| [goalsRepositoryContract.ts](../../app/wallet/goals/goalsRepositoryContract.ts#L23) | 23 | Test fixture | Contract fixture includes `currentValue`; repository tests run this contract in [goalsRepository.test.ts](../../app/wallet/goals/goalsRepository.test.ts#L25). |

## SECTION 6 - Checks and docs drift

### Checks

Commands were run after the initial chat report. Results:

```text
npx tsc --noEmit
Exit code: 0
No output.
```

```text
> next-ui-playground@0.1.0 lint
> eslint

npm notice
npm notice New patch version of npm available! 11.21.1 -> 11.21.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/npm-11.21.3
npm notice To update run: npm install -g npm@11.21.3
Exit code: 0
```

```text
 RUN  v4.1.11 D:/Trash/Projects/09_NextJs_UI_Playground/next-ui-playground

 Test Files  18 passed (18)
      Tests  123 passed (123)
   Start at  11:23:55
   Duration  4.38s (transform 5.01s, setup 0ms, import 6.96s, tests 740ms, environment 8ms)
Exit code: 0
```

The scripts declared in [package.json](../../package.json#L4) include `lint: eslint` and `test: vitest run`; there is no `tsc` script.

### Documentation drift

- **Requested paths not found:** before this report was created, no `docs/wallet/*.md` files and no `docs/Wallet.md` were found. The repository's pre-existing Wallet docs are [docs/micro-apps/wallet/](../micro-apps/wallet/) and [docs/micro-apps/Wallet.md](../micro-apps/Wallet.md). The `docs/wallet/` path now contains this report.
- **Macro auth wording overstates the implemented login:** [Architecture.md](../architecture/Architecture.md#L70) calls the Wallet access check “genuine”; [line 102](../architecture/Architecture.md#L102) marks the route boundary complete. The route guard exists in [wallet/layout.tsx](../../app/wallet/layout.tsx#L8), but [login/actions.ts](../../app/login/actions.ts#L7) accepts a submitted name and role without credential validation, so it is not account authentication.
- **No other Wallet-document drift found in the reviewed statements:** the actual docs say the non-Goals sections and Asset Allocation tabs are placeholders ([wallet Architecture.md](../micro-apps/wallet/Architecture.md#L31)); the repository is localStorage-backed ([wallet Decisions.md](../micro-apps/wallet/Decisions.md#L35)); and calculator query-prefill is deferred ([wallet Decisions.md](../micro-apps/wallet/Decisions.md#L53)). These match the inspected code.

## SECTION 7 - Exposure audit

### a. JSON, seed, fixture, and sample data

| File/data | Contents | Assessment |
|---|---|---|
| [assetAllocationPlan.json](../../app/wallet/asset-allocation/assetAllocationPlan.json#L1) | Generic bucket, asset class, asset name, and allocation percentages | Clearly demo allocation data; no personal names, account numbers, salaries, or balances. |
| [sampleGoals.ts](../../app/wallet/goals/sampleGoals.ts#L1) | Emergency/vacation/retirement goal names, assumptions, costs, invested/current values, and dates | Explicit sample seed; amounts are plausible financial figures, but no real person/account identifiers are present. |
| [stocks/page.tsx](../../app/wallet/stocks/page.tsx#L18) | `MOCK_STOCKS` contains real company names and plausible prices, average costs, quantities, and holding values; repeated Infosys rows appear in the array | Explicit mock data, but figures resemble personal portfolio holdings. |
| [goalsRepositoryContract.ts](../../app/wallet/goals/goalsRepositoryContract.ts#L7) | Contract-test goal fixture includes a plausible current balance and monthly SIP | Test fixture; dummy. |
| [financeCalculations.test.ts](../../lib/financeCalculations.test.ts#L396) and Wallet goal tests | Financial calculation inputs/expected values, including large corpus and savings numbers | Test fixtures, not actual user records; no personal names or account details. |
| [data.ts](../../app/devotional/data.ts#L1) | Religious category names and “content goes here” strings | Clearly placeholder content; no personal or financial data. |

A search for JSON/JSONC/JSON5/JSONL under `app/`, `lib/`, and `public/` found only the Asset Allocation JSON above. No JSON data file was found under `lib/` or `public/`; no separate files named as sample/seed/mock/fixture were found beyond `sampleGoals.ts` (inline mock rows and test fixtures are listed above).

### b. Demo login, roles, and session cookie

- There are **no username/password credentials** in the login flow. The form asks only for a name and a role ([login/page.tsx](../../app/login/page.tsx#L11)).
- The submitted role is mapped to `admin` or `user` in [login/actions.ts](../../app/login/actions.ts#L8); the action does not validate credentials before issuing a cookie ([lines 7–24](../../app/login/actions.ts#L7)).
- Role list: `guest`, `user`, `admin` in [session-helpers.ts](../../app/auth/session-helpers.ts#L1). No secret value or secret environment variable was found in the reviewed login/session code. The only relevant public config name found is `NEXT_PUBLIC_GOALS_BACKEND`.
- **Admin behavior:** `admin` ranks above `user` in [session-helpers.ts](../../app/auth/session-helpers.ts#L13) and therefore passes the Wallet's `hasRole(user, "user")` check. No admin-only route or action was found; Admin does not get behavior beyond the same Wallet access.
- The cookie `next-ui-playground-session` stores serialized `AuthUser` data (generated id, name, generated demo email, role, `isAuthenticated`) at [login/actions.ts](../../app/login/actions.ts#L14). Values are not reproduced here.
- Cookie flags: `HttpOnly: true`; `SameSite: "lax"`; `Secure` is conditional on `NODE_ENV === "production"` ([login/actions.ts](../../app/login/actions.ts#L21)).
- The client `UserContext` reads via `document.cookie` at [UserContext.tsx](../../app/hooks/UserContext.tsx#L26), which cannot read an `HttpOnly` cookie. The top nav uses the context's client-side `signOut` ([TopNavBar.tsx](../../app/components/NavBars/TopNavBar.tsx#L14)); that function tries to expire the cookie from client JS ([UserContext.tsx](../../app/hooks/UserContext.tsx#L56)). A separate server `signOut` action exists in [login/actions.ts](../../app/login/actions.ts#L32), but the top-nav call found is to the client context function.

### c. Route guards

- All `/wallet` routes are nested under [wallet/layout.tsx](../../app/wallet/layout.tsx#L7). It reads the session and redirects missing or insufficient users to `/login` ([lines 8–11](../../app/wallet/layout.tsx#L8)). Thus `/wallet` and every child route inherit that guard.
- This is an effective **cookie-presence/role gate**, but the public login flow issues the cookie to anyone who submits the form, so it does not provide identity verification.
- The finance calculator routes are not guarded: their layout composes the dashboard without session checks ([finance-calculators/layout.tsx](../../app/finance-calculators/layout.tsx#L4)). They may warrant a privacy decision if users are expected to enter private financial plans; the reviewed code stores calculator form state in memory.
- Other public routes include home, counter, devotional, playground, games, reading, and login. The repository has route-access helper rules, but the only `getSessionUser` use found in route layouts is the Wallet layout; helper rules are in [session-helpers.ts](../../app/auth/session-helpers.ts#L64).

### d. Public environment variables, scripts, analytics, fonts, and external URLs

- `NEXT_PUBLIC_` variable found: `NEXT_PUBLIC_GOALS_BACKEND` in [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L361).
- No active third-party script, analytics tag, external font URL, or CDN URL was found in application code. The Geist `next/font/google` import is commented out in [app/layout.tsx](../../app/layout.tsx#L2).

### e. Browser storage

- `localStorage`:
  - `wallet.goals.v1` read at [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L230), written at [line 278](../../app/wallet/goals/goalsRepository.ts#L278).
  - `wallet.goals.v1.corrupt` used to back up malformed stored content at [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L254).
  - `wallet.asset-allocation.activeTab` read/written by shared `Tabs` ([Tabs.tsx](../../app/components/Layouts/Tabs.tsx#L26), [asset-allocation/page.tsx](../../app/wallet/asset-allocation/page.tsx#L219)).
- No `sessionStorage` or IndexedDB read/write was found under `app/`. Theme/session state uses cookies, not those browser-storage APIs.

### f. API routes and server actions

- No files were found under `app/api/` (`app/api/**/*` search returned no matches).
- The only server actions found are `signIn` and `signOut` in [login/actions.ts](../../app/login/actions.ts#L7). They create/delete the session cookie; no server action or API route reads or writes Goals/holdings user data.
- Goals persistence and import/export are client-side localStorage/browser operations in [goalsRepository.ts](../../app/wallet/goals/goalsRepository.ts#L217) and [useGoals.tsx](../../app/wallet/goals/useGoals.tsx#L1).
