# Task 14: chronological order on a phone

Base commit: `e9ccec99`. Date: 2026-12-28.

## What changed

- In a chronological order, each phone group lists its cards as the desktop
  columns read: dated cards by date, then undated cards in As written order,
  then folder cards. With Rows set to a field this holds within each group, and
  a card stays in its row or rows.
- An undated card says "No date". A folder card says "Folder", in place of the
  "folder file" line that other orders show.
- A card with a date that is not understood shows "<stored text>, not
  understood", the desktop card's wording, and also says "No date".
- The grid model now reports `isByDate`; each phone card carries `dateGroup`
  and `notUnderstoodDate`.
- The cap and "N not shown" are unchanged: the model already applied the cap to
  the source's order before ordering by date (Task 13).
- Other orders list cards as before.

`OrganizerGridView.tsx` did not change.

## Interpretation

- A list with no undated card shows no "No date" text. SR-20's "shown even when
  empty" is read as applying to the desktop column; for a phone it asks for
  "No date" on each undated card.
- The phone list adds no heading naming the date field. The Columns picker
  names the order.

## Outside the task's file list

`frontend/stories/WorkArea/OrganizerGrid.stories.tsx`: one story,
"Chronological Phone List", for the 412×915 E2E case. The existing phone story
has no dates, and the existing chronological story renders the grid.

## Checks

Before the implementation, seven of the eight new cases failed. The eighth
(another order adds no date or folder text) passed, as it describes unchanged
behaviour. After it:

| Command                  | Result                                |
| ------------------------ | ------------------------------------- |
| `pnpm typecheck`         | exit 0                                |
| `pnpm lint`              | exit 0 (warnings only)                |
| `pnpm test:ci organizer` | 43 files; 881 passed, 1 expected fail |

Not run: the app, a real browser, the full suite, e2e, `knip` and any build.
The new e2e case and story have only been typechecked and linted. Colour
contrast was not measured.
