### D-47: An imported Scrivener date is not understood as a date

- Area: metadata
- What happens: The Scrivener importer stores a date field's value verbatim, as `YYYY-MM-DD HH:MM:SS ±HHMM` with optional fractional seconds. The date reader does not accept that form, so the date box shows the stored text and says it is not understood, and date comparisons in queries do not match it.
- Reproduce: Call `parseFlexibleDate("2024-01-05 10:00:00 +0000")`, which returns `null`. An import followed by a look at the field in the app has not been run.
- Evidence: `frontend/src/lib/models/scrivener/metadata-mapper.ts:171-176, 483-494`, `frontend/src/lib/models/flexible-date.ts`
- Found: flexible-dates, 2026-12-24

### D-51: In the dark scheme, a solid Timeline bar's text is near the track's colour

- Area: work-area
- What happens: In the running app in the dark scheme, the text on a solid bar measures about 1.01:1 contrast against the track; the light scheme measures 4.92 to 11.28:1. The chip text colour is the fixed `rgba(10,10,10,0.82)` in both schemes. Calculated from the style tokens for a bar with no POV colour, that text is 1.12:1 against the bar's own fill and 1.01:1 against the track. The colour is the same on `main` at `5bc21c78`.
- Reproduce: With the dark scheme on, open the Timeline view on a project with an exact-dated item that has an end, and read the bar's text.
- Evidence: `frontend/components/Timeline/TimelineChip.tsx` (`sharedStyle`), `frontend/styles/getwrite-utilities.css` (`--timeline-item-bg`, `--timeline-track-bg`)
- Found: flexible-dates, 2026-12-26

### D-52: A negated "is" condition inside a group is dropped when a saved query reopens as chips

- Area: search
- What happens: `astToGroups` has no chip for `not(eq)` and filters it out of a group. For `and([not(eq title "a"), eq count 1])`, turning the reopened groups back into a query gives `eq count 1` alone. A lone `not(eq)` returns no groups. The same branches are in the file on `main` at `5bc21c78`.
- Reproduce: Call `astToGroups` on the query above with a text field `title` and a number field `count`, then `groupsToAst` on the result. Run so on 2026-12-26; not tried in the app. Date fields are kept out of chips by a separate check.
- Evidence: `frontend/components/QueryBuilder/ast-chip-bridge.ts` (`astNodeToChip`, `childChips`, `astToGroups`)
- Found: flexible-dates, 2026-12-26

### D-53: Clicking a selected Organizer card's title can suppress the next view switch

- Area: work-area
- What happens: Read in code, not reproduced. A title click sets `suppressNextViewAutoSwitch` and then selects the resource. `AppShell`'s effect clears the flag only when the selected resource's id or type changes, so clicking the title of the card already selected leaves it set, and the next selection change returns before switching the view. The same code is on `main` at `5bc21c78`.
- Reproduce: Not yet run. In the Organizer, click a card's title, click the same title again, then select a different resource in the tree.
- Evidence: `frontend/components/WorkArea/Views/OrganizerView/OrganizerView.tsx` and `OrganizerGridView.tsx` (`handleSelect`), `frontend/components/Layout/AppShell.tsx` (the effect reading `shouldSuppressNextViewAutoSwitch`)
- Found: flexible-dates, 2026-12-26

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
