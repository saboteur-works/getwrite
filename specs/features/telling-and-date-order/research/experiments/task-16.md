# Task 16: handbook and help text

Base commit: `706ba5de`. Date: 2026-12-28.

## What changed

- `organizer.md`: "Folders first" and "As written", the order choices, the
  chronological columns, drag rules, phone lists, the card limit, unavailable
  and unrecognised arrangements, and the corrected sentence on the tree's order
  (SR-26).
- `timeline.md`: the "No date" group and the order comparison.
- `help-content.ts`: the Resources, Timeline and Organizer text.

Outside the task's file list, to meet SR-1 and the grep:

- `narratives.md`, `compiling.md` and the entity-compile description in
  `CompilePreviewModal.tsx` named the tree order; they now say "As written".
- `project-types.md` named a Columns entry "Order", which the Organizer no
  longer has. The grep does not look for that word.

The text was written from the code. Where gaps appear in the comparison's
lists is an open question for the owner, so the text describes the table's gap
column and says nothing about the lists.

## Remaining grep hits

`git grep -n -i` over `docs/user/handbook` and `frontend/components` for
"document order", "resource-tree order", "resource tree order" and "order of
the resource tree". The handbook has none. Five hits remain, all code comments
that no user sees:

| File and line | Why it stays |
| --- | --- |
| `Editor/Extensions/annotation-clipboard.ts:23` | "Document order" is position within one document's text, not an order of documents. |
| `Editor/Extensions/entityHighlightDecoration.ts:339` | The same: matches within one text. |
| `WorkArea/NodeTypeIndicator.tsx:12` | The same: node types within an editor selection. |
| `Timeline/types.ts:77` | Developer comment saying which sequence the caller passes in. |
| `Timeline/utils.ts:27` | The same. |

Paths are relative to `frontend/components/`.

## Checks

| Command | Result |
| --- | --- |
| `pnpm typecheck` | exit 0 |
| `pnpm test:ci help` | 5 files, 34 passed |
| `pnpm test:ci CompilePreview` | 2 files, 48 passed |
| Prettier and ESLint on the two changed source files | clean |

No test was added: the changes are text.

Not run: the app, so the help and handbook were not seen rendered at desktop or
phone width; the full suite, e2e and any build.
