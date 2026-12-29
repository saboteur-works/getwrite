import { atomicWriteFile, readFile, readdir, stat } from "./io";
import path from "node:path";

/** Returns immediate child directory paths of `dir`, ignoring `.DS_Store`. Returns `[]` if `dir` is missing or unreadable. */
async function childDirs(dir: string): Promise<string[]> {
  let names: string[];
  try {
    names = (await readdir(dir)).filter((n) => n !== ".DS_Store");
  } catch {
    return [];
  }
  const dirs: string[] = [];
  for (const name of names) {
    const subDir = path.join(dir, name);
    try {
      if ((await stat(subDir)).isDirectory()) dirs.push(subDir);
    } catch {
      // stat failed (race condition, broken symlink) — skip
    }
  }
  return dirs;
}

/** One directory's `folder.json`: what it holds, or why it could not be read. */
export type FolderDescriptorRead = { filePath: string } & (
  | { isRead: true; data: unknown }
  | { isRead: false; error: unknown }
);

/**
 * Reads the `folder.json` of every directory under `dir`, at any depth, parents
 * before their children. A missing or unparsable file is returned as unread,
 * not thrown, and the walk still descends; the caller decides what it means.
 */
export async function readFolderDescriptorFiles(
  dir: string,
): Promise<FolderDescriptorRead[]> {
  const result: FolderDescriptorRead[] = [];
  for (const subDir of await childDirs(dir)) {
    const filePath = path.join(subDir, "folder.json");
    try {
      const data: unknown = JSON.parse(await readFile(filePath, "utf-8"));
      result.push({ filePath, isRead: true, data });
    } catch (error) {
      result.push({ filePath, isRead: false, error });
    }
    result.push(...(await readFolderDescriptorFiles(subDir)));
  }
  return result;
}

/**
 * Recursively reads folder descriptors from a `folders/` directory tree.
 *
 * A directory whose `folder.json` cannot be read or parsed is left out, so
 * orphan directories never cause a 500.
 */
export async function readFolderTree(dir: string): Promise<unknown[]> {
  return (await readFolderDescriptorFiles(dir)).flatMap((read) =>
    read.isRead ? [read.data] : [],
  );
}

/**
 * Finds a folder by id in the `folders/` directory tree, updates its `name`,
 * and writes the change back to `folder.json`. Returns the updated descriptor,
 * or `null` if no folder with that id was found.
 */
export async function renameFolderById(
  foldersDir: string,
  folderId: string,
  newName: string,
): Promise<Record<string, unknown> | null> {
  for (const subDir of await childDirs(foldersDir)) {
    const folderJsonPath = path.join(subDir, "folder.json");
    try {
      const raw = await readFile(folderJsonPath, "utf-8");
      const data = JSON.parse(raw) as Record<string, unknown>;
      if (data.id === folderId) {
        const updated = { ...data, name: newName };
        // Atomic: a reader (folder-metadata save, folder listing) must never
        // see a truncated folder.json while the rename is mid-write.
        await atomicWriteFile(
          folderJsonPath,
          JSON.stringify(updated, null, 2),
          "utf-8",
        );
        return updated;
      }
    } catch {
      // no folder.json or parse error — continue
    }
    const nested = await renameFolderById(subDir, folderId, newName);
    if (nested !== null) return nested;
  }
  return null;
}
