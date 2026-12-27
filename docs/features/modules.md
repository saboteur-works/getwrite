# Modules and the contribution seam (developer)

Feature 103, first cut. Spec: [specs/features/sources-module-seam.md](../../specs/features/sources-module-seam.md) (FR-1 to FR-14). Measurements: [experiments.md](../../specs/features/sources-module-seam/experiments.md). The modules built on it are Sources ([sources.md](sources.md)), from Feature 108 Claims ([claims.md](claims.md)), from Feature 110 Narratives (id `folklore`, below), and from Feature 116 Citations (id `citations`, below).

A module is a first-party unit that adds interface or background work to the app and can be switched on or off per project. The registry is the single place a module declares what it adds. It is internal: modules are plain objects declared in this repository, collected at build time. It is not a plugin system.

## Rules

- Build time only. Nothing loads module code at runtime, and the project store and user data are never read for module code. `tests/unit/module-registry.test.ts` scans the registry files for a dynamic `import()`, a `require` and a store read.
- First-party only. There is no third-party module path and no permission model for modules.
- No React, JSX or JSON is reachable from `frontend/src/lib/core.ts`, because `core.ts` re-exports `./models` and is consumed by the CLI and the Electron import workers (`electron/tsconfig.worker.json` has no JSX and no JSON modules). So the registry is split in two: the model side imports no React, and the UI side imports React and must not be imported from `lib/models`, `core.ts`, the CLI or the workers. `tests/unit/core-import-graph.test.ts` pins this. See [ADR-016](../architecture/ADRs/adr-016-cli-extraction-and-deferred-core-package.md) for why `core.ts` is the boundary.

## Model registry

- `frontend/src/lib/models/modules/manifest.ts`: `MODULE_MANIFEST`, the modules this build ships. Four entries: `{ id: "sources", view: { id: "sources", label: "Sources" }, indexSteps: [] }`, `{ id: "claims", view: { id: "claims", label: "Claims" }, defaultEnabled: false, indexSteps: [] }` (Feature 108) and the Narratives entry (Feature 110): id `folklore`, view `{ id: "folklore", label: "Narratives" }` (`FOLKLORE_MODULE_ID` and `FOLKLORE_VIEW_LABEL` in `folklore-types.ts`), `defaultEnabled: false`, `indexSteps: []`; and the Citations entry (Feature 116): id `citations` (`CITATIONS_MODULE_ID` in `citations-types.ts`), no `view`, `label: "Citations"` (`CITATIONS_MODULE_LABEL`), `defaultEnabled: false`, `indexSteps: []`.
- `frontend/src/lib/models/modules/registry.ts`: `createModuleRegistry(modules)` (a duplicate id throws), `ModuleManifestEntry` (`id`, optional `view`, optional `label`, `indexSteps`, optional `defaultEnabled`), `ModuleIndexStep` (`{ id, run(projectRoot) }`), `isModuleEnabled(config, id, manifest?)`, and the registry's `views()`, `enabledViews(config)` and `indexSteps(config)`.
- The model-side entry has no field for resource types, Trash kinds, importers, permissions or project-type keys.

## UI registry

`frontend/components/Modules/uiRegistry.ts` (`UI_MODULE_VIEWS`, `uiModuleRegistry`, `createUiModuleRegistry`). Each `UiModuleEntry` has an `id` matching the manifest, a `view` slot and optional slots. The slot kinds as built (`UI_SLOT_KINDS`):

| Slot kind            | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Consumer                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `view`               | A project-scope Work Area tab: `id`, `label`, `render(context)`, optional `icon`, optional `alwaysEnabled`                                                                                                                                                                                                                                                                                                                                                                                | `ViewSwitcher` and `AppShell.tsx`, through `useModuleViews` / `useEnabledModuleViews` |
| `attachmentsSection` | The attachments panel for one Source (`render({ resource })`)                                                                                                                                                                                                                                                                                                                                                                                                                             | The Sources view, as a prop (the view does not import the registry)                   |
| `citationControl`    | The editor controls for the selected passage (`render({ editor, resourceId, onStored })`). The Sources module's slot renders **Cite selection** and **Mark as excerpt** (`MarkExcerptControl` shows only for a Source); the claims module's slot renders **Mark as claim** (`MarkClaimControl`, text resources only, works with Sources off). Both controls are wrapped in `ControlDisclosure.tsx` by `uiRegistry.ts` and start collapsed as buttons; `MarkExcerptControl` is not wrapped | The editor, through `CitationControlSlot.tsx`, rendered only while the module is on   |

Other pieces: `useModuleEnabled(moduleId)` reads the active project's flag; `ModulesContext.tsx` lets stories and tests override it.

A view tab for a module that is off is absent, not disabled (the slot feeds neither `disabledViews` nor `disabledReasons`). When the module is switched off with its view open, the shell falls back to a view enabled for the current selection, using its view-reset logic, and to the Data view when nothing is selected. `"sources"`, `"claims"` and `"folklore"` are members of the closed `ViewName` union (`lib/models/types.ts`), each pinned equal to the manifest's view id by a test. `AppShell.tsx` names `trash`, `sources` and `claims` in two conditions that render a module view, so a new module view id is added there too.

### Trash

The Trash tab is registered as a view slot with `alwaysEnabled: true` (id `trash`, `TrashView`): it is on whatever `config.modules` says, and `config.modules.trash` is not a switch the settings screen offers. It is the one existing view converted, as the generality check of the seam (FR-10). The other existing views (edit, organizer, data, diff, timeline, entityRoster, entityGraph) are unchanged and not in the registry.

## `config.modules`

- `ProjectConfig.modules?: Record<string, boolean>` (`types.ts`; `z.record(z.string(), z.boolean()).optional()` in `ProjectConfigSchema`). `config.features` is unchanged.
- An id this build does not know is kept on write, so a flag written by a newer build survives.
- An explicit entry wins: `true` is on and `false` is off. With no entry, the module's default applies (Feature 108). The default is its manifest entry's `defaultEnabled`: `false` makes the module off until the writer turns it on, and an entry that omits the field is on. Today `claims`, `folklore` and `citations` set `defaultEnabled: false`, so all three are switchable and off by default. Sources, and an id this build does not know, are on when absent, as before; a flag written by a newer build for an unknown id still survives. This replaces "an absent entry means on" for the claims module only.
- One lookup, `moduleDefaultEnabled` in `registry.ts`, is used by `isModuleEnabled`, and every reader reaches the decision through `isModuleEnabled`: the registry's `enabledViews` and `indexSteps`, `useModuleEnabled`, `useModuleViews`, the Project Settings > Modules screen and the annotations panel's `useModuleSwitch`. `registry.ts` imports `MODULE_MANIFEST` as a value and `manifest.ts` imports the registry types only, so there is no runtime cycle (`core-import-graph.test.ts`).
- Nothing writes a `claims`, `folklore` or `citations` entry automatically. A project type may declare entries that are written once at creation (see [project-types.md](project-types.md)). The Modules screen shows only on or off, not whether off is the default or the writer's choice.
- Switching a module off keeps its data and stops its background indexing. It does not delete anything.

## Switch write path

- Core `frontend/src/lib/models/module-config-core.ts`: `setModuleEnabledCore({ projectId, moduleId, enabled })`. Validates before any lock (module id format `^[a-z][a-z0-9-]{0,63}$`, boolean `enabled`, no other field; refusal texts in `MODULE_SWITCH_MESSAGES`), then a read-modify-write of `project.json` in `withMetaLock` through `updateProjectJson`. Only the one `config.modules` entry changes: no `updatedAt`, no `metadataRevision`. The id is checked for format only, not against the registry. Locked-access errors propagate.
- Route `PUT /api/project/modules` (`app/api/project/modules/route.ts`), in `withStorageContext`. Body `{ projectId, moduleId, enabled }`, returns `{ modules }`; validation errors are 400.
- Client `lib/api/modules.ts` `setModuleEnabled` on `createTransport`; native `store/transport/native-modules-backend.ts` + `.web-stub.ts`.
- UI: Project Settings > **Modules** tab, `ModuleSwitchSection.tsx`, one switch per manifest entry, labelled `view?.label ?? label ?? id` (so "Enable Citations"). The project type editor (`project-types/ProjectTypeEditorForm.tsx`) labels each module's on, off or not-set control with the same expression plus " module" ("Citations module"); a test in `tests/component/ProjectTypeEditorForm.test.tsx` pins it. A save replaces the project's stored `modules` map (`setProjectModules`); a failed save is shown and the switch keeps the writer's choice.
- Not limited on a paired device: the write overwrites one config entry and deletes no writer data.

## Index steps

A module may own derived-index steps (`indexSteps`). They run:

- once per save, at the end of `runTask` in `indexer-queue.ts` (`runModuleIndexSteps`), for modules enabled for the project. `config.modules` is read with `readModulesConfig` (a plain unlocked `project.json` read), and only when a registered module owns a step, so a save pays no extra read today. A locked project rethrows. Any other read failure skips the module steps with a logged error; it is not treated as "every module on".
- in `rebuildDerivedIndexes` (`lib/models/derived-index-rebuild.ts`), shared by `reindex` and the three importers, after the core indexes (inverted, backlinks, mentions, annotation bodies).

The Sources module owns no index (`indexSteps: []`). The step mechanism is exercised by a test-only registry (`__setIndexerModuleRegistryForTests`). Annotation indexing is core, not module-owned. Prose diagnostics are not rebuilt by the shared function (OQ-11, deferred).

## Narratives module (Feature 110)

Module id `folklore`, view label "Narratives", `defaultEnabled: false`, no index step, no slot other than `view`. Spec: [specs/features/folklore-variants.md](../../specs/features/folklore-variants.md). Measurements: [experiments.md](../../specs/features/folklore-variants/experiments.md). Writer page: `docs/user/handbook/views/narratives.md`.

- Switchable and off by default. It does not depend on the Sources module: the tab works with `config.modules.sources` off. Nothing seeds a subtype, field or list, and nothing writes the subtype list, the metadata schema or `config.modules` except the switch. Switching it off hides the tab only.
- It adds no resource type and no record kind. A narrative is a folder whose subtype matches "Narrative" and a variant a Source whose subtype matches "Variant", both compared through `normalizeSubtypeLabel` (`folklore-narratives.ts`, `folklore-types.ts`).
- Read path: `folklore-variant-read-core.ts` reads one variant's canonical-revision text as a typed `VariantTextResult` (`text`, `none`, `unreadable`, `locked`); route `GET /api/folklore/variant-text`, client `lib/api/folklore.ts`, native `native-folklore-backend.ts` + `.web-stub.ts` (alias in `next.config.mjs`). It writes nothing.
- UI: `components/Folklore/` (`NarrativesView.tsx`, `VariantList.tsx`, `ComparisonView.tsx`, `ComparisonColumn.tsx`, `StoredDocumentView.tsx`, `useNarrativeList.ts`, `useVariantList.ts`, `useVariantTexts.ts`). Registered as a view slot in `uiRegistry.ts`; `AppShell.tsx` names `folklore` in the module-view conditions.
- Selection: the last picked narrative and ticked variants are kept per device and project in `localStorage` (`src/lib/folklore-selection-preference.ts`), not in `project.json`.
- `COMPARISON_COLUMN_LIMIT` (`components/Folklore/comparisonLimit.ts`) is `3`, the owner's pick from the long-text run in `specs/features/folklore-variants/experiments/task-28.md` (that run used the earlier 12rem column floor; the floor is now `minmax(16.125rem, 1fr)`, 258 px column and 240 px text, from Task 37). A selection over the limit is refused with a message that states it; the comparison shows no columns. Ticking variants in the list is not capped. Device run on a Pixel 7 Pro (Android 17, WebView 157, `experiments/task-30.md`): the phone message at 411 CSS px, Compare and two columns at 850 CSS px. Not run: paired device, other Android devices, tablets, audio-only variants, encrypted projects, TalkBack, long texts on a device, three columns on a device.
- Index: none. Compile, export, goals and `rebuildDerivedIndexes` treat a variant as any other Source (pinned by the Task 21 tests).

## Citations module (Feature 116)

Module id `citations`, label "Citations", `defaultEnabled: false`, no `view`, no index step, no slot in `uiRegistry.ts`. Spec: [specs/features/citations-at-compile.md](../../specs/features/citations-at-compile.md). Measurements: `specs/features/citations-at-compile/experiments/`. Writer page: `docs/user/handbook/write/citations.md`.

- Switchable and off by default, independent of the Sources module (`tests/component/citations-sources-off.test.tsx`). Off hides only the **Citation fields** sidebar section and the compile switch; it reads, rewrites and deletes nothing (`tests/unit/citations-module-off.test.ts`).
- The module's data is one top-level key, `citationFields`, on a Source's sidecar (`citations-fields-core.ts`); it is not in the metadata schema or `userMetadata`. Citations themselves stay ordinary annotations with a `target`.
- Because the entry has no `view`, `registry.views()` and `enabledViews` omit it, and the Modules screen reads the manifest `label`.
- Other pieces and files are in the [code map](../architecture/code-map/README.md) and in [sources.md](sources.md) (citation fields) and [compile-export-defaults.md](compile-export-defaults.md) (the compile switch).

## Arrangements hook (Feature 109)

A manifest entry may carry `arrangements?: readonly ModuleArrangementSeed[]` (`registry.ts`, model side): Organizer arrangements a new project starts with while the module is on. It is plain data, not a slot kind, so `uiRegistry.ts` is unchanged and `MODULE_SLOT_KINDS` is still `["view"]`. A seed is `{ name, source: { kind: "folder", folderName, scope }, rows, columns }`: it names its folder because no folder id exists before the project does, and there is no smart-folder variant. `createModuleRegistry(manifest).arrangements(config)` returns the seeds of enabled modules (the same `enabled()` rule as `indexSteps`, so `moduleDefaultEnabled` and an explicit `config.modules` entry both apply). `createProjectFromType` calls it after the type's own seeds, so on a duplicate name the type's arrangement wins. No shipped module sets it; only a test fixture does. The seed type imports `organizer-grid-types` with `import type` only (`core-import-graph.test.ts`). See [organizer-arrangements.md](../areas/organizer-arrangements.md).

## Adding a module

1. Add a manifest entry in `manifest.ts` (no React, JSX or JSON imports). Set `defaultEnabled: false` if the module should be off for a project with no entry.
2. Add its UI entry in `uiRegistry.ts` with a view slot, and any other slot kind that has a real consumer. A new slot kind is added only with its consumer.
3. If it is a view, add its id to `ViewName`.
4. If it owns derived data, add an `indexSteps` entry and a test that runs it on and off.
5. Add per-feature routes: there is no generic module storage channel. Each keeps `withStorageContext`, path-free validation, paired-device checks where they apply, and the existing encryption and locking behaviour.

## What the first cut does not do

By spec (FR-11, FR-12, FR-14): load code at runtime; let a module add a resource type; add a Trash kind or purge step beyond a hook; move the existing views other than Trash, the seven flags or the four compile formats into the registry; let a project type switch modules on (as built in the first cut; Feature 108 later added the optional `modules` record to `ProjectTypeSchema`); extract the `@gw/core` package; add an importer contribution kind; add a permission model for modules; add a resource-type scope for custom fields (`appliesToTypes`); build a generic module storage channel.

Editor schema extensions are not switched per project: `AnnotationMark` stays registered unconditionally in `baseSchemaExtensions`. Whether a document loads when a mark it carries is missing from the schema is untested, so test that before letting a module remove an extension.
