/**
 * @module api/schemas
 *
 * Zod schemas for validating API *response* shapes at the transport boundary
 * — deliberately separate from `../models/schemas.ts`, which validates data
 * crossing the filesystem-persistence boundary. The two boundaries are
 * allowed to drift (a response is a projection of persisted data, not
 * necessarily identical to it), so this module defines its own schemas
 * rather than re-exporting the persistence ones, with the single exception
 * of `AnyResourceSchema` (imported below) for the FR-1 resource-response
 * wrapper, since a resource crossing the API boundary is expected to be
 * byte-for-byte the same shape as the persisted resource.
 *
 * Each schema here matches an existing TypeScript type already declared in
 * its owning `lib/api/*.ts` (or underlying `lib/models/*.ts`) module:
 *
 * - `ProjectApiEntrySchema` — `ProjectApiEntry` (`./projects.ts`); the
 *   locked-entry variant a `GET /api/projects` list response can also
 *   contain is modeled separately by `LockedProjectListEntrySchema` and
 *   unioned into `ProjectListEntrySchema` (`ProjectListApiEntry`,
 *   `./projects.ts`) — `open`/`create` never return that shape, so their
 *   response validation keeps using the plain, fully-strict
 *   `ProjectApiEntrySchema`.
 * - `EntityRelationshipEdgeSchema` — `EntityRelationshipEdge`
 *   (`../models/entity-relationships.ts`, re-exported from
 *   `./entity-relationships.ts`)
 * - `EntityAliasTableSchema` — `EntityAliasTable`
 *   (`../models/entity-alias-table.ts`)
 * - `ResourceResponseSchema` — the FR-1 `{ resource: AnyResource }` response
 *   wrapper shape.
 * - `CreateResourceResponseSchema` — the same wrapper for create, which also
 *   accepts a folder.
 */
import {
  getLineHeightError,
  LINE_HEIGHT_FLOOR_MESSAGE,
} from "../editor-body-settings";
import { z } from "zod";
import { QueryASTSchema } from "../models/query-ast";
import { DELETE_REFUSED_CODE } from "../models/delete-errors";
import {
  AnnotationTargetSchema,
  AnyResourceSchema,
  ProjectTypeSchema,
  TipTapDocumentSchema,
} from "../models/schemas";
import type {
  OrganizerArrangement,
  OrganizerAxis,
  OrganizerSource,
} from "../models/organizer-grid-types";
import { UNUSABLE_PROJECT_REASONS } from "../models/unusable-project-reason";
import {
  ENTITY_KIND_COLOR_SLOTS,
  ENTITY_KIND_SHAPE_NAMES,
} from "../../../components/WorkArea/Views/EntityRelationshipGraphView/entityKindShapes";

// ---------------------------------------------------------------------------
// Shared metadata-value schema
//
// Mirrors `../models/schemas.ts`'s `MetadataValue` shape (recursive
// scalar/array/resource-ref/record union) but is declared independently here
// rather than imported, per this module's transport/persistence separation.
// ---------------------------------------------------------------------------

const ApiResourceRefValueSchema = z.object({
  id: z.string().nullable(),
  name: z.string(),
});

const ApiMetadataValueSchema: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(z.string()),
    z.array(z.number()),
    z.array(z.boolean()),
    z.array(ApiResourceRefValueSchema),
    ApiResourceRefValueSchema,
    z.record(z.string(), ApiMetadataValueSchema),
  ]),
);

// ---------------------------------------------------------------------------
// ProjectApiEntrySchema — matches `ProjectApiEntry` in `./projects.ts`:
// `{ project: Project; folders: Folder[]; resources: AnyResource[] }`
// (`Project`/`Folder`/`AnyResource` from `../models/types.ts`).
// ---------------------------------------------------------------------------

const ApiEditorHeadingSchema = z.object({
  fontSize: z.string().optional(),
  fontFamily: z.string().optional(),
  fontWeight: z.string().optional(),
  letterSpacing: z.string().optional(),
  color: z.string().optional(),
});

const ApiEditorBodySchema = z.object({
  fontFamily: z.string().optional(),
  fontSize: z.string().optional(),
  lineHeight: z
    .string()
    .optional()
    .refine((v) => getLineHeightError(v) === undefined, {
      message: LINE_HEIGHT_FLOOR_MESSAGE,
    }),
  paragraphSpacing: z.string().optional(),
});

export const ApiEditorConfigSchema = z.object({
  headings: z
    .object({
      h1: ApiEditorHeadingSchema.optional(),
      h2: ApiEditorHeadingSchema.optional(),
      h3: ApiEditorHeadingSchema.optional(),
      h4: ApiEditorHeadingSchema.optional(),
      h5: ApiEditorHeadingSchema.optional(),
      h6: ApiEditorHeadingSchema.optional(),
    })
    .optional(),
  body: ApiEditorBodySchema.optional(),
});

const ApiMetadataFieldTypeSchema = z.enum([
  "text",
  "number",
  "date",
  "boolean",
  "select",
  "multiselect",
  "resource-ref",
  "multi-resource-ref",
]);

const ApiMetadataFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string(),
  type: ApiMetadataFieldTypeSchema,
  locked: z.boolean().optional(),
  deprecated: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  multiple: z.boolean().optional(),
  refFolder: z.string().optional(),
  includeSubfolders: z.boolean().optional(),
  maxSelections: z.number().int().positive().optional(),
  // Subtype labels this field is restricted to (Feature 72, FR-13). Absent
  // means unrestricted; declared here because Zod strips unknown keys.
  appliesTo: z.array(z.string()).optional(),
  // Also offered on folders (Feature 102, FR-9); declared here because Zod
  // strips unknown keys.
  appliesToFolders: z.boolean().optional(),
});

const ApiMetadataGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  folderId: z.string().optional(),
  fields: z.array(ApiMetadataFieldSchema),
});

const ApiMetadataSchemaSchema = z.object({
  groups: z.array(ApiMetadataGroupSchema),
});

const ApiProjectFeatureFlagsSchema = z.object({
  timeline: z.boolean().optional(),
  timelineView: z.boolean().optional(),
  pov: z.boolean().optional(),
  synopsis: z.boolean().optional(),
  notes: z.boolean().optional(),
  entities: z.boolean().optional(),
  entityHighlighting: z.boolean().optional(),
});

const ApiOrganizerCardBodySourceSchema = z.enum([
  "none",
  "text-excerpt",
  "field",
]);

const ApiOrganizerCardBodyConfigSchema = z.object({
  source: ApiOrganizerCardBodySourceSchema,
  fieldKey: z.string().min(1).optional(),
  excerptLength: z.number().int().positive().optional(),
});

/**
 * Saved Organizer grid arrangements (Feature 109, FR-14). Declared here or a
 * project load strips the key. The server has already validated, so this only
 * declares the outline, and hands every value and field through as received,
 * known or not (telling-and-date-order SR-27). Availability decides whether an
 * entry is recognised.
 */
const hasKind = (value: unknown): boolean =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { kind?: unknown }).kind === "string";

const ApiOrganizerAxisSchema = z.custom<OrganizerAxis>(
  (value) => typeof value === "string" || hasKind(value),
);

const ApiOrganizerArrangementSchema: z.ZodType<OrganizerArrangement> =
  z.looseObject({
    id: z.string(),
    name: z.string(),
    source: z.custom<OrganizerSource>(hasKind),
    rows: ApiOrganizerAxisSchema,
    columns: ApiOrganizerAxisSchema,
  });

export const ApiTagSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string().optional(),
});

// Saved compile/export defaults (Feature 101, FR-1). Must be declared in
// `ApiProjectConfigSchema` or a project load strips them. Strict: exactly this
// one field.
const ApiSavedDefaultsSchema = z.strictObject({
  excludedResourceIds: z.array(z.string()),
});

const ApiProjectConfigSchema = z.object({
  maxRevisions: z.number().optional(),
  wordCountGoal: z.number().optional(),
  dailyWordGoal: z.number().int().nonnegative().optional(),
  // Goal filter (Feature 98, FR-1). Loose on purpose; see ProjectConfigSchema.
  goalFilter: z.unknown().optional(),
  statuses: z.array(z.string()).optional(),
  relationshipTypes: z.array(z.string()).optional(),
  // Ordered subtype labels (Feature 72, FR-1). Must be declared or a project
  // load strips it, as happened to `mentionHighlightDurationSeconds` below.
  subtypes: z.array(z.string()).optional(),
  compileDefaults: ApiSavedDefaultsSchema.optional(),
  exportDefaults: ApiSavedDefaultsSchema.optional(),
  autoPrune: z.boolean().optional(),
  tags: z.array(ApiTagSchema).optional(),
  tagAssignments: z.record(z.string(), z.array(z.string())).optional(),
  editorConfig: ApiEditorConfigSchema,
  defaultRevisionName: z.string().optional(),
  metadataSchema: ApiMetadataSchemaSchema.optional(),
  metadataRevision: z.number().optional(),
  features: ApiProjectFeatureFlagsSchema.optional(),
  // Module flags by id (sources-module-seam, FR-5). Must be declared or a
  // project load strips it; unknown ids are kept.
  modules: z.record(z.string(), z.boolean()).optional(),
  organizerCardBody: ApiOrganizerCardBodyConfigSchema.optional(),
  organizerArrangements: z.array(ApiOrganizerArrangementSchema).optional(),
  // Inbox folder id (Feature 106, FR-3). Declared or a project load strips it.
  inboxFolderId: z.string().uuid().optional(),
  // Missing here meant a normal project load (GET /api/projects) silently
  // stripped this field before it ever reached Redux — Zod drops unknown
  // keys by default — even though the server always sent it correctly and
  // the dedicated save endpoint's own response schema
  // (MentionHighlightDurationResponseSchema, below) already declared it.
  // Caught live: the field read `undefined` (falling back to the 2s
  // default) on a fresh project load even with a persisted value on disk.
  mentionHighlightDurationSeconds: z.number().optional(),
});

export const ProjectSchema = z.object({
  id: z.string(),
  slug: z.string().optional(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  projectType: z.string().optional(),
  rootPath: z.string().optional(),
  config: ApiProjectConfigSchema.optional(),
  metadata: z.record(z.string(), ApiMetadataValueSchema).optional(),
});

const ApiMetadataSourceSchema = z.object({
  isMetadataSource: z.boolean(),
  metadataInputType: z.enum(["text", "multiselect", "autocomplete"]).optional(),
});

export const FolderSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  type: z.literal("folder"),
  folderId: z.string().nullable().optional(),
  sizeBytes: z.number().optional(),
  notes: z.string().optional(),
  orderIndex: z.number(),
  statuses: z.array(z.string()).optional(),
  entityKind: z.string().optional(),
  aliases: z.array(z.string()).optional(),
  userMetadata: z.record(z.string(), ApiMetadataValueSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  parentId: z.string().nullable().optional(),
  special: z.boolean().optional(),
  metadataSource: ApiMetadataSourceSchema.optional(),
});

/**
 * Matches `ProjectApiEntry` (`./projects.ts`). `resources` accepts either a
 * concrete resource (per `AnyResourceSchema`) or a `Folder`, mirroring
 * `AnyResource`'s union in `../models/types.ts`, which includes `Folder`
 * alongside the text/image/audio resource types.
 *
 * `isLocked`/`isEncrypted` are optional here for the unlocked-encrypted list
 * entry (`listEncryptedProject`, `project-crud-core.ts`), which sets
 * `isEncrypted: true`/`isLocked: false` but otherwise carries a full
 * `{ id, name, createdAt }` project object that satisfies `ProjectSchema` (its
 * only other required field, `createdAt`, is also present). The *locked*
 * variant — no `name` at all — does not satisfy this schema; it is modeled
 * separately by {@link LockedProjectListEntrySchema}.
 */
export const ProjectApiEntrySchema = z.object({
  project: ProjectSchema,
  folders: z.array(FolderSchema),
  resources: z.array(z.union([AnyResourceSchema, FolderSchema])),
  isLocked: z.literal(false).optional(),
  isEncrypted: z.boolean().optional(),
});

/**
 * The reduced list entry `listProjectsCore` (`project-crud-core.ts`) returns
 * for an encrypted project whose workspace is locked (FR20): the project
 * carries only its `id` and the time it was encrypted (`createdAt`, mirroring
 * the marker's `encryptedAt`) — no `name`, and `resources`/`folders` are
 * always empty since nothing inside a locked project is readable. Only
 * `listProjectsCore`'s `GET /api/projects` response can contain this shape;
 * `open`/`create` never return it, so their response schema stays the plain,
 * fully-strict `ProjectApiEntrySchema` above.
 */
export const LockedProjectListEntrySchema = z.object({
  project: z.object({ id: z.string(), createdAt: z.string() }),
  folders: z.array(FolderSchema),
  resources: z.array(z.union([AnyResourceSchema, FolderSchema])),
  isLocked: z.literal(true),
  isEncrypted: z.literal(true),
});

/**
 * The list entry `listProjectsCore` returns for a project whose `project.json`
 * exists but cannot be used (Feature 89, FR-2/FR-6/FR-7). Deliberately declares
 * only what the server derives itself: the folder id (`project.id`, the
 * directory name) and the reason category. Nothing read from the manifest is
 * declared, so nothing read from it can be shown. `folders` and `resources`
 * are always empty. Only a `GET /api/projects` list response can contain it.
 * Still strict: an entry with any other reason, or a non-empty tree, matches
 * none of the three list shapes and is rejected.
 */
const UnusableProjectListEntrySchema = z.strictObject({
  project: z.strictObject({ id: z.string() }),
  folders: z.tuple([]),
  resources: z.tuple([]),
  isUnusable: z.literal(true),
  unusableReason: z.enum(UNUSABLE_PROJECT_REASONS),
});

/**
 * The full response shape of a `GET /api/projects` list entry: a normal,
 * fully-populated project entry, the reduced locked entry, or the unusable
 * entry above. `open` and `create` responses validate against
 * `ProjectApiEntrySchema` directly, since neither route can return a locked
 * or unusable entry.
 */
export const ProjectListEntrySchema = z.union([
  LockedProjectListEntrySchema,
  UnusableProjectListEntrySchema,
  ProjectApiEntrySchema,
]);

// ---------------------------------------------------------------------------
// EntityRelationshipEdgeSchema — matches `EntityRelationshipEdge`
// (`../models/entity-relationships.ts`, re-exported from
// `./entity-relationships.ts`).
// ---------------------------------------------------------------------------

export const EntityRelationshipEdgeSchema = z.object({
  id: z.string(),
  sourceEntityId: z.string().min(1),
  targetEntityId: z.string().min(1),
  relationshipType: z.string().min(1),
  createdAt: z.string(),
});

// ---------------------------------------------------------------------------
// EntityAliasTableSchema — matches `EntityAliasTable`
// (`../models/entity-alias-table.ts`).
// ---------------------------------------------------------------------------

const EntityAliasEntrySchema = z.object({
  entityId: z.string(),
  entityKind: z.string(),
  name: z.string(),
  aliases: z.array(z.string()),
  terms: z.array(z.string()),
  dismissedNoiseTerms: z.array(z.string()).optional(),
});

export const EntityAliasTableSchema = z.object({
  entities: z.record(z.string(), EntityAliasEntrySchema),
  claimedBy: z.record(z.string(), z.array(z.string())),
});

// ---------------------------------------------------------------------------
// ResourceResponseSchema (FR-1) — `{ resource: AnyResource }` response
// wrapper, using the persistence-boundary `AnyResourceSchema` directly since
// a resource response is expected to be identical to the persisted shape.
// ---------------------------------------------------------------------------

export const ResourceResponseSchema = z.object({
  resource: AnyResourceSchema,
  /** Copy of a Source only: why it is not left out of compile (Feature 102, FR-27). */
  notice: z.string().optional(),
});

// ---------------------------------------------------------------------------
// CreateResourceResponseSchema — the `POST /api/resource` response. Create is
// the one resource route that can return a folder (`type: "folder"`), so it
// also accepts `FolderSchema` above (the project list's folder shape); validating it against
// `ResourceResponseSchema` rejected every folder create (POS note_ea319573).
// ---------------------------------------------------------------------------

export const CreateResourceResponseSchema = z.object({
  resource: z.union([AnyResourceSchema, FolderSchema]),
  /** Create of a Source only: why it is not left out of compile (Feature 102, FR-27). */
  notice: z.string().optional(),
});

// ---------------------------------------------------------------------------
// Refusal bodies: a reorder saved only in part, and a refused delete.
// ---------------------------------------------------------------------------

export const ReorderFailedResponseSchema = z.object({
  failedIds: z.array(z.string()).min(1),
  notice: z.string().optional(),
});

export const DeleteRefusedResponseSchema = z.object({
  code: z.literal(DELETE_REFUSED_CODE),
  error: z.string().min(1),
});

// ---------------------------------------------------------------------------
// ResourceContentResponseSchema — matches `ResourceContentResponse`
// (`./resources.ts`): `{ resourceContent?: { tipTapContent?: TipTapDocument
// | null; plaintextContent?: string | null }; revisions?: Array<{ id:
// string; isCanonical: boolean }> }`. Reuses the persistence-boundary
// `TipTapDocumentSchema` for the nested TipTap document, since a resource's
// TipTap content is expected to be identical to the persisted shape.
// ---------------------------------------------------------------------------

export const ResourceContentResponseSchema = z.object({
  resourceContent: z
    .object({
      tipTapContent: TipTapDocumentSchema.nullable().optional(),
      plaintextContent: z.string().nullable().optional(),
    })
    .optional(),
  revisions: z
    .array(z.object({ id: z.string(), isCanonical: z.boolean() }))
    .optional(),
});

// ---------------------------------------------------------------------------
// ResourceContentResponseSansTipTapSchema — the same response with
// `tipTapContent` deliberately undeclared, so Zod strips it.
//
// Used only to salvage a body that failed the schema above. `tipTapContent`
// is the one field a caller can do without: `useRevisionContent` treats an
// absent document as "fall back to the canonical revision", which is the
// authoritative source of the document anyway. `revisions` is what it needs
// to reach that revision, so discarding the whole response over an unusable
// `tipTapContent` is what turned a seeded template resource into a blank
// editor — see `httpResourcesTransport.fetchContent`.
// ---------------------------------------------------------------------------

export const ResourceContentResponseSansTipTapSchema = z.object({
  resourceContent: z
    .object({ plaintextContent: z.string().nullable().optional() })
    .optional(),
  revisions: z
    .array(z.object({ id: z.string(), isCanonical: z.boolean() }))
    .optional(),
});

// ---------------------------------------------------------------------------
// ResourceRevisionContentResponseSchema — matches the `{ content?: unknown
// }` payload read at `./resources.ts:300` for a single revision's content.
// `content` is deliberately `unknown` here, mirroring the source site: its
// shape varies by resource type and is not narrowed further at this
// boundary.
// ---------------------------------------------------------------------------

export const ResourceRevisionContentResponseSchema = z.object({
  content: z.unknown().optional(),
});

// ---------------------------------------------------------------------------
// EntityRelationshipRemovedResponseSchema /
// EntityRelationshipRemovedCountResponseSchema — match the two response
// shapes read in `./entity-relationships.ts`: `{ removed?: boolean }` for a
// single-edge removal and `{ removedCount?: number }` for a bulk removal.
// ---------------------------------------------------------------------------

export const EntityRelationshipRemovedResponseSchema = z.object({
  removed: z.boolean().optional(),
});

export const EntityRelationshipRemovedCountResponseSchema = z.object({
  removedCount: z.number().optional(),
});

// ---------------------------------------------------------------------------
// TagAssignmentsResponseSchema — matches the `{ tagIds?: string[] }`
// response read in `./tags.ts`.
// ---------------------------------------------------------------------------

export const TagAssignmentsResponseSchema = z.object({
  tagIds: z.array(z.string()).optional(),
});

// ---------------------------------------------------------------------------
// ResourceMentionsResponseSchema / EntityMentionedInResponseSchema /
// EntityCooccurrenceResponseSchema / EntityMentionCountsResponseSchema —
// match the read shapes over `../models/mentions-core.ts`'s exported types:
//
// - `ResourceMention` — `{ entityId: string; name: string }` (FR-9).
// - `EntityMentionedIn` — `{ resourceId: string; name: string; snippets:
//   string[]; offsets: number[]; isLinked: boolean; isMentioned: boolean;
//   ambiguousWith: string[][] }` (FR-10/FR-12/FR-14; `offsets` added by
//   entity-mention-navigation FR-1). None of these fields are optional in
//   the source type.
// - `EntityCooccurrenceEntry` — `{ entityId: string; count: number;
//   resourceIds: string[] }`, keyed per-entity in a `Record<string,
//   EntityCooccurrenceEntry[]>`.
// - `EntityMentionCounts` — `{ mentions: number; resources: number }`,
//   keyed per-entity in a `Record<string, EntityMentionCounts>`.
// ---------------------------------------------------------------------------

export const ResourceMentionsResponseSchema = z.object({
  mentions: z
    .array(z.object({ entityId: z.string(), name: z.string() }))
    .optional(),
});

const EntityMentionedInSchema = z.object({
  resourceId: z.string(),
  name: z.string(),
  snippets: z.array(z.string()),
  offsets: z.array(z.number()),
  isLinked: z.boolean(),
  isMentioned: z.boolean(),
  ambiguousWith: z.array(z.array(z.string())),
});

export const EntityMentionedInResponseSchema = z.object({
  mentionedIn: z.array(EntityMentionedInSchema).optional(),
});

const EntityCooccurrenceEntrySchema = z.object({
  entityId: z.string(),
  count: z.number(),
  resourceIds: z.array(z.string()),
});

export const EntityCooccurrenceResponseSchema = z.record(
  z.string(),
  z.array(EntityCooccurrenceEntrySchema),
);

const EntityMentionCountsSchema = z.object({
  mentions: z.number(),
  resources: z.number(),
});

export const EntityMentionCountsResponseSchema = z.record(
  z.string(),
  EntityMentionCountsSchema,
);

// ---------------------------------------------------------------------------
// ResourceExcerptsResponseSchema — matches the `{ excerpts?: Record<string,
// string> }` response read in `./resource-excerpts.ts`.
// ---------------------------------------------------------------------------

export const ResourceExcerptsResponseSchema = z.object({
  excerpts: z.record(z.string(), z.string()).optional(),
});

// ---------------------------------------------------------------------------
// TextCompileResultSchema / MarkdownCompileResultSchema /
// TextExportResultSchema / MarkdownExportResultSchema —
// PatchRevisionContentResponseSchema (Feature 51-53) — match the response
// shapes read in `./compile.ts`, `./export.ts`, and `./resources.ts`'s
// `patchRevisionContent`.
//
// `TextCompileResultSchema` and `TextExportResultSchema` are byte-identical
// in shape (`{ text: string; filename: string }`), as are
// `MarkdownCompileResultSchema` and `MarkdownExportResultSchema`
// (`{ markdown: string; filename: string; warnings: MarkdownConstructWarning[]
// }`) — each pair is declared independently rather than sharing a base
// schema, since compile and export are separate transport boundaries that
// happen to agree on shape today but are not guaranteed to stay identical.
//
// `MarkdownConstructWarningSchema` mirrors `MarkdownConstructWarning`
// (`../export/types.ts`) field-for-field rather than importing that TS type,
// per this module's transport/persistence — and, more generally,
// transport/domain-type — separation; it is shared *only* for its element
// shape between the two Markdown schemas, not the top-level schemas
// themselves.
// ---------------------------------------------------------------------------

const MarkdownConstructWarningSchema = z.object({
  construct: z.string(),
  label: z.string(),
  kind: z.enum(["html-fallback", "dropped"]),
  count: z.number(),
});

export const TextCompileResultSchema = z.object({
  text: z.string(),
  filename: z.string(),
});

export const MarkdownCompileResultSchema = z.object({
  markdown: z.string(),
  filename: z.string(),
  warnings: z.array(MarkdownConstructWarningSchema),
});

export const TextExportResultSchema = z.object({
  text: z.string(),
  filename: z.string(),
});

export const MarkdownExportResultSchema = z.object({
  markdown: z.string(),
  filename: z.string(),
  warnings: z.array(MarkdownConstructWarningSchema),
});

const WritingLogSignalSchema = z.object({
  skipped: z.literal(true).optional(),
  markerAppendFailed: z.literal(true).optional(),
  appendFailed: z.literal(true).optional(),
});

export const PatchRevisionContentResponseSchema = z.object({
  updatedAt: z.string().optional(),
  // Set by `revision-core.ts`'s `updateRevisionInPlace` when the write would
  // have destroyed most of the resource's content and it preserved the
  // previous state as its own revision first. Optional because the field
  // post-dates the shape and a response without it simply means no snapshot.
  snapshotCreated: z.boolean().optional(),
  // Present only when the daily writing log could not be updated normally
  // (Feature 59); see `revision-core.ts`'s `WritingLogSignal`.
  writingLog: WritingLogSignalSchema.optional(),
});

// ---------------------------------------------------------------------------
// WritingLogAggregateResponseSchema / SetDailyWordGoalResponseSchema —
// Feature 59 (daily writing log). Match `writing-log-core.ts`'s
// `WritingLogAggregate` and `{ dailyWordGoal: number | undefined }`. `goal`
// and `dailyWordGoal` are optional because `JSON.stringify` drops
// `undefined`-valued keys before the response leaves the server.
// ---------------------------------------------------------------------------

const WritingLogTotalsSchema = z.object({
  added: z.number(),
  deleted: z.number(),
  net: z.number(),
});

export const WritingLogAggregateResponseSchema = z.object({
  totals: WritingLogTotalsSchema,
  imported: WritingLogTotalsSchema,
  goal: z.number().optional(),
  incomplete: z.boolean(),
  // Feature 98 (FR-29): always present, so a body without them is malformed.
  isFiltered: z.boolean(),
  hasNoMatch: z.boolean(),
});

export const SetDailyWordGoalResponseSchema = z.object({
  dailyWordGoal: z.number().optional(),
});

// ---------------------------------------------------------------------------
// SetWordCountGoalResponseSchema — Feature 61 Task 3 (project-wide word-count
// goal). Mirrors SetDailyWordGoalResponseSchema's shape exactly: matches
// `word-count-goal-core.ts`'s `{ wordCountGoal: number | undefined }`.
// `wordCountGoal` is optional because `JSON.stringify` drops
// `undefined`-valued keys before the response leaves the server.
// ---------------------------------------------------------------------------

export const SetWordCountGoalResponseSchema = z.object({
  wordCountGoal: z.number().optional(),
});

// ---------------------------------------------------------------------------
// SetGoalFilterResponseSchema — Feature 98 Task 7. Matches
// `goal-filter-core.ts`'s `{ goalFilter: QueryAST | undefined }`.
// `goalFilter` is optional because `JSON.stringify` drops `undefined`-valued
// keys (a clear) before the response leaves the server.
// ---------------------------------------------------------------------------

export const SetGoalFilterResponseSchema = z.object({
  goalFilter: QueryASTSchema.optional(),
});

// ---------------------------------------------------------------------------
// Source attachment responses — Feature 102 Task 27. The entry matches
// `AttachmentEntrySchema` (models/schemas.ts); the id and stored name are not
// path-bearing (a bare server-generated file name).
// ---------------------------------------------------------------------------

export const AttachmentEntryResponseSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  originalName: z.string(),
  mime: z.string(),
  size: z.number(),
  addedAt: z.string(),
});

export const AttachmentListResponseSchema = z.array(
  AttachmentEntryResponseSchema,
);

export const TrashedAttachmentResponseSchema = z.object({
  trashId: z.string(),
});

export const ReplaceAttachmentResponseSchema = z.object({
  trashId: z.string(),
  entry: AttachmentEntryResponseSchema,
});

// ---------------------------------------------------------------------------
// FolderMetadataResponseSchema — Feature 102 Task 9. Matches
// `folder-metadata-core.ts`'s `FolderSidecarValue`; `resourceSubtype` is
// optional because `JSON.stringify` drops an `undefined` key.
// ---------------------------------------------------------------------------

export const FolderMetadataResponseSchema = z.object({
  notes: z.string(),
  fieldValues: z.record(z.string(), ApiMetadataValueSchema),
  resourceSubtype: z.string().optional(),
});

// ---------------------------------------------------------------------------
// GoalFilteredTotalResponseSchema — Feature 98 Task 8. Matches
// `goal-filtered-total-core.ts`'s `GoalFilteredTotalResult`. Every member is
// strict so an `unavailable` body carrying a `total` key is malformed: a
// failure can never parse as a number (`docs/standards/failure-visibility.md`).
// ---------------------------------------------------------------------------

export const GoalFilteredTotalResponseSchema = z.union([
  z.strictObject({ status: z.literal("not-filtered") }),
  z.strictObject({
    status: z.literal("total"),
    total: z.number().finite().nonnegative(),
  }),
  z.strictObject({ status: z.literal("no-match"), total: z.literal(0) }),
  z.strictObject({
    status: z.literal("unavailable"),
    reason: z.literal("invalid-filter"),
    message: z.string(),
  }),
  z.strictObject({
    status: z.literal("unavailable"),
    reason: z.literal("missing-field"),
    fields: z.array(z.string()),
  }),
  z.strictObject({
    status: z.literal("unavailable"),
    reason: z.literal("read-failed"),
    cause: z.enum(["locked", "missing-sidecar", "corrupt", "unreadable"]),
  }),
]);

// ---------------------------------------------------------------------------
// SetMentionHighlightDurationResponseSchema — Entity mention navigation,
// Task 8. Mirrors SetWordCountGoalResponseSchema's shape exactly: matches
// `mention-highlight-duration-core.ts`'s
// `{ mentionHighlightDurationSeconds: number | undefined }`.
// `mentionHighlightDurationSeconds` is optional because `JSON.stringify`
// drops `undefined`-valued keys before the response leaves the server.
// ---------------------------------------------------------------------------

export const SetMentionHighlightDurationResponseSchema = z.object({
  mentionHighlightDurationSeconds: z.number().optional(),
});

// ---------------------------------------------------------------------------
// ProseDiagnosticsResponseSchema — Feature 62 (prose diagnostics), Task 4.
// Matches `diagnostics-index.ts`'s `DiagnosticsRecord` shape, minus
// `heuristicVersion` (an internal staleness marker the transport response
// has no use for): `{ dialogueRatio: number; averageSentenceLength: number;
// topRepeatedWords: { word: string; count: number }[] }`.
// ---------------------------------------------------------------------------

const ProseDiagnosticsRepeatedWordSchema = z.object({
  word: z.string(),
  count: z.number(),
});

export const ProseDiagnosticsResponseSchema = z.object({
  dialogueRatio: z.number(),
  averageSentenceLength: z.number(),
  topRepeatedWords: z.array(ProseDiagnosticsRepeatedWordSchema),
});

// ---------------------------------------------------------------------------
// ProseDiagnosticsDetailResponseSchema — Feature 62 (prose diagnostics),
// Task 5. Matches `prose-diagnostics.ts`'s `LocatedRepeatedWord` shape:
// `{ locatedRepeatedWords: { word: string; count: number; offsets:
// number[] }[] }`.
// ---------------------------------------------------------------------------

const LocatedRepeatedWordSchema = z.object({
  word: z.string(),
  count: z.number(),
  offsets: z.array(z.number()),
});

export const ProseDiagnosticsDetailResponseSchema = z.object({
  locatedRepeatedWords: z.array(LocatedRepeatedWordSchema),
});

// ---------------------------------------------------------------------------
// EncryptionStatusSchema / EncryptionErrorResponseSchema — Feature 52
// (transport response validation, `encryption.ts`). `EncryptionStatusSchema`
// matches `EncryptionStatus` (`./encryption.ts`) field-for-field: `{
// isAvailable: boolean; hasKeyring: boolean; isUnlocked: boolean;
// encryptedProjectIds: string[] }`. `EncryptionErrorResponseSchema` matches
// the `{ error?: string }` shape read from a non-2xx response body at
// `./encryption.ts:44`; it is deliberately minimal/optional so a
// malformed or empty error body never registers as a second validation
// failure layered on top of the original non-2xx response.
// ---------------------------------------------------------------------------

export const EncryptionStatusSchema = z.object({
  isAvailable: z.boolean(),
  hasKeyring: z.boolean(),
  isUnlocked: z.boolean(),
  encryptedProjectIds: z.array(z.string()),
});

export const EncryptionErrorResponseSchema = z.object({
  error: z.string().optional(),
  // Feature 77: present on a paired-device limit refusal (403).
  limit: z.string().optional(),
});

// ---------------------------------------------------------------------------
// EditorConfigApiResponseSchema — Feature 53 (transport response validation,
// `editor-config.ts`). Matches `EditorConfigResponse` (`./editor-config.ts`)
// field-for-field: `{ editorConfig?: { headings?: EditorHeadingMap; body?:
// EditorBodyConfig }; error?: string }`. Deliberately fully optional — both
// `saveHeadings` and `saveBody` can legitimately return an error-only body
// (`{ error: "..." }`, no `editorConfig`) on a non-2xx response, which must
// not register as a validation failure.
// ---------------------------------------------------------------------------

export const EditorConfigApiResponseSchema = z.object({
  editorConfig: ApiEditorConfigSchema.optional(),
  error: z.string().optional(),
});

// ---------------------------------------------------------------------------
// RevisionSettingsApiResponseSchema — Task 6 (transport response validation,
// `preferences.ts`). Matches `saveRevisionSettings`'s inline response type
// (`./preferences.ts`) field-for-field: `{ defaultRevisionName?: string;
// error?: string }`. Deliberately fully optional — a legitimate error-only
// body (`{ error: "..." }`, no `defaultRevisionName`) on a non-2xx response,
// or even an empty `{}` body, must not register as a validation failure.
// ---------------------------------------------------------------------------

export const RevisionSettingsApiResponseSchema = z.object({
  defaultRevisionName: z.string().optional(),
  error: z.string().optional(),
});

// ---------------------------------------------------------------------------
// EntityGraphSettingsResponseSchema — Feature 68 Task 6 (entity-graph
// settings transport). Matches `entity-graph-settings-core.ts`'s
// `EntityGraphSettings` shape exactly: `{ entityGraphConnectionTypes:
// string[]; entityGraphFocalHopRadius: number }`. Both fields are required
// here (unlike the optional-on-clear goal schemas above) since the core
// always returns the project's *effective* settings, defaults filled in —
// there is no "absent" case on this response.
// ---------------------------------------------------------------------------

export const EntityGraphSettingsResponseSchema = z.object({
  entityGraphConnectionTypes: z.array(z.string()),
  entityGraphFocalHopRadius: z.number(),
});

// ---------------------------------------------------------------------------
// Feature 68 Task 7 — response schemas for the three new entity-graph edge
// derivations wired into `EntityRelationshipGraphView.tsx`. Each matches its
// model-layer type exactly (`backlinks.ts`'s `EntityBacklinkEdge`,
// `mentions-core.ts`'s `ProximityMentionEdge` keyed per-entity exactly like
// `EntityCooccurrenceResponseSchema` above, and `entity-shared-metadata.ts`'s
// `SharedMetadataEdge`).
// ---------------------------------------------------------------------------

export const EntityBacklinkEdgesResponseSchema = z.array(
  z.object({ entityIds: z.tuple([z.string(), z.string()]) }),
);

const ProximityMentionEdgeSchema = z.object({
  entityId: z.string(),
  resourceId: z.string(),
  weight: z.number(),
});

export const ProximityMentionEdgesResponseSchema = z.record(
  z.string(),
  z.array(ProximityMentionEdgeSchema),
);

export const SharedMetadataEdgesResponseSchema = z.array(
  z.object({
    entityIdA: z.string(),
    entityIdB: z.string(),
    sharedTagIds: z.array(z.string()),
    sharedFieldKeys: z.array(z.string()),
  }),
);

// ---------------------------------------------------------------------------
// Feature 68 Task 12 — response schemas for the entity-graph node position
// persistence transport. Matches `entity-graph-positions.ts`'s
// `EntityGraphPositionRecord` shape exactly (`{ entityId, x, y,
// connectionTypesSnapshot, savedAt }`). `EntityGraphPositionRecordResponseSchema`
// backs the PUT/POST single-record response;
// `EntityGraphPositionsListResponseSchema` backs the GET list response.
// ---------------------------------------------------------------------------

export const EntityGraphPositionRecordResponseSchema = z.object({
  entityId: z.string(),
  x: z.number(),
  y: z.number(),
  connectionTypesSnapshot: z.array(z.string()),
  savedAt: z.string(),
});

export const EntityGraphPositionsListResponseSchema = z.array(
  EntityGraphPositionRecordResponseSchema,
);

// ---------------------------------------------------------------------------
// Feature 69 Task 4 — response schemas for the entity-graph kind-style
// (color-slot/shape) mapping transport. Matches
// `entity-graph-kind-styles.ts`'s `EntityGraphKindStyleRecord` shape exactly
// (`{ entityKind, color, shape }`). `color` reuses the same fixed token-slot
// enum Task 2 defines (`ENTITY_KIND_COLOR_SLOTS`, imported from the pure
// `entityKindShapes.ts` rather than the server-only model module — see this
// file's header comment on transport/persistence separation) rather than a
// loose `z.string()`, so a `#rrggbb`/`#rgb`-shaped (or any other arbitrary)
// value is rejected at the transport boundary, never just at the model
// layer. `shape` is the same fixed six-shape enum Task 2 reuses from
// `entityKindShapes.ts`'s `ENTITY_KIND_SHAPE_NAMES`. Built as local
// `z.enum(...)` schemas here (not imported) per this module's own
// documented pattern of declaring every schema independently from the
// persistence layer.
// `EntityGraphKindStyleRecordResponseSchema` backs the PUT single-record
// response; `EntityGraphKindStylesListResponseSchema` backs the GET list
// response.
// ---------------------------------------------------------------------------

const EntityGraphKindColorSlotResponseSchema = z.enum(ENTITY_KIND_COLOR_SLOTS);
const EntityGraphKindShapeResponseSchema = z.enum(ENTITY_KIND_SHAPE_NAMES);

export const EntityGraphKindStyleRecordResponseSchema = z.object({
  entityKind: z.string(),
  color: EntityGraphKindColorSlotResponseSchema,
  shape: EntityGraphKindShapeResponseSchema,
});

export const EntityGraphKindStylesListResponseSchema = z.array(
  EntityGraphKindStyleRecordResponseSchema,
);

// ---------------------------------------------------------------------------
// NoiseWordListsResponseSchema — Entity Mention Noise Flagging, Task 6
// (project noise-word list core + API). Matches
// `project-noise-words-core.ts`'s `NoiseWordLists` shape exactly: `{
// customNoiseWords: string[]; excludedGlobalNoiseWords: string[] }`. Both
// fields are required here (unlike the optional-on-clear goal schemas
// above) since the core always returns both lists with absent config keys
// already defaulted to `[]` — there is no "absent" case on this response.
// Backs both the GET read and the POST add/remove-action response, which
// share this one shape.
// ---------------------------------------------------------------------------

export const NoiseWordListsResponseSchema = z.object({
  customNoiseWords: z.array(z.string()),
  excludedGlobalNoiseWords: z.array(z.string()),
});

// ---------------------------------------------------------------------------
// SpellingListsResponseSchema — spell-checker Task 24. Matches
// `project-spelling-core.ts`'s `SpellingLists`: both lists are always present
// (absent config keys are defaulted to `[]` by the core), so both are
// required here. Backs the GET read and every POST action response.
// ---------------------------------------------------------------------------

export const SpellingListsResponseSchema = z.object({
  spellingProjectWords: z.array(z.string()),
  spellingIgnoredWords: z.array(z.string()),
});

// ---------------------------------------------------------------------------
// GlobalNoiseWordsResponseSchema — Entity Mention Noise Flagging, Task 11
// (client transport collapse for the cross-project global noise-word list).
// Matches `app/api/global-noise-words/route.ts`'s bare-array response shape
// exactly (both `GET` and `PUT` return the same shape: the full persisted
// list). No wrapping object, mirroring the route's own on-the-wire shape.
// ---------------------------------------------------------------------------

export const GlobalNoiseWordsResponseSchema = z.array(z.string());

// ---------------------------------------------------------------------------
// SharingLimitsResponseSchema — Feature 77, Task 14 (FR-19, FR-20). Matches
// `GET /api/sharing/limits`'s `LimitsRole`: `{ role: "exempt" }` or
// `{ role: "paired", limits }` with the five limit booleans. Strict about the
// five keys so a partial answer is a validation failure, never a guess.
// ---------------------------------------------------------------------------

export const SharingLimitsResponseSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("exempt") }),
  z.object({
    role: z.literal("paired"),
    limits: z.object({
      projectDeletion: z.boolean(),
      unlocking: z.boolean(),
      locking: z.boolean(),
      encryptionChanges: z.boolean(),
      permanentDeletion: z.boolean(),
    }),
  }),
]);

/**
 * Body of `GET /api/project-types` (Feature 90, FR-6): the merged list with
 * each entry's source, the saved files that could not be used (name and short
 * reason only) and the saved-directory status.
 */
export const ProjectTypeListResponseSchema = z.object({
  entries: z.array(
    z.object({
      spec: ProjectTypeSchema,
      fileName: z.string(),
      source: z.enum(["built-in", "saved"]),
    }),
  ),
  unusable: z.array(
    z.object({
      fileName: z.string(),
      reason: z.enum(["unparseable", "invalid", "unreadable"]),
    }),
  ),
  savedStatus: z.enum(["ok", "not-configured", "unreadable"]),
});

/**
 * Success body of `POST`/`PUT /api/project-types` (Feature 90, FR-8): the file
 * written and the spec as stored. Carries no `ok` field.
 */
export const ProjectTypeWriteSuccessSchema = z.object({
  fileName: z.string(),
  spec: ProjectTypeSchema,
});

/** Success body of `DELETE /api/project-types/<id>`: the file removed. */
export const ProjectTypeDeleteSuccessSchema = z.object({
  fileName: z.string(),
});

/**
 * Refusal body of the project-type write routes: `{ error, reason,
 * conflictsWith? }`, where `conflictsWith` names the existing type a clash is
 * with.
 */
export const ProjectTypeWriteRefusalSchema = z.object({
  error: z.string(),
  reason: z.enum([
    "saving-unavailable",
    "invalid",
    "id-clash",
    "name-clash",
    "built-in",
    "not-found",
    "unreadable",
    "write-failed",
  ]),
  conflictsWith: z
    .object({
      id: z.string(),
      name: z.string(),
      source: z.enum(["built-in", "saved"]),
    })
    .optional(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
});

// ---------------------------------------------------------------------------
// User word list — Feature 96, Task 4 (FR-19). `app/api/user-word-list/route.ts`
// returns the full persisted list as a bare array on GET, POST (add) and
// DELETE (remove). Failures are `{ error, reason? }`; a paired-device refusal
// (403) is `{ error, limit }` where `limit` is the plain string
// "userWordList" (outside the `LimitKey` table), so it is typed `z.string()`.
// A refusal is an object, so it can never parse as the list.
// ---------------------------------------------------------------------------

export const UserWordListResponseSchema = z.array(z.string());

export const UserWordListRefusalSchema = z.object({
  error: z.string(),
  limit: z.string(),
});

export const UserWordListErrorResponseSchema = z.object({
  error: z.string(),
  reason: z.string().optional(),
});

/**
 * One annotation in an API response (Feature 101; `claim` added by Feature
 * 108, FR-21). Declared here so a client parse keeps the optional `claim`
 * key; `lib/api/annotations.ts` keeps its own local copy until Task 14.
 */
export const AnnotationResponseSchema = z.object({
  id: z.string(),
  body: z.string(),
  quote: z.string(),
  target: AnnotationTargetSchema.optional(),
  claim: z
    .object({ status: z.string(), statusChangedAt: z.string() })
    .optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
