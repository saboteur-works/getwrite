/**
 * @module field-key-rename
 *
 * The stored half of "Rename key", apart from the schema and the resource
 * sidecars (`metadata-schema.ts`):
 *
 * - `project.json` config: saved arrangements, the card body and the goal
 *   filter. {@link renameConfigReferences} runs inside the schema write, so
 *   they change with the schema or not at all.
 * - Files: saved queries (references), and templates, folder sidecars and
 *   trashed sidecars and ref records (values held under the key). Each file is
 *   done on its own: one that cannot be read or written is left as it is and
 *   named in the result, and the rest go on. A locked-access error stops.
 *
 * References move only when they resolved to the renamed field; values follow
 * always, as the resource sidecars' do. They move, or, when another field
 * still holds the old key, are copied and stay under both. A ref record's
 * entry is a value in waiting, so it is doubled the same way and a restore
 * re-links the reference under each key.
 */
import path from "node:path";
import { atomicWriteFile, readFile, readdir } from "./io";
import { withFileLock } from "./file-lock";
import { withMetaLock } from "./meta-locks";
import { isLockedAccessError } from "./locked-access";
import { SavedQuerySchema } from "./saved-queries";
import { QueryASTSchema } from "./query-ast";
import { OrganizerArrangementListSchema } from "./schemas";
import {
  canQueriesFollow,
  queryNamesField,
  renameArrangementField,
  renameCardBodyField,
  renameQueryField,
  renameValueKey,
  type FieldKeyRename,
} from "./field-key-references";
import type { OrganizerArrangement } from "./organizer-grid-types";

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function renameStoredArrangement(
  entry: unknown,
  rename: FieldKeyRename,
): unknown {
  if (!OrganizerArrangementListSchema.safeParse([entry]).success) return entry;
  return renameArrangementField(entry as OrganizerArrangement, rename);
}

/**
 * Rewrites the key in a project's config, in place. An entry that is not
 * recognised or does not parse is kept as stored.
 *
 * @returns The names of settings that still use the old key.
 */
export function renameConfigReferences(
  config: JsonObject,
  rename: FieldKeyRename,
): string[] {
  const { organizerArrangements, organizerCardBody, goalFilter } = config;
  if (Array.isArray(organizerArrangements)) {
    config.organizerArrangements = organizerArrangements.map((entry) =>
      renameStoredArrangement(entry, rename),
    );
  }
  if (isObject(organizerCardBody)) {
    config.organizerCardBody = renameCardBodyField(organizerCardBody, rename);
  }
  if (goalFilter === undefined) return [];
  if (
    canQueriesFollow(rename) &&
    QueryASTSchema.safeParse(goalFilter).success
  ) {
    config.goalFilter = renameQueryField(goalFilter, rename);
    return [];
  }
  const isBuiltInName = !canQueriesFollow({ ...rename, newKey: "" });
  return !isBuiltInName && queryNamesField(goalFilter, rename.oldKey)
    ? ["the writing goal filter"]
    : [];
}

/** Moves or copies the value under the old key in a sidecar or template. */
function moveValue(
  stored: JsonObject,
  rename: FieldKeyRename,
  isOldKeyKept: boolean,
): JsonObject | null {
  const values = stored.userMetadata;
  if (!isObject(values) || !(rename.oldKey in values)) return null;
  return {
    ...stored,
    userMetadata: renameValueKey(values, rename, isOldKeyKept),
  };
}

/** Returns the file's new content, or `null` to leave it alone. */
type FileEdit = (stored: JsonObject) => JsonObject | null;

interface Sweep {
  projectRoot: string;
  notUpdated: string[];
}

/** Records a failure for one item; a locked-access error is rethrown. */
function recordFailure(sweep: Sweep, item: string, error: unknown): void {
  if (isLockedAccessError(error)) throw error;
  console.warn(
    `[field-key-rename] ${item} was not updated: ${(error as Error).name}`,
  );
  sweep.notUpdated.push(item);
}

async function editFile(
  sweep: Sweep,
  relativePath: string,
  edit: FileEdit,
): Promise<void> {
  const filePath = path.join(sweep.projectRoot, relativePath);
  try {
    await withMetaLock(sweep.projectRoot, () =>
      withFileLock(filePath, async () => {
        const stored: unknown = JSON.parse(await readFile(filePath, "utf8"));
        if (!isObject(stored)) throw new Error("Not a JSON object");
        const next = edit(stored);
        if (next === null) return;
        await atomicWriteFile(filePath, JSON.stringify(next, null, 2), "utf8");
      }),
    );
  } catch (error) {
    // Gone since it was listed: there is nothing left to update.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    recordFailure(sweep, relativePath, error);
  }
}

async function editDirectory(
  sweep: Sweep,
  directory: string,
  matches: (name: string) => boolean,
  edit: FileEdit,
): Promise<void> {
  let names: string[];
  try {
    names = await readdir(path.join(sweep.projectRoot, directory));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    recordFailure(sweep, directory, error);
    return;
  }
  for (const name of names) {
    if (matches(name)) await editFile(sweep, `${directory}/${name}`, edit);
  }
}

function editQuery(rename: FieldKeyRename): FileEdit {
  return (stored) => {
    // An invalid query is reported, not rewritten.
    SavedQuerySchema.parse(stored);
    const { definition } = stored;
    if (!queryNamesField(definition, rename.oldKey)) return null;
    if (!canQueriesFollow(rename)) {
      // A built-in name means the built-in; otherwise the query is stranded.
      if (!canQueriesFollow({ ...rename, newKey: "" })) return null;
      throw new Error("The new key is the name of a built-in query field");
    }
    return { ...stored, definition: renameQueryField(definition, rename) };
  };
}

function editRefRecord(
  { oldKey, newKey }: FieldKeyRename,
  isOldKeyKept: boolean,
): FileEdit {
  return (stored) => {
    const { entries } = stored;
    if (!Array.isArray(entries)) throw new Error("Not a ref record");
    const names = (entry: unknown): entry is JsonObject =>
      isObject(entry) && entry.fieldKey === oldKey;
    if (!entries.some(names)) return null;
    return {
      ...stored,
      entries: entries.flatMap((entry) => {
        if (!names(entry)) return [entry];
        const renamed = { ...entry, fieldKey: newKey };
        return isOldKeyKept ? [entry, renamed] : [renamed];
      }),
    };
  };
}

/**
 * Rewrites the key in the project's saved queries (when references follow) and
 * moves the values held under it outside the resource sidecars.
 *
 * @returns The project-relative paths that could not be updated.
 * @throws Locked-access errors, unchanged.
 */
export async function renameFieldKeyInFiles(
  projectRoot: string,
  rename: FieldKeyRename,
  referencesFollow: boolean,
  isOldKeyKept: boolean,
): Promise<string[]> {
  const sweep: Sweep = { projectRoot, notUpdated: [] };
  const move: FileEdit = (stored) => moveValue(stored, rename, isOldKeyKept);
  const isSidecar = (name: string): boolean => name.endsWith(".meta.json");

  if (referencesFollow) {
    await editDirectory(
      sweep,
      "meta/queries",
      (name) => name.endsWith(".query.json"),
      editQuery(rename),
    );
  }
  await editDirectory(
    sweep,
    "meta/templates",
    (name) => name.endsWith(".json"),
    move,
  );
  // A folder's `notes` are its own text, not a field value.
  const isNotes = rename.oldKey === "notes" || rename.newKey === "notes";
  if (!isNotes) {
    await editDirectory(
      sweep,
      "meta",
      (name) => name.startsWith("folder-") && isSidecar(name),
      move,
    );
  }
  await editDirectory(
    sweep,
    ".trash/meta",
    (name) => isSidecar(name) && !(isNotes && name.startsWith("folder-")),
    move,
  );
  await editDirectory(
    sweep,
    ".trash/meta",
    (name) => name.startsWith("refs-") && name.endsWith(".json"),
    editRefRecord(rename, isOldKeyKept),
  );
  return sweep.notUpdated;
}
