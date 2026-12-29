import {
  atomicWriteFile,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
} from "./io";
import path from "node:path";
import {
  sidecarPathForProject,
  sidecarFilename,
  readSidecar,
  folderSidecarFilename,
  folderSidecarPathForProject,
  SIDECAR_UNCHANGED,
  mutateSidecar,
} from "./sidecar";
import { revisionsBaseDir } from "./revision";
import { removeResourceFromIndex } from "./inverted-index";
import { removeResourceFromBacklinks } from "./backlinks";
import { removeResourceFromMentionIndex } from "./mention-index";
import { getLocalResources, writeResourceToFile } from "./resource-persistence";
import { getRefFieldKeysToClear } from "./metadata-schema";
import {
  DeleteRefusedError,
  FolderToDeleteNotFoundError,
} from "./delete-errors";
import { enqueueIndex } from "./indexer-queue";
import { removeEntityRelationshipsForEntity } from "./entity-relationships";
import { isLockedAccessError } from "./locked-access";
import { withFileLock } from "./file-lock";
import { withMetaLock } from "./meta-locks";
import {
  FolderSchema,
  TrashAttachmentRecordSchema,
  TrashRefRecordSchema,
  TrashFolderManifestSchema,
  UUID as UuidSchema,
  type TrashAttachmentRecord,
  type TrashFolderManifest,
  type TrashFolderManifestEntry,
  type TrashRefRecord,
  type TrashRefRecordEntry,
} from "./schemas";
import type {
  AnyResource,
  Folder,
  MetadataValue,
  ResourceRef,
  UUID,
} from "./types";

// `TrashFolderManifest`/`TrashFolderManifestEntry` are consumed directly from
// `./schemas` by every external caller (e.g. the test suites building
// manifest fixtures) — this module only re-exports the two types that
// `core.ts`'s barrel actually names (`TrashRefRecord`/`TrashRefRecordEntry`).
export type { TrashRefRecord, TrashRefRecordEntry };

function isEnoent(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as Record<string, unknown>)["code"] === "ENOENT"
  );
}

/**
 * Rejects an empty `projectRoot` at every exported entry point.
 * `path.join("", ".trash")` is the relative `.trash`, so an empty root
 * resolved against the working directory: with it, `writeTrashRefRecord`,
 * `softDeleteResource`, `restoreResource` and `purgeResource` were measured
 * writing `.trash/` and `meta/` files into the cwd (POS note_5effdebe). Not
 * an absolute-path check: `GETWRITE_PROJECTS_DIR`/`GETWRITE_DATA_ROOT` may be
 * relative, and the native root is `/projects`.
 *
 * @throws {Error} When `projectRoot` is empty.
 */
function assertProjectRoot(projectRoot: string): void {
  if (!projectRoot) {
    throw new Error("trash: projectRoot is required");
  }
}

function trashPaths(projectRoot: string) {
  const trashRoot = path.join(projectRoot, ".trash");
  return {
    trashRoot,
    trashResourcesDir: path.join(trashRoot, "resources"),
    trashMetaDir: path.join(trashRoot, "meta"),
    trashRevisionsDir: path.join(trashRoot, "revisions"),
    trashFoldersDir: path.join(trashRoot, "folders"),
    trashAttachmentsDir: path.join(trashRoot, "attachments"),
  };
}

/**
 * Returns the trash-side directory holding all revisions for a resource,
 * mirroring `revision.ts`'s `revisionsBaseDir` layout under `.trash/`.
 */
function trashRevisionsBaseDir(projectRoot: string, resourceId: UUID): string {
  return path.join(trashPaths(projectRoot).trashRevisionsDir, resourceId);
}

/**
 * Shape of a single cleared-value observation `patchRef` reports back, prior
 * to the `referencingResourceId` being known to it (the caller, iterating
 * sidecars, attaches that). `arrayIndex` is present only when the cleared
 * value lived inside a multi-valued (array) `resource-ref` field, mirroring
 * `TrashRefRecordEntrySchema`'s own omitted-not-undefined convention.
 */
type PatchRefEntry = Omit<TrashRefRecordEntry, "referencingResourceId">;

/**
 * Recursively patches a value: if it is a ResourceRef object whose `id`
 * matches `deletedId`, replaces `id` with `null`. Handles arrays of
 * ResourceRef objects (resource-ref fields with `multiple: true`).
 * Works in `unknown` space so callers need not narrow the value first.
 *
 * Also reports, via `entries`, every cleared value it found — each shaped
 * per Task 1's `TrashRefRecordEntrySchema` (minus `referencingResourceId`,
 * which the sidecar-iterating caller attaches) — so `nullifyResourceRefs`
 * can persist the FR-8 ref record alongside performing the patch.
 */
function patchRef(
  raw: unknown,
  deletedId: UUID,
  fieldKey: string,
  arrayIndex?: number,
): { changed: boolean; value: unknown; entries: PatchRefEntry[] } {
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (obj["id"] === deletedId && typeof obj["name"] === "string") {
      const priorValue = { id: obj["id"] as string, name: obj["name"] };
      const entry: PatchRefEntry =
        arrayIndex !== undefined
          ? { fieldKey, arrayIndex, priorValue }
          : { fieldKey, priorValue };
      return {
        changed: true,
        value: { id: null, name: obj["name"] },
        entries: [entry],
      };
    }
    return { changed: false, value: raw, entries: [] };
  }

  if (Array.isArray(raw)) {
    let isAnyChanged = false;
    const entries: PatchRefEntry[] = [];
    const patched = raw.map((el: unknown, idx: number) => {
      const r = patchRef(el, deletedId, fieldKey, idx);
      if (r.changed) {
        isAnyChanged = true;
        entries.push(...r.entries);
      }
      return r.value;
    });
    return isAnyChanged
      ? { changed: true, value: patched, entries }
      : { changed: false, value: raw, entries: [] };
  }

  return { changed: false, value: raw, entries: [] };
}

/**
 * Scans all sidecar files in `<projectRoot>/meta/` and nullifies any
 * `ResourceRef` values in `userMetadata` that reference `deletedResourceId`.
 *
 * A matching value `{ id: deletedResourceId, name: X }` is replaced with
 * `{ id: null, name: X }`. Arrays of ResourceRef objects (resource-ref fields
 * with `multiple: true`) are patched element-by-element.
 *
 * The deleted resource's own sidecar is skipped — it will be moved to trash
 * by `softDeleteResource` immediately after this call.
 *
 * Uses `mutateSidecar` for each patched file, which reads, patches and writes
 * under the sidecar's lock.
 *
 * Returns every entry it cleared, each shaped per Task 1's
 * `TrashRefRecordEntrySchema` (FR-8) — the raw material a caller persists via
 * {@link writeTrashRefRecord} so a later restore can re-link these fields.
 */
export async function nullifyResourceRefs(
  projectRoot: string,
  deletedResourceId: UUID,
  deletedResourceName: string,
  resourceRefFieldKeys: string[],
): Promise<TrashRefRecordEntry[]> {
  assertProjectRoot(projectRoot);
  if (resourceRefFieldKeys.length === 0) return [];

  const metaDir = path.join(projectRoot, "meta");
  let entries: string[];
  try {
    entries = await readdir(metaDir);
  } catch (err: unknown) {
    if (isEnoent(err)) return [];
    throw err;
  }

  const sidecarEntries = entries.filter(
    (e) =>
      e.startsWith("resource-") &&
      e.endsWith(".meta.json") &&
      !e.includes(deletedResourceId),
  );

  const clearedEntries: TrashRefRecordEntry[] = [];

  for (const entry of sidecarEntries) {
    const resourceId = entry
      .replace(/^resource-/, "")
      .replace(/\.meta\.json$/, "");

    // Read, patch and write inside the sink; the cleared entries are taken
    // from the value read there.
    await mutateSidecar(projectRoot, resourceId, (sidecar) => {
      if (!sidecar) return SIDECAR_UNCHANGED;

      const rawMeta = sidecar["userMetadata"];
      if (
        typeof rawMeta !== "object" ||
        rawMeta === null ||
        Array.isArray(rawMeta)
      ) {
        return SIDECAR_UNCHANGED;
      }

      const userMetadata = rawMeta as Record<string, MetadataValue>;
      let isDirty = false;

      for (const fieldKey of resourceRefFieldKeys) {
        const value = userMetadata[fieldKey];
        if (value === undefined) continue;

        const result = patchRef(value, deletedResourceId, fieldKey);
        if (result.changed) {
          userMetadata[fieldKey] = result.value as MetadataValue;
          isDirty = true;
          for (const patchEntry of result.entries) {
            clearedEntries.push({
              referencingResourceId: resourceId,
              ...patchEntry,
            });
          }
        }
      }

      if (!isDirty) return SIDECAR_UNCHANGED;
      sidecar["userMetadata"] = userMetadata;
      return sidecar;
    });
  }

  return clearedEntries;
}

/**
 * Compute the trash-side path for a resource's FR-8 nullified-reference
 * record: `.trash/meta/refs-<resourceId>.json`.
 */
function trashRefRecordPath(projectRoot: string, resourceId: UUID): string {
  return path.join(
    trashPaths(projectRoot).trashMetaDir,
    `refs-${resourceId}.json`,
  );
}

/**
 * Persist the FR-8 nullified-reference record for a just-trashed resource:
 * every referencing sidecar field {@link nullifyResourceRefs} cleared, so a
 * later restore can re-link fields still in their cleared state.
 *
 * Validates the record against Task 1's `TrashRefRecordSchema` before
 * writing. Writes via `io.ts` (not `node:fs`), matching every other
 * filesystem access in this module.
 */
export async function writeTrashRefRecord(
  projectRoot: string,
  resourceId: UUID,
  entries: TrashRefRecordEntry[],
): Promise<void> {
  assertProjectRoot(projectRoot);
  const record: TrashRefRecord = TrashRefRecordSchema.parse({
    resourceId,
    entries,
  });

  const { trashMetaDir } = trashPaths(projectRoot);
  await mkdir(trashMetaDir, { recursive: true });
  await atomicWriteFile(
    trashRefRecordPath(projectRoot, resourceId),
    JSON.stringify(record, null, 2),
    "utf8",
  );
}

/**
 * Read a resource's FR-8 nullified-reference record from
 * `.trash/meta/refs-<resourceId>.json`.
 *
 * Returns `undefined` — not a thrown error — when no ref record file exists:
 * this is the ordinary, expected case for any resource trashed before this
 * feature existed (resolved OQ-12, "legacy tolerance"), not an error
 * condition.
 */
export async function readTrashRefRecord(
  projectRoot: string,
  resourceId: UUID,
): Promise<TrashRefRecord | undefined> {
  assertProjectRoot(projectRoot);
  try {
    const raw = await readFile(
      trashRefRecordPath(projectRoot, resourceId),
      "utf8",
    );
    return TrashRefRecordSchema.parse(JSON.parse(raw));
  } catch (err: unknown) {
    if (isEnoent(err)) return undefined;
    throw err;
  }
}

/**
 * Move resource files and sidecar to the project's `.trash/` area.
 * Preserves identities and returns the trash path root used for the resource.
 */
export async function softDeleteResource(
  projectRoot: string,
  resourceId: UUID,
): Promise<string> {
  assertProjectRoot(projectRoot);
  const { trashRoot, trashResourcesDir, trashMetaDir } =
    trashPaths(projectRoot);

  await mkdir(trashResourcesDir, { recursive: true });
  await mkdir(trashMetaDir, { recursive: true });

  // Remove the resource from the inverted index, backlinks, and mention
  // index immediately (FR-16/FR-17, resolved OQ-7) — not deferred to purge.
  await removeResourceFromIndex(projectRoot, resourceId);
  await removeResourceFromBacklinks(projectRoot, resourceId);
  await removeResourceFromMentionIndex(projectRoot, resourceId);

  // Move sidecar if present, under the sidecar's file lock (innermost; nothing
  // else is taken inside it), so a metadata save in progress finishes first
  // and a later one finds no live sidecar and is refused (note_131ecc62).
  const sidecarSrc = sidecarPathForProject(projectRoot, resourceId);
  const sidecarName = sidecarFilename(resourceId);
  const sidecarDest = path.join(trashMetaDir, sidecarName);
  await withFileLock(sidecarSrc, async () => {
    try {
      await rename(sidecarSrc, sidecarDest);
    } catch (err: unknown) {
      // If file does not exist, ignore; otherwise rethrow
      if (!isEnoent(err)) throw err;
    }
  });

  // Move any resource files matching the resourceId under `resources/`.
  const resourcesDir = path.join(projectRoot, "resources");
  try {
    const entries = await readdir(resourcesDir);
    for (const e of entries) {
      if (e.includes(resourceId)) {
        const src = path.join(resourcesDir, e);
        const dest = path.join(trashResourcesDir, `${resourceId}-${e}`);
        await rename(src, dest);
      }
    }
  } catch (err: unknown) {
    // resources directory missing: ignore
    if (!isEnoent(err)) throw err;
  }

  // Move revisions, if any, to `.trash/revisions/<resourceId>/`.
  const revisionsSrc = revisionsBaseDir(projectRoot, resourceId);
  try {
    await stat(revisionsSrc);
  } catch (err: unknown) {
    if (!isEnoent(err)) throw err;
    return trashRoot;
  }

  const revisionsDest = trashRevisionsBaseDir(projectRoot, resourceId);
  await mkdir(path.dirname(revisionsDest), { recursive: true });
  await rename(revisionsSrc, revisionsDest);

  return trashRoot;
}

/**
 * Compute the trash-side path for a trashed folder's FR-20 manifest:
 * `.trash/meta/folder-<folderId>.json`.
 */
function trashFolderManifestPath(projectRoot: string, folderId: UUID): string {
  return path.join(
    trashPaths(projectRoot).trashMetaDir,
    `folder-${folderId}.json`,
  );
}

/** One folder descriptor found under `folders/`, alongside the directory it lives in. */
interface FolderDescriptorEntry {
  folder: Folder;
  dirPath: string;
}

/**
 * Recursively reads every folder descriptor under `foldersDir`, pairing each
 * one with the on-disk directory it was read from (needed to move that exact
 * directory into `.trash/folders/` later — `folders/` is flat, keyed by slug,
 * with hierarchy expressed only through each folder's own `parentId`, so a
 * folder's directory name cannot always be re-derived from its `slug` alone
 * once a slug-collision suffix is involved).
 *
 * A missing/unparsable `folder.json` is skipped (not thrown), mirroring
 * `folder-utils.ts`'s `readFolderTree` tolerance for orphan directories. A
 * directory whose `folder.json` is there but cannot be read as a folder is
 * also added to `unreadableDirs`, for a caller that must not treat it as
 * absent.
 */
async function collectFolderDescriptors(
  foldersDir: string,
  unreadableDirs: string[] = [],
): Promise<FolderDescriptorEntry[]> {
  const result: FolderDescriptorEntry[] = [];

  let names: string[];
  try {
    names = (await readdir(foldersDir)).filter((n) => n !== ".DS_Store");
  } catch (err: unknown) {
    if (isEnoent(err)) return result;
    throw err;
  }

  for (const name of names) {
    const subDir = path.join(foldersDir, name);
    let isDir = false;
    try {
      isDir = (await stat(subDir)).isDirectory();
    } catch {
      continue;
    }
    if (!isDir) continue;

    try {
      const raw = await readFile(path.join(subDir, "folder.json"), "utf8");
      const folder = FolderSchema.parse(JSON.parse(raw)) as Folder;
      result.push({ folder, dirPath: subDir });
    } catch (err: unknown) {
      if (isLockedAccessError(err)) throw err;
      // no folder.json, or it failed validation — skip descriptor, still recurse
      if (!isEnoent(err)) unreadableDirs.push(subDir);
    }

    result.push(...(await collectFolderDescriptors(subDir, unreadableDirs)));
  }

  return result;
}

/**
 * Entries of a manifest an earlier, interrupted `softDeleteFolder` attempt
 * wrote for `folderId`, or `[]` when there is none (or it cannot be parsed,
 * in which case the fresh walk stands alone, as before).
 */
async function readPriorFolderManifestDescendants(
  projectRoot: string,
  folderId: UUID,
): Promise<TrashFolderManifestEntry[]> {
  try {
    const raw = await readFile(
      trashFolderManifestPath(projectRoot, folderId),
      "utf8",
    );
    return TrashFolderManifestSchema.parse(JSON.parse(raw)).descendants;
  } catch (err: unknown) {
    if (isLockedAccessError(err)) throw err;
    return [];
  }
}

/**
 * The prior entries still part of the delete, then any fresh ones they lack.
 * A prior entry that is still live, is not in the fresh walk and no longer
 * sits under anything being deleted was moved out since that attempt, so it is
 * dropped: trashing or purging it would lose it.
 *
 * @param liveParents - The current parent of every live folder and resource.
 */
function mergeWithPriorManifest(
  folderId: UUID,
  prior: TrashFolderManifestEntry[],
  fresh: TrashFolderManifestEntry[],
  liveParents: ReadonlyMap<string, string>,
): TrashFolderManifestEntry[] {
  const freshIds = new Set(fresh.map((e) => e.id));
  const deleting = new Set<string>([folderId]);
  // The manifest lists a folder before its descendants, so one pass is enough.
  const kept = prior.filter((entry) => {
    const liveParent = liveParents.get(entry.id);
    const isKept =
      liveParent === undefined ||
      freshIds.has(entry.id) ||
      deleting.has(liveParent);
    if (isKept && entry.kind === "folder") deleting.add(entry.id);
    return isKept;
  });
  const known = new Set(kept.map((e) => e.id));
  return [...kept, ...fresh.filter((e) => !known.has(e.id))];
}

/**
 * Moves a folder's sidecar (`meta/folder-<id>.meta.json`) between two paths
 * under the sidecar's file lock (innermost; nothing else is taken inside it),
 * so a metadata save in progress finishes first. Absent source is a no-op:
 * a folder with no sidecar gets none created. Retry-safe.
 */
async function moveFolderSidecar(
  lockedPath: string,
  src: string,
  dest: string,
): Promise<void> {
  await withFileLock(lockedPath, async () => {
    if (!(await pathExists(src))) return;
    await mkdir(path.dirname(dest), { recursive: true });
    await rename(src, dest);
  });
}

/** Moves a live folder sidecar into `.trash/meta/folder-<id>.meta.json`. */
async function trashFolderSidecar(
  projectRoot: string,
  folderId: UUID,
): Promise<void> {
  const src = folderSidecarPathForProject(projectRoot, folderId);
  const dest = path.join(
    trashPaths(projectRoot).trashMetaDir,
    folderSidecarFilename(folderId),
  );
  await moveFolderSidecar(src, src, dest);
}

/** Moves a trashed folder sidecar back to `meta/folder-<id>.meta.json`. */
async function restoreFolderSidecar(
  projectRoot: string,
  folderId: UUID,
): Promise<void> {
  const dest = folderSidecarPathForProject(projectRoot, folderId);
  const src = path.join(
    trashPaths(projectRoot).trashMetaDir,
    folderSidecarFilename(folderId),
  );
  await moveFolderSidecar(dest, src, dest);
}

/**
 * Deletes a purged folder's sidecar: the trashed copy under
 * `.trash/meta/` and any copy left in the live `meta/`, each under the
 * sidecar's file lock (innermost). `rm` with `force` makes an absent file
 * (a folder that never had a sidecar, or a repeated purge) a no-op; any other
 * error propagates.
 */
async function purgeFolderSidecar(
  projectRoot: string,
  folderId: UUID,
): Promise<void> {
  const live = folderSidecarPathForProject(projectRoot, folderId);
  const trashed = path.join(
    trashPaths(projectRoot).trashMetaDir,
    folderSidecarFilename(folderId),
  );
  for (const target of [trashed, live]) {
    await withFileLock(target, () => rm(target, { force: true }));
  }
}

/**
 * Moves one folder directory to `.trash/folders/<dirname>`. Descendant
 * directories are moved flat, so two folders at different depths may share a
 * directory name; a taken destination gets the folder id appended (trashed
 * descriptors are found by the id in `folder.json`, never by directory name).
 */
async function moveFolderDirToTrash(
  trashFoldersDir: string,
  fd: FolderDescriptorEntry,
): Promise<void> {
  await mkdir(trashFoldersDir, { recursive: true });
  const base = path.basename(fd.dirPath);
  let dest = path.join(trashFoldersDir, base);
  if (await pathExists(dest)) {
    dest = path.join(trashFoldersDir, `${base}-${fd.folder.id}`);
  }
  await rename(fd.dirPath, dest);
}

/** A path as a writer is told it: inside the project, never absolute. */
function projectRelative(projectRoot: string, target: string): string {
  return path.relative(projectRoot, target).split(path.sep).join("/");
}

/**
 * The reference field keys a delete has to clear, read before it writes
 * anything.
 *
 * @throws {DeleteRefusedError} When `project.json` cannot be read.
 * @throws A locked-access error, as it is.
 */
export async function readRefFieldKeysForDelete(
  projectRoot: string,
): Promise<string[]> {
  try {
    return await getRefFieldKeysToClear(projectRoot);
  } catch (err) {
    if (isLockedAccessError(err)) throw err;
    throw new DeleteRefusedError(
      "Nothing was deleted: project.json could not be read. Repair or restore that file, then try again.",
      { cause: err },
    );
  }
}

/** The closest folder whose directory holds `dirPath`, at any depth. */
function enclosingFolder(
  byDir: ReadonlyMap<string, FolderDescriptorEntry>,
  foldersRoot: string,
  dirPath: string,
): FolderDescriptorEntry | undefined {
  let dir = path.dirname(dirPath);
  while (dir.length > foldersRoot.length) {
    const found = byDir.get(dir);
    if (found) return found;
    dir = path.dirname(dir);
  }
  return undefined;
}

/**
 * A directory name at the top of `folders/` that nothing holds: the folder's
 * own, then with its id's first eight characters, then with its whole id, as
 * `resource-persistence.ts` names a colliding folder.
 */
async function freeFolderDir(
  foldersRoot: string,
  fd: FolderDescriptorEntry,
): Promise<string> {
  const base = path.basename(fd.dirPath);
  const names = [
    base,
    `${base}-${fd.folder.id.slice(0, 8)}`,
    `${base}-${fd.folder.id}`,
  ];
  for (const name of names) {
    const dir = path.join(foldersRoot, name);
    if (!(await pathExists(dir))) return dir;
  }
  throw new Error(`No free folder directory for: ${fd.folder.id}`);
}

/**
 * A folder's directory can hold directories of folders that are not under it
 * by `parentId` (creation nests them; a move changes only `parentId`). Moves
 * each such folder to the top of `folders/`, so that trashing a directory
 * takes only what is being deleted. The deleted folder is moved too when it
 * lies inside a descendant's directory, so that it can still be trashed last.
 *
 * Each move is one directory rename; where a folder lies means nothing, so
 * stopping part way leaves every folder live and the delete can be retried.
 *
 * @throws {DeleteRefusedError} When a `folder.json` blocks the delete (before
 * any move), or a folder cannot be moved out of the way.
 */
async function moveOutOtherFolders(
  projectRoot: string,
  folderId: UUID,
  deletingIds: ReadonlySet<string>,
): Promise<void> {
  const foldersRoot = path.join(projectRoot, "folders");
  await withMetaLock(projectRoot, async () => {
    const unreadableDirs: string[] = [];
    const folders = await collectFolderDescriptors(foldersRoot, unreadableDirs);
    const byDir = new Map(folders.map((fd) => [fd.dirPath, fd]));
    const isInDeleted = (dirPath: string): boolean => {
      const outer = enclosingFolder(byDir, foldersRoot, dirPath);
      return outer !== undefined && deletingIds.has(outer.folder.id);
    };
    const blocked = unreadableDirs.find(isInDeleted);
    if (blocked !== undefined) {
      const file = projectRelative(
        projectRoot,
        path.join(blocked, "folder.json"),
      );
      throw new DeleteRefusedError(
        `Nothing was deleted: ${file} could not be read as a folder, and deleting would have taken it along. Repair or remove that file, then try again.`,
      );
    }
    const leaving = folders.filter(
      (fd) =>
        (!deletingIds.has(fd.folder.id) || fd.folder.id === folderId) &&
        isInDeleted(fd.dirPath),
    );
    // Deepest first, so no move changes the path of one still to be made.
    for (const fd of deepestFirst(leaving)) {
      try {
        await rename(fd.dirPath, await freeFolderDir(foldersRoot, fd));
      } catch (err) {
        if (isLockedAccessError(err)) throw err;
        throw new DeleteRefusedError(
          `Nothing was deleted: the folder at ${projectRelative(projectRoot, fd.dirPath)} could not be moved out of the way first. Check that it is not open or read-only, then try again.`,
          { cause: err },
        );
      }
    }
  });
}

/** Ordered so that a directory comes before any directory that holds it. */
function deepestFirst(
  folders: readonly FolderDescriptorEntry[],
): FolderDescriptorEntry[] {
  return [...folders].sort((a, b) => b.dirPath.length - a.dirPath.length);
}

/**
 * Soft-deletes a folder and every descendant folder/resource beneath it
 * (FR-3, FR-20): a plain resource delete never touches `folders/`, so a
 * folder delete needs its own cascade to avoid orphaning children.
 *
 * Before moving anything, walks the full `folders/` tree plus every resource
 * sidecar to compute the complete descendant set from `parentId`/`folderId`
 * links, and writes that set — the target folder's own descriptor plus every
 * descendant id with its original `parentId` and `orderIndex` — to
 * `.trash/meta/folder-<folderId>.json` (Task 2's `TrashFolderManifestSchema`)
 * so a later restore can rebuild the tree.
 *
 * Each descendant resource is then soft-deleted via the same per-resource
 * sequence a plain delete uses: nullify inbound `resource-ref` fields,
 * persist the resulting FR-8 ref record, then {@link softDeleteResource}
 * (which itself moves content/sidecar/revisions and removes the resource
 * from the index/backlinks/mention index). Every descendant folder's own
 * `folder.json` is then moved into `.trash/folders/`, preserving its
 * existing directory name (not recomputed from slug, for the same
 * collision-suffix reason `collectFolderDescriptors` keeps `dirPath`).
 * Finally the target folder's own descriptor is moved the same way.
 *
 * Only what is under the folder by `parentId`/`folderId` is trashed: any other
 * folder lying inside one of those directories is moved out first
 * ({@link moveOutOtherFolders}), before anything is trashed.
 *
 * Throws if no folder with `folderId` exists under `folders/`, or a
 * `folder.json` that a move to Trash would take along cannot be read.
 */
export async function softDeleteFolder(
  projectRoot: string,
  folderId: UUID,
): Promise<string> {
  assertProjectRoot(projectRoot);
  const { trashRoot, trashMetaDir, trashFoldersDir } = trashPaths(projectRoot);
  const foldersRoot = path.join(projectRoot, "folders");

  const allFolders = await collectFolderDescriptors(foldersRoot);
  const target = allFolders.find((f) => f.folder.id === folderId);
  if (!target) {
    throw new FolderToDeleteNotFoundError(folderId);
  }

  const allResources = await getLocalResources(projectRoot);

  const folderChildren = new Map<string, FolderDescriptorEntry[]>();
  for (const fd of allFolders) {
    const key = fd.folder.parentId ?? "";
    const list = folderChildren.get(key) ?? [];
    list.push(fd);
    folderChildren.set(key, list);
  }

  const resourceChildren = new Map<string, AnyResource[]>();
  for (const r of allResources) {
    const key = r.folderId ?? "";
    const list = resourceChildren.get(key) ?? [];
    list.push(r);
    resourceChildren.set(key, list);
  }

  function collectDescendants(id: string): TrashFolderManifestEntry[] {
    const entries: TrashFolderManifestEntry[] = [];
    for (const cf of folderChildren.get(id) ?? []) {
      entries.push({
        id: cf.folder.id,
        kind: "folder",
        parentId: cf.folder.parentId ?? null,
        orderIndex: cf.folder.orderIndex,
      });
      entries.push(...collectDescendants(cf.folder.id));
    }
    for (const cr of resourceChildren.get(id) ?? []) {
      entries.push({
        id: cr.id,
        kind: "resource",
        parentId: cr.folderId ?? null,
        orderIndex: cr.orderIndex,
      });
    }
    return entries;
  }

  // On a retry after a partial failure the live tree no longer holds the
  // descendants an earlier attempt already moved, so the manifest an earlier
  // attempt wrote stays authoritative: keep its entries (and order) and add
  // any the live tree still holds that it lacks.
  const descendants = mergeWithPriorManifest(
    folderId,
    await readPriorFolderManifestDescendants(projectRoot, folderId),
    collectDescendants(folderId),
    new Map([
      ...allFolders.map(
        (fd) => [fd.folder.id, fd.folder.parentId ?? ""] as const,
      ),
      ...allResources.map((r) => [r.id, r.folderId ?? ""] as const),
    ]),
  );

  // Read before the first write: if the reference field keys cannot be read,
  // the delete fails with nothing changed.
  const resourceRefKeys = await readRefFieldKeysForDelete(projectRoot);

  // Before anything is trashed: if a folder cannot be moved out of the way,
  // the delete fails with every folder and document still live.
  const deletingIds = new Set<string>([
    folderId,
    ...descendants.filter((e) => e.kind === "folder").map((e) => e.id),
  ]);
  await moveOutOtherFolders(projectRoot, folderId, deletingIds);

  // Write the manifest before moving anything, so an interrupted cascade
  // still leaves a record of what was intended (mirrors the ref record being
  // persisted before the resource files it describes are moved).
  const manifest: TrashFolderManifest = TrashFolderManifestSchema.parse({
    folder: target.folder,
    descendants,
  });
  await mkdir(trashMetaDir, { recursive: true });
  await atomicWriteFile(
    trashFolderManifestPath(projectRoot, folderId),
    JSON.stringify(manifest, null, 2),
    "utf8",
  );

  // Soft-delete every descendant resource, reusing the same nullify +
  // ref-record + softDeleteResource sequence a plain resource delete uses
  // (resource-crud-core.ts's deleteResourceCore) rather than duplicating it.
  const resourceById = new Map(allResources.map((r) => [r.id, r]));

  for (const entry of descendants) {
    if (entry.kind !== "resource") continue;
    const resource = resourceById.get(entry.id);
    // Not live any more: an earlier attempt already moved it. Re-running the
    // sequence would overwrite its ref record with an empty one.
    if (!resource) continue;
    const deletedName = resource.name ?? "";
    const clearedEntries = await nullifyResourceRefs(
      projectRoot,
      entry.id,
      deletedName,
      resourceRefKeys,
    );
    await writeTrashRefRecord(projectRoot, entry.id, clearedEntries);
    await softDeleteResource(projectRoot, entry.id);
  }

  // Move every descendant folder's own descriptor into `.trash/folders/`,
  // deepest first on disk: a directory holds the directories nested in it,
  // so moving an outer one first would carry the inner ones off and the later
  // rename of their recorded paths would fail with ENOENT (observed, see
  // experiments.md Part 2). Read again: the moves above changed paths.
  const current = await collectFolderDescriptors(foldersRoot);
  const leaving = current.filter(
    (fd) => fd.folder.id !== folderId && deletingIds.has(fd.folder.id),
  );
  // The target's own descriptor moves last, so a retry still finds it. Each
  // sidecar moves before its directory, so a retry after a failure between
  // the two finds the folder still live and the sidecar already moved (absent
  // is a no-op).
  for (const fd of [
    ...deepestFirst(leaving),
    ...current.filter((fd) => fd.folder.id === folderId),
  ]) {
    await trashFolderSidecar(projectRoot, fd.folder.id);
    await moveFolderDirToTrash(trashFoldersDir, fd);
  }

  return trashRoot;
}

/**
 * One reference-relinking outcome, corresponding to a single Task 4 ref
 * record entry: which referencing resource/field it names.
 */
export interface RestoredReferenceInfo {
  referencingResourceId: UUID;
  fieldKey: string;
  arrayIndex?: number;
}

/**
 * Structured result of {@link restoreResource} (FR-5/FR-9/FR-16/FR-22),
 * letting a caller distinguish a plain restore from one that had to relocate
 * the resource, rename it, or leave some references un-relinked.
 */
export interface RestoreResourceResult {
  /** Name the resource is restored under (after any collision suffix). */
  restoredName: string;
  /** True when the resource's original parent folder no longer exists and it landed at the project root instead (resolved OQ-2's fallback). */
  relocated: boolean;
  /** True when `restoredName` differs from the resource's original name because of a collision at the destination. */
  renamed: boolean;
  /** Every ref-record entry successfully re-linked back to this resource. */
  referencesRestored: RestoredReferenceInfo[];
  /**
   * Every ref-record entry left untouched — either because the referencing
   * field's value changed since deletion (no longer in its cleared
   * `{ id: null, name }` state), or `"no-record"` when the resource has no
   * Task 4 ref record at all (a legacy item soft-deleted before FR-8 existed,
   * resolved OQ-12).
   */
  referencesNotRestored: RestoredReferenceInfo[] | "no-record";
}

function toReferenceInfo(entry: TrashRefRecordEntry): RestoredReferenceInfo {
  return entry.arrayIndex !== undefined
    ? {
        referencingResourceId: entry.referencingResourceId,
        fieldKey: entry.fieldKey,
        arrayIndex: entry.arrayIndex,
      }
    : {
        referencingResourceId: entry.referencingResourceId,
        fieldKey: entry.fieldKey,
      };
}

/**
 * True when `value` is still the exact cleared marker `nullifyResourceRefs`
 * left behind for a reference named `name` — i.e. it has not been repointed
 * to a different resource (or otherwise edited) since the delete that
 * cleared it.
 */
function isStillClearedRef(value: unknown, name: string): boolean {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (value as Record<string, unknown>)["id"] === null &&
    (value as Record<string, unknown>)["name"] === name
  );
}

/**
 * Re-links every entry in a Task 4 ref record that is still in its cleared
 * `{ id: null, name }` state back to the just-restored resource (FR-9). An
 * entry whose referencing field changed since the delete — repointed to a
 * different resource, cleared field removed entirely, or the referencing
 * resource itself gone — is left untouched and reported instead of being
 * overwritten.
 *
 * Groups entries by `referencingResourceId` so each referencing sidecar is
 * read-modified-written once, mirroring `nullifyResourceRefs`'s own grouping.
 */
async function relinkResourceRefs(
  projectRoot: string,
  resourceId: UUID,
  record: TrashRefRecord,
): Promise<{
  restored: RestoredReferenceInfo[];
  notRestored: RestoredReferenceInfo[];
}> {
  const restored: RestoredReferenceInfo[] = [];
  const notRestored: RestoredReferenceInfo[] = [];

  const byReferencingResource = new Map<UUID, TrashRefRecordEntry[]>();
  for (const entry of record.entries) {
    const list = byReferencingResource.get(entry.referencingResourceId) ?? [];
    list.push(entry);
    byReferencingResource.set(entry.referencingResourceId, list);
  }

  for (const [referencingResourceId, entries] of byReferencingResource) {
    // Read, re-link and write inside the sink; the restored and not-restored
    // lists are built from the value read there.
    await mutateSidecar(projectRoot, referencingResourceId, (sidecar) => {
      const rawMeta = sidecar?.["userMetadata"];
      const userMetadata =
        sidecar &&
        typeof rawMeta === "object" &&
        rawMeta !== null &&
        !Array.isArray(rawMeta)
          ? (rawMeta as Record<string, MetadataValue>)
          : undefined;

      let isDirty = false;

      for (const entry of entries) {
        const info = toReferenceInfo(entry);
        const value = userMetadata?.[entry.fieldKey];

        if (entry.arrayIndex !== undefined) {
          if (
            Array.isArray(value) &&
            isStillClearedRef(value[entry.arrayIndex], entry.priorValue.name)
          ) {
            const nextArray = (value as unknown as ResourceRef[]).slice();
            nextArray[entry.arrayIndex] = {
              id: resourceId,
              name: entry.priorValue.name,
            };
            userMetadata![entry.fieldKey] = nextArray as MetadataValue;
            isDirty = true;
            restored.push(info);
          } else {
            notRestored.push(info);
          }
          continue;
        }

        if (isStillClearedRef(value, entry.priorValue.name)) {
          userMetadata![entry.fieldKey] = {
            id: resourceId,
            name: entry.priorValue.name,
          } as MetadataValue;
          isDirty = true;
          restored.push(info);
        } else {
          notRestored.push(info);
        }
      }

      if (!isDirty || !sidecar || !userMetadata) return SIDECAR_UNCHANGED;
      sidecar["userMetadata"] = userMetadata as MetadataValue;
      return sidecar;
    });
  }

  return { restored, notRestored };
}

/**
 * Whether a folder with id `folderId` still exists under `folders/` (i.e.
 * has not itself been soft-deleted or otherwise removed).
 */
async function folderExists(
  projectRoot: string,
  folderId: UUID,
): Promise<boolean> {
  const foldersRoot = path.join(projectRoot, "folders");
  const descriptors = await collectFolderDescriptors(foldersRoot);
  return descriptors.some((d) => d.folder.id === folderId);
}

/**
 * Resolves a free name for the restored resource at `destinationFolderId`,
 * applying resolved OQ-2's suffix rule on a collision with a sibling
 * resource already at that destination: `"<name> (restored)"`, then
 * `"<name> (restored 2)"`, `"<name> (restored 3)"`, ... until free.
 */
async function resolveRestoreName(
  projectRoot: string,
  destinationFolderId: UUID | null,
  originalName: string,
): Promise<{ name: string; renamed: boolean }> {
  const siblings = await getLocalResources(projectRoot);
  const siblingNames = new Set(
    siblings
      .filter((r) => (r.folderId ?? null) === destinationFolderId)
      .map((r) => r.name),
  );

  if (!siblingNames.has(originalName)) {
    return { name: originalName, renamed: false };
  }

  let n = 1;
  for (;;) {
    const candidate =
      n === 1
        ? `${originalName} (restored)`
        : `${originalName} (restored ${n})`;
    if (!siblingNames.has(candidate)) {
      return { name: candidate, renamed: true };
    }
    n += 1;
  }
}

/**
 * Restore resource and sidecar from `.trash/` back to their original
 * location, applying the FR-5/FR-9/FR-22 rules for a parent folder that no
 * longer exists (falls back to the project root) and a name collision at the
 * destination (resolved OQ-2's `" (restored)"`/`" (restored N)"` suffix).
 *
 * Re-indexes the restored resource through `indexer-queue.ts`'s
 * `enqueueIndex` (FR-16 — inverted index, then backlinks, then mentions, in
 * that order inside one task), and re-links every reference still in its
 * Task 4 cleared `{ id: null, name }` state back to the restored resource
 * (FR-9), leaving alone — and reporting — any reference that changed since
 * deletion. A legacy item with no ref record at all (resolved OQ-12) gets no
 * re-linking, reported as `referencesNotRestored: "no-record"`.
 *
 * If multiple resource filenames exist in the trash, restores the first
 * match for each.
 */
export async function restoreResource(
  projectRoot: string,
  resourceId: UUID,
): Promise<RestoreResourceResult> {
  assertProjectRoot(projectRoot);
  const { trashResourcesDir, trashMetaDir } = trashPaths(projectRoot);

  // Read the trashed sidecar (if any) so we can resolve destination folder
  // and name before writing it back — its path doesn't encode either, so
  // this is safe to do ahead of any file move.
  const sidecarName = sidecarFilename(resourceId);
  const sidecarSrc = path.join(trashMetaDir, sidecarName);
  const sidecarDest = sidecarPathForProject(projectRoot, resourceId);

  let trashedSidecar: Record<string, MetadataValue> | null = null;
  try {
    trashedSidecar = JSON.parse(await readFile(sidecarSrc, "utf8")) as Record<
      string,
      MetadataValue
    >;
  } catch (err: unknown) {
    if (!isEnoent(err)) throw err;
  }

  let isRelocated = false;
  let isRenamed = false;
  let restoredName = "";

  if (trashedSidecar) {
    const originalFolderId =
      typeof trashedSidecar["folderId"] === "string"
        ? (trashedSidecar["folderId"] as string)
        : null;
    const originalName =
      typeof trashedSidecar["name"] === "string"
        ? (trashedSidecar["name"] as string)
        : resourceId;

    let destinationFolderId: UUID | null = originalFolderId;
    if (originalFolderId !== null) {
      const isFolderStillPresent = await folderExists(
        projectRoot,
        originalFolderId,
      );
      if (!isFolderStillPresent) {
        destinationFolderId = null;
        isRelocated = true;
      }
    }

    const resolvedName = await resolveRestoreName(
      projectRoot,
      destinationFolderId,
      originalName,
    );
    restoredName = resolvedName.name;
    isRenamed = resolvedName.renamed;

    const updatedSidecar: Record<string, MetadataValue> = {
      ...trashedSidecar,
      name: restoredName,
      folderId: destinationFolderId,
    };

    await mkdir(path.dirname(sidecarDest), { recursive: true });
    // Under the live sidecar's file lock, as every other sidecar write.
    await withFileLock(sidecarDest, () =>
      atomicWriteFile(
        sidecarDest,
        JSON.stringify(updatedSidecar, null, 2),
        "utf8",
      ),
    );
    await rm(sidecarSrc, { force: true });
  }

  // Restore resource files
  const resourcesDir = path.join(projectRoot, "resources");
  try {
    const entries = await readdir(trashResourcesDir);
    for (const e of entries) {
      if (e.startsWith(resourceId + "-")) {
        const src = path.join(trashResourcesDir, e);
        const originalName = e.replace(`${resourceId}-`, "");
        await mkdir(resourcesDir, { recursive: true });
        const dest = path.join(resourcesDir, originalName);
        await rename(src, dest);
        // restore only one file per matching entry
      }
    }
  } catch (err: unknown) {
    // nothing to restore
    if (!isEnoent(err)) throw err;
  }

  // Restore revisions, if any, from `.trash/revisions/<resourceId>/`.
  const trashedRevisionsDir = trashRevisionsBaseDir(projectRoot, resourceId);
  try {
    await stat(trashedRevisionsDir);
    const revisionsDest = revisionsBaseDir(projectRoot, resourceId);
    await mkdir(path.dirname(revisionsDest), { recursive: true });
    await rename(trashedRevisionsDir, revisionsDest);
  } catch (err: unknown) {
    if (!isEnoent(err)) throw err;
  }

  // Re-index the restored resource (FR-16): inverted index, then backlinks,
  // then mentions, all inside one `enqueueIndex` task.
  await enqueueIndex(projectRoot, resourceId);

  // Re-link references still in their Task 4 cleared state (FR-9), or report
  // the legacy "no ref record at all" case (resolved OQ-12).
  const record = await readTrashRefRecord(projectRoot, resourceId);
  let referencesRestored: RestoredReferenceInfo[] = [];
  let referencesNotRestored: RestoredReferenceInfo[] | "no-record" =
    "no-record";
  if (record) {
    const relinked = await relinkResourceRefs(projectRoot, resourceId, record);
    referencesRestored = relinked.restored;
    referencesNotRestored = relinked.notRestored;

    // FR-8 (clarified at Gate 6): once a ref record has been processed on
    // restore — whether or not any of its entries were still re-linkable —
    // it is consumed and removed, so no trace remains post-restore. A
    // legacy item with no record at all (the `else` branch, "no-record")
    // has nothing to remove here.
    await rm(trashRefRecordPath(projectRoot, resourceId), { force: true });
  }

  return {
    restoredName,
    relocated: isRelocated,
    renamed: isRenamed,
    referencesRestored,
    referencesNotRestored,
  };
}

/**
 * Resolves a free name for the restored folder at `destinationParentId`,
 * applying the same resolved OQ-2 suffix rule {@link resolveRestoreName}
 * applies to a restored resource: `"<name> (restored)"`, then
 * `"<name> (restored 2)"`, ... until free among sibling folders already
 * living at that parent.
 */
async function resolveRestoreFolderName(
  projectRoot: string,
  destinationParentId: UUID | null,
  originalName: string,
): Promise<{ name: string; renamed: boolean }> {
  const foldersRoot = path.join(projectRoot, "folders");
  const siblings = await collectFolderDescriptors(foldersRoot);
  const siblingNames = new Set(
    siblings
      .filter((fd) => (fd.folder.parentId ?? null) === destinationParentId)
      .map((fd) => fd.folder.name),
  );

  if (!siblingNames.has(originalName)) {
    return { name: originalName, renamed: false };
  }

  let n = 1;
  for (;;) {
    const candidate =
      n === 1
        ? `${originalName} (restored)`
        : `${originalName} (restored ${n})`;
    if (!siblingNames.has(candidate)) {
      return { name: candidate, renamed: true };
    }
    n += 1;
  }
}

/**
 * Structured result of {@link restoreFolder} (FR-5/FR-20), mirroring
 * {@link RestoreResourceResult}'s `relocated`/`renamed` reporting for the
 * top-level folder itself.
 */
export interface RestoreFolderResult {
  /** Name the top-level folder is restored under (after any collision suffix). */
  restoredName: string;
  /** True when the folder's original parent folder no longer exists and it landed at the project root instead. */
  relocated: boolean;
  /** True when `restoredName` differs from the folder's original name because of a collision at the destination. */
  renamed: boolean;
  /** Every descendant resource id restored (via {@link restoreResource}) as part of this cascade. */
  restoredDescendantResourceIds: UUID[];
  /** Every descendant folder id restored as part of this cascade. */
  restoredDescendantFolderIds: UUID[];
}

/**
 * Restores a trashed folder and its whole descendant tree from Task 6's
 * manifest (`.trash/meta/folder-<folderId>.json`), rebuilding it at each
 * descendant's originally recorded `parentId`/`orderIndex` (FR-5/FR-20).
 *
 * The top-level folder itself gets the same FR-5 treatment a restored
 * resource gets ({@link restoreResource}): if its original parent folder no
 * longer exists, it falls back to the project root (`relocated: true`); if
 * its name collides with a sibling already at the destination, it is
 * suffixed `" (restored)"`, `" (restored 2)"`, ... (`renamed: true`).
 *
 * Every descendant folder is restored verbatim at its manifest-recorded
 * `parentId`/`orderIndex` — no relocation or rename logic is applied to a
 * descendant folder, only to the top-level one — and every descendant
 * resource is restored via {@link restoreResource}, reusing its own
 * root-fallback/collision-suffix/re-linking/re-indexing behavior. The
 * manifest's own entry order is a pre-order walk (a folder always precedes
 * its own descendants), so processing it in order guarantees every
 * descendant folder's parent already exists in the live tree by the time it
 * is restored.
 *
 * Throws if no Task 6 manifest exists for `folderId`.
 */
export async function restoreFolder(
  projectRoot: string,
  folderId: UUID,
): Promise<RestoreFolderResult> {
  assertProjectRoot(projectRoot);
  const { trashFoldersDir } = trashPaths(projectRoot);

  let manifest: TrashFolderManifest;
  try {
    const raw = await readFile(
      trashFolderManifestPath(projectRoot, folderId),
      "utf8",
    );
    manifest = TrashFolderManifestSchema.parse(JSON.parse(raw));
  } catch (err: unknown) {
    if (isEnoent(err)) {
      throw new Error(`No trash manifest found for folder: ${folderId}`);
    }
    throw err;
  }

  const trashedDescriptors = await collectFolderDescriptors(trashFoldersDir);
  const trashedByFolderId = new Map(
    trashedDescriptors.map((fd) => [fd.folder.id, fd]),
  );

  // Restore the top-level folder's own descriptor, applying the same
  // root-fallback and collision-suffix rules Task 8 applies to a restored
  // resource.
  const originalParentId = manifest.folder.parentId ?? null;
  let destinationParentId: UUID | null = originalParentId;
  let isRelocated = false;
  if (originalParentId !== null) {
    const isParentStillPresent = await folderExists(
      projectRoot,
      originalParentId,
    );
    if (!isParentStillPresent) {
      destinationParentId = null;
      isRelocated = true;
    }
  }

  const resolvedName = await resolveRestoreFolderName(
    projectRoot,
    destinationParentId,
    manifest.folder.name,
  );

  const restoredTopFolder: Folder = {
    ...manifest.folder,
    parentId: destinationParentId,
    name: resolvedName.name,
  };
  await writeResourceToFile(projectRoot, restoredTopFolder);
  await restoreFolderSidecar(projectRoot, folderId);

  const topTrashedDir = trashedByFolderId.get(folderId)?.dirPath;
  if (topTrashedDir) {
    await rm(topTrashedDir, { recursive: true, force: true });
  }

  // Restore every descendant, in manifest order (a pre-order walk — a
  // folder's own entry always precedes its descendants' entries), so each
  // descendant folder's parent already exists by the time it is processed.
  const restoredDescendantResourceIds: UUID[] = [];
  const restoredDescendantFolderIds: UUID[] = [];

  for (const entry of manifest.descendants) {
    if (entry.kind === "folder") {
      const descriptor = trashedByFolderId.get(entry.id);
      if (!descriptor) continue;
      await writeResourceToFile(projectRoot, descriptor.folder);
      await restoreFolderSidecar(projectRoot, entry.id);
      await rm(descriptor.dirPath, { recursive: true, force: true });
      restoredDescendantFolderIds.push(entry.id);
    } else {
      await restoreResource(projectRoot, entry.id);
      restoredDescendantResourceIds.push(entry.id);
    }
  }

  await rm(trashFolderManifestPath(projectRoot, folderId), { force: true });

  return {
    restoredName: resolvedName.name,
    relocated: isRelocated,
    renamed: resolvedName.renamed,
    restoredDescendantResourceIds,
    restoredDescendantFolderIds,
  };
}

/**
 * Permanently removes a resource's trashed revisions (FR-6/FR-18 step 3 of
 * the ordered purge sweep).
 *
 * Prefers the current-layout path `.trash/revisions/<resourceId>/` (where
 * {@link softDeleteResource} moves revisions as of Task 3). When that path is
 * absent, falls back to the legacy path `revisions/<resourceId>/` directly
 * under the project root (resolved OQ-12): a resource soft-deleted before
 * Task 3 existed never had its revisions moved into `.trash/` at all, so a
 * later purge must still find and delete them from where they were left.
 *
 * Idempotent: removing an already-absent directory at either path is a
 * silent no-op (`rm`'s `force: true`), matching the idempotency FR-6/FR-18
 * require of every purge-sweep step.
 */
export async function purgeTrashedRevisions(
  projectRoot: string,
  resourceId: UUID,
): Promise<void> {
  assertProjectRoot(projectRoot);
  const trashedRevisionsDir = trashRevisionsBaseDir(projectRoot, resourceId);
  if (await pathExists(trashedRevisionsDir)) {
    await rm(trashedRevisionsDir, { recursive: true, force: true });
    return;
  }

  const legacyRevisionsDir = revisionsBaseDir(projectRoot, resourceId);
  await rm(legacyRevisionsDir, { recursive: true, force: true });
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch (err: unknown) {
    if (isEnoent(err)) return false;
    throw err;
  }
}

/**
 * Identifies which of the five FR-18 ordered purge-sweep steps a
 * {@link PurgeSweepError} failed at, in sweep order:
 *
 * 1. `"index-backlinks-mentions"` — inverted index, backlinks, mention index.
 * 2. `"relationships"` — authored entity relationship edges.
 * 3. `"revisions"` — trashed revisions.
 * 4. `"sidecar-and-ref-record"` — trashed sidecar and FR-8 ref record (or,
 *    for a folder purge, that resource's own step — the manifest/folder
 *    descriptor removal is a separate, later step of {@link purgeFolder}
 *    itself, not this per-resource enum).
 * 5. `"content-files"` — trashed resource content files, last.
 *
 * `"folder-sidecar"` is a {@link purgeFolder}-only step that runs after the
 * descendant resources are purged and before the manifest is removed.
 */
export type PurgeStepName =
  | "index-backlinks-mentions"
  | "relationships"
  | "revisions"
  | "sidecar-and-ref-record"
  | "content-files"
  | "folder-sidecar"
  | "folder-manifest-and-descriptor";

/**
 * Structured error thrown by {@link purgeResource}/{@link purgeFolder} when a
 * purge-sweep step fails (FR-18). Names the step that failed and the item
 * being purged, and carries the original error as `cause`, so a caller (the
 * Task 11 API route) can surface exactly where the sweep stopped rather than
 * a generic failure. The item remains listed in Trash; re-running purge on it
 * completes only the remaining steps, since every step is independently
 * idempotent.
 */
export class PurgeSweepError extends Error {
  readonly step: PurgeStepName;
  readonly itemId: UUID;

  constructor(step: PurgeStepName, itemId: UUID, cause: unknown) {
    const causeMessage = cause instanceof Error ? cause.message : String(cause);
    super(
      `Purge sweep failed at step "${step}" for ${itemId}: ${causeMessage}`,
      { cause },
    );
    this.name = "PurgeSweepError";
    this.step = step;
    this.itemId = itemId;
  }
}

/**
 * The five FR-18 ordered purge-sweep steps for a single resource, each
 * exported on this object (rather than called as bare module-local
 * functions) so a test can substitute one via `vi.spyOn` / direct property
 * assignment to simulate a mid-sweep failure — {@link purgeResource} always
 * calls through this object, never the underlying functions directly, so a
 * substituted step is honored on the very next sweep.
 *
 * Each step mirrors an already-idempotent Task 5/7 primitive: calling it
 * again after it already succeeded (or already found nothing to do) throws
 * nothing and changes nothing. This is what makes purge resumable without a
 * journal (FR-18) — a re-run simply re-executes every step from the top,
 * and every step before the one that previously failed is a safe no-op.
 */
export const purgeResourceSteps = {
  /** Step 1: inverted index, backlinks, mention index (FR-16's inverse). */
  async removeIndexEntries(
    projectRoot: string,
    resourceId: UUID,
  ): Promise<void> {
    await removeResourceFromIndex(projectRoot, resourceId);
    await removeResourceFromBacklinks(projectRoot, resourceId);
    await removeResourceFromMentionIndex(projectRoot, resourceId);
  },

  /** Step 2: authored entity relationship edges naming this resource. */
  async removeRelationships(
    projectRoot: string,
    resourceId: UUID,
  ): Promise<void> {
    await removeEntityRelationshipsForEntity(projectRoot, resourceId);
  },

  /** Step 3: trashed (or legacy-path) revisions. */
  async purgeRevisions(projectRoot: string, resourceId: UUID): Promise<void> {
    await purgeTrashedRevisions(projectRoot, resourceId);
  },

  /** Step 4: trashed sidecar and its FR-8 nullified-reference record. */
  async purgeSidecarAndRefRecord(
    projectRoot: string,
    resourceId: UUID,
  ): Promise<void> {
    const { trashMetaDir } = trashPaths(projectRoot);
    const sidecarPath = path.join(trashMetaDir, sidecarFilename(resourceId));
    await rm(sidecarPath, { force: true });
    await rm(trashRefRecordPath(projectRoot, resourceId), { force: true });
  },

  /** Step 5, last: trashed resource content files. */
  async purgeContentFiles(
    projectRoot: string,
    resourceId: UUID,
  ): Promise<void> {
    const { trashResourcesDir } = trashPaths(projectRoot);
    let entries: string[];
    try {
      entries = await readdir(trashResourcesDir);
    } catch (err: unknown) {
      if (isEnoent(err)) return;
      throw err;
    }
    for (const e of entries) {
      if (e.startsWith(resourceId + "-")) {
        await rm(path.join(trashResourcesDir, e), {
          recursive: true,
          force: true,
        });
      }
    }
  },
};

/**
 * Permanently removes a trashed resource, running the fixed FR-18 order:
 * (1) inverted index/backlinks/mentions, (2) authored relationship edges,
 * (3) trashed revisions, (4) trashed sidecar + FR-8 ref record, (5) trashed
 * content files, last.
 *
 * On any step's failure, the sweep stops immediately and throws a
 * {@link PurgeSweepError} naming the failed step; every step before it has
 * already taken effect and is left in place, and the resource remains listed
 * in Trash (nothing here removes it from a "currently trashed" listing other
 * than actually deleting its trashed files). Re-running `purgeResource` on
 * the same resource re-executes every step from the top — including the
 * already-completed ones — which is safe because every step is independently
 * idempotent (FR-18: idempotency, not skip-logic, is the resumability
 * mechanism).
 */
export async function purgeResource(
  projectRoot: string,
  resourceId: UUID,
): Promise<void> {
  assertProjectRoot(projectRoot);
  const steps: [PurgeStepName, () => Promise<void>][] = [
    [
      "index-backlinks-mentions",
      () => purgeResourceSteps.removeIndexEntries(projectRoot, resourceId),
    ],
    [
      "relationships",
      () => purgeResourceSteps.removeRelationships(projectRoot, resourceId),
    ],
    [
      "revisions",
      () => purgeResourceSteps.purgeRevisions(projectRoot, resourceId),
    ],
    [
      "sidecar-and-ref-record",
      () =>
        purgeResourceSteps.purgeSidecarAndRefRecord(projectRoot, resourceId),
    ],
    [
      "content-files",
      () => purgeResourceSteps.purgeContentFiles(projectRoot, resourceId),
    ],
  ];

  for (const [step, run] of steps) {
    try {
      await run();
    } catch (err: unknown) {
      throw new PurgeSweepError(step, resourceId, err);
    }
  }
}

/**
 * Permanently removes a trashed folder and every descendant resource/folder
 * recorded in its Task 6 manifest (FR-7/FR-18).
 *
 * Runs the same {@link purgeResource} five-step sweep, in the same order,
 * against every manifest resource entry (in manifest order — a pre-order
 * walk), stopping and throwing a {@link PurgeSweepError} on the first
 * resource whose sweep fails, before any manifest/descriptor cleanup runs.
 * Only once every descendant resource has been fully purged does it remove
 * every descendant folder's own trashed descriptor, then the manifest
 * itself, then the target folder's own trashed descriptor, last.
 * Before the manifest is removed (so a retry still has the folder ids), the
 * sidecar (`meta/folder-<id>.meta.json`, trashed or live) of the target and
 * every manifest descendant folder is deleted; an absent one is a no-op.
 *
 * Resumable the same way {@link purgeResource} is: re-running `purgeFolder`
 * re-walks the manifest from the top. Every already-purged resource's sweep
 * is a safe no-op (each of its five steps is independently idempotent), and
 * removing an already-absent folder descriptor/manifest/target descriptor is
 * a no-op too (`rm`'s `force: true`).
 *
 * Throws if no Task 6 manifest exists for `folderId` and the folder's own
 * trashed descriptor is also absent (nothing left to purge, and nothing was
 * ever recorded — not a resumable partial state).
 */
export async function purgeFolder(
  projectRoot: string,
  folderId: UUID,
): Promise<void> {
  assertProjectRoot(projectRoot);
  const { trashFoldersDir } = trashPaths(projectRoot);
  const manifestPath = trashFolderManifestPath(projectRoot, folderId);

  let manifest: TrashFolderManifest | undefined;
  try {
    const raw = await readFile(manifestPath, "utf8");
    manifest = TrashFolderManifestSchema.parse(JSON.parse(raw));
  } catch (err: unknown) {
    if (!isEnoent(err)) throw err;
  }

  const trashedDescriptors = await collectFolderDescriptors(trashFoldersDir);
  const trashedByFolderId = new Map(
    trashedDescriptors.map((fd) => [fd.folder.id, fd]),
  );
  const targetTrashedDir = trashedByFolderId.get(folderId)?.dirPath;

  if (!manifest && !targetTrashedDir) {
    throw new Error(`No trashed folder found to purge: ${folderId}`);
  }

  if (manifest) {
    for (const entry of manifest.descendants) {
      if (entry.kind !== "resource") continue;
      await purgeResource(projectRoot, entry.id);
    }

    for (const entry of manifest.descendants) {
      if (entry.kind !== "folder") continue;
      const dirPath = trashedByFolderId.get(entry.id)?.dirPath;
      if (dirPath) {
        await rm(dirPath, { recursive: true, force: true });
      }
    }
  }

  const sidecarFolderIds: UUID[] = [
    ...(manifest?.descendants ?? [])
      .filter((entry) => entry.kind === "folder")
      .map((entry) => entry.id),
    folderId,
  ];
  for (const id of sidecarFolderIds) {
    try {
      await purgeFolderSidecar(projectRoot, id);
    } catch (err: unknown) {
      throw new PurgeSweepError("folder-sidecar", id, err);
    }
  }

  try {
    await rm(manifestPath, { force: true });
  } catch (err: unknown) {
    throw new PurgeSweepError("folder-manifest-and-descriptor", folderId, err);
  }

  if (targetTrashedDir) {
    try {
      await rm(targetTrashedDir, { recursive: true, force: true });
    } catch (err: unknown) {
      throw new PurgeSweepError(
        "folder-manifest-and-descriptor",
        folderId,
        err,
      );
    }
  }
}

/**
 * One trashed resource, listed independently of any trashed folder it may
 * once have lived under (Task 11, FR-1/FR-11). A resource that is itself a
 * descendant of a trashed folder (recorded in that folder's Task 6 manifest)
 * is omitted here — it is surfaced instead via that folder's own
 * {@link TrashedFolderEntry.descendants}, so it is never listed twice.
 */
export interface TrashedResourceEntry {
  id: UUID;
  /** The resource's name at the time it was trashed. */
  originalName: string;
  /** The resource's type (`"text"`, `"image"`, `"audio"`, etc.) at trash time. */
  resourceType: string;
  /** The folder it lived in before being trashed, or `null` for the project root. */
  originalParentId: UUID | null;
  /**
   * When the resource was moved to trash, read from the trashed sidecar
   * file's own mtime. `null` if that file is unexpectedly unreadable (never
   * expected in practice, but not treated as fatal to listing).
   */
  deletedAt: string | null;
}

/**
 * One descendant of a trashed folder, as rendered by the Trash view (Task
 * 24, Finding 4). Widens Task 6's {@link TrashFolderManifestEntry} — which
 * "carries no name, only kind + id" (the spec's own observed-fact wording) —
 * with a `name` field resolved at list time: `listTrashedItems` reads it
 * from the descendant's trashed sidecar (`.trash/meta/resource-<id>.meta.json`)
 * for a resource descendant, or its moved `folder.json` descriptor (found
 * among `.trash/folders/`'s already-collected descriptors, since a folder
 * descendant of a trashed folder is itself moved under `.trash/folders/` by
 * `softDeleteFolder`'s cascade) for a folder descendant. Falls back to the
 * descendant's own id — the pre-fix display — only when that lookup itself
 * comes up empty (an unreadable/missing sidecar or descriptor), never
 * silently.
 */
// Task 26 (knip cleanup): not `export`ed — nothing outside this file imports
// it by name (`TrashedFolderEntry.descendants` below already carries this
// shape through its own exported field type without a caller needing to name
// it directly), and `lib/api/trash.ts`'s prior re-export of it was itself
// unused for the same reason.
interface TrashedFolderDescendant extends TrashFolderManifestEntry {
  name: string;
}

/**
 * One trashed top-level folder, listed independently of any ancestor trashed
 * folder it may once have lived under — the same top-level-only rule
 * {@link TrashedResourceEntry} follows. `descendants` mirrors Task 6's
 * manifest, widened per-entry with a resolved `name` (see
 * {@link TrashedFolderDescendant}) — empty when no manifest exists (a legacy
 * trashed folder predating Task 6, resolved OQ-12's "legacy tolerance"
 * extended to listing).
 */
export interface TrashedFolderEntry {
  id: UUID;
  /** The folder's name at the time it was trashed. */
  originalName: string;
  /** The folder it lived in before being trashed, or `null` for the project root. */
  originalParentId: UUID | null;
  /** When the folder was moved to trash, read from its trashed directory's mtime. */
  deletedAt: string | null;
  /** Every descendant folder/resource recorded in the Task 6 manifest, or `[]` if none. */
  descendants: TrashedFolderDescendant[];
}

/**
 * One trashed Source attachment (Feature 102, FR-26). `label` is the text the
 * Trash tab shows. Rule for the Source name, resolved at list time: the live
 * Source's sidecar name; else its trashed sidecar's name (the Source, or a
 * folder holding it, is in Trash); else (the Source was purged) none. A blank
 * name counts as none. `label` is then "Attachment of <name>", or, with no
 * name, "Attachment of a deleted Source" (Source gone) or "Attachment of a
 * Source (name unavailable)" (sidecar present but unreadable or blank), so
 * the label is never blank.
 */
export interface TrashedAttachmentEntry {
  /** The attachment's list entry id, which is also its Trash id. */
  id: UUID;
  sourceId: UUID;
  /** The Source's name at list time, or `null` when it cannot be resolved. */
  sourceName: string | null;
  /** The attachment's display name (never used as a path). */
  fileName: string;
  /** The text the Trash tab shows. */
  label: string;
  /** When the file was moved to Trash (record mtime), or `null`. */
  deletedAt: string | null;
}

/**
 * A Trash item whose record could not be read (pre-PR fix B). Listed so the
 * writer can see it and delete it permanently; it cannot be restored. `id` is
 * the id in the record's file name, so it is stable across listings. Only
 * what is known is carried: the record's contents are not.
 */
export interface TrashedUnreadableEntry {
  id: UUID;
  kind: "unreadable";
  /** The text the Trash tab shows. */
  label: string;
  /** When the record was last written (its mtime), or `null`. */
  deletedAt: string | null;
}

const UNREADABLE_LABEL = "Unreadable Trash item";

/**
 * An attachment Trash record that cannot be parsed (not JSON, or not the
 * record shape). Its message is what a refused restore shows the writer.
 * Locked-access and other read errors are not wrapped in it.
 */
class TrashAttachmentRecordUnreadableError extends Error {
  constructor(options?: ErrorOptions) {
    super(
      "This Trash item is unreadable and cannot be restored. Delete it permanently to remove it.",
      options,
    );
    this.name = "TrashAttachmentRecordUnreadableError";
  }
}

const DELETED_SOURCE_LABEL = "Attachment of a deleted Source";
const UNNAMED_SOURCE_LABEL = "Attachment of a Source (name unavailable)";

function nonBlankName(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

async function resolveAttachmentSourceName(
  projectRoot: string,
  sourceId: UUID,
  trashedSidecars: Map<UUID, Record<string, unknown>>,
): Promise<{ name: string | null; isGone: boolean }> {
  try {
    const live = await readSidecar(projectRoot, sourceId);
    if (live !== null) {
      return { name: nonBlankName(live["name"]), isGone: false };
    }
  } catch (err: unknown) {
    if (isLockedAccessError(err)) throw err;
    // Unreadable or unparseable live sidecar: name unavailable, not gone.
    return { name: null, isGone: false };
  }
  const trashed = trashedSidecars.get(sourceId);
  if (trashed !== undefined) {
    return { name: nonBlankName(trashed["name"]), isGone: false };
  }
  return { name: null, isGone: true };
}

async function recordMtime(
  projectRoot: string,
  entryId: UUID,
): Promise<string | null> {
  try {
    return (
      await stat(trashAttachmentRecordPath(projectRoot, entryId))
    ).mtime.toISOString();
  } catch {
    return null;
  }
}

async function listTrashedAttachments(
  projectRoot: string,
  metaFiles: string[],
  trashedSidecars: Map<UUID, Record<string, unknown>>,
): Promise<{
  attachments: TrashedAttachmentEntry[];
  unreadable: TrashedUnreadableEntry[];
}> {
  const out: TrashedAttachmentEntry[] = [];
  const unreadable: TrashedUnreadableEntry[] = [];
  const files = metaFiles.filter(
    (f) => f.startsWith("attachment-") && f.endsWith(".json"),
  );
  for (const file of files) {
    const entryId = file.replace(/^attachment-/, "").replace(/\.json$/, "");
    let record: TrashAttachmentRecord | null;
    try {
      record = await readTrashAttachmentRecord(projectRoot, entryId);
    } catch (err: unknown) {
      if (isLockedAccessError(err)) throw err;
      // A record that cannot be read is listed, never skipped: a skipped one
      // is invisible and cannot be deleted. Only a file name that is not an
      // attachment id cannot be acted on (the routes accept UUID ids only).
      if (UuidSchema.safeParse(entryId).success) {
        unreadable.push({
          id: entryId,
          kind: "unreadable",
          label: UNREADABLE_LABEL,
          deletedAt: await recordMtime(projectRoot, entryId),
        });
      }
      continue;
    }
    if (record === null) continue;
    const resolved = await resolveAttachmentSourceName(
      projectRoot,
      record.sourceId,
      trashedSidecars,
    );
    const deletedAt = await recordMtime(projectRoot, entryId);
    out.push({
      id: record.entry.id,
      sourceId: record.sourceId,
      sourceName: resolved.name,
      fileName: record.entry.originalName,
      label:
        resolved.name !== null
          ? `Attachment of ${resolved.name}`
          : resolved.isGone
            ? DELETED_SOURCE_LABEL
            : UNNAMED_SOURCE_LABEL,
      deletedAt,
    });
  }
  return { attachments: out, unreadable };
}

/**
 * Lists every currently trashed resource and top-level trashed folder in one
 * combined shape (Task 11, FR-1/FR-2/FR-11, resolved OQ-10 — mirroring how
 * `GET /api/projects` returns a single combined response rather than two
 * separate endpoints).
 *
 * Walks `.trash/meta/` for both trashed resource sidecars and Task 6 folder
 * manifests, and `.trash/folders/` for trashed folder descriptors. A resource
 * or folder recorded as a descendant in another folder's manifest is
 * excluded from its own top-level entry in this result — it is only
 * reachable via that ancestor folder's `descendants` field — so cascade-
 * trashed items are never listed twice.
 *
 * Tolerates a legacy item with no ref record and no folder manifest
 * (resolved OQ-12): a resource sidecar with no corresponding
 * `.trash/meta/refs-<id>.json` is still listed (ref records are irrelevant
 * to listing, only to restore's re-linking), and a folder descriptor with no
 * corresponding `.trash/meta/folder-<id>.json` manifest is still listed,
 * just with an empty `descendants` array.
 */
export async function listTrashedItems(
  projectRoot: string,
): Promise<{
  resources: TrashedResourceEntry[];
  folders: TrashedFolderEntry[];
  attachments: TrashedAttachmentEntry[];
  unreadable: TrashedUnreadableEntry[];
}> {
  assertProjectRoot(projectRoot);
  const { trashMetaDir, trashFoldersDir } = trashPaths(projectRoot);

  let metaFiles: string[] = [];
  try {
    metaFiles = await readdir(trashMetaDir);
  } catch (err: unknown) {
    if (!isEnoent(err)) throw err;
  }

  const resourceSidecarFiles = metaFiles.filter(
    (f) => f.startsWith("resource-") && f.endsWith(".meta.json"),
  );
  const folderManifestFiles = metaFiles.filter(
    (f) =>
      f.startsWith("folder-") &&
      f.endsWith(".json") &&
      !f.endsWith(".meta.json"),
  );

  const manifestsByFolderId = new Map<UUID, TrashFolderManifest>();
  for (const file of folderManifestFiles) {
    const folderId = file.replace(/^folder-/, "").replace(/\.json$/, "");
    try {
      const raw = await readFile(path.join(trashMetaDir, file), "utf8");
      manifestsByFolderId.set(
        folderId,
        TrashFolderManifestSchema.parse(JSON.parse(raw)),
      );
    } catch (err: unknown) {
      if (isLockedAccessError(err)) throw err;
      // Malformed or unreadable manifest — treat this folder as legacy
      // (no manifest), rather than failing the whole listing.
    }
  }

  const descendantResourceIds = new Set<UUID>();
  const descendantFolderIds = new Set<UUID>();
  for (const manifest of manifestsByFolderId.values()) {
    for (const entry of manifest.descendants) {
      if (entry.kind === "resource") descendantResourceIds.add(entry.id);
      else descendantFolderIds.add(entry.id);
    }
  }

  // Read every trashed resource sidecar once, up front, into an id-keyed
  // map — not just the top-level ones. A descendant resource (excluded from
  // `resources` below via `descendantResourceIds`) still needs its sidecar
  // read here so its name can be resolved for the owning folder's
  // `descendants` entry (Task 24, Finding 4): before this, a folder's
  // manifest-derived descendant carried only `kind`/`id` (Task 6's
  // `TrashFolderManifestEntry` has no `name` field at all), which
  // `TrashView.tsx` rendered verbatim as a raw UUID.
  const resourceSidecarById = new Map<UUID, Record<string, unknown>>();
  for (const file of resourceSidecarFiles) {
    const resourceId = file
      .replace(/^resource-/, "")
      .replace(/\.meta\.json$/, "");
    try {
      const raw = await readFile(path.join(trashMetaDir, file), "utf8");
      resourceSidecarById.set(
        resourceId,
        JSON.parse(raw) as Record<string, unknown>,
      );
    } catch (err: unknown) {
      if (isLockedAccessError(err)) throw err;
      // Malformed or unreadable sidecar — skip, mirroring the pre-existing
      // per-file tolerance below.
    }
  }

  const resources: TrashedResourceEntry[] = [];
  for (const [resourceId, sidecar] of resourceSidecarById) {
    if (descendantResourceIds.has(resourceId)) continue;

    const filePath = path.join(trashMetaDir, sidecarFilename(resourceId));
    let deletedAt: string | null = null;
    try {
      deletedAt = (await stat(filePath)).mtime.toISOString();
    } catch {
      deletedAt = null;
    }

    resources.push({
      id: resourceId,
      originalName:
        typeof sidecar["name"] === "string"
          ? (sidecar["name"] as string)
          : resourceId,
      resourceType:
        typeof sidecar["type"] === "string"
          ? (sidecar["type"] as string)
          : "text",
      originalParentId:
        typeof sidecar["folderId"] === "string"
          ? (sidecar["folderId"] as string)
          : null,
      deletedAt,
    });
  }

  // `collectFolderDescriptors` walks `.trash/folders/` recursively, so this
  // already covers every descendant folder a cascade-trashed folder's own
  // manifest names, not just top-level trashed folders — reused below to
  // resolve a folder-kind descendant's name.
  const trashedFolderDescriptors =
    await collectFolderDescriptors(trashFoldersDir);
  const folderNameById = new Map<UUID, string>();
  for (const fd of trashedFolderDescriptors) {
    folderNameById.set(fd.folder.id, fd.folder.name);
  }

  function resolveDescendantName(entry: TrashFolderManifestEntry): string {
    if (entry.kind === "resource") {
      const sidecar = resourceSidecarById.get(entry.id);
      const name = sidecar?.["name"];
      return typeof name === "string" ? name : entry.id;
    }
    return folderNameById.get(entry.id) ?? entry.id;
  }

  const folders: TrashedFolderEntry[] = [];
  for (const fd of trashedFolderDescriptors) {
    if (descendantFolderIds.has(fd.folder.id)) continue;

    let deletedAt: string | null = null;
    try {
      deletedAt = (await stat(fd.dirPath)).mtime.toISOString();
    } catch {
      deletedAt = null;
    }

    const manifest = manifestsByFolderId.get(fd.folder.id);

    folders.push({
      id: fd.folder.id,
      originalName: fd.folder.name,
      originalParentId: fd.folder.parentId ?? null,
      deletedAt,
      descendants: manifest
        ? manifest.descendants.map((entry) => ({
            ...entry,
            name: resolveDescendantName(entry),
          }))
        : [],
    });
  }

  const { attachments, unreadable } = await listTrashedAttachments(
    projectRoot,
    metaFiles,
    resourceSidecarById,
  );

  return { resources, folders, attachments, unreadable };
}

/**
 * Determines whether `id` names a currently trashed resource or a currently
 * trashed folder (Task 11), so a batch restore/purge route can dispatch to
 * {@link restoreResource}/{@link restoreFolder} or
 * {@link purgeResource}/{@link purgeFolder} without the caller having to know
 * the kind up front.
 *
 * Checks, in order: a trashed sidecar file (resource), a Task 6 manifest
 * (folder — covers a folder mid-purge whose own trashed descriptor was
 * already removed but whose manifest remains), then a trashed folder
 * descriptor under `.trash/folders/` (covers a legacy folder trashed with no
 * manifest, resolved OQ-12). Returns `"unknown"` when none match — the
 * caller reports this as a per-item failure rather than throwing.
 */
export async function resolveTrashedItemKind(
  projectRoot: string,
  id: UUID,
): Promise<"resource" | "folder" | "attachment" | "unknown"> {
  assertProjectRoot(projectRoot);
  const { trashMetaDir, trashFoldersDir } = trashPaths(projectRoot);

  const sidecarPath = path.join(trashMetaDir, sidecarFilename(id));
  if (await pathExists(sidecarPath)) return "resource";

  const manifestPath = trashFolderManifestPath(projectRoot, id);
  if (await pathExists(manifestPath)) return "folder";

  const descriptors = await collectFolderDescriptors(trashFoldersDir);
  if (descriptors.some((d) => d.folder.id === id)) return "folder";

  if (await pathExists(trashAttachmentRecordPath(projectRoot, id))) {
    return "attachment";
  }

  return "unknown";
}

// ---------------------------------------------------------------------------
// Attachment Trash entries (Feature 102, FR-26, OQ-8)
//
// A removed or replaced Source attachment is its own Trash item kind. The
// Trash id is the attachment's list entry id. Layout:
//   .trash/attachments/<entryId>/<storedName>   the file, bytes unchanged
//   .trash/meta/attachment-<entryId>.json       the record (source id, entry)
// The list change itself is made by `source-attachments-core.ts` through
// `mutateSidecar`; these are the file and record primitives it calls.
// ---------------------------------------------------------------------------

function trashAttachmentRecordPath(projectRoot: string, entryId: UUID): string {
  return path.join(
    trashPaths(projectRoot).trashMetaDir,
    `attachment-${entryId}.json`,
  );
}

function trashAttachmentDir(projectRoot: string, entryId: UUID): string {
  return path.join(trashPaths(projectRoot).trashAttachmentsDir, entryId);
}

/**
 * Move one attachment file from its Source's directory into Trash and write
 * its record. The record is written first and removed again if the move
 * fails, so a failure leaves neither a record nor a moved file.
 */
export async function moveAttachmentToTrash(
  projectRoot: string,
  record: Omit<TrashAttachmentRecord, "kind">,
): Promise<void> {
  assertProjectRoot(projectRoot);
  const parsed = TrashAttachmentRecordSchema.parse({
    kind: "attachment",
    ...record,
  });
  const entryId = parsed.entry.id;
  const recordPath = trashAttachmentRecordPath(projectRoot, entryId);
  const targetDir = trashAttachmentDir(projectRoot, entryId);
  await mkdir(path.dirname(recordPath), { recursive: true });
  await mkdir(targetDir, { recursive: true });
  await atomicWriteFile(recordPath, JSON.stringify(parsed, null, 2));
  try {
    await rename(
      path.join(projectRoot, "resources", parsed.sourceId, parsed.storedName),
      path.join(targetDir, parsed.storedName),
    );
  } catch (err: unknown) {
    await rm(recordPath, { force: true }).catch(() => {});
    await rm(targetDir, { recursive: true, force: true }).catch(() => {});
    throw err;
  }
}

/**
 * Read an attachment Trash record. `null` when there is none; an unparseable
 * record rejects with {@link TrashAttachmentRecordUnreadableError}, and a
 * locked-access or other read error rejects as it is.
 */
export async function readTrashAttachmentRecord(
  projectRoot: string,
  entryId: UUID,
): Promise<TrashAttachmentRecord | null> {
  assertProjectRoot(projectRoot);
  let raw: string;
  try {
    raw = await readFile(
      trashAttachmentRecordPath(projectRoot, entryId),
      "utf8",
    );
  } catch (err: unknown) {
    if (isEnoent(err)) return null;
    throw err;
  }
  try {
    return TrashAttachmentRecordSchema.parse(JSON.parse(raw));
  } catch (err: unknown) {
    throw new TrashAttachmentRecordUnreadableError({ cause: err });
  }
}

/**
 * Move a trashed attachment file back into its Source's directory under
 * `destinationName`. Does not touch the record; the caller discards it with
 * {@link discardTrashAttachment} once the list is stored.
 */
export async function moveTrashedAttachmentFile(
  projectRoot: string,
  record: TrashAttachmentRecord,
  destinationName: string,
): Promise<void> {
  assertProjectRoot(projectRoot);
  await rename(
    path.join(
      trashAttachmentDir(projectRoot, record.entry.id),
      record.storedName,
    ),
    path.join(projectRoot, "resources", record.sourceId, destinationName),
  );
}

/** Move a restored file back to Trash (the inverse of the move above), for a failed list write. */
export async function returnAttachmentFileToTrash(
  projectRoot: string,
  record: TrashAttachmentRecord,
  currentName: string,
): Promise<void> {
  assertProjectRoot(projectRoot);
  await rename(
    path.join(projectRoot, "resources", record.sourceId, currentName),
    path.join(
      trashAttachmentDir(projectRoot, record.entry.id),
      record.storedName,
    ),
  );
}

/**
 * Remove a trashed attachment's record and directory. Idempotent.
 *
 * The record is read first, unparsed, so that a locked encrypted project
 * refuses the purge with its locked-access error (Owner decision, 2026-11-07,
 * FR-26) and nothing is deleted: removing a path needs no key. An absent
 * record is the idempotent case and the purge proceeds; an unparseable one
 * still purges, since only its readability is checked.
 */
export async function discardTrashAttachment(
  projectRoot: string,
  entryId: UUID,
): Promise<void> {
  assertProjectRoot(projectRoot);
  try {
    await readFile(trashAttachmentRecordPath(projectRoot, entryId), "utf8");
  } catch (err: unknown) {
    if (!isEnoent(err)) throw err;
  }
  await rm(trashAttachmentDir(projectRoot, entryId), {
    recursive: true,
    force: true,
  });
  await rm(trashAttachmentRecordPath(projectRoot, entryId), { force: true });
}

/** Whether a file exists in a Source's resource directory, for restore name checks. */
export async function sourceFileExists(
  projectRoot: string,
  sourceId: UUID,
  fileName: string,
): Promise<boolean> {
  return pathExists(path.join(projectRoot, "resources", sourceId, fileName));
}
