/**
 * Feature 92 Task 20: `reorderResourcesCore`'s sidecar loop,
 * `nullifyResourceRefs`, `relinkResourceRefs` (through `restoreResource`) and
 * `applyDocumentMetadata` compute their new sidecar value from a read taken
 * inside the sink (`mutateSidecar`). Each test holds the sidecar inside a slow
 * sink callback that adds a distinct field, starts the writer while it is held,
 * and asserts the held field survives (a read taken before the lock would
 * write back the old value). Real temp-dir projects.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateUUID } from "../../src/lib/models/uuid";
import { ProjectLockedError } from "../../src/lib/models/locked-access";
import { getStorageAdapter, setStorageAdapter } from "../../src/lib/models/io";
import {
  mutateSidecar,
  readSidecar,
  sidecarPathForProject,
  writeSidecar,
} from "../../src/lib/models/sidecar";
import {
  ReorderSaveError,
  reorderResourcesCore,
} from "../../src/lib/models/resource-crud-core";
import {
  nullifyResourceRefs,
  restoreResource,
} from "../../src/lib/models/trash";
import { deleteResourceCore } from "../../src/lib/models/resource-crud-core";
import { applyDocumentMetadata } from "../../src/lib/models/scrivener/apply-document-metadata";
import { makeRefFixture } from "./helpers/f87-reference-delete-fixture";
import { removeDirRetry } from "./helpers/fs-utils";

const dirs: string[] = [];
const originalProjectsDir = process.env.GETWRITE_PROJECTS_DIR;

afterEach(async () => {
  if (originalProjectsDir === undefined)
    delete process.env.GETWRITE_PROJECTS_DIR;
  else process.env.GETWRITE_PROJECTS_DIR = originalProjectsDir;
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir) await removeDirRetry(dir);
  }
});

async function makeRoot(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "gw-sidecar-sink-20-"));
  dirs.push(root);
  await fs.mkdir(path.join(root, "meta"), { recursive: true });
  return root;
}

/**
 * A project the cores can resolve by id: a UUID-named directory with a
 * `project.json`, under a projects dir named by `GETWRITE_PROJECTS_DIR`.
 */
async function makeProject(): Promise<{ root: string; projectId: string }> {
  const projectsDir = await makeRoot();
  process.env.GETWRITE_PROJECTS_DIR = projectsDir;
  const projectId = generateUUID();
  const root = path.join(projectsDir, projectId);
  await fs.mkdir(path.join(root, "meta"), { recursive: true });
  await fs.writeFile(
    path.join(root, "project.json"),
    JSON.stringify({ id: projectId, name: "Reorder" }),
  );
  return { root, projectId };
}

/**
 * Holds the sidecar's sink for `ms` and then adds `heldField: true`. Resolves
 * `started` once the callback is running (the lock is held), and `done` when
 * the write has finished.
 */
async function holdSidecar(
  root: string,
  id: string,
  ms: number,
): Promise<{ done: Promise<unknown> }> {
  let signalStarted: () => void = () => undefined;
  const started = new Promise<void>((resolve) => {
    signalStarted = resolve;
  });
  const done = mutateSidecar(root, id, async (current) => {
    signalStarted();
    await new Promise((resolve) => setTimeout(resolve, ms));
    return { ...(current ?? {}), heldField: true };
  });
  await started;
  return { done };
}

describe("reorderResourcesCore sidecar loop on the sink", () => {
  it("keeps a racing change in 30 repetitions, and merges orderIndex and folderId as before", async () => {
    const { root, projectId } = await makeProject();
    const a = generateUUID();
    const b = generateUUID();
    const folder = generateUUID();
    await writeSidecar(root, a, { name: "A", orderIndex: 9, folderId: folder });
    await writeSidecar(root, b, { name: "B", orderIndex: 1 });
    for (let i = 0; i < 30; i++) {
      await Promise.all([
        reorderResourcesCore(projectId, {
          folderOrder: [],
          resourceOrder: [
            { id: a, orderIndex: 0, folderId: null },
            { id: b, orderIndex: 2, folderId: folder },
          ],
        }),
        mutateSidecar(root, a, (cur) => ({ ...(cur ?? {}), [`f${i}`]: i })),
      ]);
      const stored = await readSidecar(root, a);
      expect(stored?.[`f${i}`], `repetition ${i}`).toBe(i);
      expect(stored).toMatchObject({
        name: "A",
        orderIndex: 0,
        folderId: folder,
      });
    }
    expect(await readSidecar(root, b)).toEqual({
      name: "B",
      orderIndex: 2,
      folderId: folder,
    });
  });

  it("updates the other sidecars, then rejects naming the one that failed", async () => {
    // note_51c813c1: a failed sidecar save used to be logged and skipped, and
    // the reorder reported success.
    const { root, projectId } = await makeProject();
    const bad = generateUUID();
    const good = generateUUID();
    // A directory where the sidecar file belongs makes the write fail.
    await fs.mkdir(sidecarPathForProject(root, bad), { recursive: true });
    await writeSidecar(root, good, { name: "Good", orderIndex: 5 });
    const error = await reorderResourcesCore(projectId, {
      folderOrder: [],
      resourceOrder: [
        { id: bad, orderIndex: 0, folderId: null },
        { id: good, orderIndex: 1, folderId: null },
      ],
    }).then(
      () => null,
      (err: unknown) => err,
    );
    expect(error).toBeInstanceOf(ReorderSaveError);
    expect((error as ReorderSaveError).failedIds).toEqual([bad]);
    expect((await readSidecar(root, good))?.["orderIndex"]).toBe(1);
  });
});

describe("reorderResourcesCore folder descriptors (D-64)", () => {
  const originalAdapter = getStorageAdapter();
  afterEach(() => setStorageAdapter(originalAdapter));

  /** `folders/notes/part/deeper`, nested on disk as project creation lays it. */
  async function makeNested() {
    const { root, projectId } = await makeProject();
    const folder = async (
      relPath: string,
      parentId: string | null,
      orderIndex: number,
    ) => {
      const id = generateUUID();
      const dir = path.join(root, "folders", relPath);
      await fs.mkdir(dir, { recursive: true });
      const file = path.join(dir, "folder.json");
      await fs.writeFile(
        file,
        JSON.stringify({ id, name: relPath, parentId, orderIndex }),
      );
      const read = async (): Promise<unknown> =>
        JSON.parse(await fs.readFile(file, "utf8"));
      return { id, dir, file, read };
    };
    const notes = await folder("notes", null, 0);
    const part = await folder("notes/part", notes.id, 2);
    const deeper = await folder("notes/part/deeper", part.id, 0);
    return { root, projectId, notes, part, deeper };
  }

  const failureOf = (run: Promise<void>): Promise<unknown> =>
    run.then(
      () => null,
      (err: unknown) => err,
    );

  it("saves a nested folder's position and new parent, two levels deep, where it lies", async () => {
    const { projectId, notes, part, deeper } = await makeNested();

    await reorderResourcesCore(projectId, {
      folderOrder: [
        { id: part.id, orderIndex: 3, folderId: notes.id },
        { id: deeper.id, orderIndex: 1, folderId: notes.id },
      ],
      resourceOrder: [],
    });

    expect(await part.read()).toEqual({
      id: part.id,
      name: "notes/part",
      parentId: notes.id,
      orderIndex: 3,
    });
    expect(await deeper.read()).toEqual({
      id: deeper.id,
      name: "notes/part/deeper",
      parentId: notes.id,
      orderIndex: 1,
    });
  });

  it("saves the rest, then rejects naming a folder that cannot be found", async () => {
    const { root, projectId, part } = await makeNested();
    const missing = generateUUID();
    const resource = generateUUID();
    await writeSidecar(root, resource, { name: "Doc", orderIndex: 5 });

    const error = await failureOf(
      reorderResourcesCore(projectId, {
        folderOrder: [
          { id: missing, orderIndex: 0, folderId: null },
          { id: part.id, orderIndex: 1, folderId: null },
        ],
        resourceOrder: [{ id: resource, orderIndex: 2, folderId: null }],
      }),
    );

    expect(error).toBeInstanceOf(ReorderSaveError);
    expect((error as ReorderSaveError).failedIds).toEqual([missing]);
    expect(await part.read()).toMatchObject({ orderIndex: 1 });
    expect((await readSidecar(root, resource))?.["orderIndex"]).toBe(2);
  });

  it("saves the rest, then rejects naming a folder that cannot be written", async () => {
    const { projectId, notes, part, deeper } = await makeNested();
    setStorageAdapter({
      ...originalAdapter,
      writeFile: (file, data, options) =>
        String(file).startsWith(path.join(part.dir, "folder.json"))
          ? Promise.reject(new Error("disk full"))
          : originalAdapter.writeFile(file, data, options),
    });

    const error = await failureOf(
      reorderResourcesCore(projectId, {
        folderOrder: [
          { id: part.id, orderIndex: 7, folderId: notes.id },
          { id: deeper.id, orderIndex: 8, folderId: part.id },
        ],
        resourceOrder: [],
      }),
    );

    expect(error).toBeInstanceOf(ReorderSaveError);
    expect((error as ReorderSaveError).failedIds).toEqual([part.id]);
    expect(await part.read()).toMatchObject({ orderIndex: 2 });
    expect(await deeper.read()).toMatchObject({ orderIndex: 8 });
  });

  it("rethrows a locked-access error from a folder read and saves no resource", async () => {
    const { root, projectId, part } = await makeNested();
    const resource = generateUUID();
    await writeSidecar(root, resource, { name: "Doc", orderIndex: 5 });
    setStorageAdapter({
      ...originalAdapter,
      readFile: (file, encoding) =>
        file === part.file
          ? Promise.reject(new ProjectLockedError(projectId))
          : originalAdapter.readFile(file, encoding),
    });

    const error = await failureOf(
      reorderResourcesCore(projectId, {
        folderOrder: [{ id: part.id, orderIndex: 0, folderId: null }],
        resourceOrder: [{ id: resource, orderIndex: 1, folderId: null }],
      }),
    );

    expect(error).toBeInstanceOf(ProjectLockedError);
    expect((await readSidecar(root, resource))?.["orderIndex"]).toBe(5);
  });

  it("reads each folder file once, however many folders are ordered", async () => {
    const { projectId, notes, part, deeper } = await makeNested();
    const reads: string[] = [];
    setStorageAdapter({
      ...originalAdapter,
      readFile: (file, encoding) => {
        if (file.endsWith("folder.json")) reads.push(file);
        return originalAdapter.readFile(file, encoding);
      },
    });

    await reorderResourcesCore(projectId, {
      folderOrder: [
        { id: notes.id, orderIndex: 0, folderId: null },
        { id: part.id, orderIndex: 1, folderId: notes.id },
        { id: deeper.id, orderIndex: 2, folderId: part.id },
      ],
      resourceOrder: [],
    });

    expect(reads.sort()).toEqual([notes.file, part.file, deeper.file].sort());
  });
});

describe("nullifyResourceRefs on the sink", () => {
  it("keeps a concurrent change and returns the same cleared entries", async () => {
    const root = await makeRoot();
    const deletedId = generateUUID();
    const other = generateUUID();
    await writeSidecar(root, other, {
      name: "Scene",
      userMetadata: { pov: { id: deletedId, name: "Alice" } },
    });
    const held = await holdSidecar(root, other, 300);
    const cleared = await nullifyResourceRefs(root, deletedId, "Alice", [
      "pov",
    ]);
    await held.done;
    expect(cleared).toEqual([
      {
        referencingResourceId: other,
        fieldKey: "pov",
        priorValue: { id: deletedId, name: "Alice" },
      },
    ]);
    const stored = await readSidecar(root, other);
    expect(stored?.["heldField"]).toBe(true);
    expect(stored?.["userMetadata"]).toEqual({
      pov: { id: null, name: "Alice" },
    });
  });
});

describe("relinkResourceRefs (through restoreResource) on the sink", () => {
  it("keeps a racing change in 20 repetitions and reports the same restored list", async () => {
    for (let i = 0; i < 20; i++) {
      const f = await makeRefFixture("gw-sidecar-sink-20-relink-", {
        schema: "schema-edited",
      });
      dirs.push(f.projectsDir);
      const original = process.env.GETWRITE_PROJECTS_DIR;
      process.env.GETWRITE_PROJECTS_DIR = f.projectsDir;
      try {
        await deleteResourceCore(f.projectId, f.targetId);
      } finally {
        process.env.GETWRITE_PROJECTS_DIR = original;
      }
      const [result] = await Promise.all([
        restoreResource(f.root, f.targetId),
        mutateSidecar(f.root, f.otherId, (cur) => ({
          ...(cur ?? {}),
          raced: i,
        })),
      ]);
      expect(result.referencesRestored, `repetition ${i}`).toEqual([
        { referencingResourceId: f.otherId, fieldKey: "pov" },
      ]);
      const stored = await readSidecar(f.root, f.otherId);
      expect(stored?.["raced"], `repetition ${i}`).toBe(i);
      expect(
        (stored?.["userMetadata"] as Record<string, unknown>)["pov"],
      ).toEqual({ id: f.targetId, name: "Mara" });
    }
  });
});

describe("applyDocumentMetadata on the sink", () => {
  it("keeps a concurrent change and returns the same result object", async () => {
    const root = await makeRoot();
    const id = generateUUID();
    await writeSidecar(root, id, { name: "Doc", userMetadata: { tag: "x" } });
    const held = await holdSidecar(root, id, 300);
    const result = await applyDocumentMetadata(root, id, { synopsis: "Short" });
    await held.done;
    expect(result.hasSynopsis).toBe(true);
    expect(result.hasNotes).toBe(false);
    const stored = await readSidecar(root, id);
    expect(stored?.["heldField"]).toBe(true);
    expect(stored?.["userMetadata"]).toEqual({ tag: "x", synopsis: "Short" });
    expect(result.sidecar).toEqual({
      name: "Doc",
      heldField: true,
      userMetadata: { tag: "x", synopsis: "Short" },
    });
  });
});
