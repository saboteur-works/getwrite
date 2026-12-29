// Last Updated: 2026-03-11

/**
 * @module projectsSlice
 *
 * Redux Toolkit slice responsible for project-level state:
 * - the map of known projects keyed by project ID
 * - the currently selected project ID
 *
 * This slice intentionally stores a lightweight project projection used by
 * shell-level UI concerns (project selection, project-scoped resource lists),
 * while resource editing details are maintained in `resourcesSlice`.
 */
import {
  createAsyncThunk,
  createSlice,
  current,
  PayloadAction,
} from "@reduxjs/toolkit";
import {
  renameArrangementField,
  renameCardBodyField,
  type FieldKeyRename,
  type FieldKeyRenameOutcome,
} from "../lib/models/field-key-references";
import { notifyFolderValuesChanged } from "../lib/folder-values-signal";
import { Project } from "../lib/models";
import { DEFAULT_METADATA_SCHEMA } from "../lib/models/default-metadata-schema";
import { DEFAULT_RELATIONSHIP_TYPES } from "../lib/models/default-relationship-types";
import type {
  MetadataField,
  MetadataFieldType,
  MetadataGroup,
  MetadataSchema,
  MetadataValue,
  ProjectFeatureFlags,
  OrganizerCardBodyConfig,
} from "../lib/models/types";
import type { OrganizerArrangement } from "../lib/models/organizer-grid-types";
import type {
  TypeMigrationEntry,
  OptionsMigrationEntry,
} from "../lib/models/metadata-schema";
import {
  postFeatureConfig,
  type FeatureConfigResult,
} from "./feature-config-transport-service";
import { fetchEntityAliasTable } from "./entityAliasTableSlice";
import { fetchSpellingState } from "./spellingSlice";
import {
  resolveMetadataSchemaRequestContext,
  postAddField,
  postRemoveField,
  postDeprecateField,
  postClearField,
  postReorderFields,
  postRenameField,
  postUpdateFieldOptions,
  postUpdateFieldOptionsWithMigration,
  postUpdateRefProperties,
  postUpdateFieldAppliesTo,
  postChangeFieldType,
  postChangeFieldTypeWithMigration,
  postAddGroup,
  postRemoveGroup,
  postRenameGroup,
  postReorderGroups,
  postRenameFieldKey,
  type MetadataSchemaRequestContext,
} from "./metadata-schema-transport-service";

/**
 * Minimal folder shape persisted within a stored project record.
 */
type Folder = { id: string; slug?: string; name?: string; orderIndex?: number };

/**
 * Minimal resource metadata shape persisted within a stored project record.
 */
type ResourceMeta = {
  /** Stable unique resource identifier. */
  id: string;
  /** Human-readable resource name shown in lists. */
  name: string;
  /** Parent folder ID, or `null`/`undefined` for top-level resources. */
  folderId?: string | null;
  /** User-set metadata blob associated with the resource. */
  userMetadata?: Record<string, unknown>;
};

/**
 * Project record stored in the `projects` slice dictionary.
 */
export interface StoredProject {
  /** Stable unique project identifier. */
  id: string;
  /** Optional display name for the project. */
  name?: string;
  /** Absolute project root path on disk. */
  rootPath: string;
  /** Folder entries known for this project. */
  folders?: Folder[];
  /** Resource entries known for this project. */
  resources?: ResourceMeta[];
  /** Optional project-level metadata persisted in project.json. */
  metadata?: Record<string, MetadataValue>;
  /** Ordered list of status values configured for this project. */
  statuses?: string[];
  /** Ordered list of relationship-type values configured for this project. */
  relationshipTypes?: string[];
  /**
   * Ordered resource-subtype labels (Feature 72). Left `undefined` when the
   * project never set a list; `selectActiveProjectSubtypes` is the reader.
   */
  subtypes?: string[];
  /** Active metadata field schema. Defaults to DEFAULT_METADATA_SCHEMA when not persisted on disk. */
  metadataSchema?: MetadataSchema;
  /** Per-feature opt-in flags. Absent (or an absent flag) means the feature is disabled. */
  features?: ProjectFeatureFlags;
  /**
   * Per-module on/off flags (`config.modules`, Feature 103). An absent
   * map, or an absent id, takes the module's default (on for Sources, off for
   * Claims); read through `useModuleEnabled`.
   */
  modules?: Record<string, boolean>;
  /** Organizer card-body source configuration; absent means none configured. */
  organizerCardBody?: OrganizerCardBodyConfig;
  /** Saved Organizer grid arrangements (`config.organizerArrangements`, Feature 109); absent means none. */
  organizerArrangements?: OrganizerArrangement[];
  /**
   * Mention-jump highlight duration, in seconds (Entity mention navigation,
   * Task 12). Absent means the project has never set one —
   * `resolveMentionHighlightDurationSeconds` (`lib/api/mention-highlight-duration.ts`)
   * is the single place that applies the FR-10 2-second fallback for that
   * case, so this field is left as-is here rather than defaulted.
   */
  mentionHighlightDurationSeconds?: number;
  /**
   * Id of the project's Inbox folder (`config.inboxFolderId`, Feature 106).
   * Present only once an Inbox exists; a project with none never gains the key.
   */
  inboxFolderId?: string;
}

/**
 * Maps a loaded project (from the create/open flows) into the `StoredProject`
 * shape held in this slice. Centralizing the mapping keeps those call sites
 * from drifting — notably from silently dropping `features` /
 * `organizerCardBody`, which previously made feature toggles fail to persist
 * across a project reopen (the open flow rebuilt the project without them).
 *
 * @param project - Loaded project record (carries `config`).
 * @param folders - Folder descriptors for the project.
 * @param resources - Resource records reduced to {@link StoredProject}'s
 *   minimal `ResourceMeta` shape.
 * @returns The `StoredProject` to dispatch via `setProject`.
 */
export function buildStoredProject(
  project: Project,
  folders: Folder[],
  resources: ReadonlyArray<{
    id: string;
    name?: string;
    folderId?: string | null;
    userMetadata?: Record<string, unknown>;
  }>,
): StoredProject {
  return {
    id: project.id,
    name: project.name,
    rootPath: project.rootPath ?? "",
    folders,
    resources: resources.map((r) => ({
      id: r.id,
      name: r.name ?? "",
      folderId: r.folderId ?? null,
      userMetadata: r.userMetadata ?? {},
    })),
    metadata: project.metadata,
    statuses: project.config?.statuses ?? [],
    // Left as-is (not defaulted to []) when absent, unlike `statuses`: see
    // the matching comment on `normalizeProjectConfig`
    // (`lib/models/project.ts`) — `selectActiveProjectRelationshipTypes`
    // needs to see `undefined` to apply the FR-18 default vocabulary rather
    // than an already-collapsed `[]` that would be indistinguishable from an
    // explicitly emptied list (FR-15).
    relationshipTypes: project.config?.relationshipTypes,
    // Left as-is (not defaulted to []) when absent, mirroring relationshipTypes.
    subtypes: project.config?.subtypes,
    metadataSchema: project.config?.metadataSchema,
    features: project.config?.features,
    modules: project.config?.modules,
    organizerCardBody: project.config?.organizerCardBody,
    ...(project.config?.organizerArrangements !== undefined
      ? { organizerArrangements: project.config.organizerArrangements }
      : {}),
    mentionHighlightDurationSeconds:
      project.config?.mentionHighlightDurationSeconds,
    ...(project.config?.inboxFolderId
      ? { inboxFolderId: project.config.inboxFolderId }
      : {}),
  };
}

/**
 * Normalizes legacy persisted project shapes to the runtime StoredProject shape
 * used by the UI. This accepts the historical `{ resources?: ResourceMeta[] }`
 * shape and ensures `resources` items have a `metadata` object and folders
 * are present as an array. Keep this small and conservative so it is safe to
 * remove once the app no longer persists the legacy shape.
 */
export function normalizeStoredProject(p: StoredProject): StoredProject {
  if (!p) return p;
  // If resources are already full canonical resource objects (contain `name`),
  // assume they're migrated and return as-is to preserve display fields.
  if (Array.isArray(p.resources) && p.resources.length > 0) {
    const first = p.resources[0] as any;
    if (first && typeof first.name === "string") {
      return { ...p, folders: p.folders ?? [] };
    }
  }

  const resources = Array.isArray(p.resources)
    ? p.resources.map((r) => ({
        id: r.id,
        name: r.name ?? "",
        userMetadata: r.userMetadata ?? {},
      }))
    : p.resources;
  const folders = p.folders ?? [];

  return { ...p, resources, folders };
}

/**
 * Loads (opens) a project, upserting it into the store and triggering an
 * entity-alias-table refetch (FR-12 trigger 1: project load).
 *
 * This is the "project load" thunk referenced by `specs/features/
 * entity-highlighting.md` Task 6 — call sites that open a project (e.g.
 * `app/(app)/page.tsx`'s `handleOpen`) should dispatch this instead of the
 * plain `setProject` action so the alias-table cache stays current.
 *
 * The alias-table fetch is fired without blocking this thunk's own
 * resolution: `getEntityAliasTable` already degrades to the empty table on
 * any failure (never rejects), so there is nothing here to await or catch.
 *
 * @param storedProject - The opened project's full record.
 */
// `dispatch: any` here mirrors the `state: any` typing already used
// throughout this slice's thunks and selectors (see `makeSchemaThunk`,
// `selectActiveProjectFeatures`, etc.) to avoid a circular import with
// `store.ts`'s `AppDispatch`, which is itself built from this slice's
// reducer.
export const loadProject = createAsyncThunk<
  StoredProject,
  StoredProject,
  { dispatch: any }
>("projects/loadProject", async (storedProject, thunkApi) => {
  const directoryId = getProjectDirectoryId(storedProject.rootPath);
  if (directoryId) {
    thunkApi.dispatch(fetchEntityAliasTable(directoryId));
    thunkApi.dispatch(fetchSpellingState(directoryId));
  }
  return storedProject;
});

/**
 * Root state shape managed by this slice.
 */
export interface ProjectsState {
  /** ID of the currently active project, or `null` when none is selected. */
  selectedProjectId: string | null;
  /** Dictionary of stored projects keyed by project ID. */
  projects: Record<string, StoredProject>;
  /** The latest "Rename key" of this session; absent until there is one. */
  lastFieldKeyRename?: FieldKeyRenameNotice;
}

/** A completed "Rename key", for state that holds a field key of its own. */
export interface FieldKeyRenameNotice extends FieldKeyRename {
  projectId: string;
  referencesFollowed: boolean;
  /** Another field still holds `oldKey`, so values are under both keys. */
  isOldKeyKept: boolean;
  /** Grows with each rename, so the same pair twice still reads as new. */
  sequence: number;
}

// ---------------------------------------------------------------------------
// Async thunks — metadata schema CRUD
// ---------------------------------------------------------------------------
// All thunks share the same contract:
//   1. Resolve project context (guard: project not found or rootPath missing)
//   2. Call the transport service
//   3. Return { projectId, schema } on success; rejectWithValue on failure
// State is updated in extraReducers.fulfilled inside the slice below.

function getSchemaThunkErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return "Metadata schema operation failed.";
}

interface SchemaActionResult {
  projectId: string;
  schema: MetadataSchema;
}

/**
 * Factory for the 15 metadata-schema thunks that share identical boilerplate:
 * resolve context → guard → call transport → return { projectId, schema }.
 */
function makeSchemaThunk<Args extends { projectId: string }>(
  typePrefix: string,
  transportFn: (
    context: MetadataSchemaRequestContext,
    args: Args,
  ) => Promise<MetadataSchema>,
) {
  return createAsyncThunk<
    SchemaActionResult,
    Args,
    { state: any; rejectValue: string }
  >(typePrefix, async (args, thunkApi) => {
    const context = resolveMetadataSchemaRequestContext(
      thunkApi.getState(),
      args.projectId,
    );
    if ("error" in context) return thunkApi.rejectWithValue(context.error);
    try {
      const schema = await transportFn(context, args);
      return { projectId: args.projectId, schema };
    } catch (error) {
      return thunkApi.rejectWithValue(getSchemaThunkErrorMessage(error));
    }
  });
}

export const addMetadataField = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  field: MetadataField;
}>("projects/addMetadataField", (ctx, { groupId, field }) =>
  postAddField(ctx, groupId, field),
);

export const removeMetadataField = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
}>("projects/removeMetadataField", (ctx, { groupId, fieldKey }) =>
  postRemoveField(ctx, groupId, fieldKey),
);

export const deprecateMetadataField = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
}>("projects/deprecateMetadataField", (ctx, { groupId, fieldKey }) =>
  postDeprecateField(ctx, groupId, fieldKey),
);

export const clearMetadataField = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
}>("projects/clearMetadataField", (ctx, { groupId, fieldKey }) =>
  postClearField(ctx, groupId, fieldKey),
);

export const reorderMetadataFields = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  newKeyOrder: string[];
}>("projects/reorderMetadataFields", (ctx, { groupId, newKeyOrder }) =>
  postReorderFields(ctx, groupId, newKeyOrder),
);

export const renameMetadataField = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
  newLabel: string;
}>("projects/renameMetadataField", (ctx, { groupId, fieldKey, newLabel }) =>
  postRenameField(ctx, groupId, fieldKey, newLabel),
);

export const updateMetadataFieldOptions = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
  options: string[];
}>(
  "projects/updateMetadataFieldOptions",
  (ctx, { groupId, fieldKey, options }) =>
    postUpdateFieldOptions(ctx, groupId, fieldKey, options),
);

export const updateMetadataFieldOptionsWithMigration = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
  newOptions: string[];
  migrations: Record<string, OptionsMigrationEntry>;
}>(
  "projects/updateMetadataFieldOptionsWithMigration",
  (ctx, { groupId, fieldKey, newOptions, migrations }) =>
    postUpdateFieldOptionsWithMigration(
      ctx,
      groupId,
      fieldKey,
      newOptions,
      migrations,
    ),
);

export const addMetadataGroup = makeSchemaThunk<{
  projectId: string;
  group: MetadataGroup;
}>("projects/addMetadataGroup", (ctx, { group }) => postAddGroup(ctx, group));

export const removeMetadataGroup = makeSchemaThunk<{
  projectId: string;
  groupId: string;
}>("projects/removeMetadataGroup", (ctx, { groupId }) =>
  postRemoveGroup(ctx, groupId),
);

export const renameMetadataGroup = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  newLabel: string;
}>("projects/renameMetadataGroup", (ctx, { groupId, newLabel }) =>
  postRenameGroup(ctx, groupId, newLabel),
);

export const reorderMetadataGroups = makeSchemaThunk<{
  projectId: string;
  newGroupIdOrder: string[];
}>("projects/reorderMetadataGroups", (ctx, { newGroupIdOrder }) =>
  postReorderGroups(ctx, newGroupIdOrder),
);

export const renameMetadataFieldKey = createAsyncThunk<
  SchemaActionResult & FieldKeyRenameOutcome,
  { projectId: string; groupId: string; fieldKey: string; newKey: string },
  { state: any; rejectValue: string }
>("projects/renameMetadataFieldKey", async (args, thunkApi) => {
  const context = resolveMetadataSchemaRequestContext(
    thunkApi.getState(),
    args.projectId,
  );
  if ("error" in context) return thunkApi.rejectWithValue(context.error);
  try {
    const result = await postRenameFieldKey(
      context,
      args.groupId,
      args.fieldKey,
      args.newKey,
    );
    notifyFolderValuesChanged();
    return { projectId: args.projectId, ...result };
  } catch (error) {
    return thunkApi.rejectWithValue(getSchemaThunkErrorMessage(error));
  }
});

export const changeMetadataFieldType = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
  newType: MetadataFieldType;
}>("projects/changeMetadataFieldType", (ctx, { groupId, fieldKey, newType }) =>
  postChangeFieldType(ctx, groupId, fieldKey, newType),
);

export const changeMetadataFieldTypeWithMigration = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
  newType: MetadataFieldType;
  newOptions: string[];
  migrations: Record<string, TypeMigrationEntry>;
}>(
  "projects/changeMetadataFieldTypeWithMigration",
  (ctx, { groupId, fieldKey, newType, newOptions, migrations }) =>
    postChangeFieldTypeWithMigration(
      ctx,
      groupId,
      fieldKey,
      newType,
      newOptions,
      migrations,
    ),
);

export const updateMetadataRefProperties = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
  updates: {
    refFolder?: string | null;
    includeSubfolders?: boolean | null;
    maxSelections?: number | null;
  };
}>(
  "projects/updateMetadataRefProperties",
  (ctx, { groupId, fieldKey, updates }) =>
    postUpdateRefProperties(ctx, groupId, fieldKey, updates),
);

/**
 * Sets or clears a custom field's subtype restriction. An empty `appliesTo`
 * clears it. A failure is returned as a rejected action carrying the message
 * (`rejectValue: string`), so a caller that awaits the dispatch can read it
 * with `.unwrap()` or `result.meta.requestStatus` rather than losing it.
 */
export const updateMetadataFieldAppliesTo = makeSchemaThunk<{
  projectId: string;
  groupId: string;
  fieldKey: string;
  appliesTo: string[];
}>(
  "projects/updateMetadataFieldAppliesTo",
  (ctx, { groupId, fieldKey, appliesTo }) =>
    postUpdateFieldAppliesTo(ctx, groupId, fieldKey, appliesTo),
);

// ---------------------------------------------------------------------------
// Async thunks — feature configuration (toggles + Organizer card body)
// ---------------------------------------------------------------------------
// Persist `config.features` / `config.organizerCardBody` via the lock-protected
// `/api/project/features` route (does NOT bump metadataRevision), then mirror
// the returned, persisted config into the store in extraReducers.fulfilled.

interface FeatureConfigActionResult {
  projectId: string;
  result: FeatureConfigResult;
}

function getFeatureConfigErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return "Feature configuration update failed.";
}

/**
 * Factory for the feature-config thunks that share the same resolve → guard →
 * postFeatureConfig → return { projectId, result } pattern.
 */
function makeFeatureConfigThunk<Args extends { projectId: string }>(
  typePrefix: string,
  buildBody: (args: Args) => Parameters<typeof postFeatureConfig>[1],
) {
  return createAsyncThunk<
    FeatureConfigActionResult,
    Args,
    { state: any; rejectValue: string }
  >(typePrefix, async (args, thunkApi) => {
    const context = resolveMetadataSchemaRequestContext(
      thunkApi.getState(),
      args.projectId,
    );
    if ("error" in context) return thunkApi.rejectWithValue(context.error);
    try {
      const result = await postFeatureConfig(
        context.projectId,
        buildBody(args),
      );
      return { projectId: args.projectId, result };
    } catch (error) {
      return thunkApi.rejectWithValue(getFeatureConfigErrorMessage(error));
    }
  });
}

export const updateProjectFeatures = makeFeatureConfigThunk<{
  projectId: string;
  features: ProjectFeatureFlags;
}>("projects/updateProjectFeatures", ({ features }) => ({ features }));

export const updateProjectOrganizerCardBody = makeFeatureConfigThunk<{
  projectId: string;
  organizerCardBody: OrganizerCardBodyConfig;
}>("projects/updateProjectOrganizerCardBody", ({ organizerCardBody }) => ({
  organizerCardBody,
}));

export const updateProjectRelationshipTypes = makeFeatureConfigThunk<{
  projectId: string;
  relationshipTypes: string[];
}>("projects/updateProjectRelationshipTypes", ({ relationshipTypes }) => ({
  relationshipTypes,
}));

export const updateProjectSubtypes = makeFeatureConfigThunk<{
  projectId: string;
  subtypes: string[];
}>("projects/updateProjectSubtypes", ({ subtypes }) => ({ subtypes }));

export const updateProjectStatuses = makeFeatureConfigThunk<{
  projectId: string;
  statuses: string[];
}>("projects/updateProjectStatuses", ({ statuses }) => ({ statuses }));

/**
 * Initial state for the `projects` slice.
 */
const initialState: ProjectsState = { selectedProjectId: null, projects: {} };

/**
 * `projects` slice definition.
 */
const projectsSlice = createSlice({
  name: "projects",
  initialState,
  reducers: {
    /**
     * Upserts a single project record by ID.
     *
     * @param state - Current slice state draft.
     * @param action - Payload containing a full stored project snapshot.
     */
    setProject(state, action: PayloadAction<StoredProject>) {
      state.projects[action.payload.id] = {
        ...action.payload,
        metadataSchema:
          action.payload.metadataSchema ?? DEFAULT_METADATA_SCHEMA,
      };
      return state;
    },
    /**
     * Replaces/updates multiple project records from canonical project views.
     *
     * @param state - Current slice state draft.
     * @param action - Array of project view payloads containing canonical
     *   project metadata plus folder/resource arrays.
     */
    setProjects(
      state,
      action: PayloadAction<
        { project: Project; folders: Folder[]; resources: ResourceMeta[] }[]
      >,
    ) {
      action.payload.forEach((p) => {
        // Single source of truth for the Project -> StoredProject mapping (also
        // used by the create/open flows). Keep the list path's historical
        // default-schema fallback on top.
        const stored = buildStoredProject(p.project, p.folders, p.resources);
        state.projects[p.project.id] = {
          ...stored,
          metadataSchema: stored.metadataSchema ?? DEFAULT_METADATA_SCHEMA,
        };
      });
      return state;
    },
    /**
     * Sets the currently selected project ID.
     *
     * @param state - Current slice state draft.
     * @param action - Selected project ID, or `null` to clear selection.
     */
    setSelectedProjectId(state, action: PayloadAction<string | null>) {
      state.selectedProjectId = action.payload;
      return state;
    },
    /**
     * Updates a stored project's display name.
     *
     * @param state - Current slice state draft.
     * @param action - Target project ID and next display name.
     */
    renameProject(
      state,
      action: PayloadAction<{ projectId: string; newName: string }>,
    ) {
      const { projectId, newName } = action.payload;
      const project = state.projects[projectId];
      if (!project) {
        return state;
      }

      state.projects[projectId] = { ...project, name: newName };
      return state;
    },
    /**
     * Removes a stored project by ID and clears selection when needed.
     *
     * @param state - Current slice state draft.
     * @param action - Project identifier to remove.
     */
    deleteProject(state, action: PayloadAction<{ projectId: string }>) {
      const { projectId } = action.payload;
      if (!(projectId in state.projects)) {
        return state;
      }

      delete state.projects[projectId];
      if (state.selectedProjectId === projectId) {
        state.selectedProjectId = null;
      }

      return state;
    },
    /**
     * Appends a resource to a project's `resources` array.
     *
     * @deprecated
     * Prefer resource mutations in `resourcesSlice` and project refresh
     * flows that avoid duplicating source-of-truth state.
     *
     * @param state - Current slice state draft.
     * @param action - Target project ID and resource payload to append.
     */
    addResource(
      state,
      action: PayloadAction<{ projectId: string; resource: ResourceMeta }>,
    ) {
      const { projectId, resource } = action.payload;
      const proj = state.projects[projectId] ?? {
        id: projectId,
        folders: [],
        resources: [],
      };
      proj.resources = proj.resources
        ? [...proj.resources, resource]
        : [resource];
      state.projects[projectId] = proj;
      return state;
    },
    /**
     * Removes a resource from a project's `resources` array by ID.
     *
     * @param state - Current slice state draft.
     * @param action - Target project/resource identifiers.
     */
    removeResource(
      state,
      action: PayloadAction<{ projectId: string; resourceId: string }>,
    ) {
      const { projectId, resourceId } = action.payload;
      const proj = state.projects[projectId];
      if (!proj || !proj.resources) return;
      proj.resources = proj.resources.filter((r) => r.id !== resourceId);
      state.projects[projectId] = proj;
      return state;
    },
    /**
     * Replaces only the `metadataSchema` field on a stored project.
     * Dispatched by schema CRUD thunks on API success; can also be
     * dispatched directly when the caller already has the updated schema.
     *
     * @param state - Current slice state draft.
     * @param action - Target project ID and the replacement schema.
     */
    updateProjectMetadataSchema(
      state,
      action: PayloadAction<{ projectId: string; schema: MetadataSchema }>,
    ) {
      const { projectId, schema } = action.payload;
      const project = state.projects[projectId];
      if (!project) return state;
      state.projects[projectId] = { ...project, metadataSchema: schema };
      return state;
    },
    /**
     * Updates the *currently selected* stored project's cached
     * `mentionHighlightDurationSeconds` immediately after a successful save,
     * so a mention-snippet click right after changing the setting (no
     * project reload in between) already reads the new value —
     * `selectActiveProjectMentionHighlightDurationSeconds` reads this cached
     * copy, not the server, on every jump.
     *
     * Deliberately keyed off `state.selectedProjectId` (matching
     * `selectActiveProjectMentionHighlightDurationSeconds`'s own lookup)
     * rather than taking a project id in the action payload: the Project
     * Settings dialog this field lives in only ever edits the active
     * project, and the directory id its own `projectId` prop carries (used
     * for the HTTP save call, which needs it to resolve the on-disk path)
     * is a different string from `state.projects`' own dictionary key
     * (`StoredProject.id`/`selectedProjectId`) — a reducer keyed by that
     * prop would silently write to a key nothing reads, which is exactly
     * what the first version of this reducer did.
     *
     * @param state - Current slice state draft.
     * @param action - The new duration, or `undefined` to clear back to the
     *   server-side default.
     */
    setProjectMentionHighlightDurationSeconds(
      state,
      action: PayloadAction<{ durationSeconds: number | undefined }>,
    ) {
      const { durationSeconds } = action.payload;
      const id = state.selectedProjectId;
      const project = id ? state.projects[id] : undefined;
      if (!project) return state;
      state.projects[id as string] = {
        ...project,
        mentionHighlightDurationSeconds: durationSeconds,
      };
      return state;
    },
    /**
     * Replaces the *currently selected* stored project's `modules` map with
     * the one the server returned after a module-switch save (Feature 103,
     * FR-7), so `useModuleEnabled` reflects it without a project reload.
     * Keyed off `state.selectedProjectId` for the same reason as
     * {@link setProjectMentionHighlightDurationSeconds}: the Project Settings
     * `projectId` prop is the directory id, not this slice's dictionary key.
     *
     * @param state - Current slice state draft.
     * @param action - The project's stored module flags after the write.
     */
    setProjectModules(
      state,
      action: PayloadAction<{ modules: Record<string, boolean> }>,
    ) {
      const id = state.selectedProjectId;
      const project = id ? state.projects[id] : undefined;
      if (!project) return state;
      state.projects[id as string] = {
        ...project,
        modules: action.payload.modules,
      };
      return state;
    },
  },
  extraReducers: (builder) => {
    // `loadProject` mirrors `setProject`'s upsert behavior; it exists
    // separately so call sites that need the alias-table refetch side
    // effect (FR-12 trigger 1) can dispatch a single action.
    builder.addCase(loadProject.fulfilled, (state, action) => {
      state.projects[action.payload.id] = {
        ...action.payload,
        metadataSchema:
          action.payload.metadataSchema ?? DEFAULT_METADATA_SCHEMA,
      };
      return state;
    });

    const schemaThunks = [
      addMetadataField,
      removeMetadataField,
      deprecateMetadataField,
      clearMetadataField,
      reorderMetadataFields,
      renameMetadataField,
      updateMetadataFieldOptions,
      updateMetadataFieldOptionsWithMigration,
      updateMetadataRefProperties,
      updateMetadataFieldAppliesTo,
      changeMetadataFieldType,
      changeMetadataFieldTypeWithMigration,
      addMetadataGroup,
      removeMetadataGroup,
      renameMetadataGroup,
      reorderMetadataGroups,
    ] as const;

    for (const thunk of schemaThunks) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        const { projectId, schema } = action.payload;
        const project = state.projects[projectId];
        if (!project) return state;
        state.projects[projectId] = { ...project, metadataSchema: schema };
        return state;
      });
    }

    // A key rename also moves the references the server moved, and is noted
    // for views that hold the key themselves.
    builder.addCase(renameMetadataFieldKey.fulfilled, (state, action) => {
      const { projectId, schema } = action.payload;
      const didReferencesFollow = action.payload.referencesFollowed;
      const project = state.projects[projectId];
      if (!project) return;
      const { fieldKey: oldKey, newKey } = action.meta.arg;
      const rename = { oldKey, newKey };
      project.metadataSchema = schema;
      state.lastFieldKeyRename = {
        ...rename,
        projectId,
        referencesFollowed: didReferencesFollow,
        isOldKeyKept: action.payload.isOldKeyKept,
        sequence: (state.lastFieldKeyRename?.sequence ?? 0) + 1,
      };
      if (!didReferencesFollow) return;
      if (project.organizerCardBody) {
        project.organizerCardBody = renameCardBodyField(
          project.organizerCardBody,
          rename,
        );
      }
      if (project.organizerArrangements) {
        project.organizerArrangements = project.organizerArrangements.map(
          (arrangement) => renameArrangementField(current(arrangement), rename),
        );
      }
    });

    // Feature-config thunks share fulfilled handling: mirror the persisted
    // config (all three blocks) back into the stored project. A `null`
    // organizerCardBody from the route normalizes to `undefined` (= none).
    const featureConfigThunks = [
      updateProjectFeatures,
      updateProjectOrganizerCardBody,
      updateProjectRelationshipTypes,
      updateProjectSubtypes,
      updateProjectStatuses,
    ] as const;

    for (const thunk of featureConfigThunks) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        const { projectId, result } = action.payload;
        const project = state.projects[projectId];
        if (!project) return state;
        state.projects[projectId] = {
          ...project,
          features: result.features,
          organizerCardBody: result.organizerCardBody ?? undefined,
          relationshipTypes: result.relationshipTypes ?? undefined,
          subtypes: result.subtypes ?? undefined,
          statuses: result.statuses ?? [],
        };
        return state;
      });
    }
  },
});

export const {
  setProject,
  setProjects,
  setSelectedProjectId,
  renameProject,
  deleteProject,
  addResource,
  removeResource,
  updateProjectMetadataSchema,
  setProjectMentionHighlightDurationSeconds,
  setProjectModules,
} = projectsSlice.actions;
export default projectsSlice.reducer;

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

/**
 * Per-project normalization cache used by {@link selectProject}.
 */
const selectProjectCache: Map<
  string,
  { raw: any; result: StoredProject | null }
> = new Map();

/**
 * Selects a normalized project record for `projectId`.
 *
 * The selector memoizes the normalized value per project ID using the raw
 * stored-project object reference as cache key. This avoids allocating a new
 * normalized object every call and reduces unnecessary re-renders in
 * components that subscribe to project data.
 *
 * @param state - Redux root state (typed as `any` here to avoid store-cycle
 *   imports).
 * @param projectId - Project ID to fetch.
 * @returns Normalized stored project, or `null` if missing.
 */
export const selectProject = (
  state: any,
  projectId: string,
): StoredProject | null => {
  const raw = state?.projects?.projects?.[projectId] ?? null;
  if (!raw) return null;
  // Memoize normalized results per projectId to avoid allocating a new
  // normalized object on every selector call which can trigger
  // unnecessary re-renders and effect loops in components consuming
  // the selector (e.g., ResourceTree). Use the raw stored project
  // reference as the cache key so cached results are reused until the
  // stored project reference changes.
  // NOTE: keep this cache conservative and per-process; it does not
  // attempt to detect deep equality — replacing the stored project in
  // the Redux state (the common case when mutating) will update the
  // raw reference and refresh the cache entry.
  const existing = selectProjectCache.get(projectId);
  if (existing && existing.raw === raw) return existing.result;
  const result = normalizeStoredProject(raw);
  selectProjectCache.set(projectId, { raw, result });
  return result;
};

/**
 * Selects the currently selected project ID.
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 * @returns Selected project ID, or `null` if no project is active.
 */
export const selectSelectedProjectId = (state: any): string | null => {
  return state?.projects?.selectedProjectId ?? null;
};

/**
 * Stable empty statuses array returned when a project has no `statuses`
 * list, so `useSelector(selectActiveProjectStatuses)` keeps a constant
 * reference and doesn't re-render consumers on every unrelated dispatch —
 * mirroring `EMPTY_FEATURES`'s own rationale below.
 */
const EMPTY_STATUSES: string[] = [];

/**
 * Selects the ordered statuses array for the currently active project.
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 * @returns Array of status strings configured for the active project, or `[]`.
 */
export const selectActiveProjectStatuses = (state: any): string[] => {
  const id = state?.projects?.selectedProjectId;
  const statuses: string[] | undefined =
    state?.projects?.projects?.[id]?.statuses;
  return statuses && statuses.length > 0 ? statuses : EMPTY_STATUSES;
};

/**
 * Selects the ordered relationship-types array for the currently active
 * project.
 *
 * Falls back to DEFAULT_RELATIONSHIP_TYPES when the active project has no
 * persisted `relationshipTypes` list (FR-18), so this selector and the
 * model-layer write path (`entity-relationships.ts`'s
 * `createEntityRelationship`) agree on the same effective list (FR-15).
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 * @returns Array of relationship-type strings configured for the active
 *   project, or `DEFAULT_RELATIONSHIP_TYPES` when none is persisted.
 */
export const selectActiveProjectRelationshipTypes = (state: any): string[] => {
  const id = state?.projects?.selectedProjectId;
  return (
    state?.projects?.projects?.[id]?.relationshipTypes ??
    DEFAULT_RELATIONSHIP_TYPES
  );
};

const EMPTY_SUBTYPES: string[] = [];

/**
 * Minimal structural view of the root state that
 * `selectActiveProjectSubtypes` reads. Declared locally (rather than
 * importing `RootState`) to avoid a store import cycle.
 */
interface SubtypesSelectorState {
  projects?: {
    selectedProjectId?: string | null;
    projects?: Record<string, { subtypes?: string[] } | undefined>;
  };
}

/**
 * Selects the ordered resource-subtype list for the currently active
 * project. An absent list is equivalent to an empty one (Feature 72, FR-1).
 * A failed write never reaches the store (the thunk's rejected case leaves
 * the record untouched), so this never reports a list that was not saved.
 *
 * @param state - Redux root state (structurally typed to avoid circular imports).
 * @returns The active project's subtype labels, or a shared empty array.
 */
export const selectActiveProjectSubtypes = (
  state: SubtypesSelectorState,
): string[] => {
  const id = state?.projects?.selectedProjectId;
  if (id === undefined || id === null) return EMPTY_SUBTYPES;
  return state?.projects?.projects?.[id]?.subtypes ?? EMPTY_SUBTYPES;
};

/**
 * Selects the metadata schema for the currently active project.
 * Falls back to DEFAULT_METADATA_SCHEMA when no project is selected or the
 * stored project has no schema (should not occur after Task 3 injection, but
 * kept as a safety net for callers operating before a project is loaded).
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 * @returns The active project's MetadataSchema.
 */
export const selectActiveProjectMetadataSchema = (
  state: any,
): MetadataSchema => {
  const id = state?.projects?.selectedProjectId;
  return (
    state?.projects?.projects?.[id]?.metadataSchema ?? DEFAULT_METADATA_SCHEMA
  );
};

/**
 * Selects the active project's raw, possibly-unset
 * `config.mentionHighlightDurationSeconds` (Entity mention navigation, Task
 * 12). Deliberately returns the raw value rather than applying the FR-10
 * 2-second fallback itself — callers pass this through
 * `resolveMentionHighlightDurationSeconds`
 * (`lib/api/mention-highlight-duration.ts`), the single place that applies
 * it, so the two never drift.
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 * @returns The active project's configured highlight duration in seconds,
 *   or `undefined` when none is set or no project is selected.
 */
export const selectActiveProjectMentionHighlightDurationSeconds = (
  state: any,
): number | undefined => {
  const id = state?.projects?.selectedProjectId;
  return state?.projects?.projects?.[id]?.mentionHighlightDurationSeconds;
};

export const selectActiveProjectRootPath = (state: any): string | null => {
  const id = state?.projects?.selectedProjectId;
  return state?.projects?.projects?.[id]?.rootPath ?? null;
};

/**
 * Derives the on-disk project *directory basename* (e.g. the trailing path
 * segment of `rootPath`) from an absolute project root path.
 *
 * Implemented as plain string splitting rather than importing Node's `path`
 * module: this slice is bundled into the client, and `path.basename` isn't
 * safe to pull into client code. Handles both POSIX (`/`) and Windows
 * (`\`) separators and trailing slashes.
 *
 * @param rootPath - Absolute project root path (e.g. `.../projects/<uuid>`).
 * @returns The trailing path segment, or `""` if `rootPath` has none.
 */
export function getProjectDirectoryId(rootPath: string): string {
  const trimmed = rootPath.replace(/[\\/]+$/, "");
  const segments = trimmed.split(/[\\/]/);
  return segments[segments.length - 1] ?? "";
}

/**
 * Selects the *directory basename* of the active project's on-disk root —
 * i.e. `path.basename(rootPath)` — which is the `projectId` every
 * tenant-scoped API route (ADR-017/018) expects.
 *
 * IMPORTANT — this is deliberately **not** the active project's `id` field
 * (`StoredProject.id`, mirrored from `project.json`'s internal `id`). A
 * project's on-disk directory name and its `project.json`'s internal `id`
 * are two independently generated UUIDs and are not guaranteed to match.
 * Sending `project.id` where a route expects the directory basename is a
 * silent failure — wrong-or-missing directory, not an auth error. Every
 * client call site that needs to send a tenant-scoped `projectId` to one of
 * the migrated API routes must go through this selector (or
 * {@link getProjectDirectoryId} directly, for callers with a project record
 * that isn't the Redux-selected active project) rather than reading
 * `project.id` or inlining `path.basename(...)`.
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 * @returns The active project's directory basename, or `null` when no
 *   project is selected or it has no `rootPath`.
 */
export const selectActiveProjectDirectoryId = (state: any): string | null => {
  const rootPath = selectActiveProjectRootPath(state);
  return rootPath ? getProjectDirectoryId(rootPath) : null;
};

/**
 * Stable empty feature map returned when a project has no `features` block, so
 * `useSelector(selectActiveProjectFeatures)` keeps a constant reference and
 * doesn't re-render consumers on every unrelated dispatch.
 */
const EMPTY_FEATURES: ProjectFeatureFlags = Object.freeze({});

/**
 * Selects the raw feature-toggle map for the active project. Returns a shared
 * empty object when no project is selected or the project has no `features`
 * block, so an absent flag reads as disabled.
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 */
export const selectActiveProjectFeatures = (
  state: any,
): ProjectFeatureFlags => {
  const id = state?.projects?.selectedProjectId;
  return state?.projects?.projects?.[id]?.features ?? EMPTY_FEATURES;
};

/**
 * Selects the raw `config.modules` map of the active project, or `undefined`
 * when no project is selected or it has no `modules` entry (each module then
 * takes its own default: on for Sources, off for Claims). Read the flag with `isModuleEnabled`, not directly.
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 */
export const selectActiveProjectModules = (
  state: any,
): Record<string, boolean> | undefined => {
  const id = state?.projects?.selectedProjectId;
  return state?.projects?.projects?.[id]?.modules;
};

/**
 * Returns whether a single feature is enabled for the active project. An absent
 * project, `features` block, or flag all read as `false`.
 *
 * @param state - Redux root state.
 * @param feature - Feature flag key to test.
 */
export const selectIsFeatureEnabled = (
  state: any,
  feature: keyof ProjectFeatureFlags,
): boolean => {
  return selectActiveProjectFeatures(state)[feature] === true;
};

/** Whether the story-timeline metadata fields are enabled for the active project. */
export const selectTimelineEnabled = (state: any): boolean =>
  selectIsFeatureEnabled(state, "timeline");

/** Whether the Timeline view/tab is enabled for the active project (independent of the date fields). */
export const selectTimelineViewEnabled = (state: any): boolean =>
  selectIsFeatureEnabled(state, "timelineView");

/** Whether the POV feature is enabled for the active project. */
export const selectPovEnabled = (state: any): boolean =>
  selectIsFeatureEnabled(state, "pov");

/** Whether the Synopsis feature is enabled for the active project. */
export const selectSynopsisEnabled = (state: any): boolean =>
  selectIsFeatureEnabled(state, "synopsis");

/** Whether the Notes feature is enabled for the active project. */
export const selectNotesEnabled = (state: any): boolean =>
  selectIsFeatureEnabled(state, "notes");

/** Whether the entity metadata UI is enabled for the active project. */
export const selectEntitiesEnabled = (state: any): boolean =>
  selectIsFeatureEnabled(state, "entities");

/** Whether view-layer inline entity highlighting is enabled for the active project. */
export const selectEntityHighlightingEnabled = (state: any): boolean =>
  selectIsFeatureEnabled(state, "entityHighlighting");

/**
 * Selects the Organizer card-body configuration for the active project, or
 * `null` when none is configured.
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 */
export const selectActiveProjectOrganizerCardBody = (
  state: any,
): OrganizerCardBodyConfig | null => {
  const id = state?.projects?.selectedProjectId;
  return state?.projects?.projects?.[id]?.organizerCardBody ?? null;
};

/** One shared empty list so the selector returns a stable reference for none. */
const EMPTY_ORGANIZER_ARRANGEMENTS: OrganizerArrangement[] = [];

/**
 * Selects the saved Organizer grid arrangements of the active project, or an
 * empty list when no project is selected or it has none (Feature 109, FR-14).
 *
 * @param state - Redux root state (typed as `any` to avoid circular imports).
 */
export const selectActiveProjectOrganizerArrangements = (
  state: any,
): OrganizerArrangement[] => {
  const id = state?.projects?.selectedProjectId;
  return (
    state?.projects?.projects?.[id]?.organizerArrangements ??
    EMPTY_ORGANIZER_ARRANGEMENTS
  );
};
