# Organizer: saved arrangements

**Code:** `frontend/components/WorkArea/Views/OrganizerView/`

Part of the [Organizer](organizer.md) area.

## Features

- [organizer-grid](../../specs/features/organizer-grid/organizer-grid.spec.md): saved arrangements, the per-device last-used one, and seeding from a project type or module.
- [telling-and-date-order](../../specs/features/telling-and-date-order/telling-and-date-order.spec.md): the stored "As written" and "Chronological order" values, when they are unavailable, and keeping arrangements this version does not recognise.

## How it works

A saved arrangement is `{ id (UUID), name, source, rows, columns }` (types in `lib/models/organizer-grid-types.ts`). A source is `{ kind: "folder", folderId, scope: "children" | "descendants" }` or `{ kind: "smart-folder", queryId }`. An axis is `"none"`, `"order"`, `"as-written"`, `{ kind: "chronological", key }`, `{ kind: "status" }`, `{ kind: "subtype" }` or `{ kind: "field", key }`. No filters are stored.

### Order values

The three order values go on Columns. The names are the Organizer's ([organizer.md](organizer.md#order-choices)).

| The writer's choice                        | Stored in `columns`                             |
| ------------------------------------------ | ----------------------------------------------- |
| "Folders first" (the "This folder" source) | `"order"`                                       |
| "As written" on any other source           | `"order"`                                       |
| "As written" on "This folder"              | `"as-written"`                                  |
| "Chronological order" by a date field      | `{ "kind": "chronological", "key": "<field>" }` |

A stored `order` is therefore read against the arrangement's source (`readColumnsChoice`), including one saved by an earlier version, and nothing is rewritten. Event Date's key is `storyDate` and Event End Date's is `storyEndDate`. No picker writes `as-written` on another source; a stored one reads as "As written".

### Config key

`config.organizerArrangements` (array, at most 50, optional). It is declared in `types.ts`, `schemas.ts` (`OrganizerArrangementListSchema`, which keeps what it does not know; see [Unrecognised arrangements](#unrecognised-arrangements)), `project.ts` (`normalizeProjectConfig` copies it only when present) and `projectsSlice.ts` (`selectActiveProjectOrganizerArrangements`). A project that never saves one never gains the key. It is written only by the arrangement operations below and by seeding at creation. See also [project-configuration.md](../features/project-configuration.md).

The stored-arrangement Zod schema accepts an order value on Rows and `none` on Columns, because the contract has one axis type, so a stored value of that kind still loads. (A project type's seed schema is stricter; see Seeding.) The write check refuses them (below), and `organizerArrangementAvailability.ts` reports a stored one as unavailable with reason `axis-not-allowed` (text "This arrangement uses a Rows or Columns choice that cannot be applied."). Nothing is rewritten.

### Availability

`getArrangementAvailability` checks, in this order, that the entry is recognised, then its source, Rows and Columns, and reports the first problem. An unavailable arrangement shows "Unavailable: " and the reason in text, cannot be applied, can still be renamed and deleted, and is stored unchanged. It becomes usable again when the cause is undone (a field changed back, the Timeline fields turned on).

For a chronological order (`getDateOrderProblem`):

| State                                   | Reason               | Text                                                                              |
| --------------------------------------- | -------------------- | --------------------------------------------------------------------------------- |
| Event Date, Timeline fields off         | `event-date-off`     | "This arrangement is ordered by Event Date, and the Timeline fields are off."     |
| Event End Date, Timeline fields off     | `event-end-date-off` | "This arrangement is ordered by Event End Date, and the Timeline fields are off." |
| The field is not in the metadata schema | `date-field-missing` | "The date field this arrangement is ordered by no longer exists."                 |
| The field is not of type `date`         | `date-field-retyped` | "The field this arrangement is ordered by is no longer a date field."             |

A deprecated date field, or one the sidebar offers for none of the current cards, leaves the arrangement available. The open grid follows the same rule by returning to its default order ([organizer.md](organizer.md#order-choices)).

### Operations

`addOrganizerArrangementCore`, `renameOrganizerArrangementCore`, `deleteOrganizerArrangementCore` (`lib/models/organizer-arrangements-core.ts`). Each validates before any lock (`validateOrganizerArrangementDraft` also serves seeding), then re-reads the list inside `withMetaLock` plus `updateProjectJson` and writes only `config.organizerArrangements`.

- Name trimmed, 1 to 100 characters, unique under trim and case-fold; at most 50 arrangements. Rows refuse the three order values; Columns refuse `none`. A new arrangement is strict: an unknown value or key is refused. The check does not compare an order value with the source, or a date order's key with the schema. The id of a new arrangement is made by the core.
- Add, rename and delete write back the stored entries themselves, not the schema's copy of them, so another entry's unknown content survives. A rename changes the name only.
- A refusal is a result with fixed text (`name-blank`, `name-too-long`, `name-duplicate`, `limit-reached`, `invalid-source`, `invalid-axis`, `invalid-id`, `not-found`, `invalid-input`). A stored list that does not parse throws and writes nothing, so it is never read as empty.
- An arrangement whose folder, smart folder or field is gone is stored as written; availability is decided on the read side only after folders, saved queries and the metadata schema have loaded (`pending` until then), and a failed check shows "Unavailable (could not be checked): ...", never "no arrangements".
- Route: `POST /api/project/organizer-arrangements`, one dispatch route, flat body `{ projectId, op: "add" | "rename" | "delete", ...fields }`. 200 `{ ok: true, id }` or a refusal result; 400 `{ error }` for a malformed envelope; locked projects are 401 or 409 through `withStorageContext`. No paired-device limit.
- Client: `lib/api/organizer-arrangements.ts` (`addOrganizerArrangement`, `renameOrganizerArrangement`, `deleteOrganizerArrangement`). Native: `store/transport/native-organizer-arrangements-backend.ts` with a `.web-stub.ts` alias; it refuses an encrypted-marked project first ("Arrangements can't be changed in an encrypted project on this device...").
- Hook: `useOrganizerArrangements.ts` holds the list, availability, the applied one and the notice texts; applying changes the source, rows and columns and leaves the filters alone. A folder arrangement pins its saved folder; picking a source in the toolbar unpins.

### Unrecognised arrangements

An arrangement with a valid id and name that holds a source or axis value this version does not know, or an unknown field at any depth, is unrecognised (`isRecognisedArrangement`). It is kept through configuration writes, listed as unavailable with "This arrangement holds a setting this version of GetWrite does not recognise.", never applied, and can be renamed and deleted. It does not stop the project being listed or opened. The reason is reported while the project's lists are still loading, and in place of the "smart folders did not load" result. It counts towards the limit of 50 and its name towards uniqueness.

Both read schemas let it through: the stored one (`lib/models/schemas.ts`) checks the id, the name, the list length and what each known kind needs, and the API response one (`lib/api/schemas.ts`) checks the outline only. Not covered, and refused as before: a list over 50, a name over 100 characters, and other malformed entries, such as an id that is not a UUID, or a `field` or `chronological` axis without a key.

### Older versions

A version built before this feature does not have the tolerance above. Code taken from `main` before the feature listed a project holding a new string value, a new axis kind or an extra arrangement field as unusable, while code taken from release 2.3.0 listed and loaded it and kept the keys through other writes ([spec-evidence.md](../../specs/features/telling-and-date-order/research/spec-evidence.md#older-versions)). Those runs used extracted code on made-up projects, not the apps; the runs in the apps (SR-16) have not been done. The release condition (SR-30): no release is cut from `main` before this feature merges, and an install built from `main` is updated before it opens a project holding a new order value.

### Per-device key

The last-used arrangement is kept per device in `localStorage` under `getwrite-organizer-arrangement:<projectDirId>`, value the arrangement id, absent meaning the default (`lib/organizer-arrangement-preference.ts`: `readLastOrganizerArrangementId`, `writeLastOrganizerArrangementId`, `clearLastOrganizerArrangementId`). A malformed value reads as absent; a read never writes; a storage failure never throws. A read failure and "nothing stored" are both `null`. It is applied when the Organizer opens; a missing, unavailable or unreadable one falls back to the default with a message and rewrites nothing. Applying **Default** removes the key. Not in `project.json`. Source, Rows and Columns picks that were not saved as an arrangement are not stored anywhere: after a reload they reset to the default arrangement (FR-16). Only the id of an applied saved arrangement is remembered.

### Seeding at project creation

- A project type may carry `arrangements`, a list of at most 50 `{ name, source: { kind: "folder", folderName, scope }, rows, columns }` (`ProjectTypeSchema` is `.strict()`; `PROJECT_TYPE_SECTION_LABELS.arrangements`). Names are unique under trim and case-fold. No `id` and no smart-folder source. Rows accept `none`, `status`, `subtype`, field; Columns accept `order`, `status`, `subtype`, field. Rows `order` and Columns `none` are refused when the type is validated, the same rule as the arrangements core, so the Project Type Manager's validation shows it and a seed is never skipped at creation for that reason. A malformed list is refused with "Arrangements must each have a name, a folder source, rows (none or a field) and columns (order or a field), with no repeated names." `as-written` and a chronological order are not accepted from a seed: the type's seed schema refuses them, and `project-creator.ts` leaves out, as `invalid`, a module seed that holds one. See [project-types.md](../features/project-types.md).
- A module may carry `arrangements?: readonly ModuleArrangementSeed[]` on `ModuleManifestEntry` (`lib/models/modules/registry.ts`), plain data with no slot kind; `createModuleRegistry(...).arrangements(config)` returns the seeds of enabled modules. No shipped module sets it; only a test fixture does. See [modules.md](../features/modules.md).
- `createProjectFromType` (`project-creator.ts`) seeds after the folders exist, in a second `project.json` write: the type's seeds, then the enabled modules'. A `folderName` resolves by `slugify` equality with the created folders (first match, top level before subfolders). Each seed goes through `validateOrganizerArrangementDraft`. A seed is left out for `folder-not-found`, `invalid`, `duplicate-name` (earlier wins, so the type beats a module) or `limit-reached`. With none resolved there is no second write and no key.
- Left-out seeds are returned as `skippedArrangements` by `createProjectFromType` and logged with `console.warn`. `createProjectCore` and `createProjectCoreNative` do not pass them on, so a writer is not told. No built-in type seeds arrangements. Seeding runs only at creation; a later change to a type never reaches an existing project.
- `project-type.schema.json` is unchanged: nothing in the repository validates against it ([task-1.md](../../specs/features/organizer-grid/research/experiments/task-1.md), item (i)).

### Known limits

- A seed left out at creation is reported only on the console.
- The Project Type Manager has no section for `arrangements`. A test (`tests/unit/project-type-draft-service-hook.test.tsx`) loads a saved type carrying it, edits other fields and saves: the sent and the kept definition still hold `arrangements` (the draft edits spread the whole definition). That is a jsdom test of the draft service, not of the whole page.
