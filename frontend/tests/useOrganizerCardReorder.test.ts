import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { AnyResource, Folder } from "../src/lib/models";
import type { AppDispatch } from "../src/store/store";

vi.mock("../src/store/resourcesSlice", () => ({
  updateFolders: (payload: unknown) => ({
    type: "resources/updateFolders",
    payload,
  }),
  updateResources: (payload: unknown) => ({
    type: "resources/updateResources",
    payload,
  }),
  persistReorder: (payload: unknown) => ({
    type: "projects/persistReorder",
    payload,
  }),
}));

import { useOrganizerCardReorder } from "../components/WorkArea/Views/OrganizerView/useOrganizerCardReorder";
import { resolveOrderDrop } from "../components/WorkArea/Views/OrganizerView/organizerOrderDrop";
import { listChildrenSource } from "../components/WorkArea/Views/OrganizerView/organizerSource";
import {
  createResourceCore,
  reorderResourcesCore,
  type ReorderResourcesInput,
} from "../src/lib/models/resource-crud-core";
import { loadProjectCore } from "../src/lib/models/project-crud-core";
import { writeResourceToFile } from "../src/lib/models/resource-persistence";
import { flushIndexer } from "../src/lib/models/indexer-queue";
import { generateUUID } from "../src/lib/models/uuid";
import { createAndAssertProject } from "./unit/helpers/project-creator";
import { removeDirRetry } from "./unit/helpers/fs-utils";

const BROWSED_FOLDER_ID = "folder-browsed";

function makeFolder(id: string, orderIndex: number): Folder {
  return {
    id,
    type: "folder",
    name: id,
    parentId: BROWSED_FOLDER_ID,
    folderId: BROWSED_FOLDER_ID,
    orderIndex,
  } as unknown as Folder;
}

function makeResource(id: string, orderIndex: number): AnyResource {
  return {
    id,
    type: "text",
    name: id,
    folderId: BROWSED_FOLDER_ID,
    orderIndex,
  } as unknown as AnyResource;
}

describe("useOrganizerCardReorder", () => {
  let dispatchMock: ReturnType<typeof vi.fn>;
  let dispatch: AppDispatch;
  const currentProject = { id: "proj-1", rootPath: "/tmp/proj-1" };
  const projectDirectoryId = "proj-1-dir";

  beforeEach(() => {
    dispatchMock = vi.fn();
    dispatch = dispatchMock as unknown as AppDispatch;
  });

  it("assigns a dense, zero-based orderIndex sequence for an all-folder set", () => {
    const allChildren = [
      makeFolder("f1", 0),
      makeFolder("f2", 1),
      makeFolder("f3", 2),
    ];
    const reorder = useOrganizerCardReorder({
      dispatch,
      currentProject,
      projectDirectoryId,
      browsedFolderId: BROWSED_FOLDER_ID,
      allChildren,
    });

    reorder(["f3", "f1", "f2"]);

    const updateFoldersCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "resources/updateFolders",
    );
    expect(updateFoldersCall).toBeDefined();
    const folderOrder = updateFoldersCall![0].payload as Array<{
      id: string;
      orderIndex: number;
    }>;
    expect(folderOrder.map((f) => f.orderIndex)).toEqual([0, 1, 2]);
    expect(folderOrder.map((f) => f.id)).toEqual(["f3", "f1", "f2"]);

    const updateResourcesCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "resources/updateResources",
    );
    expect(updateResourcesCall).toBeUndefined();
  });

  it("assigns a dense, zero-based orderIndex sequence for an all-resource set", () => {
    const allChildren = [
      makeResource("r1", 0),
      makeResource("r2", 1),
      makeResource("r3", 2),
    ];
    const reorder = useOrganizerCardReorder({
      dispatch,
      currentProject,
      projectDirectoryId,
      browsedFolderId: BROWSED_FOLDER_ID,
      allChildren,
    });

    reorder(["r2", "r3", "r1"]);

    const updateResourcesCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "resources/updateResources",
    );
    expect(updateResourcesCall).toBeDefined();
    const resourceOrder = updateResourcesCall![0].payload as Array<{
      id: string;
      orderIndex: number;
    }>;
    expect(resourceOrder.map((r) => r.orderIndex)).toEqual([0, 1, 2]);
    expect(resourceOrder.map((r) => r.id)).toEqual(["r2", "r3", "r1"]);

    const updateFoldersCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "resources/updateFolders",
    );
    expect(updateFoldersCall).toBeUndefined();
  });

  it("uses a single running counter across a mixed folder+resource set", () => {
    const allChildren = [
      makeFolder("f1", 0),
      makeResource("r1", 1),
      makeFolder("f2", 2),
      makeResource("r2", 3),
    ];
    const reorder = useOrganizerCardReorder({
      dispatch,
      currentProject,
      projectDirectoryId,
      browsedFolderId: BROWSED_FOLDER_ID,
      allChildren,
    });

    // New order: r2, f1, r1, f2
    reorder(["r2", "f1", "r1", "f2"]);

    const updateFoldersCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "resources/updateFolders",
    );
    const updateResourcesCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "resources/updateResources",
    );
    expect(updateFoldersCall).toBeDefined();
    expect(updateResourcesCall).toBeDefined();

    const folderOrder = updateFoldersCall![0].payload as Array<{
      id: string;
      orderIndex: number;
      folderId?: string | null;
      parentId?: string | null;
    }>;
    const resourceOrder = updateResourcesCall![0].payload as Array<{
      id: string;
      orderIndex: number;
      folderId?: string | null;
    }>;

    // r2 is index 0, f1 is index 1, r1 is index 2, f2 is index 3 — a single
    // running counter over the combined new-order walk.
    expect(resourceOrder.find((r) => r.id === "r2")!.orderIndex).toBe(0);
    expect(folderOrder.find((f) => f.id === "f1")!.orderIndex).toBe(1);
    expect(resourceOrder.find((r) => r.id === "r1")!.orderIndex).toBe(2);
    expect(folderOrder.find((f) => f.id === "f2")!.orderIndex).toBe(3);

    // No re-parenting: every entry's folderId/parentId is the browsed
    // folder's own id.
    for (const f of folderOrder) {
      expect(f.folderId).toBe(BROWSED_FOLDER_ID);
      expect(f.parentId).toBe(BROWSED_FOLDER_ID);
    }
    for (const r of resourceOrder) {
      expect(r.folderId).toBe(BROWSED_FOLDER_ID);
    }
  });

  it("dispatches persistReorder with the browsed folder's id as folderId for every entry", () => {
    const allChildren = [makeFolder("f1", 0), makeResource("r1", 1)];
    const reorder = useOrganizerCardReorder({
      dispatch,
      currentProject,
      projectDirectoryId,
      browsedFolderId: BROWSED_FOLDER_ID,
      allChildren,
    });

    reorder(["r1", "f1"]);

    const persistCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "projects/persistReorder",
    );
    expect(persistCall).toBeDefined();
    const payload = persistCall![0].payload as {
      projectId: string;
      folderOrder: Array<{ id: string; folderId?: string | null }>;
      resourceOrder: Array<{ id: string; folderId?: string | null }>;
    };
    expect(payload.projectId).toBe(projectDirectoryId);
    expect(payload).not.toHaveProperty("projectRoot");
    for (const f of payload.folderOrder) {
      expect(f.folderId).toBe(BROWSED_FOLDER_ID);
    }
    for (const r of payload.resourceOrder) {
      expect(r.folderId).toBe(BROWSED_FOLDER_ID);
    }
  });

  it("does not dispatch persistReorder when currentProject is missing", () => {
    const allChildren = [makeResource("r1", 0), makeResource("r2", 1)];
    const reorder = useOrganizerCardReorder({
      dispatch,
      currentProject: null,
      projectDirectoryId,
      browsedFolderId: BROWSED_FOLDER_ID,
      allChildren,
    });

    reorder(["r2", "r1"]);

    const persistCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "projects/persistReorder",
    );
    expect(persistCall).toBeUndefined();
    // The optimistic update still happens.
    const updateResourcesCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "resources/updateResources",
    );
    expect(updateResourcesCall).toBeDefined();
  });

  it("does not dispatch persistReorder when the directory id is missing", () => {
    const allChildren = [makeResource("r1", 0), makeResource("r2", 1)];
    const reorder = useOrganizerCardReorder({
      dispatch,
      currentProject,
      projectDirectoryId: null,
      browsedFolderId: BROWSED_FOLDER_ID,
      allChildren,
    });

    reorder(["r2", "r1"]);

    const persistCall = dispatchMock.mock.calls.find(
      (call) => call[0].type === "projects/persistReorder",
    );
    expect(persistCall).toBeUndefined();
  });
});

describe("an As written drag saved and loaded again (telling-and-date-order SR-22)", () => {
  const originalProjectsDir = process.env.GETWRITE_PROJECTS_DIR;
  let projectsDir: string | null = null;

  afterEach(async () => {
    await flushIndexer();
    if (originalProjectsDir === undefined) {
      delete process.env.GETWRITE_PROJECTS_DIR;
    } else {
      process.env.GETWRITE_PROJECTS_DIR = originalProjectsDir;
    }
    if (projectsDir) await removeDirRetry(projectsDir);
  });

  /** A folder holding, by position: DocA, Folder1, DocB, Folder2, DocC. */
  async function makeProject() {
    projectsDir = await fs.mkdtemp(path.join(os.tmpdir(), "gw-as-written-"));
    process.env.GETWRITE_PROJECTS_DIR = projectsDir;
    const projectId = generateUUID();
    const projectRoot = path.join(projectsDir, projectId);
    const created = await createAndAssertProject(
      { id: "as-written", name: "P", folders: [{ name: "Workspace" }] },
      { projectRoot, name: "P" },
    );
    const parentId = created.folders[0].id;
    const names = ["DocA", "Folder1", "DocB", "Folder2", "DocC"];
    const ids: string[] = [];
    for (const name of names) {
      if (name.startsWith("Folder")) {
        const id = generateUUID();
        await writeResourceToFile(projectRoot, {
          id,
          type: "folder",
          name,
          slug: name.toLowerCase(),
          createdAt: new Date().toISOString(),
          userMetadata: {},
          parentId,
        } as Folder);
        ids.push(id);
      } else {
        const doc = await createResourceCore(projectId, {
          type: "text",
          name,
          folderId: parentId,
          text: { plainText: name },
        });
        ids.push(doc.id);
      }
    }
    const isFolder = (i: number) => names[i].startsWith("Folder");
    await reorderResourcesCore(projectId, {
      folderOrder: ids.flatMap((id, i) =>
        isFolder(i) ? [{ id, orderIndex: i, folderId: parentId }] : [],
      ),
      resourceOrder: ids.flatMap((id, i) =>
        isFolder(i) ? [] : [{ id, orderIndex: i, folderId: parentId }],
      ),
    });
    return { projectId, parentId };
  }

  /** The folder's cards as the Organizer lists them in As written, from disk. */
  async function readAsWritten(projectId: string, parentId: string) {
    const loaded = await loadProjectCore(projectId);
    const folders = loaded.folders as Folder[];
    const all: AnyResource[] = [
      ...folders.map((f) => ({ ...f, type: "folder" as const })),
      ...(loaded.resources as unknown as AnyResource[]),
    ];
    return listChildrenSource(parentId, all, "as-written").cards;
  }

  it.each([
    ["DocC", "DocA", ["DocC", "DocA", "Folder1", "DocB", "Folder2"]],
    ["Folder1", "DocC", ["DocA", "DocB", "Folder2", "DocC", "Folder1"]],
    ["Folder2", "Folder1", ["DocA", "Folder2", "Folder1", "DocB", "DocC"]],
  ])("saves %s dropped on %s", async (moved, target, expected) => {
    const { projectId, parentId } = await makeProject();
    const before = await readAsWritten(projectId, parentId);
    expect(before.map((c) => c.name)).toEqual([
      "DocA",
      "Folder1",
      "DocB",
      "Folder2",
      "DocC",
    ]);
    const idOf = (name: string) => before.find((c) => c.name === name)!.id;
    const siblingIds = before.map((c) => c.id);

    const result = resolveOrderDrop({
      source: { kind: "folder", scope: "children" },
      order: "as-written",
      filterActive: false,
      siblingIds,
      folderIds: before.filter((c) => c.type === "folder").map((c) => c.id),
      rowCardIds: siblingIds,
      activeCardId: idOf(moved),
      activeRowKey: "all",
      overRowKey: "all",
      overCardId: idOf(target),
    });
    if (result.kind !== "reorder") throw new Error("expected reorder");

    const dispatchMock = vi.fn();
    useOrganizerCardReorder({
      dispatch: dispatchMock as unknown as AppDispatch,
      currentProject: { id: projectId, rootPath: "/unused" },
      projectDirectoryId: projectId,
      browsedFolderId: parentId,
      allChildren: before,
    })(result.newChildIds);
    const persist = dispatchMock.mock.calls
      .map((c) => c[0] as { type: string; payload: ReorderResourcesInput })
      .find((a) => a.type === "projects/persistReorder");
    await reorderResourcesCore(projectId, persist!.payload);

    const after = await readAsWritten(projectId, parentId);
    expect(after.map((c) => c.name)).toEqual(expected);
  });
});
