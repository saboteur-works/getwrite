# Task 4: new stored order values and the seed refusal

Base commit: `a091c779`. Date: 2026-12-28.

## Stored spellings

In `config.organizerArrangements[].columns`:

| Writer's choice | Stored value |
| --- | --- |
| "Folders first" ("This folder" source) | `"order"` |
| "As written" on any other source | `"order"` |
| "As written" on "This folder" | `"as-written"` |
| "Chronological order" by a date field | `{ "kind": "chronological", "key": "<field key>" }` |

Event Date is `{ "kind": "chronological", "key": "storyDate" }` and Event End
Date is `{ "kind": "chronological", "key": "storyEndDate" }`. A custom date
field uses its own key.

- Types: `OrganizerOrderAxis` in `organizer-grid-types.ts`, part of
  `OrganizerAxis`.
- Save (`validateOrganizerArrangementDraft`): both new values are accepted on
  Columns and refused on Rows. A key is 1 to 200 characters and not
  `__proto__`, `constructor` or `prototype`; extra keys are refused. The
  validator does not check the value against the source, nor that the key names
  a date field.
- Persisted schema: accepts both new values on either axis, as it already does
  for `"order"`. API response schema: accepts them on Columns only, as for
  `"order"`.
- Seeds: the project type schema already refused both (its axis schema lists
  what it accepts), so it did not change. Module seeds are refused after draft
  validation in `project-creator.ts`, with the reason `invalid`.

## Organizer guards

`organizerAxisFields.ts` has `isOrderAxis` (all three order values) and
`isSourceOrderAxis` (`"order"` and `"as-written"`, where a drag reorders). A
stored order value on Rows reads as unavailable (`axis-not-allowed`).

## State until the later tasks

No picker offers the new values, so an arrangement holds one only if the API or
a file edit put it there. Applying such an arrangement, from reading the code
and not run in the app:

- The cards show in the source's order under "Document order", and the Columns
  select shows "Order" (Task 8).
- `"as-written"` reorders by drag as `"order"` does, with "This folder" still
  folders first (Task 10).
- A chronological arrangement does not reorder by drag. A drop goes through the
  field-drop path (Task 15).
- A chronological arrangement whose date field is gone reads as available
  (Task 11).

## Checks

Before the implementation, `vitest run organizer project-type-arrangements`
reported 12 failed. After it:

| Command | Result |
| --- | --- |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0 (warnings only) |
| `pnpm test:ci organizer` | 43 files; 717 passed, 1 expected fail |
| `pnpm test:ci project-type` | 17 files; 374 passed |
| `pnpm cli:build` (root) | exit 0 |
| `pnpm test:ci` | 1062 files passed, 1 failed; 15883 tests passed, 8 expected fail, 3 skipped |

The failing file is `tests/component/LicencesSetting.test.tsx`: it could not
open `tools/hayagriva-wasm/Cargo.lock`. That path is tracked but marked
skip-worktree in this sparse worktree, so it is not on disk here. The file was
not run in a full checkout.

The app was not run. Older versions against the new values are Task 18's.
