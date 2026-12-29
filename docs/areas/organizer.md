# Organizer

**Code:** `frontend/components/WorkArea/Views/OrganizerView/`

The writer's page is [organizer.md](../user/handbook/views/organizer.md).

## Features

- [organizer-card-filtering](../../specs/features/organizer-card-filtering/organizer-card-filtering.spec.md): filters by status, word count and reference field, in a collapsible area.
- [organizer-card-icons-and-open](../../specs/features/organizer-card-icons-and-open/organizer-card-icons-and-open.spec.md): the type icon, selecting a card by its title, the selected card's highlight, and a browsed folder of the view's own.
- [organizer-card-drag-reorder](../../specs/features/organizer-card-drag-reorder/organizer-card-drag-reorder.spec.md): reordering cards by pointer and keyboard.
- [explicit-document-status](../../specs/features/explicit-document-status.md): a card with no stored status shows none and matches only the "no status" filter.
- [organizer-grid](../../specs/features/organizer-grid/organizer-grid.spec.md): rows and columns by field, drag to set a field, phone lists, saved arrangements and the card cap.
- [flexible-dates](../../specs/features/flexible-dates/flexible-dates.spec.md): a date field in a card body shows in its display form.
- [telling-and-date-order](../../specs/features/telling-and-date-order/telling-and-date-order.spec.md): the "Folders first", "As written" and "Chronological order" choices of Columns, the "No date" column, the folder group and their drag rules. The same feature's Timeline parts are in [work-area.md](work-area.md).

## How it works

### Cards, selection and the browsed folder

`OrganizerCard.tsx` shows an icon for the resource's type, from the tree's set (`ResourceTreeIcons.tsx`). **Open** selects the resource and lets `AppShell.tsx` switch the view to suit it. The title also selects it, but first sets the one-shot flag `suppressNextViewAutoSwitch` in `resourcesSlice.ts`, so the Organizer stays open. A title click on the card already selected does nothing: with no change of selection, nothing would use up the flag, and it would stop the next switch (D-53; [task-5.md](../../specs/features/telling-and-date-order/research/experiments/task-5.md)). The selected card is marked by inline style as well as by class, because the class alone loses to the card's own utility styles.

`OrganizerView.tsx` keeps the folder it is browsing in its own state (`browsingFolderId`). That follows the global selection only when the selection is a folder, so selecting a document leaves the cards in place.

### Filters

`organizerFilters.ts` holds the filter state and the predicates, with no React or Redux. A card must match every active filter. Filter values reset when the browsed folder changes; whether **Filters** and **Advanced filters** are open does not. Filtering uses data already loaded and makes no request.

### Two layouts

The grid is a layout of the Organizer, not a new view: `ViewName` and the view switcher are unchanged. `OrganizerView.tsx` is the host. It renders today's wrapping, sortable list as the default arrangement (Rows `none`, Columns `order`, source = direct children of the browsed folder, which reads "Folders first") and `OrganizerGridView.tsx` for every other combination. The default branch is unchanged for an existing project.

Source, Rows and Columns picks are local state in `useOrganizerPicks.ts`. Filters (`organizerFilters.ts`), the card body setting (`config.organizerCardBody`) and **Hide bodies** apply to both branches.

A card body set to a date field shows an understood value in its display form (`12 March 1847`) and any other value as stored (`components/WorkArea/Views/OrganizerView/cardBody.ts`, which takes the project's metadata schema to know which fields are dates; see [metadata.md](../features/data/metadata.md#date-values)).

### Order choices

Columns offers these orders before the fields (`orderChoices` in `OrganizerGridToolbar.tsx`). Each makes no column per value. The name is also the heading of the column in the grid (`getOrderName`).

- **Folders first**: the "This folder" source only, and its default. Folder cards, then document cards, each by position. Stored as `order`.
- **As written**: every source. On "This folder", folder and document cards are interleaved by position, the folder first on a tie (`listChildrenSource`); stored as `as-written`. On "This folder and subfolders" and on a smart folder it lists documents in the tree's order, is the default, and is stored as `order`.
- **Chronological order by _field_**: one entry per date field the metadata sidebar offers for the source's cards, so the field in use is named on screen. `getDateOrderFields` (`organizerAxisFields.ts`) asks the sidebar's own rules (`components/Sidebar/sidebarFields.ts`) about the document cards, or, when there are none, about one document with no subtype in the browsed folder; on "This folder" a date field offered only on a folder card is listed too. Event Date and Event End Date are listed only while `features.timeline` is on; `features.timelineView` plays no part. Stored as `{ "kind": "chronological", "key" }`.

`useOrganizerPicks.ts` holds Columns as the writer's choice, or nothing. Nothing chosen is the source's default. On a source change a chosen order is kept where the new source offers it: "Folders first" is dropped on leaving "This folder", and a date order is checked once the new source's cards and folder subtypes are read (it is kept if the folder details cannot be read). A dropped choice does not come back on a later change. Browsing to another folder keeps the choice. Applying or saving an arrangement makes its order a chosen one; applying **Default** clears the choice.

When the field of the chosen date order is deleted or changed to another type, or it is Event Date or Event End Date and the Timeline fields are turned off, the choice is dropped with no message (`getDateOrderProblem`). Source and Rows stay, and the order returns to the source's default. Undoing the change does not restore the date order. A saved arrangement in that state is covered in [organizer-arrangements.md](organizer-arrangements.md).

Choosing an order writes nothing to any document, folder or date.

### Chronological order

The order is `orderByTelling` (`lib/models/telling-order.ts`), which the Timeline's comparison also uses: by where the date's period starts, the broader precision first on an equal start, then As written. It is applied to the cards the source lists, so ties between documents follow position on "This folder" and tree order on the other sources.

The grid has up to three columns, each with a text heading:

- "Chronological order by _field_": the dated cards.
- "No date": documents with no value in the field, or one that is not understood. Always a column of the grid, also when empty.
- "Folders": folder cards, in the source's order. Present only when a shown card is a folder. Folder dates do not order them.

With Rows set to a field, a card stays in its row or rows, and each cell is ordered by date. A card whose value is not understood shows "_stored text_, not understood" whatever the card body setting, shown or hidden, and may be taller than the others. Filters apply as elsewhere, and a source that is still loading or has failed shows its message, not an empty "No date" column.

On a phone there are no date columns. Each group lists its cards dated first, by date, then undated, then folders. An undated card says "No date", a folder card says "Folder", and a value that is not understood shows with its mark. A list with no undated card says nothing about "No date".

### Pure modules (no React, Redux or `@dnd-kit`)

All under `frontend/components/WorkArea/Views/OrganizerView/`:

| File                                  | Holds                                                                                                                                                                                                                                                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organizerSource.ts`                  | Source resolution. `listChildrenSource` (folders by `parentId ?? folderId`, then resources, each by `orderIndex`; for "As written" the two are interleaved), `listDescendantsSource` (documents only, depth-first tree order), `resolveSmartFolderSource` (matching ids in tree order), `resolveOrganizerSource`. |
| `organizerAxisFields.ts`              | `getAxisChoices` (the None, Status, Subtype and field entries), the order choices (`readColumnsChoice`, `columnsAxisFor`, `getOrderName`, `getDateOrderFields`) and `buildAxisValueList` (the lines of one field axis).                                                                                           |
| `organizerGridModel.ts`               | `buildOrganizerGridModel` places cards in cells and builds the columns of a chronological order; `buildOrganizerPhoneGroups` derives the phone groups.                                                                                                                                                            |
| `organizerDropModel.ts`               | `planOrganizerDrop`: a drag between cells becomes one field-write payload, a no-op or a refusal with fixed text.                                                                                                                                                                                                  |
| `organizerOrderDrop.ts`               | `resolveOrderDrop`: a drop in "Folders first" or "As written", mapped onto the full unfiltered sibling order.                                                                                                                                                                                                     |
| `organizerArrangementAvailability.ts` | Whether a saved arrangement can be applied, and why not; also whether a date order can still apply to an open grid.                                                                                                                                                                                               |
| `organizerGridCap.ts`                 | `ORGANIZER_GRID_CARD_CAP` and `applyCardCap`.                                                                                                                                                                                                                                                                     |

Axis rules (`organizerAxisFields.ts`): a field is offered when its type is select, multiselect, resource-ref or multi-resource-ref, it is not deprecated, and some document card's subtype shows it (`isFieldVisibleForSubtype`) or, in the children source only, some folder card is offered it (`getFieldsOfferedOnFolder`). `status` and `notes` are never field axes: Status and Subtype have their own entries. Rows lists None, Status, Subtype, then fields in schema order; Columns lists the orders (see [Order choices](#order-choices)), then Status, Subtype and the fields. The field chosen on the other picker is left out. Values are the field's `options`, `config.statuses`, `config.subtypes`, or for a reference field the ids present among the unfiltered cards in first-appearance order. Each field axis ends with "Other values" then "None". "Other values" holds stored values not in the list (never a drop target, never rewritten) and is shown only when at least one shown card has such a value: `buildAxisValueList` still returns an Other entry, but `buildOrganizerGridModel` adds the line only when a shown card lands in it (the entry supplies the label). "None" is always shown and a drop on it clears the field. Rows `none` is one line "All"; "Folders first" and "As written" are one column headed by their name; a chronological order has the columns described [above](#chronological-order).

Placement (`organizerGridModel.ts`): a card with several values is placed in every matching cell. Appearances are numbered in the grid's reading order (row by row, then column by column), and every placement carries `alsoInOtherCells` (the number of other cells holding the card). `OrganizerGrid.tsx` marks only the appearances after the first, with "also in N other cells"; the first appearance is unmarked (SR-5). The card is counted once. Within a cell, cards are in the source's order, or by date in a chronological order. The phone groups still mark every group of a card that is in several ("Same document, also in N other groups").

### State shared by both branches

- `useOrganizerSourceData.ts`: resolves the source, reads the folder sidecars (`describeSourceProblem` gives the "folder no longer exists", "smart folder no longer exists", loading and failed texts). A failed source is shown as failed with **Retry**, never as an empty grid, and nothing falls back to another source.
- `useOrganizerSmartFolderCards.ts`: evaluates a smart folder into the hook's own state through the query transport, so it changes no `querySlice` state, the shell's active smart folder or the Data view. A result is current only for the evaluation that was started for the current selection: each change of the query id (including away from a smart folder and back to the same one) starts a new activation, and a result from an earlier activation or request is never shown. The grid shows "Loading the smart folder…" until the current evaluation answers.
- `useOrganizerShownCardData.ts`: excerpts for the shown text cards only. It calls `fetchResourceExcerptsOrThrow` (`lib/api/resource-excerpts.ts`, `fetchOrThrow` on both transports), so an HTTP failure is `failed` and not an empty excerpt map. That function requests at most `EXCERPT_BATCH_SIZE` (1000, the route's `MAX_RESOURCE_IDS`) ids at a time and merges the answers, on the HTTP and the native path alike; if any batch fails the whole read fails, so a partial map is never shown as complete. Nothing is requested when the layout renders no excerpt: at phone width (the grouped lists show no body) or when the card body is not set to a text excerpt. `OrganizerExcerptsFailedNotice` shows "Card excerpts could not be loaded: ...".
- `OrganizerStateMessage.tsx`: source-problem, empty and "No cards match the current filters." texts, shared by both branches.
- `cardBody.ts`: `resolveCardTitle` is shared by both branches.

### The grid branch

- `OrganizerGridView.tsx`: builds the grid model, mounts the drag and drop hooks (only while a non-default arrangement is shown), the phone groups, the drop status line (`role="status"`) with **Retry**, the excerpts for shown cards and the "N not shown" line.
- `OrganizerGrid.tsx`: ARIA grid (`role="grid"`, row and column headers, `gridcell`), roving tabindex, Arrow keys, Home and End. `OrganizerGridCell.tsx`: a droppable cell with a text name (row, column, count); Enter on the cell opens its first card; an empty cell reads "No documents".
- `OrganizerPhoneGroups.tsx`: below 768px (`useViewportTier() === "phone"`) the grid is replaced by grouped lists, a separate DOM with no `role="grid"` and no drag. Each card names its column values ("Column: ...") and a card in several groups reads "Same document, also in N other groups". Rows `none` is one plain list. Tablets keep the grid. Phone cards show no body text.
- `useOrganizerGridDrag.ts`: pointer sensor (8 px) and keyboard sensor with a custom coordinate getter (first recorded in [task-3.md](../../specs/features/organizer-grid/research/experiments/task-3.md)), announcements, drop routing. Over cells, one arrow press moves to the adjacent cell in that direction (the row above or below for Up and Down, the column left or right for Left and Right), empty cells included, and nothing happens at the edge; the current cell is the one holding the dragged card's centre, so cells of different heights and a card smaller than its cell do not make the first press land on the card's own cell ([task-fixes-measurement.md](../../specs/features/organizer-grid/research/experiments/task-fixes-measurement.md), fix 3). In "Folders first" and "As written" the targets are cards and the nearest card in the arrow's direction is chosen; in every other arrangement, chronological orders included, the targets are cells. An announcement names a cell by its row, and by its column only where Columns is a field. Keys on the handle: Space or Enter lifts, arrows move, Space, Enter or Tab drops, Escape cancels. It writes nothing; it hands a payload to `onFieldDrop`, a new order to `onOrderDrop` or a text to `onRefuse`.
- `useOrganizerFieldDrop.ts`: runs a field write. The card stays in its old cell until the write succeeds; a failure shows the text and a toast, keeps the card in place and offers `retry`. A gone resource calls `onGone`. A resource write patches Redux `userMetadata` and subtype only; a folder card is written through `updateFolderMetadata`.
- `useOrganizerSmartDropFollowUp.ts`: after a saved drop in a smart-folder source, re-evaluation runs; a card that no longer matches leaves with a toast "<name> left the smart folder because it no longer matches.", and focus moves to the handle once the new ids arrive.
- `OrganizerGridToolbar.tsx` (Source, Rows, Columns selects), `OrganizerToolbarArea.tsx` (the toolbar plus the arrangement controls and their message), `OrganizerArrangementControls.tsx` (**Arrangements** list: apply, **Save current…**, **Rename**, **Delete** with a confirmation, availability text, "Applied: <name or Default>", "As applied" or "Changed since applied").

#### Order drops

In "Folders first" and "As written", with Rows a field, each row band is one sequence. A drop reorders inside one folder through the tree's reorder (`useOrganizerCardReorder`, `persistReorder`); it never sets the row field and never re-parents. Refused with fixed text: a drop in another row ("Use a field drag to change a card's row. A drop in _order name_ only reorders within a row."), among another folder's cards (done in the tree), in the descendants source, in a smart-folder source, and while a filter is on ("Clear filters to reorder cards").

In both orders only the dragged card moves among all the folder's children, taken in the tree's order: after the card it is dropped on when that card is shown later, before it when shown earlier. Every other child keeps its order, those in other rows and those not shown included. All the folder's children are then numbered from 0. The default list follows the same rule.

"Folders first" shows folders ahead of documents whatever their places in the tree, so the shown order limits where a card can go:

- A card dropped across the folder and document boundary ends at the edge of its own group: a document becomes the first document, a folder the last folder.
- If the place next to the drop target would not give that shown order, the card goes next to its neighbour in its own group instead.
- A drop that leaves the shown order as it was, such as the first document onto a folder, writes nothing.

#### Drops in chronological order

Dates decide the order, so no drop changes a position. A drop that stays in its row writes nothing and shows "A chronological order comes from dates, so a drop within a row changes nothing." in the grid's status line. That covers a drop in another column of the row, the card's own cell and, with Rows "None", every drop. A drop in another row writes the row field only, as a field drop does, whichever column it lands in, "No date" included. Field drop refusals apply: a folder card cannot be given a status.

#### Field drops

`planOrganizerDrop` writes one change per axis the drop moved. A multiselect or multi-reference drop moves only the dragged-from value and keeps the rest, in the field's list order; a drop on None removes only that value and clears the key when none remain; a drag out of Other values keeps only values on the list. A drop on the cell the card holds is a no-op. Refused: a field out of the document's subtype scope, a value not on the list or not a drop target (Other values), a locked field, a reference selection past `maxSelections`.

### Field-write operation

`setOrganizerFieldsCore(projectId, { resourceId, changes })` (`lib/models/organizer-field-write-core.ts`). A change is `{ target, op: "set", value }` or `{ target, op: "clear" }`; a target is `status`, `subtype` or `field` with a key. One input carries 1 to 10 changes with distinct targets.

- Validation runs before any lock, against `config.statuses`, `config.subtypes` and the stored metadata schema (the built-in schema when none is stored). A refusal is a result `{ ok: false, reason, message }` with fixed text that echoes no client input.
- One `mutateSidecar` write applies every change, merged over the sidecar read inside the lock. Only the named keys change; `orderIndex`, `folderId`, `entityKind`, `aliases`, `wordCountGoal` and other `userMetadata` keys are kept. When the result equals what is stored, nothing is written.
- Status clear removes `userMetadata.status`. A subtype is stored in the project list's spelling.
- A missing sidecar throws `ResourceGoneError`. Locked-access errors propagate.
- Route: `PUT /api/project/organizer-field`, body `{ projectId, input }`, in `withStorageContext`. 200 with the core's result (a refusal is 200), 400 for a malformed envelope or project id, 404 `{ error, code: "resource-gone" }`. No `checkLimit`: none of the five paired-device limits guards a field edit.
- Client: `lib/api/organizer-field-write.ts` `setOrganizerFields` returns `done`, `refused`, `gone` or `failed`. Native: `store/transport/native-organizer-field-write-backend.ts` with a `.web-stub.ts` alias in `next.config.mjs`; it refuses an encrypted-marked project before the core runs ("Fields can't be changed in an encrypted project on this device...", `encrypted-project-refusal.ts`).

#### Folder `clearFieldKeys`

A folder card's field is written by `updateFolderMetadata`. Its metadata payload accepts an optional `clearFieldKeys` list beside `notes`, `fieldValues` and `resourceSubtype` (`folder-metadata-core.ts`, `FOLDER_METADATA_CLEAR_KEY`). It removes those keys from `fieldValues`. It is a list of at most 50 distinct, non-blank, non-reserved strings, and may not name a key that `fieldValues` sets in the same write; a violation is the core's `InvalidFolderMetadataError`, with text that carries no input. The route passes it through unchanged.

#### Page save after a drop

A drop patches Redux `userMetadata`. The page's `updateResource` (`app/(app)/page.tsx`, `applyUpdate`) builds the whole resource from its own copy, so for the selected resource it now hands the updater a copy whose `userMetadata` is Redux's. Without this, a sidebar edit after a drop sent the older local values (measured in `tests/page-stale-sidecar-save.test.tsx`; see [task-fixes-post-integration.md](../../specs/features/organizer-grid/research/experiments/task-fixes-post-integration.md), fix 5). A resource that is not the selected one still uses the page's copy.

### Saved arrangements

Saving, applying, remembering and seeding arrangements is in [organizer-arrangements.md](organizer-arrangements.md).

### Card cap

`ORGANIZER_GRID_CARD_CAP` in `organizerGridCap.ts` is 500, set by the owner on 2026-11-12 from the two desktop measurements ([task-42-measurement-desktop.md](../../specs/features/organizer-grid/research/experiments/task-42-measurement-desktop.md), [task-42-measurement-desktop-2.md](../../specs/features/organizer-grid/research/experiments/task-42-measurement-desktop-2.md); summarised in [task-42.md](../../specs/features/organizer-grid/research/experiments/task-42.md)); at 500 cards the measured desktop medians were about 0.3 to 0.7 s for render, key press and drag on `next dev`. No separate Android figure was set (the Pixel was not timed). `buildOrganizerGridModel` shows at most that many cards (counted as cards, not appearances), taking them in the source's order, and a chronological order arranges by date only the cards so kept. The line reads "N not shown. Narrow the source or the filters to reach them." Excerpts are requested for shown cards only. `OrganizerView` takes an optional `cardCap` prop that overrides the constant.

### Tests and stories

Unit and component tests sit beside the other Organizer tests in `frontend/tests/` (`organizerGridModel`, `organizerDropModel`, `organizerAxisFields`, `organizerOrderDrop`, `organizerSource`, `organizerGrid*`, `useOrganizer*`, `unit/organizer-*`, `unit/project-type-arrangements-creation`). The a11y and keyboard tests are `tests/a11y/organizerGrid.a11y.test.tsx`, `tests/a11y/organizerArrangementControls.a11y.test.tsx` and `tests/organizerGridKeyboard.test.tsx`, which keeps one `it.fails` case for focus after a drop in its stand-in harness. Stories: `stories/WorkArea/OrganizerGrid.stories.tsx`. The order choices and drags also have cases in `organizerView`, `organizerGridModel`, `organizerDropModel`, `organizerPhoneGroups` and `organizerGridKeyboard` tests. E2E: `e2e/organizer-view.e2e.spec.ts` and, at phone width, `e2e/organizer-grid-phone.e2e.spec.ts`. The fixture generator for large projects is `scripts/organizer-grid-fixture/` (see its README).

### Known limits

- The grid hooks mount only while a non-default arrangement is shown, and the default list and the grid each call `useOrganizerShownCardData` and `useOrganizerCardReorder`, so excerpts are fetched again on a switch of branch. No user-visible effect was measured.
- Phone lists have no drag and show no card bodies.
- In a chronological order a drag is announced by row only ("over the list" with Rows "None"), and a drop in another row that changes no stored value, such as a multi-value card onto a row it already holds, gives no reason. Both are read from the code; no screen reader has been used.
- Out of scope by spec (SR-21): derived entity rows, creating a document from an empty cell, date axes, text, number, date or boolean axes (a date field can order cards, but gives no row or column per value), per-cell order, a "Move to..." menu, cross-folder moves, saved filters in an arrangement.
