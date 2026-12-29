/**
 * @module metadata-schema
 *
 * CRUD operations for the dynamic metadata schema stored in `project.json`
 * under `config.metadataSchema`. All functions read the project file, mutate
 * the relevant config block, and write back atomically under a per-project lock.
 *
 * Follow the same pattern as `tags.ts`: no optimistic in-memory state, direct
 * filesystem reads/writes, file locking for concurrent-write safety.
 */
import { readFile, readdir } from "./io";
import path from "node:path";
import { acquireLock } from "./locks";
import { updateProjectJson } from "./project-json-write";
import { PROJECT_FILENAME } from "./project-config";
import { SIDECAR_UNCHANGED, mutateSidecar, readSidecar } from "./sidecar";
import { canonicalValueKey } from "./field-values";
import { DEFAULT_METADATA_SCHEMA } from "./default-metadata-schema";
import { dedupeSubtypeLabels } from "./field-subtype-scope";
import { toStoredDateValue } from "./flexible-date-format";
import {
  resolvesToFieldInGroup,
  type FieldKeyRenameOutcome,
} from "./field-key-references";
import {
  renameConfigReferences,
  renameFieldKeyInFiles,
} from "./field-key-rename";
import type {
  Project,
  MetadataSchema,
  MetadataGroup,
  MetadataField,
  MetadataFieldType,
  MetadataValue,
  ProjectConfig,
  ProjectFeatureFlags,
  UUID,
} from "./types";

// ─── Type migration types ─────────────────────────────────────────────────────

export interface TypeMigrationEntry {
  action: "keep" | "clear" | "normalize";
  /** The replacement value when action is "normalize". */
  normalizedTo?: string;
}

export interface OptionsMigrationEntry {
  action: "keep" | "clear" | "normalize" | "add-to-options";
  /** The replacement value when action is "normalize". */
  normalizedTo?: string;
}

const SLUG_RE = /^[a-z0-9-]+$/;

async function readProject(projectRoot: string): Promise<Project> {
  const p = path.join(projectRoot, PROJECT_FILENAME);
  const raw = await readFile(p, "utf8");
  return JSON.parse(raw) as Project;
}

/**
 * Bumps `metadataRevision` on a project about to be written. Callers run it
 * inside an {@link updateProjectJson} mutation, so the read the write is based
 * on and the atomic write happen under the `project.json` file lock.
 */
function bumpMetadataRevision(project: Project): void {
  if (!project.config) {
    project.config = { editorConfig: {} };
  }
  project.config.metadataRevision = (project.config.metadataRevision ?? 0) + 1;
}

function getOrInitSchema(project: Project): MetadataSchema {
  if (!project.config) {
    project.config = { editorConfig: {} };
  }
  if (!project.config.metadataSchema) {
    // Deep-clone so mutations in this function don't corrupt the constant.
    project.config.metadataSchema = structuredClone(DEFAULT_METADATA_SCHEMA);
    // A schema created here has no old labels to rename (SR-24).
    project.config.eventDateLabelsRenamed = true;
  }
  return project.config.metadataSchema;
}

function findGroup(schema: MetadataSchema, groupId: string): MetadataGroup {
  const group = schema.groups.find((g) => g.id === groupId);
  if (!group) throw new Error(`Group not found: "${groupId}"`);
  return group;
}

function findField(group: MetadataGroup, fieldKey: string): MetadataField {
  const field = group.fields.find((f) => f.key === fieldKey);
  if (!field) throw new Error(`Field not found: "${fieldKey}"`);
  return field;
}

function allFieldKeys(schema: MetadataSchema): string[] {
  return schema.groups.flatMap((g) => g.fields.map((f) => f.key));
}

/**
 * Acquires the project lock (`acquireLock`, outer), then runs
 * {@link updateProjectJson}, which takes the `project.json` file lock
 * (`withFileLock`, innermost). Inside the file lock it reads the
 * project, initialises the schema (if absent), calls `mutate(schema, project)`
 * for in-place changes, writes the project (bumping `metadataRevision` once)
 * and returns the schema. A throw from `mutate` writes nothing. The `finally`
 * block guarantees the outer lock is always released.
 *
 * `mutate` runs inside the file lock and must not take any lock (Feature 92,
 * FR-8; see `file-lock.ts`).
 */
async function withLockedSchema(
  projectRoot: string,
  mutate: (schema: MetadataSchema, project: Project) => void,
): Promise<MetadataSchema> {
  const release = await acquireLock(projectRoot);
  try {
    return await updateProjectJson(projectRoot, (project) => {
      const schema = getOrInitSchema(project);
      mutate(schema, project);
      bumpMetadataRevision(project);
      return { result: schema };
    });
  } finally {
    release();
  }
}

/**
 * Applies `value` to `obj[key]`: deletes the key when `value` is `null`,
 * sets the key when `value` is non-null/undefined, and leaves the key
 * unchanged when `value` is `undefined`.
 */
function applyNullablePatch<T>(
  obj: Record<string, unknown>,
  key: string,
  value: T | null | undefined,
): void {
  if (value === undefined) return;
  if (value === null) delete obj[key];
  else (obj as Record<string, T>)[key] = value;
}

/**
 * Upgrades any `resource-ref` field with `multiple: true` to `multi-resource-ref`
 * and removes the now-redundant `multiple` property.
 *
 * Returns the (possibly mutated) schema and a `changed` flag. Safe to call on
 * already-migrated schemas — idempotent.
 */
function migrateMultipleToMultiRef(schema: MetadataSchema): {
  schema: MetadataSchema;
  changed: boolean;
} {
  let hasChanged = false;
  const groups = schema.groups.map((group) => {
    const fields = group.fields.map((field) => {
      if (field.type === "resource-ref" && field.multiple === true) {
        hasChanged = true;
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { multiple: _isMultiple, ...rest } = field;
        return { ...rest, type: "multi-resource-ref" as const };
      }
      return field;
    });
    return { ...group, fields };
  });
  return { schema: { ...schema, groups }, changed: hasChanged };
}

// ─── Locked-builtin / feature-flag migration ──────────────────────────────────

/**
 * Built-in field keys that older projects persisted with `locked: true` and that
 * the load-time migration unlocks. `status` is intentionally excluded — it stays
 * locked.
 */
const UNLOCK_BUILTIN_KEYS = new Set<string>([
  "synopsis",
  "notes",
  "pov",
  "storyDate",
  "storyDuration",
  "storyEndDate",
]);

const STORY_TIMELINE_GROUP_ID = "builtin-story-timeline";
const STORY_TIMELINE_GROUP_LABEL = "Timeline";

/**
 * Maps each feature toggle to the field keys whose stored presence seeds it on
 * during the one-time load migration.
 */
const FEATURE_FIELD_KEYS: Record<keyof ProjectFeatureFlags, readonly string[]> =
  {
    timeline: ["storyDate", "storyDuration", "storyEndDate"],
    // The view is seeded from the same story data as the fields, preserving the
    // pre-split behavior where stored timeline data lit up both.
    timelineView: ["storyDate", "storyDuration", "storyEndDate"],
    pov: ["pov"],
    synopsis: ["synopsis"],
    notes: ["notes"],
    // Entities are not sidecar schema fields, so there is no stored-field
    // presence to seed the flag from; it stays off until explicitly toggled.
    entities: [],
    // View-layer only; no sidecar schema fields to seed the flag from, so it
    // stays off until explicitly toggled.
    entityHighlighting: [],
  };

/**
 * Strips `locked` from the previously-locked built-in fields (everything except
 * `status`) and renames the story-timeline group's label to "Timeline". Safe to
 * call repeatedly — returns `changed: false` once the schema is already
 * migrated.
 */
function migrateLockedBuiltins(schema: MetadataSchema): {
  schema: MetadataSchema;
  changed: boolean;
} {
  let hasChanged = false;
  const groups = schema.groups.map((group) => {
    let hasGroupChanged = false;
    const fields = group.fields.map((field) => {
      if (field.locked && UNLOCK_BUILTIN_KEYS.has(field.key)) {
        hasGroupChanged = true;
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { locked: _isLocked, ...rest } = field;
        return rest;
      }
      return field;
    });
    const shouldRename =
      group.id === STORY_TIMELINE_GROUP_ID &&
      group.label !== STORY_TIMELINE_GROUP_LABEL;
    if (shouldRename) hasGroupChanged = true;
    if (!hasGroupChanged) return group;
    hasChanged = true;
    return {
      ...group,
      ...(shouldRename ? { label: STORY_TIMELINE_GROUP_LABEL } : {}),
      fields,
    };
  });
  return hasChanged
    ? { schema: { ...schema, groups }, changed: hasChanged }
    : { schema, changed: hasChanged };
}

/**
 * Applies every idempotent schema migration in order: the legacy
 * `resource-ref { multiple: true }` upgrade, then the locked-builtin unlock and
 * group rename. Returns `changed: false` when the schema is already current.
 */
function applySchemaMigrations(schema: MetadataSchema): {
  schema: MetadataSchema;
  changed: boolean;
} {
  const multi = migrateMultipleToMultiRef(schema);
  const unlocked = migrateLockedBuiltins(multi.schema);
  return {
    schema: unlocked.schema,
    changed: multi.changed || unlocked.changed,
  };
}

/** Old default label and its replacement, per date field key (SR-24). */
const EVENT_DATE_LABELS = new Map<string, { from: string; to: string }>([
  ["storyDate", { from: "Story Date", to: "Event Date" }],
  ["storyEndDate", { from: "Story End Date", to: "Event End Date" }],
]);

/**
 * Renames a date field whose label is exactly the old default. Keys, values and
 * any other label are left as stored.
 */
function renameEventDateLabels(schema: MetadataSchema): MetadataSchema {
  return {
    ...schema,
    groups: schema.groups.map((group) => ({
      ...group,
      fields: group.fields.map((field) => {
        const rename = EVENT_DATE_LABELS.get(field.key);
        return rename && field.label === rename.from
          ? { ...field, label: rename.to }
          : field;
      }),
    })),
  };
}

/**
 * Brings a project's stored schema up to date in place: the idempotent
 * migrations, then the one-time label rename, which is recorded in
 * `config.eventDateLabelsRenamed`. A project with no stored schema is left
 * alone and nothing is recorded.
 *
 * @returns Whether `config` changed and needs writing.
 */
function migrateStoredSchema(config: ProjectConfig): boolean {
  if (!config.metadataSchema) return false;
  const migrated = applySchemaMigrations(config.metadataSchema);
  const isRenameDue = config.eventDateLabelsRenamed !== true;
  config.metadataSchema = isRenameDue
    ? renameEventDateLabels(migrated.schema)
    : migrated.schema;
  if (isRenameDue) config.eventDateLabelsRenamed = true;
  return migrated.changed || isRenameDue;
}

/**
 * Treats `undefined`, `null`, blank strings, and empty arrays as "no value".
 * Numbers (including 0), booleans, ref objects, and non-empty collections count.
 */
function hasStoredValue(value: MetadataValue | undefined): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/**
 * Reports whether a sidecar holds a meaningful value for `key`. Metadata field
 * values live under `userMetadata` (the query evaluator flattens them only at
 * read time), so detection deliberately ignores top-level keys — that avoids a
 * false positive from the unrelated top-level resource `notes` field.
 */
function userMetadataHasValue(
  sidecar: Record<string, MetadataValue>,
  key: string,
): boolean {
  const userMeta = userMetadataOf(sidecar);
  return userMeta !== null && hasStoredValue(userMeta[key]);
}

/**
 * Returns a sidecar's `userMetadata` map for in-place mutation, or `null` when
 * the sidecar has no object-valued `userMetadata` (nothing to migrate). Field
 * values are stored nested here — never at the sidecar's top level (which holds
 * structural fields like `id`/`type`/`wordCount` and the unrelated resource
 * `notes`). All value-migration helpers operate through this accessor.
 */
function userMetadataOf(
  sidecar: Record<string, MetadataValue>,
): Record<string, MetadataValue> | null {
  const userMeta = sidecar.userMetadata;
  if (
    userMeta === null ||
    typeof userMeta !== "object" ||
    Array.isArray(userMeta)
  ) {
    return null;
  }
  return userMeta as Record<string, MetadataValue>;
}

/**
 * Iterates every resource sidecar under `meta/`, invoking `mutate` with each
 * sidecar's `userMetadata` map; when `mutate` returns `true` the sidecar is
 * written back. Each sidecar's read, `mutate` and write run inside its own
 * sidecar lock (`mutateSidecar`), one sidecar at a time; no lock is held across
 * the sweep. Sidecars that are missing or have no object `userMetadata` are
 * skipped; a read error (for example an unparseable file) propagates.
 * Centralizes the readdir + filename-parse + read +
 * guard + conditional-write scaffold shared by the value-migration helpers.
 */
async function forEachUserMetadata(
  projectRoot: string,
  mutate: (meta: Record<string, MetadataValue>) => boolean,
): Promise<void> {
  const metaDir = path.join(projectRoot, "meta");
  let entries: string[];
  try {
    entries = await readdir(metaDir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.startsWith("resource-") || !entry.endsWith(".meta.json")) {
      continue;
    }
    const resourceId = entry.slice(
      "resource-".length,
      -".meta.json".length,
    ) as UUID;
    await mutateSidecar(projectRoot, resourceId, (sidecar) => {
      if (!sidecar) return SIDECAR_UNCHANGED;
      const meta = userMetadataOf(sidecar);
      if (!meta) return SIDECAR_UNCHANGED;
      return mutate(meta) ? sidecar : SIDECAR_UNCHANGED;
    });
  }
}

/**
 * Scans every sidecar in `meta/` and returns which feature toggles should be
 * seeded on — a toggle is on when any sidecar holds a value for one of the
 * feature's field keys. Missing `meta/` yields an empty result.
 */
async function detectFeatureDataFromSidecars(
  projectRoot: string,
): Promise<ProjectFeatureFlags> {
  const detected: ProjectFeatureFlags = {};
  const metaDir = path.join(projectRoot, "meta");
  let entries: string[];
  try {
    entries = await readdir(metaDir);
  } catch {
    return detected;
  }
  const featureEntries = Object.entries(FEATURE_FIELD_KEYS) as [
    keyof ProjectFeatureFlags,
    readonly string[],
  ][];
  for (const entry of entries) {
    if (!entry.startsWith("resource-") || !entry.endsWith(".meta.json"))
      continue;
    const resourceId = entry.slice(
      "resource-".length,
      -".meta.json".length,
    ) as UUID;
    const sidecar = await readSidecar(projectRoot, resourceId);
    if (!sidecar) continue;
    for (const [feature, keys] of featureEntries) {
      if (detected[feature]) continue;
      if (keys.some((k) => userMetadataHasValue(sidecar, k))) {
        detected[feature] = true;
      }
    }
    if (featureEntries.every(([feature]) => detected[feature])) break;
  }
  return detected;
}

/**
 * One-time, idempotent migration run when a project is loaded from disk:
 *
 * 1. Unlocks the previously-locked built-in fields and renames the story-timeline
 *    group label to "Timeline" (when a schema is persisted; never materializes a
 *    default schema for projects that rely on `DEFAULT_METADATA_SCHEMA`), and
 *    renames the old default date labels once (SR-24).
 * 2. Seeds `config.features` exactly once — when it is absent — turning each
 *    toggle on for any feature whose field keys already hold stored values.
 *
 * Sidecar values are never modified. The project is written (bumping
 * `metadataRevision` a single time) only when something actually changed, so
 * repeat loads are no-ops. The write happens under the project lock.
 */
export async function migrateProjectOnLoad(
  projectRoot: string,
): Promise<Project> {
  const initial = await readProject(projectRoot);
  const shouldSeed = initial.config?.features === undefined;
  // Scan outside the lock — sidecar reads are independent of the project file.
  const seeded = shouldSeed
    ? await detectFeatureDataFromSidecars(projectRoot)
    : undefined;

  const release = await acquireLock(projectRoot);
  try {
    // The read the write is based on is repeated inside the file lock; the
    // read above only decided whether to scan.
    return await updateProjectJson(projectRoot, (project) => {
      if (!project.config) project.config = { editorConfig: {} };
      let hasChanged = migrateStoredSchema(project.config);

      if (project.config.features === undefined && seeded !== undefined) {
        project.config.features = seeded;
        hasChanged = true;
      }

      // Backfill the view flag for projects migrated before the timeline
      // fields and the Timeline view were split into separate toggles. The
      // old `timeline` flag gated both, so a project that had it on keeps its
      // view. Runs once — an already-defined `timelineView` is never
      // overwritten.
      if (
        project.config.features !== undefined &&
        project.config.features.timelineView === undefined &&
        project.config.features.timeline === true
      ) {
        project.config.features.timelineView = true;
        hasChanged = true;
      }

      if (hasChanged) bumpMetadataRevision(project);
      return { result: project, shouldWrite: hasChanged };
    });
  } finally {
    release();
  }
}

/**
 * Returns the keys of every `resource-ref` / `multi-resource-ref` field in
 * effect for a project. All-or-nothing, matching the client's
 * `metadataSchema ?? DEFAULT_METADATA_SCHEMA`: when the project has no
 * persisted `config.metadataSchema`, the fields of `DEFAULT_METADATA_SCHEMA`
 * are used; when one is persisted, its fields alone are used, so a persisted
 * schema lacking a built-in reference field such as `pov` yields no key for it.
 *
 * Read-only: it never writes `project.json` (migrations are applied in
 * memory only). Throws if `project.json` cannot be read, so callers keep
 * their own handling of that failure.
 */
export async function getEffectiveResourceRefFieldKeys(
  projectRoot: string,
): Promise<string[]> {
  const project = await readProject(projectRoot);
  const persistedSchema = project.config?.metadataSchema;
  const effective = persistedSchema
    ? applySchemaMigrations(persistedSchema).schema
    : DEFAULT_METADATA_SCHEMA;
  return effective.groups
    .flatMap((g) => g.fields)
    .filter((f) => f.type === "resource-ref" || f.type === "multi-resource-ref")
    .map((f) => f.key);
}

/**
 * The reference field keys a delete has to clear. A directory with no
 * `project.json` has no schema and so none; every other failure to read it,
 * locked access included, is thrown so the delete can stop before it writes.
 */
export async function getRefFieldKeysToClear(
  projectRoot: string,
): Promise<string[]> {
  try {
    return await getEffectiveResourceRefFieldKeys(projectRoot);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return [];
  }
}

/**
 * Returns the keys of every `date` field in effect for a project: those of the
 * persisted schema alone, or of `DEFAULT_METADATA_SCHEMA` when none is
 * persisted, which includes a directory with no `project.json`.
 *
 * Read-only. Throws if an existing `project.json` cannot be read or parsed.
 */
export async function getEffectiveDateFieldKeys(
  projectRoot: string,
): Promise<ReadonlySet<string>> {
  let persisted: MetadataSchema | undefined;
  try {
    persisted = (await readProject(projectRoot)).config?.metadataSchema;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
  const fields = (persisted ?? DEFAULT_METADATA_SCHEMA).groups.flatMap(
    (g) => g.fields,
  );
  return new Set(fields.filter((f) => f.type === "date").map((f) => f.key));
}

/**
 * Returns the current metadata schema for a project, or `{ groups: [] }` if
 * none has been stored yet.
 *
 * Automatically applies the idempotent schema migrations (legacy `resource-ref`
 * `multiple: true` → `multi-resource-ref`, plus the locked-builtin unlock and
 * group rename) and the one-time date label rename (SR-24), and persists the
 * change — under the project lock — so subsequent reads see the canonical form.
 */
export async function getSchema(projectRoot: string): Promise<MetadataSchema> {
  const { config } = await readProject(projectRoot);
  if (!config?.metadataSchema) return { groups: [] };
  // Runs on the unwritten copy first, to decide whether a write is needed.
  const isMigrationDue = migrateStoredSchema(config);
  const migrated = config.metadataSchema;
  if (!isMigrationDue) return migrated;

  // A migration is needed — persist it under the project lock. Re-read inside
  // the lock so a concurrent writer is not clobbered, then re-apply.
  const release = await acquireLock(projectRoot);
  try {
    return await updateProjectJson(projectRoot, (fresh) => {
      if (!fresh.config?.metadataSchema) {
        return { result: migrated, shouldWrite: false };
      }
      const hasChanged = migrateStoredSchema(fresh.config);
      if (hasChanged) bumpMetadataRevision(fresh);
      return { result: fresh.config.metadataSchema, shouldWrite: hasChanged };
    });
  } finally {
    release();
  }
}

/**
 * Appends a new field to an existing group.
 *
 * Throws if:
 * - `field.key` is not a valid URL-safe slug (`/^[a-z0-9-]+$/`)
 * - `field.key` already exists anywhere in the schema
 * - the target group does not exist
 */
export async function addField(
  projectRoot: string,
  groupId: string,
  field: MetadataField,
): Promise<MetadataSchema> {
  if (!SLUG_RE.test(field.key)) {
    throw new Error(
      `Invalid field key: "${field.key}". Must match /^[a-z0-9-]+$/`,
    );
  }
  return withLockedSchema(projectRoot, (schema) => {
    if (allFieldKeys(schema).includes(field.key)) {
      throw new Error(`Field key already exists: "${field.key}"`);
    }
    const group = findGroup(schema, groupId);
    group.fields.push(field);
  });
}

/**
 * Removes an unlocked field from a group.
 *
 * Throws if:
 * - the group does not exist
 * - the field does not exist in the group
 * - the field has `locked: true`
 */
export async function removeField(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const field = findField(group, fieldKey);
    if (field.locked) {
      throw new Error(`Cannot remove locked field: "${fieldKey}"`);
    }
    group.fields = group.fields.filter((f) => f.key !== fieldKey);
  });
}

/**
 * Marks a field as deprecated by setting `deprecated: true`.
 *
 * Deprecated fields are hidden from the metadata sidebar but remain queryable
 * in the chip UI (with a muted badge). Sidecar values are preserved untouched.
 *
 * Throws if:
 * - the group does not exist
 * - the field does not exist in the group
 * - the field has `locked: true`
 */
export async function deprecateField(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const field = findField(group, fieldKey);
    if (field.locked) {
      throw new Error(`Cannot deprecate locked field: "${fieldKey}"`);
    }
    field.deprecated = true;
  });
}

async function clearFieldFromSidecars(
  projectRoot: string,
  fieldKey: string,
): Promise<void> {
  await forEachUserMetadata(projectRoot, (meta) => {
    if (!(fieldKey in meta)) return false;
    delete meta[fieldKey];
    return true;
  });
}

/**
 * Removes a field from the schema and deletes its key from every sidecar
 * project-wide. The schema update runs under the project lock; sidecar
 * migration runs after the lock is released.
 *
 * This is a destructive, irreversible operation — all stored values for the
 * field key are permanently deleted.
 *
 * Throws if:
 * - the group does not exist
 * - the field does not exist in the group
 * - the field has `locked: true`
 */
export async function clearField(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
): Promise<MetadataSchema> {
  const schema = await removeField(projectRoot, groupId, fieldKey);
  await clearFieldFromSidecars(projectRoot, fieldKey);
  return schema;
}

/**
 * Reorders the fields within a group to match `newKeyOrder`.
 *
 * `newKeyOrder` must contain exactly the same keys as the group's current
 * fields — no additions or omissions are permitted.
 *
 * Throws if the group does not exist or if `newKeyOrder` does not match the
 * existing field set.
 */
export async function reorderFields(
  projectRoot: string,
  groupId: string,
  newKeyOrder: string[],
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const fieldMap = new Map(group.fields.map((f) => [f.key, f]));
    if (
      newKeyOrder.length !== group.fields.length ||
      newKeyOrder.some((k) => !fieldMap.has(k))
    ) {
      throw new Error(
        "newKeyOrder must contain exactly the existing field keys",
      );
    }
    group.fields = newKeyOrder.map((k) => fieldMap.get(k)!);
  });
}

/**
 * Updates the display label of a field. The field key is immutable — use the
 * schema manager's rename-key flow (with orphan warning) for that operation.
 *
 * Throws if the group or field does not exist.
 */
export async function renameField(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  newLabel: string,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const field = findField(group, fieldKey);
    field.label = newLabel;
  });
}

/**
 * Replaces the `options` array on a `select` or `multiselect` field.
 *
 * Throws if the group or field does not exist.
 */
export async function updateFieldOptions(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  options: string[],
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const field = findField(group, fieldKey);
    field.options = options;
  });
}

/**
 * Appends a new group to the schema.
 *
 * Throws if a group with the same `id` already exists. Initialises
 * `config.metadataSchema` if the project has none yet.
 */
export async function addGroup(
  projectRoot: string,
  group: MetadataGroup,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    if (schema.groups.some((g) => g.id === group.id)) {
      throw new Error(`Group ID already exists: "${group.id}"`);
    }
    schema.groups.push(group);
  });
}

/**
 * Sets a group's display label. The label is trimmed; the group id is never
 * changed, so built-in groups may be relabelled too.
 *
 * Throws if the group does not exist, the trimmed label is blank, or another
 * group already uses the label (compared trimmed and case-insensitively).
 */
export async function renameGroup(
  projectRoot: string,
  groupId: string,
  newLabel: string,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const label = newLabel.trim();
    if (label === "") throw new Error("Group name must not be blank.");
    const clash = schema.groups.find(
      (g) =>
        g.id !== groupId &&
        g.label.trim().toLowerCase() === label.toLowerCase(),
    );
    if (clash) {
      throw new Error(
        `A group named \u201c${clash.label.trim()}\u201d already exists.`,
      );
    }
    group.label = label;
  });
}

/**
 * Removes a group by ID, along with all of its fields.
 *
 * Throws if the group does not exist.
 */
export async function removeGroup(
  projectRoot: string,
  groupId: string,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    if (!schema.groups.some((g) => g.id === groupId)) {
      throw new Error(`Group not found: "${groupId}"`);
    }
    schema.groups = schema.groups.filter((g) => g.id !== groupId);
  });
}

/**
 * Reorders the groups to match `newGroupIdOrder`.
 *
 * `newGroupIdOrder` must contain exactly the same IDs as the current groups —
 * no additions or omissions are permitted.
 *
 * Throws if any ID is unrecognised or the count differs.
 */
export async function reorderGroups(
  projectRoot: string,
  newGroupIdOrder: string[],
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const groupMap = new Map(schema.groups.map((g) => [g.id, g]));
    if (
      newGroupIdOrder.length !== schema.groups.length ||
      newGroupIdOrder.some((id) => !groupMap.has(id))
    ) {
      throw new Error(
        "newGroupIdOrder must contain exactly the existing group IDs",
      );
    }
    schema.groups = newGroupIdOrder.map((id) => groupMap.get(id)!);
  });
}

async function migrateFieldKeyInSidecars(
  projectRoot: string,
  oldKey: string,
  newKey: string,
  isOldKeyKept: boolean,
): Promise<void> {
  await forEachUserMetadata(projectRoot, (meta) => {
    if (!(oldKey in meta)) return false;
    meta[newKey] = meta[oldKey];
    if (!isOldKeyKept) delete meta[oldKey];
    return true;
  });
}

/**
 * Renames the key in the schema and, in the same `project.json` write, in the
 * config settings that resolved to this field.
 */
async function renameFieldKeyInProject(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  newKey: string,
): Promise<{ schema: MetadataSchema; outcome: FieldKeyRenameOutcome }> {
  const outcome: FieldKeyRenameOutcome = {
    referencesFollowed: false,
    isOldKeyKept: false,
    referencesNotUpdated: [],
  };
  const schema = await withLockedSchema(projectRoot, (draft, project) => {
    if (allFieldKeys(draft).includes(newKey)) {
      throw new Error(`Field key already exists: "${newKey}"`);
    }
    const group = findGroup(draft, groupId);
    const field = group.fields.find((f) => f.key === fieldKey);
    if (!field) throw new Error(`Field not found: "${fieldKey}"`);
    if (field.locked)
      throw new Error(`Cannot rename key of locked field: "${fieldKey}"`);
    outcome.referencesFollowed = resolvesToFieldInGroup(
      draft,
      groupId,
      fieldKey,
    );
    field.key = newKey;
    // A group added with a key already in use still reads the old one.
    outcome.isOldKeyKept = allFieldKeys(draft).includes(fieldKey);
    if (outcome.referencesFollowed) {
      outcome.referencesNotUpdated = renameConfigReferences(
        project.config as unknown as Record<string, unknown>,
        { oldKey: fieldKey, newKey },
      );
    }
  });
  return { schema, outcome };
}

/**
 * Partial update bag for `updateRefProperties`. Each key is independently
 * optional:
 * - Omitting a key (or passing `undefined`) leaves the existing value unchanged.
 * - Passing `null` clears the property from the field.
 * - Passing a value sets the property to that value.
 */
export interface RefPropertyUpdates {
  /** Scopes autocomplete to a specific folder. `null` clears the scope. */
  refFolder?: string | null;
  /** Extends scope to descendant folders when `refFolder` is set. `null` clears. */
  includeSubfolders?: boolean | null;
  /** Maximum selections allowed; `null` makes the field unbounded again. */
  maxSelections?: number | null;
}

/**
 * Patches `refFolder`, `includeSubfolders`, and `maxSelections` on a
 * `multi-resource-ref` field. Each property is independently optional —
 * omitting it leaves the existing value unchanged; passing `null` clears it.
 *
 * Throws if the group or field does not exist, or if the field is locked.
 */
export async function updateRefProperties(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  updates: RefPropertyUpdates,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const field = findField(group, fieldKey);
    if (field.locked) {
      throw new Error(
        `Cannot update ref properties of locked field: "${fieldKey}"`,
      );
    }
    const f = field as unknown as Record<string, unknown>;
    applyNullablePatch(f, "refFolder", updates.refFolder);
    applyNullablePatch(f, "includeSubfolders", updates.includeSubfolders);
    applyNullablePatch(f, "maxSelections", updates.maxSelections);
  });
}

/**
 * Sets or clears a custom field's subtype restriction (`appliesTo`).
 *
 * The selection is stored in the order given, de-duplicated under the shared
 * subtype comparison key. An empty selection removes the key entirely rather
 * than storing `[]`, so "unrestricted" has one on-disk representation.
 *
 * Throws if the group or field does not exist, if the field is locked, or if
 * the field's key is a built-in (present in `DEFAULT_METADATA_SCHEMA`).
 */
export async function updateFieldAppliesTo(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  appliesTo: readonly string[],
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const field = findField(group, fieldKey);
    if (isBuiltInFieldKey(fieldKey)) {
      throw new Error(
        `Cannot restrict built-in field to subtypes: "${fieldKey}"`,
      );
    }
    if (field.locked) {
      throw new Error(
        `Cannot update subtype restriction of locked field: "${fieldKey}"`,
      );
    }
    const labels = dedupeSubtypeLabels(appliesTo);
    if (labels.length === 0) delete field.appliesTo;
    else field.appliesTo = labels;
  });
}

function isBuiltInFieldKey(fieldKey: string): boolean {
  return DEFAULT_METADATA_SCHEMA.groups.some((group) =>
    group.fields.some((field) => field.key === fieldKey),
  );
}

/**
 * Changes the type of a field. When switching away from `select`/`multiselect`,
 * the `options` array is preserved on disk so it can be recovered if the user
 * switches back.
 *
 * Throws if the group or field does not exist, or if the field is locked.
 */
export async function changeFieldType(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  newType: MetadataFieldType,
): Promise<MetadataSchema> {
  return withLockedSchema(projectRoot, (schema) => {
    const group = findGroup(schema, groupId);
    const field = findField(group, fieldKey);
    if (field.locked)
      throw new Error(`Cannot change type of locked field: "${fieldKey}"`);
    field.type = newType;
  });
}

async function migrateFieldTypeInSidecars(
  projectRoot: string,
  fieldKey: string,
  newType: MetadataFieldType,
  migrations: Record<string, TypeMigrationEntry>,
): Promise<void> {
  if (Object.keys(migrations).length === 0) return;
  await forEachUserMetadata(projectRoot, (meta) => {
    if (!(fieldKey in meta) || meta[fieldKey] === null) return false;
    const key = canonicalValueKey(meta[fieldKey] as MetadataValue);
    const migration = migrations[key];
    if (!migration || migration.action === "keep") return false;
    if (migration.action === "clear") {
      delete meta[fieldKey];
      return true;
    }
    if (
      migration.action === "normalize" &&
      migration.normalizedTo !== undefined
    ) {
      meta[fieldKey] =
        newType === "date"
          ? toStoredDateValue(migration.normalizedTo)
          : migration.normalizedTo;
      return true;
    }
    return false;
  });
}

/**
 * Changes a field's type and atomically migrates sidecar values according to
 * the provided resolution map, then updates the schema under `acquireLock`
 * and the `project.json` file lock (`withFileLock`, innermost).
 *
 * For `select` / `multiselect` types, `newOptions` replaces (or initialises)
 * `field.options`. For all other types, `field.options` is removed.
 *
 * Each entry in `migrations` is keyed by `canonicalValueKey(value)`:
 * - `"keep"` — leave the sidecar value unchanged
 * - `"clear"` — delete the field key from the sidecar
 * - `"normalize"` — replace the value with `entry.normalizedTo`, which is read
 *   as a date when `newType` is `date` (`toStoredDateValue`)
 *
 * Throws if the group or field does not exist, or if the field is locked.
 */
export async function changeFieldTypeWithMigration(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  newType: MetadataFieldType,
  newOptions: string[],
  migrations: Record<string, TypeMigrationEntry>,
): Promise<MetadataSchema> {
  const schema = await withLockedSchema(projectRoot, (draft) => {
    const group = findGroup(draft, groupId);
    const field = group.fields.find((f) => f.key === fieldKey);
    if (!field) throw new Error(`Field not found: "${fieldKey}"`);
    if (field.locked)
      throw new Error(`Cannot change type of locked field: "${fieldKey}"`);
    field.type = newType;
    if (newType === "select" || newType === "multiselect") {
      field.options = newOptions;
    } else {
      delete field.options;
    }
  });
  await migrateFieldTypeInSidecars(projectRoot, fieldKey, newType, migrations);
  return schema;
}

/**
 * Renames the key of a field in the schema, rewrites the stored references to
 * it (`field-key-rename.ts`) and migrates all sidecar values held under the old
 * key to the new key project-wide.
 *
 * The schema and config settings change in one write under the project lock.
 * The files are done after the lock is released, saved queries and other files
 * first and resource sidecars last: if the resource migration fails partway,
 * the values not yet reached stay under the old key (orphaned) while
 * everything else already names the new one.
 *
 * `onOutcome` is told whether references moved and what could not be updated.
 *
 * Throws if:
 * - `newKey` is not a valid URL-safe slug (`/^[a-z0-9-]+$/`)
 * - `newKey` already exists in the schema
 * - the group or field does not exist
 * - the field has `locked: true`
 */
export async function renameFieldKey(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  newKey: string,
  onOutcome?: (outcome: FieldKeyRenameOutcome) => void,
): Promise<MetadataSchema> {
  if (!SLUG_RE.test(newKey)) {
    throw new Error(
      `Invalid field key: "${newKey}". Must match /^[a-z0-9-]+$/`,
    );
  }
  const { schema, outcome } = await renameFieldKeyInProject(
    projectRoot,
    groupId,
    fieldKey,
    newKey,
  );
  const notUpdated = await renameFieldKeyInFiles(
    projectRoot,
    { oldKey: fieldKey, newKey },
    outcome.referencesFollowed,
    outcome.isOldKeyKept,
  );
  outcome.referencesNotUpdated.push(...notUpdated);
  await migrateFieldKeyInSidecars(
    projectRoot,
    fieldKey,
    newKey,
    outcome.isOldKeyKept,
  );
  onOutcome?.(outcome);
  return schema;
}

async function migrateFieldOptionsInSidecars(
  projectRoot: string,
  fieldKey: string,
  migrations: Record<string, OptionsMigrationEntry>,
  fieldType: MetadataFieldType,
): Promise<void> {
  if (Object.keys(migrations).length === 0) return;
  await forEachUserMetadata(projectRoot, (meta) => {
    if (!(fieldKey in meta) || meta[fieldKey] === null) return false;

    if (fieldType === "multiselect" && Array.isArray(meta[fieldKey])) {
      const arr = meta[fieldKey] as string[];
      let hasChanged = false;
      const newArr: string[] = [];
      for (const element of arr) {
        const migration = migrations[element];
        if (
          !migration ||
          migration.action === "keep" ||
          migration.action === "add-to-options"
        ) {
          newArr.push(element);
        } else if (
          migration.action === "normalize" &&
          migration.normalizedTo !== undefined
        ) {
          newArr.push(migration.normalizedTo);
          hasChanged = true;
        } else if (migration.action === "clear") {
          hasChanged = true;
        }
      }
      if (!hasChanged) return false;
      if (newArr.length === 0) {
        delete meta[fieldKey];
      } else {
        meta[fieldKey] = newArr;
      }
      return true;
    }

    const key = canonicalValueKey(meta[fieldKey] as MetadataValue);
    const migration = migrations[key];
    if (
      !migration ||
      migration.action === "keep" ||
      migration.action === "add-to-options"
    ) {
      return false;
    }
    if (migration.action === "clear") {
      delete meta[fieldKey];
      return true;
    }
    if (
      migration.action === "normalize" &&
      migration.normalizedTo !== undefined
    ) {
      meta[fieldKey] = migration.normalizedTo;
      return true;
    }
    return false;
  });
}

/**
 * Updates a `select` or `multiselect` field's options list and atomically
 * migrates sidecar values for any orphaned option values, then writes the
 * schema under `acquireLock` and the `project.json` file lock (`withFileLock`,
 * innermost).
 *
 * Entries in `migrations` are keyed by orphaned option value string:
 * - `"keep"` — leave the sidecar value unchanged
 * - `"clear"` — for select: delete the field key; for multiselect: remove the element
 * - `"normalize"` — replace with `entry.normalizedTo`
 * - `"add-to-options"` — leave unchanged; the value is appended to `newOptions`
 *
 * Throws if the field does not exist or is not a select/multiselect type.
 */
export async function updateFieldOptionsWithMigration(
  projectRoot: string,
  groupId: string,
  fieldKey: string,
  newOptions: string[],
  migrations: Record<string, OptionsMigrationEntry>,
): Promise<MetadataSchema> {
  let fieldType: MetadataFieldType = "select";
  const schema = await withLockedSchema(projectRoot, (draft) => {
    const group = findGroup(draft, groupId);
    const field = group.fields.find((f) => f.key === fieldKey);
    if (!field) throw new Error(`Field not found: "${fieldKey}"`);
    if (field.type !== "select" && field.type !== "multiselect") {
      throw new Error(
        `Field "${fieldKey}" is not a select or multiselect field.`,
      );
    }
    fieldType = field.type;
    const addToOptionsValues = Object.entries(migrations)
      .filter(([, m]) => m.action === "add-to-options")
      .map(([v]) => v);
    field.options = [...newOptions, ...addToOptionsValues];
  });
  await migrateFieldOptionsInSidecars(
    projectRoot,
    fieldKey,
    migrations,
    fieldType,
  );
  return schema;
}

const metadataSchema = {
  getSchema,
  addField,
  removeField,
  deprecateField,
  clearField,
  reorderFields,
  renameField,
  updateFieldOptions,
  updateFieldOptionsWithMigration,
  updateRefProperties,
  updateFieldAppliesTo,
  changeFieldType,
  changeFieldTypeWithMigration,
  addGroup,
  removeGroup,
  reorderGroups,
  renameGroup,
  renameFieldKey,
};

export default metadataSchema;
