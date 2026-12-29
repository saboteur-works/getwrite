# Task 8: Organizer order choices

Base commit: `91f632d7`. Date: 2026-12-28.

## What Columns offers

| Source | Entries, before the fields |
| --- | --- |
| "This folder" | "Folders first" (`order`), "As written" (`as-written`), "Chronological order by <field>" per date field |
| Any other | "As written" (`order`), "Chronological order by <field>" per date field |

The one column of an order in the grid is headed by the same name. There is no
"Order" entry and no "Document order" heading.

## Which date fields

The sidebar's field rules moved into `components/Sidebar/sidebarFields.ts`,
which `MetadataSidebar`, `FolderMetadataSection` and the Organizer now call. A
field is offered when it is of type `date` and the sidebar shows it for some
document card (folder group, subtype scope, deprecation, `features.timeline`
for Event Date and Event End Date) or, in "This folder", for some folder card.
With no document cards it is read as one document with no subtype in the
browsed folder, as the Rows and Columns field entries already are.

## Readings of the spec made here

- A date field offered only on folder cards is offered (the requirement says
  "for the cards"). Folder cards are not ordered by date.
- The source changes when the writer uses the Source select. Browsing to
  another folder keeps the order, and the field stays named even where the
  sidebar offers it for none of the cards.
- After a source change, a chosen date order is checked once the new source's
  cards and folder subtypes are read. If the folder details cannot be read, the
  choice is kept.
- A chosen order that a new source does not offer is dropped: a later source
  change does not bring it back.
- Saving an arrangement makes the order shown a chosen one. Applying "Default"
  makes it unchosen.
- A stored `as-written` outside "This folder" (no picker writes it) reads as
  "As written" and does not count as a change to the applied arrangement.

## State until the later tasks

From the code and jsdom tests, not seen in a running app:

- "As written" on "This folder" shows the grid with folders first, under the
  heading "As written" (Task 10 interleaves them). A drag there reorders as in
  "Folders first".
- A chronological order shows the cards in the source's order under its
  heading, with no "No date" column or folder group (Tasks 13 and 14).
- In a chronological order a drop within a row writes nothing and gives no
  reason; a drop into another row writes the row field (Task 15).
- A date field deleted, retyped or turned off while in use stays selected. A
  deleted one reads "Chronological order by a date field that was not found".
  A retyped or turned-off one keeps its field name. Saved arrangements in that
  state still read as available (Task 11).

## Checks

The new tests failed before the implementation (40 failures under
`organizer`). After it:

| Command | Result |
| --- | --- |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0 (warnings only) |
| `pnpm test:ci organizer` | 43 files; 789 passed, 1 expected fail |
| `pnpm test:ci metadataSidebar folderMetadata capturedSection` | 5 files; 120 passed |

`pnpm knip` (root) listed no export added by this task.

Not run: the app, the full suite, and e2e. The three keyboard cases added to
`e2e/organizer-view.e2e.spec.ts`, and the story they open
(`WorkArea/OrganizerView`, "With Date Fields"), have only been typechecked and
linted. They choose entries by select type-ahead; a headless Chromium check of
that key sequence did not launch inside the command sandbox.
