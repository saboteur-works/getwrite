# Task 6: arrangements this version does not recognise

Base commit: `046d9344`. Date: 2026-12-28.

## How a stored arrangement is read

- Persisted schema (`schemas.ts`): an entry needs a UUID id and a name of 1 to
  100 characters, and the list holds at most 50. `source` is an object with a
  `kind`; `folder` needs a UUID `folderId` and a string `scope`,
  `smart-folder` a UUID `queryId`. `rows` and `columns` are a non-empty string,
  or an object with a `kind`; `field` and `chronological` need a `key`. Any
  other value or field, at any depth, is accepted and kept.
- API response schema (`api/schemas.ts`): checks only the outline and hands
  values and fields through.
- Arrangements core: validates the stored list, then writes back the stored
  entries themselves, not the parse's copy.
- Recognition (`isRecognisedArrangement`, in
  `organizerArrangementAvailability.ts`): only the values and fields this
  version knows. Anything else reads as unavailable, reason `unrecognised`:
  "This arrangement holds a setting this version of GetWrite does not
  recognise." It is reported before the project's lists have loaded, and in
  place of the "smart folders did not load" result.
- Draft validation and the project type seed schema did not change.

An unknown folder `scope` counts as an unknown source value.

A stored `as-written` or `order` on Rows, which the API schema used to refuse
and the persisted schema accepted, now passes both and reads as unavailable
(`axis-not-allowed`).

## Paths checked

Writes of an existing `project.json`, found by grep over `frontend/src`,
`frontend/app`, `cli/src` and `electron/src`: all go through
`updateProjectJson` or rewrite the parsed JSON, not a schema's output. The
encryption route's plaintext copy rewrites id and name on the raw manifest
(read, not run). Project creation and the importers write new projects.

Run in tests through the real core functions: add, rename and delete of an
arrangement; project rename; preference save; tag creation; project list; project
open (its load migration writes `project.json`).

Reads that parse the persisted schema (listing, project config, goal, merge
preview) go through the same list schema. The client load copies the list from
the parsed response into Redux. No path copies a project's arrangements into a
project type.

## Checks

The new tests before the implementation: 18 failed, 191 passed. After it:

| Command | Result |
| --- | --- |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0 (warnings only) |
| `pnpm test:ci organizer` | 43 files; 742 passed, 1 expected fail |
| `pnpm test:ci project-crud-core` | 3 files; 31 passed |
| `pnpm test:ci project-config` | 1 file; 48 passed |
| `pnpm test:ci goal` | 36 files; 376 passed |
| `pnpm test:ci project-type` | 17 files; 374 passed |
| `pnpm cli:build` (root) | exit 0 |

One earlier `goal` run had one failure, in
`tests/page-goal-filter-signal.test.tsx` (the case reported 5107ms). The file
passed alone (5 tests) and the full `goal` filter passed on the next run. The
cause was not investigated.

The app was not run; the in-app check is Task 18's. The full suite and e2e were
not run.
