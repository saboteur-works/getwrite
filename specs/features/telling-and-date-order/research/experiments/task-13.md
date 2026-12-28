# Task 13: chronological order in the grid

Base commit: `aeb4e7e9`. Date: 2026-12-28.

## What changed

- A chronological order has these columns, each headed in text: the order's
  name ("Chronological order by <field>") over the dated cards, "No date"
  (always), and "Folders" (only when a shown card is a folder). A card stays in
  its row or rows.
- The order is `orderByTelling`'s. A card with a date that is not understood
  shows "<stored text>, not understood", the wording the Timeline uses, with
  card bodies shown or hidden. Such a card may be taller than the others.
- The cap is applied to the source's order first; the cards it keeps are then
  ordered. "N not shown" is as before.
- `OrganizerView.tsx`, `OrganizerGrid.tsx` and `OrganizerGridCell.tsx` did not
  change: a chronological order already used the grid, not the wrapping list.

## Which order breaks date ties

Only documents are ordered; `orderByTelling` drops folders. The grid passes the
source's list, whose documents among themselves are in tree order:

| Source        | List passed             | Documents among themselves       |
| ------------- | ----------------------- | -------------------------------- |
| "This folder" | folders first           | by position, ties in store order |
| Descendants   | depth-first tree walk   | tree order                       |
| Smart folder  | whole-project tree walk | tree order                       |

For "This folder" the list differs from the tree only in where folders sit.
The folder cards in "Folders" are in their order in that list (by position).

## Loading and failure

- While a smart folder loads or has failed, the grid is not shown, so nothing
  reads as "No date".
- Folder cards go to "Folders" by kind, not by any value, so folder details
  still loading do not move a card into "No date". If they cannot be read,
  folder cards are left out with the existing alert.
- Document dates come with the resources in the store; no separate read was
  added.

## Drag, until Task 15

- A drop in another column of the same row writes nothing.
- A drop in another row writes the row field only, whichever column it lands
  in. A view test covers both.
- From the code, not tested: the drag announcements do not name the column, so
  a drop in another column of the same row is announced as "dropped in its own
  cell", and no reason is shown in the status text.

The three new columns are marked as drop targets, so an empty cell in a row
reads "No documents" rather than "cannot drop here".

## Phone

`buildOrganizerPhoneGroups` still lists cards in the source's order, with no
"No date" or folder identification (Task 14). `shownCardIds` stays in the
source's order.

## Outside the task's file list

`frontend/tests/organizerView.test.tsx`: the view-level cases (no write, rows,
card body settings, filters, cap, drop) sit beside the Task 8 order cases,
whose store they use.

Two existing cases in `organizerGridModel.test.ts` described the Task 8 single
column for a chronological order and were updated.

## Checks

The new tests failed before the implementation (24 failures). The drop case was
added after it and passed. After it:

| Command                     | Result                                |
| --------------------------- | ------------------------------------- |
| `pnpm typecheck`            | exit 0                                |
| `pnpm lint`                 | exit 0 (warnings only)                |
| `pnpm test:ci organizer`    | 43 files; 873 passed, 1 expected fail |
| `pnpm test:ci useOrganizer` | 6 files; 128 passed                   |

Not run: the app, the full suite, e2e, `knip` and any build. The new e2e case
and the stories it opens (`WorkArea/OrganizerGrid`, "Chronological Order") have
only been typechecked and linted. Colour contrast was not measured.
