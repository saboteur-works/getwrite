# Task 10: "As written" cards and drag

Base commit: `66eda491`. Date: 2026-12-28.

## What changed

- "As written" on "This folder" lists folder and document cards by position,
  the folder first on a tie (`listChildrenSource`). The resource tree builds
  from folders, then documents, and sorts by position, so a tie falls the same
  way there.
- An "As written" drag moves the dragged card to the drop target's place among
  all the folder's children. Every other child keeps its order, those in other
  rows included.
- A "Folders first" drag is as before: a row's cards move through the slots
  that row's cards held. With a field on Rows that can change the order of
  cards other than the dragged one among themselves and their neighbours; a
  test pins the current result.
- "As written" with Rows "None" is the grid with one column, as after Task 8,
  not the default wrapping list.

## Positions on disk

A drag renumbers all the folder's children from 0 in the new order.
`reorderResourcesCore` writes `orderIndex` to each folder's `folder.json` and
each resource's sidecar. `useOrganizerCardReorder.test.ts` runs three drags
through the drop model, the hook, that function and `loadProjectCore`, in a
temporary directory, and reads the new order back.

## Refusal text

The other-row refusal now reads: "Use a field drag to change a card's row. A
drop in <As written | Folders first> only reorders within a row." It replaces
"Dropping on order only reorders within a row." in both orders.

## Outside the task's file list

`tests/useOrganizerGridDrag.test.tsx`: one expected string, the refusal above.

## Checks

The new tests failed before the implementation (16 failures); the "Folders
first" drag case passed before it. After it:

| Command | Result |
| --- | --- |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0 (warnings only) |
| `pnpm test:ci organizer` | 43 files; 811 passed, 1 expected fail |
| `pnpm test:ci useOrganizerGridDrag useOrganizerCardReorder` | 2 files; 31 passed |
| `pnpm test:ci useOrganizer timeline OrderComparison` | 14 files; 365 passed |

Not run: the app, the full suite and e2e. The new case in
`e2e/organizer-view.e2e.spec.ts` (keyboard drag, desktop, dark, focus outline)
has only been typechecked and linted. Its story holds documents only, so it
does not show folders interleaved.
