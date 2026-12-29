// Last Updated: 2026-03-11

/**
 * @module Page
 *
 * Root Next.js App Router page. Owns the top-level application state:
 * the list of known projects, the currently open project, and the selected
 * resource ID.
 *
 * Responsibilities:
 * - Fetches all existing projects from `GET /api/projects` on mount.
 * - Delegates project creation to {@link StartPage} / `handleCreate`.
 * - Opens a project from disk via `POST /api/project` in `handleOpen`.
 * - Mirrors relevant state into the Redux store so downstream components
 *   (ResourceTree, AppShell, Sidebar) can react without prop-drilling.
 * - Bridges resource-level CRUD actions (create / copy / delete / export)
 *   between the UI and the REST API and Redux store.
 *
 * Renders {@link StartPage} when no project is selected, and
 * {@link AppShell} with the open project's data otherwise.
 */
"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import useAppSelector, { useAppDispatch } from "../../src/store/hooks";
import {
  setProject,
  loadProject,
  setSelectedProjectId,
  addResource,
  removeResource,
  setProjects as setProjectsInStore,
  buildStoredProject,
  getProjectDirectoryId,
  selectActiveProjectDirectoryId,
} from "../../src/store/projectsSlice";
import { fetchSpellingState } from "../../src/store/spellingSlice";
import { fetchEntityAliasTable } from "../../src/store/entityAliasTableSlice";
import AppShell from "../../components/Layout/AppShell";
import type { ProjectGoalSavedHandler } from "../../components/Layout/ProjectSettingsDialog";
import StartPage, {
  type StartPageProjectEntry,
  type StartPageCreateResult,
} from "../../components/Start/StartPage";
import type { Folder, AnyResource } from "../../src/lib/models";
import type { MetadataValue, ResourceRef } from "../../src/lib/models/types";
import { toStartPageEntry } from "../../components/Start/list-entry-view";
import { listProjects, openProject } from "../../src/lib/api/projects";
import { writeLastOpenedProjectId } from "../../src/lib/capture-preferences";
import {
  checkWorkspaceLock,
  isSerializedLimitRefusal,
  resumeConversions,
  unlockWorkspace,
} from "../../src/store/cryptoSlice";
import {
  createResource,
  copyResource,
  deleteResource,
  deleteFolder,
  collectFolderDescendantIds,
  updateSidecar,
  uploadMediaResource,
} from "../../src/lib/api/resources";
import { DeleteRefusedError } from "../../src/lib/models/delete-errors";
import {
  setResources,
  loadResources,
  setSelectedResourceId as setResourceId,
  updateResource as updateResourceInStore,
  addResource as addResourceInStore,
  removeResource as removeResourceFromStore,
  setFolders,
  selectResource,
} from "../../src/store/resourcesSlice";
import { shallowEqual, useStore } from "react-redux";
import type { RootState } from "../../src/store/store";
import { trackSave } from "../../src/lib/pending-saves";
import { toastService } from "../../src/lib/toast-service";
import {
  notifyAfterSidecarSave,
  setGoalFilterActive,
} from "../../src/lib/sidecar-save-signal";
import { ResourceGoneError } from "../../src/lib/models/resource-gone-error";
import { setEditorConfig } from "../../src/store/editorConfigSlice";
import { exportMarkdown, exportText } from "../../src/lib/api/export";
import { useTrashRefresh } from "../../components/Layout/TrashRefreshContext";
import { useSharingLimits } from "../../components/Sharing/SharingLimitsContext";
import { useFollowFieldKeyRename } from "../../src/hooks/useFollowFieldKeyRename";
import {
  canQueriesFollow,
  renameQueryField,
} from "../../src/lib/models/field-key-references";

/**
 * Flat representation of a project that has been opened in the current session.
 *
 * Distinct from {@link StartPageProjectEntry} — this is populated directly
 * from the `POST /api/project` response and contains only the fields needed
 * for in-session resource mutations (sidecar updates, CRUD actions, etc.).
 */
interface SelectedProjectState {
  /** Stable unique identifier for the project. */
  id: string;
  /** Human-readable project name shown in the editor header. */
  name: string;
  /** Absolute path to the project root directory on disk. */
  rootPath: string;
  /** All folder entries belonging to the project. */
  folders: Folder[];
  /** All resource files (text documents, etc.) belonging to the project. */
  resources: AnyResource[];
  /** Optional project-level metadata from `project.json`. */
  metadata?: Record<string, MetadataValue>;
  /** Subset of project config needed by the editor shell (e.g. word count goal). */
  config?: {
    wordCountGoal?: number;
    dailyWordGoal?: number;
    goalFilter?: unknown;
    defaultRevisionName?: string;
  };
}

/**
 * Sidecar keys whose value Redux owns for the selected resource: their
 * controls write through `updateSidecar` and Redux, not this page's local
 * copies (see `updateResource`).
 */
const REDUX_OWNED_SIDECAR_KEYS: readonly string[] = [
  "resourceSubtype",
  "entityKind",
  "aliases",
  "wordCountGoal",
];

/**
 * Root application page.
 *
 * Manages the top-level project and resource state, coordinates API calls for
 * project/resource lifecycle, and mirrors changes into the Redux store.
 * Renders {@link StartPage} when no project is open, and {@link AppShell}
 * once the user has opened a project.
 *
 * @returns The root application page element.
 */
export default function Home(): JSX.Element {
  /** Triggers a browser file-save for the given blob at the given filename. */
  const downloadBlob = (blob: Blob, filename: string): void => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /** All projects known to the app, fetched from `GET /api/projects` on mount. */
  const [projects, setProjects] = useState<StartPageProjectEntry[]>([]);
  /** Whether the project list has been read; an empty list is not "no projects" until it has. */
  const [projectsStatus, setProjectsStatus] = useState<
    "loading" | "loaded" | "failed"
  >("loading");

  /**
   * The project currently open in the editor, or `null` when the user is
   * on the project-selection / start screen.
   */
  const [selectedProject, setSelectedProject] =
    useState<SelectedProjectState | null>(null);

  // Task 29 (FR-33): publish whether the open project has a goal filter, so
  // every sidecar save path can signal the footer (`sidecar-save-signal.ts`).
  const hasGoalFilter = Boolean(selectedProject?.config?.goalFilter);
  useEffect(() => {
    setGoalFilterActive(hasGoalFilter);
  }, [hasGoalFilter]);

  // This page's copy of the goal filter follows a renamed field key, so the
  // Writing Goals tab does not show, or save back, the old one.
  useFollowFieldKeyRename((rename) => {
    if (!rename.referencesFollowed || !canQueriesFollow(rename)) return;
    setSelectedProject((prev) =>
      prev?.config?.goalFilter
        ? {
            ...prev,
            config: {
              ...prev.config,
              goalFilter: renameQueryField(prev.config.goalFilter, rename),
            },
          }
        : prev,
    );
  });

  const selectedResource = useAppSelector(
    (state) => selectResource(state.resources),
    shallowEqual,
  );

  /**
   * The active project's on-disk directory basename — the `projectId` every
   * tenant-scoped resource route (ADR-017/018) expects. Not the same as
   * `selectedProject.id` (`project.json`'s internal `id`), which is a
   * separately generated UUID; see `selectActiveProjectDirectoryId`'s doc
   * comment in `projectsSlice.ts` for the FR12 distinction.
   */
  const activeProjectDirectoryId = useAppSelector(
    selectActiveProjectDirectoryId,
  );

  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const { refresh: refreshLimits } = useSharingLimits();

  // ── Encryption lock state ───────────────────────────────────────────────
  // The keyring lives server-side on web and desktop, so this mirrors what
  // `/api/encryption` reports. No key material is ever held here.
  const lockStatus = useAppSelector((state) => state.crypto.status);
  const encryptedProjectCount = useAppSelector(
    (state) => state.crypto.encryptedProjectIds.length,
  );
  const isUnlocking = useAppSelector((state) => state.crypto.isUnlocking);
  const unlockErrorMessage = useAppSelector(
    (state) => state.crypto.errorMessage,
  );

  /**
   * Loads all projects from the API and maps them into
   * {@link StartPageProjectEntry}-compatible view objects.
   */
  const refreshProjects = useCallback(async (): Promise<void> => {
    try {
      const entries = await listProjects();
      const data = entries.map(toStartPageEntry);

      if (Array.isArray(data)) {
        // An unusable entry is a folder id and a reason, not a project: it is
        // kept out of the store so nothing can select or open it.
        dispatch(setProjectsInStore(data.filter((entry) => !entry.isUnusable)));
        setProjects(data);
        setProjectsStatus("loaded");
      }
    } catch (err) {
      console.error("Error fetching projects:", err);
      setProjectsStatus("failed");
    }
  }, [dispatch]);

  const handleUnlock = useCallback(
    (passphrase: string) => {
      void dispatch(unlockWorkspace(passphrase))
        .unwrap()
        // Finish anything a crash left half-done, now that keys are available.
        // A refused or failed resume is recorded in the slice (shown by the
        // encryption settings); a refusal also re-reads the limits.
        .then(() =>
          dispatch(resumeConversions())
            .unwrap()
            .catch((error: unknown) => {
              if (isSerializedLimitRefusal(error)) void refreshLimits();
            }),
        )
        // Re-list: the entries currently on screen were fetched while locked,
        // so they carry no name by design (FR18). Without this the project
        // stays "Untitled Project" until something else refreshes the list.
        .then(() => refreshProjects())
        .catch(() => undefined);
    },
    [dispatch, refreshProjects, refreshLimits],
  );

  // Fetch existing projects on mount
  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects]);

  // Establish whether this workspace is encrypted at all. Until this resolves
  // the gate stays closed, so a user with no encryption is never prompted (FR4).
  useEffect(() => {
    void dispatch(checkWorkspaceLock());
  }, [dispatch]);

  /**
   * Called by {@link StartPage} after a new project has been successfully
   * created on disk.
   *
   * Adds the new project to the local project list, upserts it in the Redux
   * `projects` slice, sets it as the selected project, and hydrates the
   * `resources` slice with the scaffold's initial folders and resources.
   *
   * @param projectFiles - Creation result containing the project record,
   *   initial folder list, and any scaffolded resources.
   */
  const handleCreate = (projectFiles: StartPageCreateResult) => {
    setProjects((prev) => [
      {
        project: projectFiles.project,
        folders: projectFiles.folders,
        resources: projectFiles.resources,
      },
      ...prev,
    ]);
    // persist project in redux store and mark selected
    dispatch(
      setProject(
        buildStoredProject(
          projectFiles.project,
          (projectFiles as any).folders ?? [],
          (projectFiles as any).resources ?? [],
        ),
      ),
    );
    // Load the new project's styles, as handleOpen does; without this the
    // editor kept the previous project's (or the default) styles until reopen.
    dispatch(
      setEditorConfig({
        headings: projectFiles.project.config?.editorConfig?.headings ?? {},
        body: projectFiles.project.config?.editorConfig?.body,
      }),
    );
    dispatch(setSelectedProjectId(projectFiles.project.id));
    dispatch(setResources(projectFiles.resources));
    dispatch(setFolders(projectFiles.folders));
    // Load the new project's spelling lists and both alias-table copies, as
    // `loadProject` does on open (FR-46); without this the checker stayed
    // paused, and entity highlighting empty, until the project was reopened.
    const createdDirectoryId = getProjectDirectoryId(
      projectFiles.project.rootPath ?? "",
    );
    if (createdDirectoryId) {
      dispatch(fetchSpellingState(createdDirectoryId));
      dispatch(fetchEntityAliasTable(createdDirectoryId));
    }
    setSelectedProject({
      id: projectFiles.project.id,
      name: projectFiles.project.name,
      rootPath: projectFiles.project.rootPath ?? "",
      folders: (projectFiles as any).folders ?? [],
      resources: (projectFiles as any).resources ?? [],
      metadata: projectFiles.project.metadata,
      config: {
        wordCountGoal: projectFiles.project.config?.wordCountGoal,
        dailyWordGoal: projectFiles.project.config?.dailyWordGoal,
        goalFilter: projectFiles.project.config?.goalFilter,
        defaultRevisionName: projectFiles.project.config?.defaultRevisionName,
      },
    });
    toastService.success("Project created", projectFiles.project.name);
  };

  /**
   * Opens an existing project by its on-disk directory id.
   *
   * Calls `POST /api/project` with the project's directory id, hydrates the
   * Redux `projects` and `resources` slices with the response, and stores
   * the opened project in local `selectedProject` state so the editor shell
   * becomes visible.
   *
   * @param id - The project's on-disk directory basename (see
   *   `selectActiveProjectDirectoryId`'s doc comment in `projectsSlice.ts`),
   *   sent as the `projectId` request body field.
   * @throws {Error} When the HTTP response is not OK.
   */
  const handleOpen = async (id: string) => {
    const p = await openProject(id);
    // Remember it for the Capture box's default project (Feature 106, FR-12).
    // Returns false rather than throwing on a storage failure, so a failed
    // write never stops the project opening.
    writeLastOpenedProjectId(id);
    const storedProject = buildStoredProject(p.project, p.folders, p.resources);
    // Dispatch the load-flavored thunks (rather than the plain `setProject`
    // / `setResources` actions) so opening a project also triggers the
    // entity-alias-table refetch (FR-12 triggers 1 and 2; see
    // `entityAliasTableSlice.ts`).
    dispatch(loadProject(storedProject));
    dispatch(
      setEditorConfig({
        headings: p.project.config?.editorConfig?.headings ?? {},
        body: p.project.config?.editorConfig?.body,
      }),
    );
    dispatch(setSelectedProjectId(p.project.id));
    dispatch(
      loadResources({
        resources: p.resources,
        projectId: getProjectDirectoryId(storedProject.rootPath),
      }),
    );
    dispatch(setFolders(p.folders));
    setSelectedProject({
      id: p.project.id,
      name: p.project.name,
      rootPath: p.project.rootPath ?? "",
      folders: p.folders,
      resources: p.resources,
      metadata: p.project.metadata,
      config: {
        wordCountGoal: p.project.config?.wordCountGoal,
        dailyWordGoal: p.project.config?.dailyWordGoal,
        goalFilter: p.project.config?.goalFilter,
        defaultRevisionName: p.project.config?.defaultRevisionName,
      },
    });
  };

  /**
   * `StartPage`'s "Open Project" button wiring for `handleOpen`.
   *
   * `handleOpen` is async and can throw (`@throws` above); passed directly
   * as `onOpen`, a click fires it unawaited from a synchronous handler, so a
   * rejection (e.g. a locked or missing project) became an unhandled promise
   * rejection with no visible error — the writer's click appeared to do
   * nothing (POS task_8898ff5e). Mirrors the catch-and-report pattern already
   * used for `handleOpen`'s other two callers (`handleImportComplete` below,
   * and the Trash-restore effect), except this one surfaces a toast rather
   * than degrading silently, since here there is no other success signal
   * already shown to the writer.
   */
  const handleOpenFromStartPage = (id: string): void => {
    void handleOpen(id).catch((err) => {
      console.error("Error opening project:", err);
      toastService.error(
        "Cannot open project",
        err instanceof Error ? err.message : "Failed to open project",
      );
    });
  };

  // ── Trash-restore staleness fix ─────────────────────────────────────────
  // `selectedProject` above is local `useState`, hydrated once by
  // `handleOpen` and never otherwise kept in sync with a restore performed
  // from the Trash tab (`TrashView.tsx`), which only dispatches to Redux.
  // `TrashRefreshContext` (`components/Layout/TrashRefreshContext.tsx`)
  // carries a monotonic token bumped by `TrashView` after a successful
  // restore; when it changes here, re-run the same `handleOpen` path used
  // to open the project in the first place, rather than duplicating its
  // fetch/dispatch logic.
  const { refreshToken: trashRefreshToken } = useTrashRefresh();
  const isFirstTrashRefreshRender = useRef(true);
  useEffect(() => {
    // Skip the mount-time run: `refreshToken` starts at 0 and the initial
    // project load is already handled elsewhere (`handleOpen` is called
    // explicitly from `StartPage`/`handleImportComplete`), so reacting to
    // this effect's first invocation would fire a redundant re-open.
    if (isFirstTrashRefreshRender.current) {
      isFirstTrashRefreshRender.current = false;
      return;
    }
    // No project open yet (or none was ever opened this session) — nothing
    // to refresh. Guards against a restore notification arriving while the
    // writer is on the Start screen.
    if (!activeProjectDirectoryId) return;
    void handleOpen(activeProjectDirectoryId).catch((err) => {
      // Best-effort, mirroring `handleImportComplete`'s degrade: the
      // restore itself already succeeded and is reported by `TrashView`;
      // a failed refresh here only means the sidebar/local tree needs a
      // manual reload to catch up, same as the silent-catch behaviour this
      // replaces.
      console.error("Error refreshing project after Trash restore:", err);
    });
    // Only `trashRefreshToken` should re-trigger this effect — including
    // `handleOpen`/`activeProjectDirectoryId` would either recreate the
    // effect on every render (they're not memoized) or, worse, fire it
    // whenever the active project changes for unrelated reasons.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trashRefreshToken]);

  /**
   * Called by {@link StartPage} after a Scrivener import completes
   * successfully (Feature 43, Task 9 / FR-4, FR-7).
   *
   * Re-reads the project list via `refreshProjects` — the same
   * `GET /api/projects` re-read the app already does on every mount and on
   * every unlock — so the newly imported project appears before `handleOpen`
   * tries to open it, then opens it via the existing directory-id open flow.
   * Runs in that order so the writer lands in the freshly imported project
   * with no restart or manual refresh.
   *
   * `handleOpen` can throw (e.g. a `POST /api/project` failure); like
   * `refreshProjects` above, that failure is caught and logged here rather
   * than left to become an unhandled promise rejection — the import itself
   * already succeeded and the dialog has already reported that, so a failure
   * to auto-open is degraded, not surfaced as a new error.
   *
   * @param projectId - The imported project's on-disk directory id.
   */
  const handleImportComplete = async (projectId: string): Promise<void> => {
    await refreshProjects();
    try {
      await handleOpen(projectId);
    } catch (err) {
      console.error("Error opening imported project:", err);
    }
  };

  /**
   * Marks a resource as selected in both the Redux store and local state.
   *
   * Dispatches `setResourceId` so that the sidebar, editor, and other
   * resource-aware components can display the chosen resource.
   *
   * @param id - The ID of the resource to select.
   */
  const handleResourceSelect = (id: string) => {
    dispatch(setResourceId(id));
  };

  /**
   * Applies an immutable update to a single resource within the selected
   * project.
   *
   * The updated resource is:
   * 1. Persisted to the sidecar file via `POST /api/resource/:id/sidecar`.
   * 2. Dispatched to the Redux store via `updateResourceInStore`.
   * 3. Applied to both the `projects` list and `selectedProject` local state
   *    so the UI reflects the change immediately while the network call is
   *    in flight.
   *
   * @param resourceId - ID of the resource to update.
   * @param updater    - Pure function that receives the current resource and
   *   returns the updated version.
   */
  /**
   * Restores, in Redux and the local copies, the top-level keys an
   * unsaved edit changed, to their values from before the edit. Only those
   * keys are touched, so values updated elsewhere in the meantime (the
   * canonical save's word count, for example) are kept.
   */
  const revertUnsavedChange = (
    resourceId: string,
    before: AnyResource,
    sent: AnyResource,
  ): void => {
    const previous = before as unknown as Record<string, unknown>;
    const changed = sent as unknown as Record<string, unknown>;
    const restore: Record<string, unknown> = {};
    for (const key of new Set([
      ...Object.keys(previous),
      ...Object.keys(changed),
    ])) {
      if (key === "id" || key === "wordCount") continue;
      if (previous[key] !== changed[key]) restore[key] = previous[key];
    }
    if (Object.keys(restore).length === 0) return;
    const patch = { ...restore, id: resourceId } as Partial<AnyResource> & {
      id: string;
    };
    dispatch(updateResourceInStore(patch));
    const restoreIn = (r: AnyResource): AnyResource =>
      r.id === resourceId ? ({ ...r, ...restore } as AnyResource) : r;
    setProjects((prev) =>
      prev.map((p) => ({ ...p, resources: p.resources.map(restoreIn) })),
    );
    setSelectedProject((prev) =>
      prev ? { ...prev, resources: prev.resources.map(restoreIn) } : prev,
    );
  };

  const updateResource = (
    resourceId: string,
    updater: (r: AnyResource) => AnyResource,
  ): void => {
    if (!selectedProject) return;
    const resource = selectedProject.resources.find((r) => r.id === resourceId);
    if (!resource) {
      console.warn(
        `updateResource: resource ${resourceId} not found in selectedProject`,
      );
      return;
    }

    // Feature 72 FR-32 (subtype) and Feature 93 Gate 6 (entity and goal keys).
    // The sidebar's subtype control, the Remove Entity control and the
    // word-count goal control write `resourceSubtype`, `entityKind`, `aliases`
    // and `wordCountGoal` through `updateSidecar` and Redux, not through this
    // page's local resource copies, so those copies can hold an older value
    // (or none). Overlay the Redux value onto whatever `updater` returns so
    // this whole-resource write neither restores a replaced value nor
    // resurrects a cleared one: a key `undefined` in Redux is deleted from
    // the payload, otherwise the Redux value is used. Other keys are
    // deliberately not reconciled.
    //
    // Feature 109: an Organizer field drop patches Redux's `userMetadata`
    // (and subtype) only. The updater builds the new `userMetadata` from the
    // copy it is given, so it is given the Redux `userMetadata`; otherwise the
    // whole-object write would put the older local values back (measured in
    // tests/page-stale-sidecar-save.test.tsx).
    //
    // The Redux copy of the resource being written, read now: a date box can
    // commit for an item that is no longer selected.
    const stored = store
      .getState()
      .resources.resources.find((r) => r.id === resourceId);
    const applyUpdate = (
      r: AnyResource,
      change: (current: AnyResource) => AnyResource = updater,
    ): AnyResource => {
      const updated = change(
        stored
          ? ({ ...r, userMetadata: stored.userMetadata } as AnyResource)
          : r,
      );
      if (!stored) return updated;
      const next: Record<string, unknown> = { ...updated };
      const fromRedux = stored as unknown as Record<string, unknown>;
      for (const key of REDUX_OWNED_SIDECAR_KEYS) {
        if (fromRedux[key] === undefined) {
          delete next[key];
        } else {
          next[key] = fromRedux[key];
        }
      }
      // Feature 87 (D-26/D-29), word count only. A canonical save updates the
      // word count in Redux (`useCanonicalAutosave`), not in this page's local
      // resource copies. Carrying the Redux value here keeps the request
      // payload and the copy written back to Redux consistent with Redux's
      // value (tests/f87-status-wordcount-experiment.test.tsx fails on both
      // without it). The server drops a client-sent `wordCount` regardless
      // (`updateSidecarCore`), so this does not decide the stored value.
      const savedWordCount = (stored as { wordCount?: number }).wordCount;
      if (typeof savedWordCount === "number") {
        next.wordCount = savedWordCount;
      }
      return next as unknown as AnyResource;
    };

    if (activeProjectDirectoryId) {
      const sent = applyUpdate(resource);
      const before = applyUpdate(resource, (current) => current);
      const save = updateSidecar(resourceId, activeProjectDirectoryId, sent)
        .then(() => {
          // FR-33: a field edit can change which documents the goal filter
          // counts, so the footer re-reads, but only while a filter is set.
          notifyAfterSidecarSave();
          return true;
        })
        .catch((err) => {
          // The resource was moved to Trash while this save was in flight; the
          // server refused it rather than bring the resource back
          // (note_131ecc62). The writer deleted it, so nothing is reported.
          if (err instanceof ResourceGoneError) return true;
          console.error("Error updating resource metadata:", err);
          // The change is already on screen; a failed save used to leave it
          // there with no message, and it was gone after a reload (measured,
          // note_13ae633c). Put back the keys this edit changed and say so.
          revertUnsavedChange(resourceId, before, sent);
          toastService.error(
            "Change not saved",
            `Your change to \u201C${resource.name}\u201D could not be saved and was undone. Try again.`,
          );
          return false;
        });
      // A window close waits for this save, and is told if it failed.
      trackSave(save);
    } else {
      console.error(
        "updateResource: no active project directory id; sidecar not persisted",
      );
    }

    dispatch(updateResourceInStore(applyUpdate(resource)));

    setProjects((prev) =>
      prev.map((p) => {
        if (p.project.id !== selectedProject.id) return p;

        const resources = p.resources.map((r) =>
          r.id === resourceId ? applyUpdate(r) : r,
        );
        return { ...p, resources };
      }),
    );

    // Also update the local selectedProject reference so UI reflects changes immediately
    setSelectedProject((prev) => {
      if (!prev || prev.id !== selectedProject.id) return prev;
      const resources = prev.resources.map((r) =>
        r.id === resourceId ? applyUpdate(r) : r,
      );
      return { ...prev, resources, updatedAt: new Date().toISOString() };
    });
  };

  /**
   * Updates the free-text notes field in a resource's metadata.
   *
   * @param text       - New notes content.
   * @param resourceId - ID of the target resource.
   */
  const handleChangeSynopsis = (text: string, resourceId: string) => {
    updateResource(resourceId, (r) => ({
      ...r,
      userMetadata: { ...r.userMetadata, synopsis: text },
    }));
  };

  const handleChangeNotes = (text: string, resourceId: string) => {
    updateResource(resourceId, (r) => ({
      ...r,
      userMetadata: { ...r.userMetadata, notes: text },
    }));
  };

  /**
   * Updates the status in a resource's metadata (Feature 99 FR-3).
   *
   * A string is stored as `userMetadata.status`. `null` is "No status": the
   * key is left out of `userMetadata`, which `updateSidecarCore` replaces
   * wholesale, so no `clearKeys` is sent (it deletes top-level keys only).
   *
   * @param status     - The chosen status label, or `null` for none.
   * @param resourceId - ID of the target resource.
   */
  const handleChangeStatus = (status: string | null, resourceId: string) => {
    updateResource(resourceId, (r) => {
      if (status !== null) {
        return { ...r, userMetadata: { ...r.userMetadata, status } };
      }
      const rest = { ...r.userMetadata };
      delete rest.status;
      return { ...r, userMetadata: rest };
    });
  };

  const handleChangeDynamicMetadata = (
    metadata: Record<string, string[]>,
    resourceId: string,
  ) => {
    updateResource(resourceId, (r) => ({
      ...r,
      userMetadata: { ...r.userMetadata, ...metadata },
    }));
  };

  /**
   * Updates the point-of-view (POV) character field in a resource's metadata.
   *
   * @param pov        - Name of the POV character, or `null` to clear it.
   * @param resourceId - ID of the target resource.
   */
  const handleChangePOV = (pov: ResourceRef, resourceId: string) => {
    updateResource(resourceId, (r) => ({
      ...r,
      userMetadata: { ...r.userMetadata, pov },
    }));
  };

  const handleChangeStoryDate = (date: string, resourceId: string) => {
    updateResource(resourceId, (r) => ({
      ...r,
      userMetadata: { ...r.userMetadata, storyDate: date },
    }));
  };

  const handleChangeStoryDuration = (
    duration: number | null,
    resourceId: string,
  ) => {
    updateResource(resourceId, (r) => ({
      ...r,
      userMetadata: { ...r.userMetadata, storyDuration: duration },
    }));
  };

  const handleChangeStoryEndDate = (
    endDate: string | null,
    resourceId: string,
  ) => {
    updateResource(resourceId, (r) => ({
      ...r,
      userMetadata: { ...r.userMetadata, storyEndDate: endDate },
    }));
  };

  /**
   * Adds a created non-folder resource to the projects list and to the local
   * `selectedProject` state. Shared by the tree's create action and by views
   * that create a resource themselves (the Sources view, Feature 103 FR-16),
   * so both leave the page's state the same. Selection and the resources
   * slice stay with each caller.
   */
  const recordCreatedResource = (res: AnyResource): void => {
    if (!selectedProject) return;
    dispatch(
      // This addResource is deprecated
      addResource({
        projectId: selectedProject.id,
        resource: {
          id: res.id,
          userMetadata: res.userMetadata,
          name: res.name,
          folderId: res.folderId ?? null,
        } as any,
      }),
    );
    setSelectedProject((prev) =>
      prev
        ? { ...prev, resources: [...prev.resources, res] as AnyResource[] }
        : prev,
    );
  };

  /**
   * Dispatches a CRUD or utility action on a resource.
   *
   * Supported actions:
   * - `"create"` — POSTs a new resource to `POST /api/resource`, adds it to
   *   the Redux store, and marks it as selected.
   * - `"copy"` / `"duplicate"` — Clones the resource on disk via
   *   `POST /api/resource/:id` and appends the copy to local state.
   * - `"delete"` — Removes the resource from disk and from local + Redux state.
   * - `"export"` — Shows a placeholder export alert (not yet implemented).
   *
   * @param action     - The action to perform.
   * @param resourceId - ID of the target resource (required for all actions
   *   except `"create"`).
   * @param opts       - Additional options for the `"create"` action:
   *   - `type`     — Resource type (e.g. `"text"`, `"folder"`).
   *   - `title`    — Initial display name for the new resource.
   *   - `folderId` — ID of the parent folder, if any.
   */
  const handleResourceAction = async (
    action:
      | "create"
      | "rename"
      | "copy"
      | "duplicate"
      | "delete"
      | "export"
      | "smart-folder",
    resourceId?: string,
    opts?: {
      /** Resource type to create (e.g. `"text"` or `"folder"`). */
      type?: string;
      /** Initial display name for the new resource. */
      title?: string;
      /** Parent folder ID for the new resource. */
      folderId?: string;
      /** Resolved leaf resource IDs to export (used by the export action). */
      resourceIds?: string[];
      /** Output format for the export action; defaults to plain text. */
      format?: "txt" | "md";
    },
  ) => {
    if (!selectedProject) return;
    // `activeProjectDirectoryId` is the on-disk directory basename required
    // by every tenant-scoped resource route (ADR-017/018) — see its doc
    // comment above for the FR12 distinction from `selectedProject.id`.
    if (!activeProjectDirectoryId) return;
    const projectId = activeProjectDirectoryId;

    if (action === "create") {
      const title = opts?.title ?? "New Resource";
      const targetFolderId = opts?.folderId ?? null;
      const allItems = [
        ...selectedProject.resources,
        ...selectedProject.folders,
      ] as AnyResource[];
      const siblings = allItems.filter((r) => {
        const effectiveParentId =
          r.type === "folder"
            ? ((r as Folder).parentId ?? r.folderId ?? null)
            : (r.folderId ?? null);
        return effectiveParentId === targetFolderId;
      });
      const maxSiblingOrder = siblings.reduce(
        (max, s) => Math.max(max, s.orderIndex ?? 0),
        -1,
      );
      const payload = {
        name: title,
        folderId: targetFolderId,
        type: opts?.type ?? "text",
        orderIndex: maxSiblingOrder + 1,
      };

      if (opts?.type === "text" || !opts?.type) {
        // `text` is not declared on the minimal payload type; cast to
        // pass the extended shape through to the API.
        (payload as any).text = { plainText: "", tiptap: undefined };
      }

      const resBody = await createResource(projectId, payload);
      const res: AnyResource = resBody.resource;
      dispatch(addResourceInStore(res));
      if (opts?.type === "folder") {
        setSelectedProject((prev) =>
          prev ? { ...prev, folders: [...prev.folders, res as Folder] } : prev,
        );
      } else {
        recordCreatedResource(res);
        dispatch(setResourceId(res.id));
      }

      toastService.success(
        "Resource created",
        `${opts?.title ?? "New Resource"} created`,
      );
      if (resBody.notice !== undefined) {
        toastService.error("Source not left out of compile", resBody.notice, {
          id: "source-not-excluded-from-compile",
        });
      }
      return;
    }

    if (action === "copy" || action === "duplicate") {
      if (!resourceId) return;
      const src = selectedProject.resources.find((r) => r.id === resourceId);
      if (!src) return;
      const newName = opts?.title ?? `${src.name} (Copy)`;

      const { resource: newResource, notice } = await copyResource(
        resourceId,
        newName,
        projectId,
      );

      dispatch(addResourceInStore(newResource as AnyResource));
      setProjects((prev) =>
        prev.map((p) =>
          p.project.id === selectedProject.id
            ? {
                ...p,
                resources: [...p.resources, newResource] as AnyResource[],
              }
            : p,
        ),
      );
      setSelectedProject((prev) =>
        prev
          ? {
              ...prev,
              resources: [...prev.resources, newResource] as AnyResource[],
            }
          : prev,
      );
      toastService.success("Resource copied", newResource.name as string);
      if (notice !== undefined) {
        toastService.error("Source not left out of compile", notice, {
          id: "source-not-excluded-from-compile",
        });
      }
      return;
    }

    if (action === "delete") {
      if (!resourceId) return;

      const deletedFolder = selectedProject.folders.find(
        (f) => f.id === resourceId,
      );

      if (deletedFolder) {
        // Deleting a folder cascades to every descendant folder/resource
        // (Task 6's `softDeleteFolder`); compute that same descendant set
        // client-side so local + Redux state no longer shows orphaned
        // children after the delete (FR-3, Task 13).
        const idsToRemove = collectFolderDescendantIds(
          selectedProject.folders,
          selectedProject.resources,
          resourceId,
        );

        try {
          await deleteFolder(resourceId, projectId);
        } catch (err) {
          toastService.error(
            "Folder not deleted",
            err instanceof DeleteRefusedError
              ? err.message
              : `Failed to delete ${deletedFolder.name}`,
          );
          return;
        }

        setProjects((prev) =>
          prev.map((p) =>
            p.project.id === selectedProject.id
              ? {
                  ...p,
                  folders: p.folders.filter((f) => !idsToRemove.has(f.id)),
                  resources: p.resources.filter((r) => !idsToRemove.has(r.id)),
                }
              : p,
          ),
        );
        setSelectedProject((prev) =>
          prev
            ? {
                ...prev,
                folders: prev.folders.filter((f) => !idsToRemove.has(f.id)),
                resources: prev.resources.filter((r) => !idsToRemove.has(r.id)),
                updatedAt: new Date().toISOString(),
              }
            : prev,
        );
        for (const id of idsToRemove) {
          dispatch(
            removeResource({ projectId: selectedProject.id, resourceId: id }),
          );
          dispatch(removeResourceFromStore(id));
        }
        toastService.success("Folder deleted", deletedFolder.name);
        return;
      }

      const resourceName =
        selectedProject.resources.find((r) => r.id === resourceId)?.name ??
        "Resource";

      try {
        await deleteResource(resourceId, projectId);
      } catch (err) {
        toastService.error(
          "Resource not deleted",
          err instanceof DeleteRefusedError
            ? err.message
            : `Failed to delete ${resourceName}`,
        );
        return;
      }

      setProjects((prev) =>
        prev.map((p) =>
          p.project.id === selectedProject.id
            ? {
                ...p,
                resources: p.resources.filter((r) => r.id !== resourceId),
              }
            : p,
        ),
      );
      setSelectedProject((prev) =>
        prev
          ? {
              ...prev,
              resources: prev.resources.filter((r) => r.id !== resourceId),
              updatedAt: new Date().toISOString(),
            }
          : prev,
      );
      // update redux store
      dispatch(removeResource({ projectId: selectedProject.id, resourceId }));
      dispatch(removeResourceFromStore(resourceId));
      toastService.success("Resource deleted", resourceName);
      return;
    }

    if (action === "export") {
      const resolvedIds: string[] =
        opts?.resourceIds ?? (resourceId ? [resourceId] : []);
      if (resolvedIds.length === 0) return;

      const exportNode =
        selectedProject.resources.find((x) => x.id === resourceId) ??
        selectedProject.folders.find((x) => x.id === resourceId);
      const exportName = exportNode?.name ?? "export";

      const resourcesMeta = resolvedIds.map((id) => {
        const r = selectedProject.resources.find((x) => x.id === id);
        return {
          id,
          name: r?.name ?? id,
          type: (r as { type?: string } | undefined)?.type ?? "text",
        };
      });

      // Markdown export needs each resource's TipTap document (not the cached
      // plaintext), so it goes through the server route which loads the doc and
      // serializes it, returning the file plus any loss warnings.
      if (opts?.format === "md") {
        const { markdown, filename, warnings } = await exportMarkdown({
          projectId,
          resourceIds: resolvedIds,
          resources: resourcesMeta,
          exportName,
        });

        downloadBlob(
          new Blob([markdown], { type: "text/markdown;charset=utf-8" }),
          filename,
        );
        toastService.success("Exported", filename);
        if (warnings.length > 0) {
          toastService.info(
            `Some formatting couldn't be represented in Markdown: ${warnings
              .map((w) => w.label)
              .join(", ")}`,
          );
        }
        return;
      }

      // Plain-text export goes through the server route so it reads each
      // resource's current saved content from disk, matching the Markdown path.
      // Using the client-side `plaintext` snapshot here would miss text typed
      // after the project was opened (it is only refreshed on project reload).
      const { text, filename } = await exportText({
        projectId,
        resourceIds: resolvedIds,
        resources: resourcesMeta,
        exportName,
      });

      downloadBlob(
        new Blob([text], { type: "text/plain;charset=utf-8" }),
        filename,
      );
      toastService.success("Exported", filename);
      return;
    }
  };

  const handleMediaCreate = async (
    file: File,
    opts: { title: string; folderId?: string },
  ): Promise<void> => {
    if (!selectedProject || !activeProjectDirectoryId) return;
    const { resource } = await uploadMediaResource(
      activeProjectDirectoryId,
      file,
      opts,
    );
    dispatch(addResourceInStore(resource));
    dispatch(
      addResource({
        projectId: selectedProject.id,
        resource: {
          id: resource.id,
          userMetadata: resource.userMetadata,
          name: resource.name,
          folderId: resource.folderId ?? null,
        } as any,
      }),
    );
    setSelectedProject((prev) =>
      prev
        ? { ...prev, resources: [...prev.resources, resource] as AnyResource[] }
        : prev,
    );
    dispatch(setResourceId(resource.id));
    toastService.success("Resource created", resource.name);
  };

  /** Applies a saved writing goal to the open project's config (D-14). */
  const handleProjectGoalSaved: ProjectGoalSavedHandler = (key, goal): void => {
    setSelectedProject((prev) =>
      prev
        ? { ...prev, config: { ...prev.config, [key]: goal ?? undefined } }
        : prev,
    );
  };

  const handleCloseProject = (): void => {
    setSelectedProject(null);
    dispatch(setSelectedProjectId(null));
    dispatch(setEditorConfig({ headings: {}, body: undefined }));
    dispatch(setResourceId(null));
    dispatch(setResources([]));
    dispatch(setFolders([]));
    void refreshProjects();
  };

  return (
    <AppShell
      showSidebars={Boolean(selectedProject)}
      resources={selectedProject?.resources}
      folders={selectedProject?.folders}
      project={selectedProject as any}
      onResourceSelect={handleResourceSelect}
      onResourceAction={handleResourceAction}
      onResourceCreated={recordCreatedResource}
      onCloseProject={handleCloseProject}
      onProjectGoalSaved={handleProjectGoalSaved}
      onMediaCreateConfirmed={handleMediaCreate}
      selectedResourceId={selectedResource?.id ?? null}
      onChangeSynopsis={handleChangeSynopsis}
      onChangeNotes={handleChangeNotes}
      onChangeStatus={handleChangeStatus}
      onChangeDynamicMetadata={handleChangeDynamicMetadata}
      onChangePOV={handleChangePOV}
      onChangeStoryDate={handleChangeStoryDate}
      onChangeStoryDuration={handleChangeStoryDuration}
      onChangeStoryEndDate={handleChangeStoryEndDate}
    >
      {!selectedProject ? (
        <StartPage
          projects={projects}
          projectsStatus={projectsStatus}
          onCreate={handleCreate}
          onOpen={handleOpenFromStartPage}
          lockStatus={
            lockStatus === "locked" || lockStatus === "unlocked"
              ? lockStatus
              : "absent"
          }
          encryptedProjectCount={encryptedProjectCount}
          isUnlocking={isUnlocking}
          unlockErrorMessage={unlockErrorMessage}
          onUnlock={handleUnlock}
          onImportComplete={handleImportComplete}
        />
      ) : (
        <section className="p-6">
          <h1 className="text-2xl font-semibold">{selectedProject.name}</h1>
          <p className="mt-4 text-gw-secondary">
            Open a resource from the left-hand contents list, or create a new
            resource to get started.
          </p>
        </section>
      )}
    </AppShell>
  );
}
