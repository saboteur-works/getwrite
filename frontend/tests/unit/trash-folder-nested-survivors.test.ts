/**
 * D-64: project creation nests subfolders' directories on disk, while a move
 * changes only `parentId`. A folder delete must trash its descendants by
 * `parentId`, and never a folder that merely lies inside one of their
 * directories. Real temp-dir projects.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateUUID } from "../../src/lib/models/uuid";
import {
  createTextResource,
  writeResourceToFile,
} from "../../src/lib/models/resource";
import {
  purgeFolder,
  restoreFolder,
  softDeleteFolder,
} from "../../src/lib/models/trash";
import { readFolderTree } from "../../src/lib/models/folder-utils";
import { readSidecar } from "../../src/lib/models/sidecar";
import { ProjectLockedError } from "../../src/lib/models/locked-access";
import {
  getStorageAdapter,
  mkdir,
  setStorageAdapter,
  writeFile,
} from "../../src/lib/models/io";
import { capacitorFsAdapter } from "../../src/lib/models/capacitorFsAdapter";
import { createFakeCapacitorFilesystem } from "../../src/lib/models/capacitor-filesystem";
import { removeDirRetry } from "./helpers/fs-utils";

const roots: string[] = [];
const originalAdapter = getStorageAdapter();

afterEach(async () => {
  setStorageAdapter(originalAdapter);
  for (const root of roots.splice(0)) await removeDirRetry(root);
});

interface StoredFolder {
  id: string;
  name: string;
  parentId: string | null;
  orderIndex: number;
}

/** A folder to lay down: its directory under `folders/`, and its parent's name. */
type Spec = [dir: string, name: string, parent: string | null];

async function makeTree(specs: Spec[]) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "gw-survivors-"));
  roots.push(root);
  const ids: Record<string, string> = {};
  for (const [, name] of specs) ids[name] = generateUUID();
  for (const [index, [dir, name, parent]] of specs.entries()) {
    const full = path.join(root, "folders", dir);
    await fs.mkdir(full, { recursive: true });
    await fs.writeFile(
      path.join(full, "folder.json"),
      JSON.stringify({
        id: ids[name],
        type: "folder",
        name,
        slug: path.basename(dir),
        parentId: parent === null ? null : ids[parent],
        orderIndex: index,
        createdAt: new Date().toISOString(),
      }),
    );
  }
  const addDoc = async (folder: string): Promise<string> => {
    const doc = createTextResource({
      name: `Doc in ${folder}`,
      folderId: ids[folder],
      plainText: folder,
    });
    await writeResourceToFile(root, doc);
    return doc.id;
  };
  return { root, ids, addDoc };
}

/** The live folders, by name. */
async function liveFolders(
  root: string,
): Promise<Record<string, StoredFolder>> {
  const tree = (await readFolderTree(
    path.join(root, "folders"),
  )) as StoredFolder[];
  return Object.fromEntries(tree.map((f) => [f.name, f]));
}

const liveNames = async (root: string): Promise<string[]> =>
  Object.keys(await liveFolders(root)).sort();

const exists = (p: string): Promise<boolean> =>
  fs.stat(p).then(
    () => true,
    () => false,
  );

const isDocLive = async (root: string, id: string): Promise<boolean> =>
  (await readSidecar(root, id)) !== null &&
  (await exists(path.join(root, "resources", id)));

/** Notes holds Part on disk; Part now belongs to Other. */
const MOVED_PART: Spec[] = [
  ["notes", "Notes", null],
  ["other", "Other", null],
  ["notes/part", "Part", "Other"],
];

describe("softDeleteFolder with a folder moved out of the deleted one", () => {
  it("keeps the moved folder with its documents, sidecar and position, through delete, restore and purge", async () => {
    const { root, ids, addDoc } = await makeTree(MOVED_PART);
    const doc = await addDoc("Part");
    const gone = await addDoc("Notes");
    const sidecar = path.join(root, "meta", `folder-${ids.Part}.meta.json`);
    await fs.mkdir(path.dirname(sidecar), { recursive: true });
    await fs.writeFile(sidecar, `{"folderId":"${ids.Part}"}`);
    const before = (await liveFolders(root)).Part;

    await softDeleteFolder(root, ids.Notes);

    expect(await liveNames(root)).toEqual(["Other", "Part"]);
    expect((await liveFolders(root)).Part).toEqual(before);
    expect(await isDocLive(root, doc)).toBe(true);
    expect(await isDocLive(root, gone)).toBe(false);
    expect(await exists(sidecar)).toBe(true);

    await restoreFolder(root, ids.Notes);

    expect(await liveNames(root)).toEqual(["Notes", "Other", "Part"]);
    expect((await liveFolders(root)).Part).toEqual(before);
    expect(await isDocLive(root, gone)).toBe(true);

    await softDeleteFolder(root, ids.Notes);
    await purgeFolder(root, ids.Notes);

    expect(await liveNames(root)).toEqual(["Other", "Part"]);
    expect(await isDocLive(root, doc)).toBe(true);
    expect(await exists(sidecar)).toBe(true);
  });

  it.each<[string, Spec[], string[]]>([
    [
      "a moved folder holds a folder still under the deleted one",
      [
        ["notes", "Notes", null],
        ["other", "Other", null],
        ["notes/kept", "Kept", "Other"],
        ["notes/kept/child", "Child", "Notes"],
      ],
      ["Kept", "Other"],
    ],
    [
      "a folder under the deleted one holds a moved folder",
      [
        ["notes", "Notes", null],
        ["other", "Other", null],
        ["notes/child", "Child", "Notes"],
        ["notes/child/kept", "Kept", "Other"],
      ],
      ["Kept", "Other"],
    ],
    [
      "they alternate at depth, with a moved folder that has its own child",
      [
        ["notes", "Notes", null],
        ["other", "Other", null],
        ["notes/a", "A", "Notes"],
        ["notes/a/kept", "Kept", "Other"],
        ["notes/a/kept/own", "Own", "Kept"],
        ["notes/a/kept/b", "B", "A"],
        ["notes/a/kept/b/deep", "Deep", "Other"],
      ],
      ["Deep", "Kept", "Other", "Own"],
    ],
    [
      "a folder under the deleted one lies elsewhere on disk",
      [
        ["notes", "Notes", null],
        ["other", "Other", null],
        ["other/child", "Child", "Notes"],
        ["grandchild", "Grandchild", "Child"],
      ],
      ["Other"],
    ],
    [
      "the deleted folder lies inside a folder now under it",
      [
        ["child", "Child", "Notes"],
        ["child/notes", "Notes", null],
        ["other", "Other", null],
      ],
      ["Other"],
    ],
  ])("when %s", async (_case, specs, remaining) => {
    const { root, ids, addDoc } = await makeTree(specs);
    const docs: Record<string, string> = {};
    for (const [, name] of specs) docs[name] = await addDoc(name);

    await softDeleteFolder(root, ids.Notes);

    expect(await liveNames(root)).toEqual(remaining);
    for (const [, name] of specs) {
      expect(await isDocLive(root, docs[name]), name).toBe(
        remaining.includes(name),
      );
    }

    await restoreFolder(root, ids.Notes);

    const restored = await liveFolders(root);
    expect(Object.keys(restored).sort()).toEqual(
      specs.map(([, name]) => name).sort(),
    );
    for (const [, name, parent] of specs) {
      expect(restored[name].parentId, name).toBe(parent && ids[parent]);
      expect(await isDocLive(root, docs[name]), name).toBe(true);
    }
  });

  it("gives each moved folder a free directory, overwriting none", async () => {
    const { root, ids } = await makeTree([
      ["notes", "Notes", null],
      ["other", "Other", null],
      ["part", "Top part", "Other"],
      ["notes/part", "First part", "Other"],
      ["notes/sub", "Sub", "Notes"],
      ["notes/sub/part", "Second part", "Other"],
    ]);
    // An empty directory is taken too.
    await fs.mkdir(
      path.join(root, "folders", `part-${ids["First part"].slice(0, 8)}`),
    );

    await softDeleteFolder(root, ids.Notes);

    expect(await liveNames(root)).toEqual([
      "First part",
      "Other",
      "Second part",
      "Top part",
    ]);

    await restoreFolder(root, ids.Notes);

    expect(await liveNames(root)).toEqual([
      "First part",
      "Notes",
      "Other",
      "Second part",
      "Sub",
      "Top part",
    ]);
  });

  it("moves the folder out on the native adapter too", async () => {
    setStorageAdapter(capacitorFsAdapter(createFakeCapacitorFilesystem()));
    const root = "projects/native";
    const [notes, other, part] = [
      generateUUID(),
      generateUUID(),
      generateUUID(),
    ];
    const put = async (dir: string, id: string, parentId: string | null) => {
      await mkdir(`${root}/folders/${dir}`, { recursive: true });
      await writeFile(
        `${root}/folders/${dir}/folder.json`,
        JSON.stringify({
          id,
          type: "folder",
          name: dir,
          slug: dir.split("/").at(-1),
          parentId,
          orderIndex: 0,
          createdAt: new Date().toISOString(),
        }),
      );
    };
    await put("notes", notes, null);
    await put("other", other, null);
    await put("notes/part", part, other);

    await softDeleteFolder(root, notes);

    const live = (await readFolderTree(`${root}/folders`)) as StoredFolder[];
    expect(live.map((f) => f.id).sort()).toEqual([other, part].sort());
  });
});

describe("softDeleteFolder that cannot keep a folder safe deletes nothing", () => {
  async function seed() {
    const made = await makeTree(MOVED_PART);
    const doc = await made.addDoc("Notes");
    const partDir = path.join(made.root, "folders", "notes", "part");
    return { ...made, doc, partDir };
  }

  async function expectNothingTrashed(
    root: string,
    doc: string,
  ): Promise<void> {
    expect(await isDocLive(root, doc)).toBe(true);
    expect(await exists(path.join(root, ".trash"))).toBe(false);
    expect(await exists(path.join(root, "folders", "notes"))).toBe(true);
  }

  it.each([
    ["a failed move", () => new Error("disk full")],
    ["a locked-access error", () => new ProjectLockedError("p")],
  ])("when a folder cannot be moved out: %s", async (_case, makeError) => {
    const { root, ids, doc, partDir } = await seed();
    const failure = makeError();
    setStorageAdapter({
      ...originalAdapter,
      rename: (from, to) =>
        from === partDir
          ? Promise.reject(failure)
          : originalAdapter.rename(from, to),
    });

    const thrown = await softDeleteFolder(root, ids.Notes).catch(
      (err: unknown) => err,
    );
    // A locked-access error stays as it is; any other becomes a refusal.
    if (failure instanceof ProjectLockedError) {
      expect(thrown).toBe(failure);
    } else {
      expect(thrown).toMatchObject({
        name: "DeleteRefusedError",
        message: expect.stringContaining("folders/") as string,
        cause: failure,
      });
      expect((thrown as Error).message).not.toContain(root);
    }

    await expectNothingTrashed(root, doc);
    expect(await liveNames(root)).toEqual(["Notes", "Other", "Part"]);
  });

  it.each(["{broken", '{"id":"not a folder"}'])(
    "when a folder.json inside it cannot be read as a folder: %s",
    async (content) => {
      const { root, ids, doc, partDir } = await seed();
      await fs.writeFile(path.join(partDir, "folder.json"), content);

      await expect(softDeleteFolder(root, ids.Notes)).rejects.toThrow(
        /folder\.json/,
      );

      await expectNothingTrashed(root, doc);
      expect(await fs.readFile(path.join(partDir, "folder.json"), "utf8")).toBe(
        content,
      );
    },
  );

  it("but proceeds when the unreadable file travels with a moved folder", async () => {
    const { root, ids, partDir } = await seed();
    await fs.mkdir(path.join(partDir, "broken"));
    await fs.writeFile(path.join(partDir, "broken", "folder.json"), "{broken");

    await softDeleteFolder(root, ids.Notes);

    expect(
      await exists(path.join(root, "folders", "part", "broken", "folder.json")),
    ).toBe(true);
  });

  it("leaves a folder moved out between a failed delete and its retry, and its documents", async () => {
    const { root, ids, addDoc } = await makeTree([
      ["notes", "Notes", null],
      ["other", "Other", null],
      ["notes/part", "Part", "Notes"],
    ]);
    const doc = await addDoc("Part");
    // Fails after the manifest is written, before the document is moved.
    setStorageAdapter({
      ...originalAdapter,
      writeFile: (file, data, options) =>
        String(file).includes(`refs-${doc}`)
          ? Promise.reject(new Error("disk full"))
          : originalAdapter.writeFile(file, data, options),
    });
    await expect(softDeleteFolder(root, ids.Notes)).rejects.toThrow();
    setStorageAdapter(originalAdapter);
    const file = path.join(root, "folders", "notes", "part", "folder.json");
    const part = JSON.parse(await fs.readFile(file, "utf8")) as StoredFolder;
    await fs.writeFile(file, JSON.stringify({ ...part, parentId: ids.Other }));

    await softDeleteFolder(root, ids.Notes);
    await purgeFolder(root, ids.Notes);

    expect(await liveNames(root)).toEqual(["Other", "Part"]);
    expect(await isDocLive(root, doc)).toBe(true);
  });
});
