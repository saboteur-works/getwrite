# Task 15: drag in chronological order

Base commit: `e9ccec99`. Date: 2026-12-28.

## What changed

- `planOrganizerDrop` refuses a drop that stays in its row when the columns are
  a chronological order, so the view writes nothing, shows the text in the
  grid's status line, announces it and returns focus to the card. The text:
  "A chronological order comes from dates, so a drop within a row changes
  nothing."
- "Stays in its row" includes the card's own cell (a keyboard lift and drop
  with no arrow), folder cards, and, with Rows "None", every drop.
- A drop in another row writes the row field only, whichever column it lands
  in. This came from Task 13 and needed no code; the tests now cover it.
- "Folders first" and "As written" are unchanged.
- `useOrganizerGridDrag.ts`, `OrganizerGridView.tsx` and
  `organizerOrderDrop.ts` needed no change.

## Behaviour that follows the existing field drop

- A folder card dropped on another status row is refused with "This drop cannot
  be applied to these rows and columns.", as in other layouts: a folder has no
  status. With subtype or field rows it writes that field.
- A drop in another row that changes no stored value (a multi-value card on a
  row it already holds) writes nothing and shows no reason, and is announced as
  "dropped in its own cell". From the code, not tested in chronological order.
- While a card is over another column of a row, the announcement names the row
  only ("is over the list" with Rows "None").

## Outside the task's file list

- `tests/organizerView.test.tsx`: one assertion on the status line, in the Task
  13 drop case.
- `stories/WorkArea/OrganizerView.stories.tsx`: the "With Date Fields" story's
  project has statuses `Draft` and `Final`, so the E2E case has a second row.

## Checks

Before the implementation the new within-row cases failed (model, hook,
keyboard and view), and the other-row cases passed. After it:

| Command                             | Result                                |
| ----------------------------------- | ------------------------------------- |
| `pnpm typecheck`                    | exit 0                                |
| `pnpm lint`                         | exit 0 (warnings only)                |
| `pnpm test:ci organizer`            | 43 files; 897 passed, 1 expected fail |
| `pnpm test:ci useOrganizerGridDrag` | 1 file; 26 passed                     |

Not run: the app, the full suite, e2e, `knip` and any build. The new e2e case
(desktop, dark, both drops by keyboard, focus outline; it answers the field
write itself, as the static Storybook has no API) has only been typechecked and
linted. No screen reader was used and colour contrast was not measured.
