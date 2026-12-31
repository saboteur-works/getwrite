// Last Updated: 2026-07-25

/**
 * @module query-evaluate-core
 *
 * **ADR-021 Phase 1 (Task 3) — transport-agnostic query-evaluate core.** The
 * business logic behind `app/api/project/query/evaluate/route.ts`, lifted so
 * it can be reused by both the HTTP route (web/desktop) and the native
 * in-process transport (`store/transport/native-query-backend.ts`) with
 * byte-for-byte identical filesystem behavior.
 *
 * This module has no `next`/`NextRequest`/`NextResponse` import and never
 * constructs a `Response`. {@link executeEvaluate} throws the same
 * `EvaluatorNotImplementedError`/`QueryCycleError`/plain `Error`s the route
 * previously threw inline; the route's existing catch blocks continue to map
 * them to the same HTTP status codes unmodified.
 */
import path from "node:path";
import { readFile } from "./io";
import type { QueryAST } from "./query-ast";
import { evaluate, expandRefs } from "./query-evaluator";
import type { EvaluationInput } from "./query-evaluator";
import {
  listFolderDescriptors,
  listResourceIds,
  loadBacklinks,
} from "./backlinks";
import { loadMentionIndex, invertMentionIndex } from "./mention-index";
import { readQuery } from "./saved-queries";
import { readFolderSidecar, readSidecar } from "./sidecar";
import { countWords } from "../word-count";
import { readHardBreakText } from "../tiptap-utils";
import { PROJECT_FILENAME } from "./project-config";
import { getEffectiveDateFieldKeys } from "./metadata-schema";
import { isLockedAccessError } from "./locked-access";
import type { QueryContext } from "./query-intrinsics";
import type {
  ResourceBase,
  ResourceType,
  MetadataValue,
  ProjectConfig,
  Project,
  TextResource,
  Folder,
} from "./types";

// ─── Private helpers (lifted verbatim from the route) ─────────────────────────

function str(v: MetadataValue): string | undefined {
  return typeof v === "string" ? v : undefined;
}

function num(v: MetadataValue): number | undefined {
  return typeof v === "number" ? v : undefined;
}

function stringArray(v: MetadataValue): string[] | undefined {
  return Array.isArray(v) &&
    (v as unknown[]).every((s) => typeof s === "string")
    ? (v as string[])
    : undefined;
}

/**
 * Build a ResourceBase from raw sidecar data, extracting typed system fields.
 * Fields not present in sidecar fall back to safe defaults.
 */
export function sidecarToResourceBase(
  id: string,
  sidecar: Record<string, MetadataValue>,
): ResourceBase {
  const base: ResourceBase = {
    id,
    slug: str(sidecar.slug) ?? id,
    name: str(sidecar.name) ?? "",
    type: (str(sidecar.type) ?? "text") as ResourceType,
    folderId: str(sidecar.folderId) ?? null,
    orderIndex: num(sidecar.orderIndex) ?? 0,
    createdAt: str(sidecar.createdAt) ?? new Date(0).toISOString(),
    updatedAt: str(sidecar.updatedAt),
    statuses: stringArray(sidecar.statuses),
    resourceSubtype: str(sidecar.resourceSubtype),
  };

  if (
    (base.type === "text" || base.type === "source") &&
    num(sidecar.wordCount) !== undefined
  ) {
    (base as TextResource).wordCount = num(sidecar.wordCount)!;
  }

  return base;
}

async function loadProjectConfig(projectRoot: string): Promise<ProjectConfig> {
  try {
    const raw = await readFile(
      path.join(projectRoot, PROJECT_FILENAME),
      "utf8",
    );
    const project = JSON.parse(raw) as Project;
    return project.config ?? { editorConfig: {} };
  } catch {
    // proceed with empty config
    return { editorConfig: {} };
  }
}

/**
 * The date field keys for the evaluator (flexible-dates SR-14, SR-15). A
 * schema that cannot be read is reported as such, never as an absent one, so
 * the evaluator fails a query that depends on it and no other. Read apart from
 * {@link loadProjectConfig}, which degrades a failed read to an empty config.
 */
async function loadDateFields(
  projectRoot: string,
): Promise<NonNullable<QueryContext["dateFields"]>> {
  try {
    return await getEffectiveDateFieldKeys(projectRoot);
  } catch (err) {
    if (isLockedAccessError(err)) throw err;
    return "schema-unreadable";
  }
}

export function flattenUserMetadata(
  rawSidecar: Record<string, MetadataValue>,
): Record<string, MetadataValue> {
  // User metadata fields are nested under userMetadata in the JSON.
  // Flatten them into the top level so the evaluator can look them up by key.
  const userMeta = rawSidecar.userMetadata;
  return userMeta !== null &&
    typeof userMeta === "object" &&
    !Array.isArray(userMeta)
    ? { ...rawSidecar, ...(userMeta as Record<string, MetadataValue>) }
    : rawSidecar;
}

async function deriveTextCounts(
  projectRoot: string,
  id: string,
  resource: ResourceBase,
): Promise<void> {
  // content.txt is the source of truth for word/char counts. The sidecar's
  // cached wordCount can be missing or stale — a content-only save via
  // POST /resource/<id>/content rewrites content.txt without touching the
  // sidecar — so derive the counts here rather than trusting the sidecar.
  // Otherwise wordCount / charCount predicates silently match nothing.
  try {
    const resourceDir = path.join(projectRoot, "resources", id);
    const plain =
      (await readHardBreakText(resourceDir)) ??
      (await readFile(path.join(resourceDir, "content.txt"), "utf8"));
    (resource as TextResource).wordCount = countWords(plain);
    (resource as TextResource).charCount = plain.length;
  } catch {
    // No readable content.txt (e.g. a brand-new stub) — fall back to the
    // sidecar-derived value from sidecarToResourceBase.
  }
}

const FOLDER_TYPE = "folder";

function valueNamesFolder(value: MetadataValue): boolean {
  return (
    value === FOLDER_TYPE ||
    (Array.isArray(value) && (value as unknown[]).includes(FOLDER_TYPE))
  );
}

/**
 * True when a ref-expanded query names the folder type: any leaf on the
 * `type` field whose value is `folder` (or a list holding it), including one
 * under `not` or an `ne`. Only then is the folder id source loaded
 * (Feature 102, FR-13).
 */
function queryNamesFolderType(ast: QueryAST): boolean {
  switch (ast.op) {
    case "and":
    case "or":
      return ast.children.some(queryNamesFolderType);
    case "not":
      return queryNamesFolderType(ast.child);
    case "eq":
    case "ne":
    case "in":
    case "contains":
    case "matches":
    case "lt":
    case "gt":
    case "gte":
    case "lte":
      return ast.field === "type" && valueNamesFolder(ast.value);
    default:
      return false;
  }
}

/**
 * A folder as an evaluator record: `folderId` is its parent, the subtype comes
 * from its sidecar, and the sidecar's field values (never its notes) are the
 * record's metadata. A failed sidecar read throws.
 */
async function loadFolderRecord(
  projectRoot: string,
  folder: Folder,
): Promise<{ resource: ResourceBase; fields: Record<string, MetadataValue> }> {
  const sidecar = await readFolderSidecar(projectRoot, folder.id);
  const resource: ResourceBase = {
    id: folder.id,
    slug: folder.slug,
    name: folder.name,
    type: "folder",
    folderId: folder.parentId ?? null,
    orderIndex: folder.orderIndex,
    createdAt: folder.createdAt,
    updatedAt: folder.updatedAt,
    resourceSubtype: sidecar.resourceSubtype,
  };
  return { resource, fields: sidecar.fieldValues };
}

/**
 * Load the full EvaluationInput for a project by reading all sidecars,
 * project config, and the persisted backlink index from disk.
 */
async function loadEvaluationInput(
  projectRoot: string,
  evaluationTime: Date | undefined,
  includeFolders: boolean,
): Promise<EvaluationInput> {
  const [config, backlinks, mentionIndex, resourceIds, dateFields] =
    await Promise.all([
      loadProjectConfig(projectRoot),
      loadBacklinks(projectRoot),
      loadMentionIndex(projectRoot),
      listResourceIds(projectRoot),
      loadDateFields(projectRoot),
    ]);

  // Reduce the entityId → MentionRecord[] shape from invertMentionIndex down
  // to entityId → resourceIds, which is all QueryContext.mentions needs for
  // the `mentions` intrinsic field (FR-11).
  const mentionsByEntity: Record<string, string[]> = {};
  for (const [entityId, records] of Object.entries(
    invertMentionIndex(mentionIndex),
  )) {
    mentionsByEntity[entityId] = records.map((record) => record.resourceId);
  }

  const resources: ResourceBase[] = [];
  const sidecars: Record<string, Record<string, MetadataValue>> = {};

  for (const id of resourceIds) {
    const rawSidecar = await readSidecar(projectRoot, id);
    if (!rawSidecar) continue;

    sidecars[id] = flattenUserMetadata(rawSidecar);

    const resource = sidecarToResourceBase(id, rawSidecar);
    if (resource.type === "text" || resource.type === "source") {
      await deriveTextCounts(projectRoot, id, resource);
    }
    resources.push(resource);
  }

  if (includeFolders) {
    for (const folder of await listFolderDescriptors(projectRoot)) {
      const { resource, fields } = await loadFolderRecord(projectRoot, folder);
      sidecars[folder.id] = fields;
      resources.push(resource);
    }
  }

  const resolveRef = async (id: string): Promise<QueryAST | null> => {
    const saved = await readQuery(projectRoot, id);
    return saved !== null ? (saved.definition as QueryAST) : null;
  };

  return {
    resources,
    sidecars,
    context: { config, backlinks, mentions: mentionsByEntity, dateFields },
    resolveRef,
    evaluationTime,
  };
}

// ─── Public operation ──────────────────────────────────────────────────────

/**
 * Evaluate a query AST against all resources in `projectRoot` and return the
 * UUIDs of matching resources. `evaluationTime` is optional (default: the
 * current time) and is carried into the evaluation input, where the evaluator
 * reads it for relative-date spans ("in the last") and calendar-day comparisons.
 */
export async function executeEvaluate(
  projectRoot: string,
  ast: QueryAST,
  evaluationTime?: Date,
): Promise<string[]> {
  const resolveRef = async (id: string): Promise<QueryAST | null> => {
    const saved = await readQuery(projectRoot, id);
    return saved !== null ? (saved.definition as QueryAST) : null;
  };
  const expanded = await expandRefs(ast, resolveRef, []);
  const input = await loadEvaluationInput(
    projectRoot,
    evaluationTime,
    queryNamesFolderType(expanded),
  );
  return evaluate(expanded, input);
}
