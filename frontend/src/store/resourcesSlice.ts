import {
  createAsyncThunk,
  createSelector,
  createSlice,
  PayloadAction,
} from "@reduxjs/toolkit";
import { AnyResource, Folder } from "../lib/models";
import { renameMetadataFieldKey } from "./projectsSlice";
import {
  collectFolderDescendantIds,
  reorderResources,
  ReorderPayload,
} from "../lib/api/resources";
import { fetchEntityAliasTable } from "./entityAliasTableSlice";
import { toastService } from "../lib/toast-service";
import { ReorderSaveError } from "../lib/models/reorder-save-error";
import { renameValueKey } from "../lib/models/field-key-references";

interface ResourcesState {
  selectedResourceId: string | null;
  resources: AnyResource[];
  folders: Folder[];
  /**
   * Transient, one-shot suppression flag (FR-3, FR-4, OQ-4,
   * `specs/features/organizer-card-icons-and-open/organizer-card-icons-and-open.spec.md`). Set immediately
   * before `setSelectedResourceId` by `OrganizerCard`'s title-click
   * `onSelect` handler so `AppShell.tsx`'s global auto-switch-to-edit-view
   * `useEffect` can skip its `setView` calls for that one trigger. The
   * effect reads this flag once and clears it, so the next ordinary
   * selection change behaves exactly as it does today.
   */
  suppressNextViewAutoSwitch: boolean;
}

const initialState: ResourcesState = {
  selectedResourceId: null,
  resources: [],
  folders: [],
  suppressNextViewAutoSwitch: false,
};

/**
 * A move that stands but left a compile default uncleared is told, not hidden
 * (Feature 106 FR-23). Toasts render in a `role="status"` live region.
 */
function tellNotCleared(notice: string | undefined): void {
  if (notice) toastService.info(`Compile default not cleared\n${notice}`);
}

/**
 * Saves a new order. A rejection that carries `{ failedIds }` means the rest
 * was saved; one without it means nothing is known to have been.
 */
export const persistReorder = createAsyncThunk(
  "projects/persistReorder",
  async (
    payload: ReorderPayload & { projectId: string },
    { rejectWithValue },
  ) => {
    const { folderOrder, resourceOrder, projectId } = payload;
    // `projectId` here is the project's on-disk directory basename (see
    // `selectActiveProjectDirectoryId`), used for the route's URL segment.
    let notice: string | undefined;
    try {
      const outcome = await reorderResources(projectId, {
        folderOrder,
        resourceOrder,
      });
      notice = outcome?.notice;
    } catch (err) {
      // The new order is already on screen; a failed save used to leave it
      // there with no message, and it was gone after a reload (note_51c813c1).
      const failedIds =
        err instanceof ReorderSaveError ? err.failedIds : undefined;
      const isPartlySaved =
        failedIds !== undefined &&
        [...folderOrder, ...resourceOrder].some(
          ({ id }) => !failedIds.includes(id),
        );
      toastService.error(
        "Order not saved",
        isPartlySaved
          ? "Some of the new order could not be saved. Reload to see what was saved."
          : "The new order could not be saved. Reload to see the saved order.",
      );
      if (!(err instanceof ReorderSaveError)) throw err;
      tellNotCleared(err.notice);
      return rejectWithValue({ failedIds: err.failedIds });
    }
    tellNotCleared(notice);
    return { folderOrder, resourceOrder };
  },
);

/**
 * Loads (replaces) the resources list for the active project and triggers
 * an entity-alias-table refetch (FR-12 trigger 2: resource load).
 *
 * This is the "resource load" thunk referenced by `specs/features/
 * entity-highlighting.md` Task 6 — call sites that populate the resources
 * list after opening/creating a project (e.g. `app/(app)/page.tsx`'s
 * `handleOpen`) should dispatch this instead of the plain `setResources`
 * action so the alias-table cache stays current.
 *
 * The alias-table fetch is fired without blocking this thunk's own
 * resolution: `getEntityAliasTable` already degrades to the empty table on
 * any failure (never rejects), so there is nothing here to await or catch.
 *
 * @param args.resources - The full resources list to store.
 * @param args.projectId - The project's on-disk directory basename, used to
 *   scope the alias-table fetch.
 */
// `dispatch: any` mirrors `projectsSlice.ts`'s `loadProject` thunk — see its
// comment for why (avoids a circular import with `store.ts`'s
// `AppDispatch`).
export const loadResources = createAsyncThunk<
  AnyResource[],
  { resources: AnyResource[]; projectId: string },
  { dispatch: any }
>("resources/loadResources", async ({ resources, projectId }, thunkApi) => {
  if (projectId) {
    thunkApi.dispatch(fetchEntityAliasTable(projectId));
  }
  return resources;
});

const resourcesSlice = createSlice({
  name: "resources",
  initialState,
  reducers: {
    setResources(state, action: PayloadAction<AnyResource[]>) {
      state.resources = action.payload;
      return state;
    },
    setFolders(state, action: PayloadAction<Folder[]>) {
      state.folders = action.payload;
      return state;
    },
    setSelectedResourceId(state, action: PayloadAction<string | null>) {
      state.selectedResourceId = action.payload;
      return state;
    },
    /**
     * Sets the one-shot `suppressNextViewAutoSwitch` flag (FR-3, FR-4,
     * OQ-4). Dispatched by `OrganizerCard`'s title-click `onSelect` handler
     * immediately before `setSelectedResourceId`, in the same event-handler
     * tick, so `AppShell.tsx`'s global auto-switch-to-edit-view effect can
     * skip its `setView` calls for that specific selection change.
     */
    setSuppressNextViewAutoSwitch(state, action: PayloadAction<boolean>) {
      state.suppressNextViewAutoSwitch = action.payload;
      return state;
    },
    addResource(state, action: PayloadAction<AnyResource>) {
      if (action.payload.type === "folder") {
        state.folders.push(action.payload as Folder);
        return state;
      }
      state.resources.push(action.payload);
      return state;
    },
    updateResource(
      state,
      action: PayloadAction<Partial<AnyResource> & { id: string }>,
    ) {
      const index = state.resources.findIndex(
        (r) => r.id === action.payload.id,
      );
      if (index !== -1) {
        state.resources[index] = {
          ...state.resources[index],
          ...action.payload,
        };
      }
      return state;
    },
    updateResources(
      state,
      action: PayloadAction<Array<Partial<AnyResource> & { id: string }>>,
    ) {
      const resourceMap = new Map(state.resources.map((r) => [r.id, r]));
      for (const update of action.payload) {
        if (resourceMap.has(update.id)) {
          resourceMap.set(update.id, {
            ...resourceMap.get(update.id)!,
            ...update,
          });
        }
      }
      state.resources = Array.from(resourceMap.values());
      return state;
    },
    updateFolder(
      state,
      action: PayloadAction<Partial<Folder> & { id: string }>,
    ) {
      const index = state.folders.findIndex((f) => f.id === action.payload.id);
      if (index !== -1) {
        state.folders[index] = { ...state.folders[index], ...action.payload };
      }
      return state;
    },
    updateFolders(
      state,
      action: PayloadAction<Array<Partial<Folder> & { id: string }>>,
    ) {
      const folderMap = new Map(state.folders.map((f) => [f.id, f]));
      for (const update of action.payload) {
        if (folderMap.has(update.id)) {
          folderMap.set(update.id, { ...folderMap.get(update.id)!, ...update });
        }
      }
      state.folders = Array.from(folderMap.values());
      return state;
    },
    /**
     * Removes a resource or folder — plus, when the target is a folder,
     * every descendant folder/resource beneath it — from client state.
     *
     * Deleting a folder cascades on disk (`softDeleteFolder`, Task 6); this
     * mirrors that cascade client-side using the same `collectFolderDescendantIds`
     * helper `app/(app)/page.tsx`'s delete handler already uses, so a
     * deleted folder's descendants no longer linger in the tree until the
     * next full reload (FR-3, Task 16).
     */
    removeResource(state, action: PayloadAction<string>) {
      const targetId = action.payload;
      const isFolder = state.folders.some((f) => f.id === targetId);
      const idsToRemove = isFolder
        ? collectFolderDescendantIds(state.folders, state.resources, targetId)
        : new Set([targetId]);
      state.resources = state.resources.filter((r) => !idsToRemove.has(r.id));
      state.folders = state.folders.filter((f) => !idsToRemove.has(f.id));
      return state;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadResources.fulfilled, (state, action) => {
      state.resources = action.payload;
      return state;
    });

    builder.addCase(renameMetadataFieldKey.fulfilled, (state, action) => {
      const { fieldKey: oldKey, newKey } = action.meta.arg;
      for (const resource of state.resources) {
        if (!resource.userMetadata) continue;
        resource.userMetadata = renameValueKey(
          resource.userMetadata,
          { oldKey, newKey },
          action.payload.isOldKeyKept,
        );
      }
    });
  },
});

export const {
  setResources,
  setSelectedResourceId,
  setSuppressNextViewAutoSwitch,
  updateResource,
  updateFolder,
  addResource,
  setFolders,
  updateResources,
  updateFolders,
  removeResource,
} = resourcesSlice.actions;
export default resourcesSlice.reducer;

export const selectResource = (state: ResourcesState) => {
  return (
    state.resources.find(
      (resource) => resource.id === state.selectedResourceId,
    ) ||
    state.folders.find((folder) => folder.id === state.selectedResourceId) ||
    null
  );
};

/**
 * Select all currently loaded resources. Note that this does not include folders, which are stored separately. Use `selectFoldersAndResources` if you want both.
 */
export const selectResources = (state: ResourcesState) => state.resources;

/**
 * Select all currently loaded folders. Note that this does not include resources, which are stored separately. Use `selectFoldersAndResources` if you want both.
 */
export const selectFolders = (state: ResourcesState) => state.folders;

/**
 * Select all currently loaded folders and resources as a single array. Note that this does not guarantee any particular order; if you want them sorted in a specific way, you should use `selectFolders` and `selectResources` separately and sort them in the selector or component.
 */
export const selectFoldersAndResources = createSelector(
  [selectFolders, selectResources],
  (folders, resources) => [...folders, ...resources],
);

/**
 * Select the one-shot `suppressNextViewAutoSwitch` flag (FR-3, FR-4, OQ-4).
 * Intended to be read once by `AppShell.tsx`'s auto-switch-to-edit-view
 * effect and immediately cleared afterward.
 */
export const selectSuppressNextViewAutoSwitch = (state: ResourcesState) =>
  state.suppressNextViewAutoSwitch;
