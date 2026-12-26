/**
 * @module frontend/lib/models/resource-templates
 *
 * Utilities for managing resource templates within a project.
 *
 * Responsibilities:
 * - Persist and load resource templates under `meta/templates/`.
 * - Create resources from templates (dry-run and real creation).
 * - Duplicate existing resources (clone metadata and files).
 * - Export/import simple template packages (.zip wrapper).
 * - Maintain a compact change log per template.
 *
 * This module prefers explicit, filesystem-backed operations and documents
 * thrown errors for filesystem failures. When possible callers should run
 * template creation operations in a temporary project root during tests.
 */
import { withoutMergedMark } from "./merge-mark-core";
import {
  appendFile,
  copyFile,
  cp,
  mkdir,
  readFile,
  readFileBuffer,
  readdir,
  stat,
  writeFile,
} from "./io";
import path from "node:path";
import { generateUUID } from "./uuid";
import { ZodError } from "zod";
import { createResourceOfType } from "./resource-factory";
import {
  buildResourceSidecarData,
  getLocalResources,
} from "./resource-persistence";
import {
  writeInitialCanonicalRevision,
  writeResourceWithInitialRevision,
} from "./resource-initial-revision";
import { loadResourceContent } from "../tiptap-utils";
import { revisionDir } from "./revision";
import { plainTextToTipTapDocument } from "./tiptap-doc";
import { remapCopiedAnnotations } from "./annotation-copy";
import { readFolderTree } from "./folder-utils";
import { writeSidecar, readSidecar } from "./sidecar";
import { withMetaLock } from "./meta-locks";
import { seedCreatedSource } from "./source-seeding";
import { toStoredDateValue } from "./flexible-date-format";
import { getEffectiveDateFieldKeys } from "./metadata-schema";
import {
  inspectTemplate,
  validateTemplate,
  type TemplateValidationResult,
} from "./template-service";
import type {
  UUID,
  TextResource,
  ImageResource,
  AudioResource,
  AnyResource,
  ResourceType,
  MetadataValue,
} from "./types";

const TEMPLATES_DIR = (projectRoot: string) =>
  path.join(projectRoot, "meta", "templates");
const RESOURCES_DIR = (projectRoot: string) =>
  path.join(projectRoot, "resources");

/**
 * A saved resource template.
 *
 * Templates capture a minimal resource shape that can be instantiated via
 * `createResourceFromTemplate`. They intentionally avoid embedding volatile
 * fields such as `createdAt` or concrete filesystem ids.
 *
 * @property id - stable identifier for the template
 * @property name - human-friendly name (may include placeholders like {{TITLE}})
 * @property type - runtime `ResourceType` ("text" | "image" | "audio")
 * @property folderId - optional folder target; may be `null` to use default
 * @property metadata - optional metadata object used when instantiating resources
 * @property plainText - optional text blob used for text templates
 */
export interface ResourceTemplate {
  id: string;
  name: string;
  type: ResourceType;
  folderId?: UUID | null;
  userMetadata?: Record<string, MetadataValue>;
  plainText?: string; // for text templates
  /** Optional free-text subtype label; absent (never null or "") when unset. */
  resourceSubtype?: string;
}

type TemplateCreatePreview = {
  plannedWrites: Array<{ path: string; content: string | null }>;
  resourcePreview: AnyResource;
};

type TemplateCreateResult =
  | TextResource
  | ImageResource
  | AudioResource
  | TemplateCreatePreview;

function getCreatedResourceId(result: TemplateCreateResult): string | null {
  if ("id" in result) {
    return result.id;
  }

  if ("resourcePreview" in result && result.resourcePreview.id) {
    return result.resourcePreview.id;
  }

  return null;
}

/**
 * Persist a `ResourceTemplate` to disk under `meta/templates/<id>.json`.
 *
 * This operation obtains the project meta lock to serialize concurrent
 * updates and will append a compact change entry for auditing.
 *
 * @param projectRoot - absolute path to the project root
 * @param template - template object to persist
 * @throws {Error} filesystem errors when writing files
 * @example
 * await saveResourceTemplate('/tmp/proj', { id: 'tpl1', name: 'Chapter', type: 'text' });
 */
export async function saveResourceTemplate(
  projectRoot: string,
  template: ResourceTemplate,
): Promise<void> {
  const dir = TEMPLATES_DIR(projectRoot);
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${template.id}.json`);
  await withMetaLock(projectRoot, async () => {
    // read previous content if exists for change tracking
    let prevRaw: string | null = null;
    try {
      prevRaw = await readFile(file, "utf8");
    } catch (_) {
      prevRaw = null;
    }
    await writeFile(file, JSON.stringify(template, null, 2), "utf8");
    // record a compact change entry
    try {
      const prev = prevRaw ? JSON.parse(prevRaw) : null;
      await recordTemplateChange(projectRoot, template.id, prev, template);
    } catch (_) {
      // non-fatal: don't block save on change recording errors
    }
  });
}

/**
 * Load a saved `ResourceTemplate` by id.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @returns parsed template
 * @throws {Error} when the template file is missing or invalid JSON
 */
export async function loadResourceTemplate(
  projectRoot: string,
  templateId: string,
): Promise<ResourceTemplate> {
  const file = path.join(TEMPLATES_DIR(projectRoot), `${templateId}.json`);
  const raw = await readFile(file, "utf8");
  return JSON.parse(raw) as ResourceTemplate;
}

/**
 * List saved templates optionally filtered by a simple query against id, name or type.
 *
 * @param projectRoot - project root path
 * @param query - optional case-insensitive substring query
 * @returns array of lightweight template descriptors
 */
export async function listResourceTemplates(
  projectRoot: string,
  query?: string,
): Promise<Array<{ id: string; name: string; type: ResourceType }>> {
  const dir = TEMPLATES_DIR(projectRoot);
  const out: Array<{ id: string; name: string; type: ResourceType }> = [];
  try {
    const entries = await readdir(dir);
    for (const e of entries) {
      if (!e.endsWith(".json")) continue;
      const raw = await readFile(path.join(dir, e), "utf8");
      const parsed = JSON.parse(raw) as ResourceTemplate;
      const candidate = { id: parsed.id, name: parsed.name, type: parsed.type };
      const q = query?.toLowerCase();
      if (
        !q ||
        candidate.id.toLowerCase().includes(q) ||
        candidate.name.toLowerCase().includes(q) ||
        candidate.type.toLowerCase().includes(q)
      ) {
        out.push(candidate);
      }
    }
  } catch (_) {
    // ignore missing dir
  }
  return out;
}

/**
 * Inspect a saved template and extract metadata such as placeholder variables
 * (e.g. `{{TITLE}}`) and declared metadata keys.
 *
 * Useful for building UI forms that prompt for variable values prior to
 * instantiation.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @returns inspection result including placeholders and metadata keys
 */
export async function inspectResourceTemplate(
  projectRoot: string,
  templateId: string,
): Promise<{
  id: string;
  name: string;
  type: ResourceType;
  placeholders: string[];
  metadataKeys: string[];
}> {
  const tpl = await loadResourceTemplate(projectRoot, templateId);
  return inspectTemplate(tpl);
}

/**
 * Instantiate a resource from a saved template.
 *
 * Text templates only: image, audio and unrecognised types are rejected. A real
 * creation persists through the app's own path (`resources/<id>/` content
 * files, the full sidecar including the template's `resourceSubtype`, and an
 * initial canonical revision), placing the resource in the template's folder at
 * the end of its siblings. `dryRun` returns the five planned writes without
 * performing any, after the same validation and reads as a real run. All
 * validation and reads complete before the first write.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @param opts - optional creation parameters
 * @param opts.name - override the template name for the created resource
 * @param opts.vars - object or JSON string of placeholder variables
 * @param opts.dryRun - when true, return planned write operations instead of performing them
 * @returns created resource (or plannedWrites + preview for dryRun)
 * @throws {Error} on filesystem write failures or invalid template
 * @example
 * const res = await createResourceFromTemplate('/tmp/p', 'tpl1', { vars: { TITLE: 'Intro' } });
 */
export async function createResourceFromTemplate(
  projectRoot: string,
  templateId: string,
  opts?: {
    name?: string;
    vars?: Record<string, string> | string;
    dryRun?: boolean;
  },
): Promise<TextResource | TemplateCreatePreview> {
  const tmpl = await loadResourceTemplate(projectRoot, templateId);

  const vars: Record<string, string> | undefined =
    typeof opts?.vars === "string"
      ? (JSON.parse(opts.vars) as Record<string, string>)
      : opts?.vars;

  // helper to apply vars substitution ({{VAR}}) into strings/objects
  function applyVars(v: unknown): unknown {
    if (!vars) return v;
    if (typeof v === "string") {
      let out = v as string;
      for (const k of Object.keys(vars)) {
        out = out.split(`{{${k}}}`).join(String(vars[k]));
      }
      return out;
    }
    if (Array.isArray(v)) return v.map(applyVars);
    if (v && typeof v === "object") {
      const o: Record<string, unknown> = {};
      for (const key of Object.keys(v as Record<string, unknown>)) {
        o[key] = applyVars((v as Record<string, unknown>)[key]);
      }
      return o;
    }
    return v;
  }

  const name = (opts?.name ?? tmpl.name) as string;
  const appliedName = (applyVars(name) as string) ?? name;

  // Every check and pre-write read happens before the first write (FR-33).
  assertSupportedTemplateType(tmpl);
  const subtype = resolveTemplateSubtype(tmpl);
  const placement = await resolveTemplatePlacement(projectRoot, tmpl);
  const userMetadata = await readDateValues(
    projectRoot,
    applyVars(tmpl.userMetadata) as Record<string, MetadataValue> | undefined,
  );

  const res = createResourceOfType("text", {
    type: "text",
    name: appliedName,
    folderId: placement.folderId,
    orderIndex: placement.orderIndex,
    userMetadata,
    text: { plainText: (applyVars(tmpl.plainText ?? "") as string) ?? "" },
  }) as TextResource;
  // The factory deliberately ignores a request's subtype, so set it here.
  if (subtype !== undefined) res.resourceSubtype = subtype;

  await mkdir(RESOURCES_DIR(projectRoot), { recursive: true });

  if (opts?.dryRun) {
    return {
      plannedWrites: planTextCreationWrites(projectRoot, res),
      resourcePreview: res,
    };
  }

  await writeResourceWithInitialRevision(projectRoot, res);
  return res;
}

/**
 * The date field keys, or none when the stored metadata schema is malformed, so
 * that templates still work. A malformed schema is the only source of a
 * `TypeError` here; a locked project and an unreadable `project.json` throw.
 */
async function readTemplateDateKeys(
  projectRoot: string,
): Promise<ReadonlySet<string>> {
  try {
    return await getEffectiveDateFieldKeys(projectRoot);
  } catch (err) {
    if (!(err instanceof TypeError)) throw err;
    return new Set();
  }
}

/**
 * Returns the metadata with each string in a date field put through the date
 * reader: the stored form when understood, or else the text unchanged. The
 * schema is read only when there is a string to put through it.
 */
async function readDateValues(
  projectRoot: string,
  metadata: Record<string, MetadataValue> | undefined,
): Promise<Record<string, MetadataValue> | undefined> {
  const hasText = Object.values(metadata ?? {}).some(
    (value) => typeof value === "string",
  );
  if (!metadata || !hasText) return metadata;
  const dateFieldKeys = await readTemplateDateKeys(projectRoot);
  return Object.fromEntries(
    Object.entries(metadata).map(([key, value]) => [
      key,
      dateFieldKeys.has(key) && typeof value === "string"
        ? toStoredDateValue(value)
        : value,
    ]),
  );
}

/**
 * Rejects every template type other than `text`: media templates would create
 * a resource with no file, and an unrecognised type must not fall through to a
 * media branch.
 */
function assertSupportedTemplateType(tmpl: ResourceTemplate): void {
  if (tmpl.type === "text") return;
  const type = String(tmpl.type);
  if (tmpl.type === "image" || tmpl.type === "audio") {
    throw new Error(
      `Template "${tmpl.id}" has type "${type}"; only text templates can create resources.`,
    );
  }
  throw new Error(
    `Template "${tmpl.id}" has unknown type "${type}"; only text templates can create resources.`,
  );
}

/**
 * Returns the template's trimmed `resourceSubtype`, `undefined` when the key is
 * absent, and throws when it is present but not a non-blank string.
 */
function resolveTemplateSubtype(tmpl: ResourceTemplate): string | undefined {
  const raw: unknown = tmpl.resourceSubtype;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error(
      `Template "${tmpl.id}" has an invalid resourceSubtype: expected a non-blank string.`,
    );
  }
  return raw.trim();
}

/** Minimal shape read from a folder descriptor for placement. */
type FolderDescriptorLike = {
  id?: unknown;
  parentId?: unknown;
  folderId?: unknown;
  orderIndex?: unknown;
};

/** Normalises an unknown parent reference to a string id or `null`. */
function parentKey(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/**
 * Reads persisted folders and resources (never through `loadProjectFromDisk`,
 * which migrates and rewrites `project.json`) to decide where a template's
 * resource goes: validates the template's folder exists, and computes the
 * `orderIndex` that appends it after its siblings.
 *
 * Resources and folders share one ordering space per parent. The effective
 * parent is `parentId ?? folderId ?? null` for a folder and `folderId ?? null`
 * for a resource.
 *
 * @throws {Error} when the template names a folder that does not exist, or the
 * project holds a resource sidecar missing required fields.
 */
async function resolveTemplatePlacement(
  projectRoot: string,
  tmpl: ResourceTemplate,
): Promise<{ folderId: string | null; orderIndex: number }> {
  const folders = (await readFolderTree(
    path.join(projectRoot, "folders"),
  )) as FolderDescriptorLike[];
  const folderId = tmpl.folderId ?? null;
  if (folderId !== null && !folders.some((f) => f?.id === folderId)) {
    throw new Error(
      `Template "${tmpl.id}" names folder "${String(folderId)}", which does not exist in this project.`,
    );
  }

  let resources: AnyResource[];
  try {
    resources = await getLocalResources(projectRoot);
  } catch (err) {
    if (err instanceof ZodError) {
      throw new Error(
        `Cannot place a new resource: a resource sidecar in this project is missing required fields, which an older "templates create" produced. Remove that sidecar (meta/resource-<id>.meta.json) and its flat file under resources/, then retry.`,
        { cause: err },
      );
    }
    throw err;
  }

  const siblingOrders: number[] = [];
  for (const r of resources) {
    if (parentKey(r.folderId) === folderId) siblingOrders.push(r.orderIndex);
  }
  for (const f of folders) {
    const parent = parentKey(f?.parentId) ?? parentKey(f?.folderId);
    if (parent === folderId && typeof f?.orderIndex === "number") {
      siblingOrders.push(f.orderIndex);
    }
  }
  const orderIndex = siblingOrders.length ? Math.max(...siblingOrders) + 1 : 0;
  return { folderId, orderIndex };
}

/**
 * The five writes a real text creation performs (content files, sidecar, and
 * the initial canonical revision), for the dry run. The sidecar content is the
 * exact JSON `writeSidecar` stores; the revision's metadata carries a generated
 * id and timestamp, so it is reported as `null`.
 */
function planTextCreationWrites(
  projectRoot: string,
  res: TextResource,
): Array<{ path: string; content: string | null }> {
  const doc = res.tiptap ?? plainTextToTipTapDocument(res.plainText ?? "");
  const contentDir = path.join(RESOURCES_DIR(projectRoot), res.id);
  const revDir = revisionDir(projectRoot, res.id, 1);
  return [
    {
      path: path.join(contentDir, "content.tiptap.json"),
      content: JSON.stringify(doc, null, 2),
    },
    {
      path: path.join(contentDir, "content.txt"),
      content: res.plainText ?? "",
    },
    {
      path: path.join(projectRoot, "meta", `resource-${res.id}.meta.json`),
      content: JSON.stringify(buildResourceSidecarData(res), null, 2),
    },
    { path: path.join(revDir, "content.bin"), content: JSON.stringify(doc) },
    { path: path.join(revDir, "metadata.json"), content: null },
  ];
}

/**
 * Duplicate an existing resource within a project.
 *
 * This clones the resource sidecar (with a new id) and duplicates the
 * underlying file or directory that stores the resource content. The
 * returned `newId` is the id of the duplicated resource's sidecar.
 *
 * @param projectRoot - project root path
 * @param resourceId - id of resource to duplicate
 * @returns object containing `newId` for the duplicated resource
 * For a text source the content is read before any write, the content is
 * copied, then the sidecar, and the single initial canonical revision is
 * written last. The source's own revisions are neither read nor copied.
 *
 * @throws {Error} when the original resource sidecar is missing, when a text
 * source has no readable content (nothing is written), or when filesystem
 * copy operations fail
 * @throws A locked-access error when the project is locked or keyless.
 */
export async function duplicateResource(
  projectRoot: string,
  resourceId: UUID,
): Promise<{ newId: UUID; compileDefaultsNotice?: string }> {
  // read sidecar to get metadata
  const meta = await readSidecar(projectRoot, resourceId);
  if (!meta) {
    throw new Error(`resource metadata for ${resourceId} not found`);
  }

  // All reads and checks complete before the first write (FR-33).
  const isText = meta.type === "text" || meta.type === "source";
  if (isText) {
    const content = await loadResourceContent(projectRoot, resourceId);
    if (content.tiptap === undefined && content.plainText === undefined) {
      throw new Error(
        `Cannot duplicate text resource ${resourceId}: it has no content files under resources/${resourceId}/.`,
      );
    }
  }

  // find resource file in resources dir
  const resourcesDir = RESOURCES_DIR(projectRoot);
  let foundName: string | null = null;
  try {
    const entries = await readdir(resourcesDir);
    for (const e of entries) {
      if (e.includes(resourceId)) {
        foundName = e;
        break;
      }
    }
  } catch (_) {
    // no resources dir
  }

  const newId = generateUUID();

  // Content first, so the sidecar and revision never point at nothing.
  if (foundName) {
    const src = path.join(resourcesDir, foundName);
    const dest = path.join(resourcesDir, foundName.replace(resourceId, newId));
    const st = await stat(src);
    if (st.isDirectory()) {
      // Resource stored as a directory (newer layout); copy recursively
      await cp(src, dest, { recursive: true });
    } else {
      await copyFile(src, dest);
    }
  }

  // clone sidecar metadata, replacing id
  // The duplicate gets its own annotation ids in the sidecar and the document (FR-21).
  // The duplicate never carries the merged mark (Feature 121, FR-5).
  const newMeta = await remapCopiedAnnotations(
    projectRoot,
    newId,
    withoutMergedMark({ ...meta, id: newId } as Record<string, MetadataValue>),
  );
  await writeSidecar(projectRoot, newId, newMeta);

  if (isText) {
    // The revision holds the duplicate's own document, written last (FR-29).
    const copied = await loadResourceContent(projectRoot, newId);
    await writeInitialCanonicalRevision(
      projectRoot,
      newId,
      copied.tiptap ?? plainTextToTipTapDocument(copied.plainText ?? ""),
    );
  }

  if (meta.type === "source") {
    const { notice } = await seedCreatedSource(projectRoot, newId);
    if (notice !== undefined) return { newId, compileDefaultsNotice: notice };
  }

  return { newId };
}

export default {
  saveResourceTemplate,
  loadResourceTemplate,
  createResourceFromTemplate,
  duplicateResource,
};

/**
 * Export a single template into a minimal .zip package containing the
 * template JSON as `<templateId>.json`.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @param outPath - output path for the generated zip file
 */
export async function exportResourceTemplate(
  projectRoot: string,
  templateId: string,
  outPath: string,
): Promise<void> {
  const tpl = await loadResourceTemplate(projectRoot, templateId);
  const name = `${tpl.id}.json`;
  const data = Buffer.from(JSON.stringify(tpl, null, 2), "utf8");
  const zip = createZipBuffer([{ name, data }]);
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, zip);
}

/**
 * Import templates from a simple package produced by `exportResourceTemplate`.
 *
 * Only `.json` entries are imported into `meta/templates/`.
 *
 * @param projectRoot - project root path
 * @param packPath - path to the zip package to import
 * @returns list of imported template ids
 */
export async function importResourceTemplates(
  projectRoot: string,
  packPath: string,
): Promise<string[]> {
  const buf = await readFileBuffer(packPath);
  const entries = parseZipBuffer(buf);
  if (!entries || entries.length === 0) {
    throw new Error("Invalid or empty template package");
  }
  const dir = TEMPLATES_DIR(projectRoot);
  await mkdir(dir, { recursive: true });
  const imported: string[] = [];
  for (const e of entries) {
    if (!e.name.endsWith(".json")) continue;
    const tpl = JSON.parse(e.data.toString("utf8")) as ResourceTemplate;
    const file = path.join(dir, `${tpl.id}.json`);
    await withMetaLock(projectRoot, async () => {
      await writeFile(file, JSON.stringify(tpl, null, 2), "utf8");
    });
    imported.push(tpl.id);
  }
  return imported;
}

/**
 * Validate a saved template against the runtime schema.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @returns validation result or list of schema errors
 */
export async function validateResourceTemplate(
  projectRoot: string,
  templateId: string,
): Promise<TemplateValidationResult> {
  const tpl = await loadResourceTemplate(projectRoot, templateId);
  return validateTemplate(tpl);
}

/**
 * Create multiple resources from a template, generating sequential names.
 *
 * Returns the list of created resource ids. Useful for bulk scaffold
 * operations from a single template.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @param count - number of resources to create
 * @returns array of resource ids created
 */
export async function scaffoldResourcesFromTemplate(
  projectRoot: string,
  templateId: string,
  count: number,
): Promise<string[]> {
  if (count <= 0) return [];
  const tpl = await loadResourceTemplate(projectRoot, templateId);
  const created: string[] = [];
  for (let i = 0; i < count; i++) {
    const name = `${tpl.name} ${i + 1}`;
    const res = await createResourceFromTemplate(projectRoot, templateId, {
      name,
    });
    const createdId = getCreatedResourceId(res);
    if (createdId) created.push(createdId);
  }
  return created;
}

/**
 * Apply multiple variable sets to create many resources from a template.
 *
 * The `inputPath` may point to a JSON array file (preferred) or a simple
 * CSV file (first row headers). Returns the created resource ids.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @param inputPath - path to JSON array or CSV file containing variable sets
 * @returns created resource ids
 */
export async function applyMultipleFromTemplate(
  projectRoot: string,
  templateId: string,
  inputPath: string,
): Promise<string[]> {
  const raw = await readFile(inputPath, "utf8");
  let entries: Array<Record<string, string>> = [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("JSON input must be an array");
    }

    entries = parsed.map((entry) => {
      if (!entry || typeof entry !== "object") {
        throw new Error("JSON entries must be objects");
      }

      const vars: Record<string, string> = {};
      for (const [key, value] of Object.entries(
        entry as Record<string, unknown>,
      )) {
        vars[key] = String(value ?? "");
      }
      return vars;
    });
  } catch (err) {
    // fallback to CSV
    const lines = raw.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new Error("CSV input requires header and rows");
    const headers = lines[0].split(",").map((h) => h.trim());
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const obj: Record<string, string> = {};
      for (let j = 0; j < headers.length; j++) obj[headers[j]] = cols[j] ?? "";
      entries.push(obj);
    }
  }

  const created: string[] = [];
  for (const vars of entries) {
    const res = await createResourceFromTemplate(projectRoot, templateId, {
      vars,
    });
    const createdId = getCreatedResourceId(res);
    if (createdId) created.push(createdId);
  }
  return created;
}

/**
 * Create a version snapshot for a template by writing `<templateId>.v<N>.json`.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @returns path to the created version file
 */
export async function saveTemplateVersion(
  projectRoot: string,
  templateId: string,
): Promise<string> {
  const dir = TEMPLATES_DIR(projectRoot);
  const file = path.join(dir, `${templateId}.json`);
  const raw = await readFile(file, "utf8");
  // find existing versions
  const entries = await readdir(dir);
  const re = new RegExp(`^${templateId}\\.v(\\d+)\\.json$`);
  let max = 0;
  for (const e of entries) {
    const m = e.match(re);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  const next = max + 1;
  const verFile = path.join(dir, `${templateId}.v${next}.json`);
  await withMetaLock(projectRoot, async () => {
    await writeFile(verFile, raw, "utf8");
  });
  return verFile;
}

/**
 * List available saved versions for a template ordered by version number.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @returns array of version descriptors with absolute file paths
 */
export async function listTemplateVersions(
  projectRoot: string,
  templateId: string,
): Promise<Array<{ file: string; version: number }>> {
  const dir = TEMPLATES_DIR(projectRoot);
  try {
    const entries = await readdir(dir);
    const out: Array<{ file: string; version: number }> = [];
    const re = new RegExp(`^${templateId}\\.v(\\d+)\\.json$`);
    for (const e of entries) {
      const m = e.match(re);
      if (m) out.push({ file: path.join(dir, e), version: parseInt(m[1], 10) });
    }
    out.sort((a, b) => a.version - b.version);
    return out;
  } catch (err) {
    return [];
  }
}

/**
 * Roll back a template to a previously saved version by copying the
 * version file over the main `<templateId>.json` file.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @param version - numeric version to restore
 */
export async function rollbackTemplateVersion(
  projectRoot: string,
  templateId: string,
  version: number,
): Promise<void> {
  const dir = TEMPLATES_DIR(projectRoot);
  const verFile = path.join(dir, `${templateId}.v${version}.json`);
  const raw = await readFile(verFile, "utf8");
  const mainFile = path.join(dir, `${templateId}.json`);
  await withMetaLock(projectRoot, async () => {
    await writeFile(mainFile, raw, "utf8");
  });
}

/**
 * Record a compact change entry for a template stored as JSONL in
 * `<templateId>.changes.jsonl`. Each entry contains a timestamp, action
 * (create|edit) and list of keys changed.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @param prev - previous template object or null when creating
 * @param next - next template object
 */
export async function recordTemplateChange(
  projectRoot: string,
  templateId: string,
  prev: ResourceTemplate | null,
  next: ResourceTemplate,
): Promise<void> {
  const dir = TEMPLATES_DIR(projectRoot);
  await mkdir(dir, { recursive: true });
  const changesFile = path.join(dir, `${templateId}.changes.jsonl`);
  const ts = new Date().toISOString();
  const changedKeys: string[] = [];
  if (!prev) changedKeys.push("created");
  else {
    const keys = new Set<string>([...Object.keys(prev), ...Object.keys(next)]);
    for (const k of keys) {
      const pv = (prev as unknown as Record<string, unknown>)[k];
      const nv = (next as unknown as Record<string, unknown>)[k];
      if (JSON.stringify(pv) !== JSON.stringify(nv)) changedKeys.push(k);
    }
  }
  const entry = { ts, action: prev ? "edit" : "create", keys: changedKeys };
  await appendFile(changesFile, JSON.stringify(entry) + "\n");
}

/**
 * Read the change log for a template and return entries optionally
 * filtered by a starting `since` date.
 *
 * @param projectRoot - project root path
 * @param templateId - template identifier
 * @param since - optional lower bound timestamp to filter entries
 * @returns list of change log entries
 */
export async function getTemplateChanges(
  projectRoot: string,
  templateId: string,
  since?: Date,
): Promise<Array<{ ts: string; action: string; keys: string[] }>> {
  const dir = TEMPLATES_DIR(projectRoot);
  const changesFile = path.join(dir, `${templateId}.changes.jsonl`);
  try {
    const raw = await readFile(changesFile, "utf8");
    const lines = raw.split(/\r?\n/).filter((l) => l.trim());
    const out: Array<{ ts: string; action: string; keys: string[] }> = [];
    for (const l of lines) {
      try {
        const p = JSON.parse(l);
        if (!since || new Date(p.ts) >= since) out.push(p);
      } catch (_) {
        // skip invalid line
      }
    }
    return out;
  } catch (err) {
    return [];
  }
}

// --- Minimal ZIP writer/reader for single/multiple file packages ---

function crc32(buf: Buffer): number {
  const table = CRC32_TABLE;
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipBuffer(
  entries: Array<{ name: string; data: Buffer }>,
): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, "utf8");
    const crc = crc32(e.data);
    const compSize = e.data.length;
    const uncompSize = e.data.length;

    const localHeader = Buffer.alloc(30);
    // local file header signature
    localHeader.writeUInt32LE(0x04034b50, 0);
    // version needed
    localHeader.writeUInt16LE(20, 4);
    // flags
    localHeader.writeUInt16LE(0, 6);
    // compression (0 = none)
    localHeader.writeUInt16LE(0, 8);
    // mod time/date
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    // crc32
    localHeader.writeUInt32LE(crc, 14);
    // comp size
    localHeader.writeUInt32LE(compSize, 18);
    // uncomp size
    localHeader.writeUInt32LE(uncompSize, 22);
    // filename len
    localHeader.writeUInt16LE(nameBuf.length, 26);
    // extra len
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, e.data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(0, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(0, 10); // compression
    centralHeader.writeUInt16LE(0, 12); // mod time
    centralHeader.writeUInt16LE(0, 14); // mod date
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compSize, 20);
    centralHeader.writeUInt32LE(uncompSize, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra
    centralHeader.writeUInt16LE(0, 32); // comment
    centralHeader.writeUInt16LE(0, 34); // disk start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset

    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + e.data.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const local = Buffer.concat(localParts);

  const eocdr = Buffer.alloc(22);
  eocdr.writeUInt32LE(0x06054b50, 0);
  eocdr.writeUInt16LE(0, 4); // disk
  eocdr.writeUInt16LE(0, 6); // start disk
  eocdr.writeUInt16LE(entries.length, 8); // entries this disk
  eocdr.writeUInt16LE(entries.length, 10); // total entries
  eocdr.writeUInt32LE(centralDir.length, 12); // size of central
  eocdr.writeUInt32LE(local.length, 16); // offset of start of central
  eocdr.writeUInt16LE(0, 20); // comment len

  return Buffer.concat([local, centralDir, eocdr]);
}

function parseZipBuffer(buf: Buffer): Array<{ name: string; data: Buffer }> {
  const out: Array<{ name: string; data: Buffer }> = [];
  let offset = 0;
  while (offset + 30 <= buf.length) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const crc = buf.readUInt32LE(offset + 14);
    const compSize = buf.readUInt32LE(offset + 18);
    const uncompSize = buf.readUInt32LE(offset + 22);
    const nameStart = offset + 30;
    const name = buf.slice(nameStart, nameStart + nameLen).toString("utf8");
    const dataStart = nameStart + nameLen + extraLen;
    const data = buf.slice(dataStart, dataStart + compSize);
    out.push({ name, data });
    offset = dataStart + compSize;
  }
  return out;
}

// CRC table (generated once)
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i;
    for (let j = 0; j < 8; j++) r = r & 1 ? 0xedb88320 ^ (r >>> 1) : r >>> 1;
    t[i] = r >>> 0;
  }
  return Array.from(t);
})();

/**
 * Create and persist a resource template based on an existing text resource.
 *
 * Records an explicit key set: `id`, `name`, `type`, the body as `plainText`
 * (the text of the resource's `content.txt`, or text derived from its TipTap
 * document), `userMetadata` (only when the source has at least one key) and
 * `resourceSubtype` (trimmed, only when present). Placement, identity, timing
 * and entity fields (`folderId`, `orderIndex`, `slug`, `createdAt`,
 * `wordCount`, `entityKind`, `aliases`, `wordCountGoal`,
 * `dismissedNoiseTerms`) are never recorded. The body is plain text only:
 * formatting is not preserved.
 *
 * Every read and check completes before the template is written, so a
 * rejection leaves no template behind.
 *
 * @throws {Error} when the sidecar is missing, its `type` is not `"text"`, its
 *   `resourceSubtype` is present but not a non-blank string, no body can be
 *   read, or the composed template fails `ResourceTemplateSchema`.
 * @throws a locked-access error from the body read, unchanged.
 */
export async function saveResourceTemplateFromResource(
  projectRoot: string,
  resourceId: UUID,
  templateId: string,
  opts?: { name?: string },
): Promise<void> {
  const meta = await readSidecar(projectRoot, resourceId);
  if (!meta) {
    throw new Error(`sidecar metadata for resource ${resourceId} not found`);
  }

  const type: unknown = meta.type;
  if (type !== "text") {
    throw new Error(
      `Cannot save resource ${resourceId} as a template: only text resources are supported, but its type is ${
        typeof type === "string" ? `"${type}"` : "missing or not a string"
      }.`,
    );
  }

  const rawSubtype: unknown = meta.resourceSubtype;
  let resourceSubtype: string | undefined;
  if (rawSubtype !== undefined) {
    if (typeof rawSubtype !== "string" || rawSubtype.trim() === "") {
      throw new Error(
        `Resource ${resourceId} has an invalid resourceSubtype: expected a non-blank string.`,
      );
    }
    resourceSubtype = rawSubtype.trim();
  }

  // loadResourceContent returns {} when both content files are missing and
  // swallows non-locked read errors, so absence of a body is checked here.
  const { plainText } = await loadResourceContent(projectRoot, resourceId);
  if (plainText === undefined) {
    throw new Error(
      `Cannot save resource ${resourceId} as a template: its body could not be read.`,
    );
  }

  const rawUserMetadata: unknown = meta.userMetadata;
  const hasUserMetadata =
    typeof rawUserMetadata === "object" &&
    rawUserMetadata !== null &&
    !Array.isArray(rawUserMetadata) &&
    Object.keys(rawUserMetadata).length > 0;

  const tpl: ResourceTemplate = {
    id: templateId,
    name: opts?.name ?? (meta.name as string) ?? templateId,
    type: "text",
    plainText,
    ...(hasUserMetadata
      ? { userMetadata: rawUserMetadata as Record<string, MetadataValue> }
      : {}),
    ...(resourceSubtype !== undefined ? { resourceSubtype } : {}),
  };

  const validation = validateTemplate(tpl);
  if (!validation.valid) {
    throw new Error(
      `Cannot save resource ${resourceId} as a template: ${(validation.errors ?? []).join("; ")}`,
    );
  }

  await saveResourceTemplate(projectRoot, tpl);
}

/**
 * Replace literal occurrences of the template's name in string fields with
 * a placeholder (e.g. "{{TITLE}}") and persist the updated template.
 * Returns the list of variable names introduced (extracted from the placeholder).
 */
export async function parametrizeResourceTemplate(
  projectRoot: string,
  templateId: string,
  placeholder: string,
): Promise<string[]> {
  const tpl = await loadResourceTemplate(projectRoot, templateId);
  if (!tpl) throw new Error(`template ${templateId} not found`);

  const m = String(placeholder).match(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/);
  if (!m) throw new Error("Invalid placeholder format. Use {{NAME}}");
  const varName = m[1];

  // Replace occurrences of the template name in strings recursively
  function replaceStrings(v: unknown): unknown {
    if (typeof v === "string") {
      return v.split(tpl.name).join(placeholder);
    }
    if (Array.isArray(v)) return v.map(replaceStrings);
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v as Record<string, unknown>)) {
        out[k] = replaceStrings((v as Record<string, unknown>)[k]);
      }
      return out;
    }
    return v;
  }

  const newTpl: ResourceTemplate = {
    ...tpl,
    name: replaceStrings(tpl.name) as string,
    plainText: tpl.plainText
      ? (replaceStrings(tpl.plainText) as string)
      : tpl.plainText,
    userMetadata: tpl.userMetadata
      ? (replaceStrings(tpl.userMetadata) as Record<string, MetadataValue>)
      : tpl.userMetadata,
  };

  await saveResourceTemplate(projectRoot, newTpl);
  return [varName];
}

/** Render a template with provided vars to stdout or an output file. */
export async function previewResourceTemplate(
  projectRoot: string,
  templateId: string,
  opts?: { vars?: Record<string, string> | string; outPath?: string },
): Promise<string> {
  // reuse createResourceFromTemplate in dry-run mode to get a resource preview
  const res = await createResourceFromTemplate(projectRoot, templateId, {
    vars: opts?.vars,
    dryRun: true,
  });
  const preview = (res as TemplateCreatePreview).resourcePreview;
  const plain =
    preview && "plainText" in preview
      ? ((preview as { plainText?: string }).plainText ?? "")
      : "";
  if (opts?.outPath) {
    await mkdir(path.dirname(opts.outPath), { recursive: true });
    await writeFile(opts.outPath, plain, "utf8");
    return opts.outPath;
  }
  return plain;
}
