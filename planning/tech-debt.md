### TD-1: Two tests have each failed once and passed on a rerun

- Area: writing-goals, metadata
- What: During telling-and-date-order, one case in `frontend/tests/page-goal-filter-signal.test.tsx` failed once in a `pnpm test:ci goal` run (the case reported 5107ms); the file then passed alone and the full filter passed on the next run. `frontend/e2e/metadata-sidebar.e2e.spec.ts:247` (collapsing the Timeline header) needed a retry in one `pnpm test:e2e` run, reported as a click timeout, and passed first time in the next full run. The cause of neither was investigated. Both test files are the same as on `main` at `1fcc557c`; neither test was run there for this entry. See [research/experiments/task-6.md](../specs/features/telling-and-date-order/research/experiments/task-6.md) and [research/experiments/task-18.md](../specs/features/telling-and-date-order/research/experiments/task-18.md).
- Cost of leaving it: A run can fail on either test with no change that explains it, and has to be rerun to tell.
- Raised: telling-and-date-order, 2026-12-28
