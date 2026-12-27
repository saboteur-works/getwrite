# Organizer: saved arrangements

**Code:** `frontend/components/WorkArea/Views/OrganizerView/`

Part of the [Organizer](organizer.md) area.

## Features

- [organizer-grid](../../specs/features/organizer-grid/organizer-grid.spec.md): saved arrangements, the per-device last-used one, and seeding from a project type or module.

## How it works

A saved arrangement is `{ id (UUID), name, source, rows, columns }` (types in `lib/models/organizer-grid-types.ts`). A source is `{ kind: "folder", folderId, scope: "children" | "descendants" }` or `{ kind: "smart-folder", queryId }`. An axis is `"none"`, `"order"`, `{ kind: "status" }`, `{ kind: "subtype" }` or `{ kind: "field", key }`. No filters are stored.

### Config key

`config.organizerArrangements` (array, at most 50, optional). It is declared in `types.ts`, `schemas.ts` (`OrganizerArrangementListSchema`, every object strict), `project.ts` (`normalizeProjectConfig` copies it only when present) and `projectsSlice.ts` (`selectActiveProjectOrganizerArrangements`). A project that never saves one never gains the key. It is written only by the arrangement operations below and by seeding at creation. See also [project-configuration.md](../features/project-configuration.md).

The stored-arrangement Zod schema accepts `order` on Rows and `none` on Columns, because the contract has one axis type, so a stored value of that kind still loads. (A project type's seed schema is stricter and refuses both; see Seeding.) The write check refuses them (below), and `organizerArrangementAvailability.ts` reports a stored one as unavailable with reason `axis-not-allowed` (text "This arrangement uses a Rows or Columns choice that cannot be applied."). Nothing is rewritten.

### Operations

`addOrganizerArrangementCore`, `renameOrganizerArrangementCore`, `deleteOrganizerArrangementCore` (`lib/models/organizer-arrangements-core.ts`). Each validates before any lock (`validateOrganizerArrangementDraft` also serves seeding), then re-reads the list inside `withMetaLock` plus `updateProjectJson` and writes only `config.organizerArrangements`.

- Name trimmed, 1 to 100 characters, unique under trim and case-fold; at most 50 arrangements. Rows refuse `order`; Columns refuse `none`. Objects are strict, so an unknown key is refused. The id of a new arrangement is made by the core.
- A refusal is a result with fixed text (`name-blank`, `name-too-long`, `name-duplicate`, `limit-reached`, `invalid-source`, `invalid-axis`, `invalid-id`, `not-found`, `invalid-input`). A stored list that does not parse throws and writes nothing, so it is never read as empty.
- An arrangement whose folder, smart folder or field is gone is stored as written; availability is decided on the read side only after folders, saved queries and the metadata schema have loaded (`pending` until then), and a failed check shows "Unavailable (could not be checked): ...", never "no arrangements".
- Route: `POST /api/project/organizer-arrangements`, one dispatch route, flat body `{ projectId, op: "add" | "rename" | "delete", ...fields }`. 200 `{ ok: true, id }` or a refusal result; 400 `{ error }` for a malformed envelope; locked projects are 401 or 409 through `withStorageContext`. No paired-device limit.
- Client: `lib/api/organizer-arrangements.ts` (`addOrganizerArrangement`, `renameOrganizerArrangement`, `deleteOrganizerArrangement`). Native: `store/transport/native-organizer-arrangements-backend.ts` with a `.web-stub.ts` alias; it refuses an encrypted-marked project first ("Arrangements can't be changed in an encrypted project on this device...").
- Hook: `useOrganizerArrangements.ts` holds the list, availability, the applied one and the notice texts; applying changes the source, rows and columns and leaves the filters alone. A folder arrangement pins its saved folder; picking a source in the toolbar unpins.

### Per-device key

The last-used arrangement is kept per device in `localStorage` under `getwrite-organizer-arrangement:<projectDirId>`, value the arrangement id, absent meaning the default (`lib/organizer-arrangement-preference.ts`: `readLastOrganizerArrangementId`, `writeLastOrganizerArrangementId`, `clearLastOrganizerArrangementId`). A malformed value reads as absent; a read never writes; a storage failure never throws. A read failure and "nothing stored" are both `null`. It is applied when the Organizer opens; a missing, unavailable or unreadable one falls back to the default with a message and rewrites nothing. Applying **Default** removes the key. Not in `project.json`. Source, Rows and Columns picks that were not saved as an arrangement are not stored anywhere: after a reload they reset to the default arrangement (FR-16). Only the id of an applied saved arrangement is remembered.

### Seeding at project creation

- A project type may carry `arrangements`, a list of at most 50 `{ name, source: { kind: "folder", folderName, scope }, rows, columns }` (`ProjectTypeSchema` is `.strict()`; `PROJECT_TYPE_SECTION_LABELS.arrangements`). Names are unique under trim and case-fold. No `id` and no smart-folder source. Rows accept `none`, `status`, `subtype`, field; Columns accept `order`, `status`, `subtype`, field. Rows `order` and Columns `none` are refused when the type is validated, the same rule as the arrangements core, so the Project Type Manager's validation shows it and a seed is never skipped at creation for that reason. A malformed list is refused with "Arrangements must each have a name, a folder source, rows (none or a field) and columns (order or a field), with no repeated names." See [project-types.md](../features/project-types.md).
- A module may carry `arrangements?: readonly ModuleArrangementSeed[]` on `ModuleManifestEntry` (`lib/models/modules/registry.ts`), plain data with no slot kind; `createModuleRegistry(...).arrangements(config)` returns the seeds of enabled modules. No shipped module sets it; only a test fixture does. See [modules.md](../features/modules.md).
- `createProjectFromType` (`project-creator.ts`) seeds after the folders exist, in a second `project.json` write: the type's seeds, then the enabled modules'. A `folderName` resolves by `slugify` equality with the created folders (first match, top level before subfolders). Each seed goes through `validateOrganizerArrangementDraft`. A seed is left out for `folder-not-found`, `invalid`, `duplicate-name` (earlier wins, so the type beats a module) or `limit-reached`. With none resolved there is no second write and no key.
- Left-out seeds are returned as `skippedArrangements` by `createProjectFromType` and logged with `console.warn`. `createProjectCore` and `createProjectCoreNative` do not pass them on, so a writer is not told. No built-in type seeds arrangements. Seeding runs only at creation; a later change to a type never reaches an existing project.
- `project-type.schema.json` is unchanged: nothing in the repository validates against it ([task-1.md](../../specs/features/organizer-grid/research/experiments/task-1.md), item (i)).

### Known limits

- A seed left out at creation is reported only on the console.
- The Project Type Manager has no section for `arrangements`. A test (`tests/unit/project-type-draft-service-hook.test.tsx`) loads a saved type carrying it, edits other fields and saves: the sent and the kept definition still hold `arrangements` (the draft edits spread the whole definition). That is a jsdom test of the draft service, not of the whole page.
