### D-47: An imported Scrivener date is not understood as a date

- Area: metadata
- What happens: The Scrivener importer stores a date field's value verbatim, as `YYYY-MM-DD HH:MM:SS ±HHMM` with optional fractional seconds. The date reader does not accept that form, so the date box shows the stored text and says it is not understood, and date comparisons in queries do not match it.
- Reproduce: Call `parseFlexibleDate("2024-01-05 10:00:00 +0000")`, which returns `null`. An import followed by a look at the field in the app has not been run.
- Evidence: `frontend/src/lib/models/scrivener/metadata-mapper.ts:171-176, 483-494`, `frontend/src/lib/models/flexible-date.ts`
- Found: flexible-dates, 2026-12-24

### D-54: The merge dialog labels metadata offers by field key

- Area: metadata
- What happens: Each metadata offer in the merge dialog is headed by the field's key, such as `status` or `storyDate`, and not by its label. The same is on `main` at `5bc21c78`.
- Reproduce: Merge two documents whose Status or Event Date differ and read the headings of the metadata choices.
- Evidence: `frontend/components/Merge/MergeDialog.tsx` (`SingleValueField`, `UnitedField`)
- Found: flexible-dates, 2026-12-26

### D-55: A replacement value is trimmed when a field changes type

- Area: metadata
- What happens: Read in code, not reproduced. The type change dialog trims the typed replacement value before it is applied, so leading and trailing spaces are not stored. For a change to date this includes text that is not understood, which the flexible-dates spec (SR-6, SR-23) says is stored as typed. The trim is on `main` at `5bc21c78`.
- Reproduce: Not yet run. Change a text field that has values to date, choose to replace a value, and type text that is not a date with a space before it.
- Evidence: `frontend/components/SchemaManager/MigrationPreview.tsx` (`handleApply`)
- Found: flexible-dates, 2026-12-26

### D-56: Cut in the right-click menu does nothing in an ordinary text box

- Area: work-area
- What happens: In the running app (Chromium), choosing Cut on selected text in the resource search box left the text in place. Date boxes are not affected: they run the action after the menu has closed. The Cut code for other boxes is the same on `main` at `5bc21c78`, where it was read and not run.
- Reproduce: Type in the resource search box, select the text, right-click and choose Cut.
- Evidence: `frontend/components/common/UI/ContextMenu/EditContextMenu.tsx`
- Found: flexible-dates, 2026-12-26

### D-57: A locked-access error can be swallowed when a deleted resource's references are cleared

- Area: metadata
- What happens: Read in code, not reproduced. Two places read the reference field keys inside a bare `catch` and go on with none, so any error, a locked project's included, skips clearing the references without a report. `frontend/CLAUDE.md` asks for a locked-access error to be rethrown at every catch. The same code is on `main` at `5bc21c78`.
- Reproduce: Not yet run. Make `getEffectiveResourceRefFieldKeys` throw a locked-access error during a resource delete.
- Evidence: `frontend/src/lib/models/resource-crud-core.ts` and `frontend/src/lib/models/trash.ts` (the calls to `getEffectiveResourceRefFieldKeys`)
- Found: flexible-dates, 2026-12-26

### D-58: Compile can order a tied folder and document differently from the resource tree

- Area: compile-and-export
- What happens: When a subfolder and a document in the same folder have the same `orderIndex`, compile's selection order puts the document first, and the Organizer's flattened source, which the Timeline also uses, puts the folder first. Run on made-up data against the two modules, not in the app: with the two tied at 0, the Organizer's order was B, A, C and compile's was A, B, C. With distinct positions the two agreed. The rendered resource tree was read and not run; it also lists folders first on a tie. How often real projects hold such ties was not counted.
- Reproduce: In a script, give a folder a document A and a subfolder S (holding B) both with `orderIndex` 0, and a later document C. Compare the order from `compileSelection.ts`, given resources and then folders, with `resolveSmartFolderSource`. In the app: not yet run.
- Evidence: `frontend/components/common/compileSelection.ts:36-41` (sorts by `orderIndex` only), `frontend/components/Layout/AppShell.tsx:340, 735` and `frontend/components/Layout/ShellModalCoordinator.tsx:398` (list resources before folders), `frontend/components/WorkArea/Views/OrganizerView/organizerSource.ts`
- Found: telling-and-date-order, 2026-12-27

### D-59: A card drag in the Organizer's folders-first view moves folders ahead of documents in the tree

- Area: organizer
- What happens: In the "This folder" source's default order, which shows folder cards first, dragging one card renumbers all of the folder's children in the order shown. A folder that sat between documents therefore moves ahead of them, although it was not dragged. Run on made-up data with the current functions, in memory and not in the app: with the tree as A, B, Part (a folder), C, dropping C onto B left it as Part, A, C, B. The code of release 2.3.0 was read, not run, and does the same. The order as written changes with it; the effect on compile was not run.
- Reproduce: In a folder holding documents A and B, a subfolder Part and a document C, in that order, open the Organizer on "This folder" and drag C onto B. Compare the resource tree before and after. In the app: not yet run.
- Evidence: `frontend/components/WorkArea/Views/OrganizerView/useOrganizerCardReorder.ts:42-94` (new positions for every child in the order given). The owner chose to leave it as it is in telling-and-date-order (OQ-299).
- Found: telling-and-date-order, 2026-12-28

### D-60: The Timeline's background refers to a color token that is not defined

- Area: work-area
- What happens: `--timeline-bg` on `.appshell-shell` is set to `var(--color-gw-chrom2)`. No file in `frontend/` that was searched defines that name; the theme defines `--color-gw-chrome2`. Read in code, not run: `Timeline.tsx` uses `--timeline-bg` as its root background color, and the Timeline's panel, axis and rows name `--color-gw-chrome2` first and take `--timeline-bg` only as a fallback. The on-screen effect was not observed. The same line is on `main` at `1fcc557c`.
- Reproduce: Not yet run. Open the Timeline view and inspect the computed background color of `.timeline-root`.
- Evidence: `frontend/styles/getwrite-utilities.css:46`, `frontend/styles/getwrite-theme.css:37`, `frontend/components/Timeline/Timeline.tsx` (`backgroundColor: "var(--timeline-bg)"`)
- Found: telling-and-date-order, 2026-12-28

### D-61: The in-app help on Organizer filtering and card bodies does not match the Organizer

- Area: organizer
- What happens: Read in code, not checked in the app. The help says twice that filtering Organizer cards is planned but not available yet, and names Status, Character, Location and Word Count. The Organizer has a filter bar with a Status filter, a word-count range and filters on reference fields. The help also says that with no card body chosen, cards show the Notes field; `resolveOrganizerCardBody` does that only while the project's Notes feature is on, and otherwise shows no body. The same help text and behaviour are in the code on `main` at `1fcc557c`.
- Reproduce: Read the Organizer View topic in the in-app help, then open the Organizer on a folder. For the card body: not yet run; in a project with the Notes feature off and no card body chosen, look at a card.
- Evidence: `frontend/components/help/help-content.ts` (the two filtering sentences and the "Card content" tip), `frontend/components/WorkArea/Views/OrganizerView/OrganizerFilterBar.tsx`, `frontend/components/WorkArea/Views/OrganizerView/cardBody.ts` (`resolveOrganizerCardBody`)
- Found: telling-and-date-order, 2026-12-28

### D-62: Organizer grid drag announcements do not say which column or position the card is over

- Area: organizer
- What happens: The grid's drag announcements name a cell by its row and, only where Columns is a field, its column. With Columns in any order ("Folders first", "As written" or chronological) the column is left out, and with no Rows either the text is "the list". Measured in Chromium in Storybook: with Rows None and "As written", the announcement stayed "Scene 1 is over the list." after each arrow key; in chronological order, a move to another column in the same row left the text unchanged. So the announcements do not tell a screen reader user the new position. No screen reader was run. On `main` at `1fcc557c`, which has no chronological order, the code leaves the column out in the same way for its "order" Columns; it was read there, not run.
- Reproduce: In the grid with Rows None and Columns "As written", pick up a card by its drag handle with Space, press the arrow keys and read the live region.
- Evidence: `frontend/components/WorkArea/Views/OrganizerView/useOrganizerGridDrag.ts` (`describeCell`, `onDragOver`)
- Found: telling-and-date-order, 2026-12-28

### D-63: Renaming a custom field's key leaves saved arrangements and smart folders on the old key

- Area: metadata
- What happens: Read in code, not run. "Rename key" in the metadata settings updates the field's key in the schema and moves the resources' stored values, dates included, to the new key. It does not update `config.organizerArrangements` or the saved queries in `meta/queries/`. A saved Organizer arrangement that names the old key for Rows, Columns or a chronological order is then shown as unavailable, saying the field no longer exists; it is not rewritten, and there is no way in the arrangement controls to point it at the new key. An open grid in a chronological order by the field returns to its default Columns with no message of its own. A saved query whose definition compares the old key finds no value under it on any resource, so what the smart folder lists changes. The rename is the same on `main` at `1fcc557c`, where arrangements can use a field for Rows or Columns and there is no chronological order.
- Reproduce: Not yet run. Save an arrangement with Rows by a custom Select field, and a smart folder that matches one of its values. Rename the field's key in the metadata settings, then look at the arrangement in the Organizer's list and at what the smart folder holds.
- Evidence: `frontend/components/SchemaManager/SchemaManager.tsx` (`confirmKeyRename`), `frontend/src/lib/models/metadata-schema.ts` (`renameFieldKey`, `migrateFieldKeyInSidecars`), `frontend/components/WorkArea/Views/OrganizerView/organizerArrangementAvailability.ts` (`axisProblem`, `getDateOrderProblem`), `frontend/components/WorkArea/Views/OrganizerView/useOrganizerPicks.ts` (`useDropLostDateOrder`), `frontend/src/lib/models/saved-queries.ts`, `frontend/src/lib/models/query-evaluator.ts` (`resolveFieldValue`)
- Found: telling-and-date-order, 2026-12-28
