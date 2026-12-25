# Wallet Testing

## Manual cases

- Open `/wallet` and verify sidebar navigation.
- Open every Wallet route directly and through the sidebar.
- Goals: create a goal from each of the nine templates; verify grouped decimal currency values (for example, `1,234.5` and `1,23,456.78`) save successfully; edit and save a round trip while preserving current value and post-goal years; switch amount basis; verify helper-derived cost and future-amount conversion; validate all fields; inspect the live projection; change type; and discard/keep dirty edits.
- Goals navigation: click a card title and a list-row name to open details; verify the pencil/action still opens edit, and the details drawer's Edit and Delete actions work as expected.
- Goals drawer accessibility: verify dialog name/modal semantics, initial field focus, Tab trapping, focus restoration, and body-scroll unlock on every close path.
- Goals progress updates: update from the card using a grouped or shorthand value, submit with Enter, cancel with Escape, reject negatives, and verify the latest snapshot date appears beneath the current value.
- Goals deletion and transfer: delete a goal, undo it, then export and re-import JSON and verify the expected goal count and inputs.
- Goals summary: edit and clear monthly capacity, compare committed and needed SIP bars, verify the gap message only when needed SIP exceeds capacity, switch between nominal and today's-money display, and verify settings survive reload.
- Goals responsive/print: verify the template grid and sections at narrow and wide widths, preview remains usable while scrolling, selected money-basis labels remain in print, and drawers, editing actions, capacity controls, and toggles stay out of print output.
- Goals summary print: verify target/projected values retain the selected basis label while the capacity editor and basis toggle are omitted.
- Goals details: open from a card title and a list-row name, verify read-only content and basis labels, then edit or delete (and undo) without a card-level click interfering.
- Goals detail accessibility: verify dialog name/modal semantics, initial focus, Tab trapping, Escape/X/backdrop close, focus restoration, and body-scroll unlock.
- Goals detail chart: verify the yearly projection reaches the target year, target line appears when target is calculable, and value history is added only with at least two snapshots; test at narrow widths and with long goal names.
- Goals detail calculations: expand the explanation and verify retirement drawdown wording, expected-return assumptions, warning display, and explicit currency basis labels.
- Goals keyboard-only: tab through summary, controls, cards/list, inline edits, and both drawers; activate with Enter/Space; check visible focus, accessible names for every button, status text independent of color, focus trapping/restoration, and Escape close.
- Stocks: render rows, sort, select, paginate, toggle column visibility, exercise editable cells, and validate loading skeleton states.
- DataGrid selection: verify checkbox selection remains available, row mode selects a row on click, cell mode marks a single cell, and first/last cell focus edges remain visible.
- Asset Allocation: verify JSON flattening, search, filter, sort, Plan tab, and placeholder tabs.
- Verify placeholder sections remain navigable and do not crash.
- Test tab persistence where used.
- Test narrow and wide layouts and each theme.
- Confirm print output excludes controls where print behavior exists.

## Goals automated coverage

- `goalMetrics.test.ts`: target/projected metrics, retirement and zero-rate anchors, status boundaries, overdue/ongoing goals, invalid drawdown inputs, and yearly flat/step-up projection endpoints within ₹1 of `projectedValue`.
- `goalSummary.test.ts`: totals, bucket grouping, first-year SIP selection, lump sums, missing/under/over/zero capacity, and real-basis deflation. The ₹100,000-at-8%-for-10-years anchor is approximately ₹46,319.
- `goalForm.test.ts`: edit round trips preserve metadata and value history; template changes retain touched fields; future-amount mode converts once; create-edit-save preserves fields.
- `goalAmounts.test.ts`: Indian amount shorthand parsing, Indian and Western grouped decimals, formatter/parser round trips, and invalid grouping.
- `goalTemplates.test.ts`: template defaults and default-return bands.
- `goalHistory.test.ts`: new-day append, same-day replacement, unchanged no-op, chronological ordering, and the 120-snapshot cap.
- `goalRows.test.ts`: flattened rows, null-safe sorting, and filtering.
- `goalsRepository.test.ts` and `goalsRepositoryContract.ts`: load, revisions, stale-save conflict, idempotent deletion, settings, replacement, sanitization, version/seed handling, and corrupt-JSON backup.
- `lib/financeCalculations.test.ts`: zero-rate fixed and step-up SIP behavior and finance formula edge cases.
- React drawer, hook, keyboard, DataGrid interactive-cell, import/export confirmation, and print behavior remain manual coverage; React Testing Library/jsdom is not installed.
