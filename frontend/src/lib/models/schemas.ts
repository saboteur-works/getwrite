/**
 * @module schemas
 *
 * Central Zod schemas for model validation and project-type specification
 * validation.
 *
 * Responsibilities:
 * - Define canonical runtime validators for persisted project/model data.
 * - Provide schema-derived TypeScript inference helpers.
 * - Validate project-type JSON specs from memory or file.
 */
import { z } from "zod";
import { QueryASTSchema } from "./query-ast";
import { normalizeSubtypeLabel } from "./field-subtype-scope";
import { slugify } from "../utils";
import {
  getLineHeightError,
  LINE_HEIGHT_FLOOR_MESSAGE,
} from "../editor-body-settings";
import type {
  OrganizerArrangement,
  OrganizerAxis,
  OrganizerSource,
} from "./organizer-grid-types";
export type {
  QueryAST,
  LeafNode,
  CombinatorNode,
  SpliceNode,
  ComparisonNode,
  ComparisonOp,
  InNode,
  ExistsNode,
  TextNode,
  TextOp,
  LinksToNode,
  LinkedFromNode,
  AndNode,
  OrNode,
  NotNode,
  RefNode,
  ParamNode,
} from "./query-ast";
export {
  QueryASTSchema,
  ComparisonNodeSchema,
  InNodeSchema,
  ExistsNodeSchema,
  TextNodeSchema,
  LinksToNodeSchema,
  LinkedFromNodeSchema,
  RefNodeSchema,
  ParamNodeSchema,
  ComparisonOpSchema,
  TextOpSchema,
} from "./query-ast";

/**
 * Canonical UUID v4 string validator used across model schemas.
 *
 * @example
 * UUID.parse("550e8400-e29b-41d4-a716-446655440000");
 */
export const UUID = z.string().uuid();

/**
 * Date-like ISO string validator using `Date.parse(...)` for acceptance.
 *
 * This is intentionally permissive and validates parseability rather than a
 * strict RFC format.
 */
const IsoDateString = z
  .string()
  .refine((s) => !isNaN(Date.parse(s)), {
    message: "Expected ISO 8601 date string",
  });

/**
 * Resource reference value shape used for `resource-ref` metadata fields.
 * Stores both the UUID (or null when the target has been deleted) and the
 * display name so the UI can render without a secondary lookup.
 */
export const ResourceRefValueSchema = z.object({
  id: z.string().nullable(),
  name: z.string(),
});

/**
 * Recursive metadata value validator used for extensible user/project metadata.
 *
 * Supports scalar values, homogeneous primitive arrays, resource references,
 * and nested objects.
 */
export const MetadataValue: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(z.string()),
    z.array(z.number()),
    z.array(z.boolean()),
    z.array(ResourceRefValueSchema),
    ResourceRefValueSchema,
    z.record(z.string(), MetadataValue),
  ]),
);

const EditorHeadingSchema = z.object({
  fontSize: z.string().optional(),
  fontFamily: z.string().optional(),
  fontWeight: z.string().optional(),
  letterSpacing: z.string().optional(),
  color: z.string().optional(),
});

const EditorBodyFieldsShape = {
  fontFamily: z.string().optional(),
  fontSize: z.string().optional(),
  paragraphSpacing: z.string().optional(),
};

/** Write/spec shape: the project line height must meet the 1.8 floor. */
const EditorBodySchema = z.object({
  ...EditorBodyFieldsShape,
  lineHeight: z
    .string()
    .optional()
    .refine((v) => getLineHeightError(v) === undefined, {
      message: LINE_HEIGHT_FLOOR_MESSAGE,
    }),
});

/**
 * Stored-data shape for `project.json`: no floor, so a project saved before
 * the floor existed stays usable (no migration; the floor is enforced on
 * write and in project-type specs, not on read).
 */
const StoredEditorBodySchema = z.object({
  ...EditorBodyFieldsShape,
  lineHeight: z.string().optional(),
});

export const EditorConfigSchema = z.object({
  headings: z
    .object({
      h1: EditorHeadingSchema.optional(),
      h2: EditorHeadingSchema.optional(),
      h3: EditorHeadingSchema.optional(),
      h4: EditorHeadingSchema.optional(),
      h5: EditorHeadingSchema.optional(),
      h6: EditorHeadingSchema.optional(),
    })
    .optional(),
  body: EditorBodySchema.optional(),
});

/** `EditorConfigSchema` with the lenient stored-data body (see {@link StoredEditorBodySchema}). */
const StoredEditorConfigSchema = EditorConfigSchema.extend({
  body: StoredEditorBodySchema.optional(),
});

/**
 * Allowed field types for user-defined metadata fields.
 */
export const MetadataFieldTypeSchema = z.enum([
  "text",
  "number",
  "date",
  "boolean",
  "select",
  "multiselect",
  "resource-ref",
  "multi-resource-ref",
]);

/**
 * Single metadata field definition within a schema group.
 *
 * - `key` accepts any non-empty string so that persisted camelCase built-in
 *   keys (`storyDate`, `storyDuration`, `storyEndDate`) round-trip cleanly.
 *   The slug-pattern constraint (`/^[a-z0-9-]+$/`) is enforced only at the
 *   API route layer, where it guards user-created fields on write.
 * - `options` is only meaningful for `select` / `multiselect` types.
 * - `multiple` is only meaningful for `resource-ref` type.
 * - `refFolder` and `includeSubfolders` are only meaningful for
 *   `resource-ref` / `multi-resource-ref` types.
 * - `maxSelections` is only meaningful for `multi-resource-ref` type.
 * - `locked` fields cannot be removed or have their key changed.
 */
export const MetadataFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string(),
  type: MetadataFieldTypeSchema,
  locked: z.boolean().optional(),
  deprecated: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  multiple: z.boolean().optional(),
  /** Scopes autocomplete candidates to resources in this folder (by folder id). */
  refFolder: z.string().optional(),
  /** When true and refFolder is set, candidates include descendant folders too. */
  includeSubfolders: z.boolean().optional(),
  /** Maximum number of selections allowed; unset means unbounded. */
  maxSelections: z.number().int().positive().optional(),
  /**
   * Resource-subtype restriction (Feature 72, FR-13): when non-empty, the
   * field is shown only for resources whose subtype matches an entry under
   * the shared comparison key. Absent or empty means unrestricted.
   */
  appliesTo: z.array(z.string()).optional(),
  /**
   * Feature 102 (FR-9, OQ-138): when true the field is also offered on
   * folders. It does not restrict the field to folders and is not a reserved
   * `appliesTo` value. Absent means the field's folder behaviour follows
   * `appliesTo` alone.
   */
  appliesToFolders: z.boolean().optional(),
});

/**
 * A named group of metadata fields, optionally scoped to a specific folder.
 * When `folderId` is present, the group is only rendered for resources in that
 * folder.
 */
export const MetadataGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  folderId: z.string().optional(),
  fields: z.array(MetadataFieldSchema),
});

/**
 * Top-level metadata schema for a project, consisting of ordered groups.
 */
export const MetadataSchemaSchema = z.object({
  groups: z.array(MetadataGroupSchema),
});

/**
 * Per-project opt-in flags gating the previously-locked built-in metadata
 * features. An absent flag is treated as disabled.
 */
export const ProjectFeatureFlagsSchema = z.object({
  /** Activates the story-timeline metadata fields in the sidebar. */
  timeline: z.boolean().optional(),
  /** Activates the Timeline view/tab (independent of the date fields). */
  timelineView: z.boolean().optional(),
  /** Activates the Point of View metadata field. */
  pov: z.boolean().optional(),
  /** Activates the Synopsis metadata field. */
  synopsis: z.boolean().optional(),
  /** Activates the Notes metadata field. */
  notes: z.boolean().optional(),
  /** Activates the entity metadata UI (Entity, Entities Mentioned, Entity Mentions sections). */
  entities: z.boolean().optional(),
  /** Activates view-layer inline entity name/alias highlighting in the editor. */
  entityHighlighting: z.boolean().optional(),
});

/**
 * Source that drives the body text shown on Organizer cards.
 */
export const OrganizerCardBodySourceSchema = z.enum([
  "none",
  "text-excerpt",
  "field",
]);

/**
 * Per-project configuration for what Organizer cards render as their body.
 *
 * - `fieldKey` is only meaningful when `source` is `"field"`.
 * - `excerptLength` is only meaningful when `source` is `"text-excerpt"`.
 */
export const OrganizerCardBodyConfigSchema = z.object({
  source: OrganizerCardBodySourceSchema,
  fieldKey: z.string().min(1).optional(),
  excerptLength: z.number().int().positive().optional(),
});

/**
 * Saved Organizer grid arrangements (Feature 109, FR-14, OQ-2), as read from
 * storage. A stored arrangement may hold what this version does not know (a
 * source or axis value, or a field at any depth): it is kept, so that one
 * unknown entry never fails a project read or loses data
 * (telling-and-date-order SR-27). Only what this version knows is checked: a
 * UUID id, the name, and what each known kind needs. What this version writes
 * stays strict (`validateOrganizerArrangementDraft`), and availability decides
 * whether a stored entry is recognised. So the parsed types name the known
 * shapes, and a reader of `source`, `rows` or `columns` checks availability
 * first. The limits (50 arrangements, name 1 to 100) mirror the constants in
 * `organizer-grid-types.ts`, written as literals so this schema stays a leaf.
 */
function isStoredObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFilled(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

/** A plain word, or an object naming its kind; a date or field kind has a key. */
function isStoredAxis(value: unknown): boolean {
  if (typeof value === "string") return value.length > 0;
  if (!isStoredObject(value) || !isFilled(value.kind)) return false;
  if (value.kind !== "field" && value.kind !== "chronological") return true;
  return isFilled(value.key);
}

/** An object naming its kind; the two known kinds name what they show. */
function isStoredSource(value: unknown): boolean {
  if (!isStoredObject(value) || !isFilled(value.kind)) return false;
  if (value.kind === "folder") {
    return UUID.safeParse(value.folderId).success && isFilled(value.scope);
  }
  if (value.kind === "smart-folder") {
    return UUID.safeParse(value.queryId).success;
  }
  return true;
}

// `z.custom` and `z.looseObject` hand unknown content through unchanged.
const StoredOrganizerAxisSchema = z.custom<OrganizerAxis>(isStoredAxis);

const StoredOrganizerArrangementSchema: z.ZodType<OrganizerArrangement> =
  z.looseObject({
    id: UUID,
    name: z.string().min(1).max(100),
    source: z.custom<OrganizerSource>(isStoredSource),
    rows: StoredOrganizerAxisSchema,
    columns: StoredOrganizerAxisSchema,
  });

export const OrganizerArrangementListSchema = z
  .array(StoredOrganizerArrangementSchema)
  .max(50);

/**
 * Ordered list of resource-subtype labels (Feature 72, FR-2). Entries are
 * trimmed (the writer's case is kept) and order is preserved. A blank entry,
 * or two entries equal under `normalizeSubtypeLabel`, fails validation with a
 * `ZodError` so the features route maps it to HTTP 400.
 */
export const SubtypeListSchema = z
  .array(z.string().trim())
  .superRefine((labels, ctx) => {
    const seen = new Set<string>();
    labels.forEach((label, index) => {
      const key = normalizeSubtypeLabel(label);
      if (key === "") {
        ctx.addIssue({
          code: "custom",
          path: [index],
          message: "Subtype label must not be blank",
        });
        return;
      }
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: [index],
          message: "Duplicate subtype label",
        });
      }
      seen.add(key);
    });
  });

/**
 * Saved compile or export defaults (Feature 101, FR-1): exactly
 * `{ excludedResourceIds }`. Strict so a stray field (headers, format, name,
 * which stay per-run) is rejected rather than stored.
 */
export const SavedDefaultsSchema = z.strictObject({
  excludedResourceIds: z.array(z.string()),
});

/**
 * Project-level configuration schema persisted in `project.json`.
 */
export const ProjectConfigSchema = z.object({
  maxRevisions: z.number().int().nonnegative().optional(),
  wordCountGoal: z.number().int().nonnegative().optional(),
  dailyWordGoal: z.number().int().nonnegative().optional(),
  /**
   * Optional query AST limiting which text documents count toward the goals
   * (Feature 98). Kept as a loose value on purpose: a stored value that fails
   * the AST schema must still load so the goal can be reported unavailable
   * (FR-6). It is validated with `goal-filter-validation` where it is used.
   */
  goalFilter: z.unknown().optional(),
  statuses: z.array(z.string()).optional(),
  relationshipTypes: z.array(z.string()).optional(),
  /** Ordered resource-subtype labels (Feature 72, FR-1); absent means none. */
  subtypes: SubtypeListSchema.optional(),
  entityGraphConnectionTypes: z.array(z.string()).optional(),
  entityGraphFocalHopRadius: z.number().int().nonnegative().optional(),
  /**
   * Per-project custom noise-word list (FR-3, entity-mention-noise-flagging),
   * additive to the bundled noise-word list. Mirrors `statuses`'s shape:
   * a writer add/remove string list with no structural validation beyond
   * non-empty, trimmed entries.
   */
  customNoiseWords: z.array(z.string().trim().min(1)).optional(),
  /**
   * Per-project spelling word list, "Add to project dictionary" (spell-checker
   * FR-11). Absent reads as `[]`. Word validation and the size bounds live in
   * `project-spelling-core.ts`, not in this schema.
   */
  spellingProjectWords: z.array(z.string().trim().min(1)).optional(),
  /** Per-project spelling ignore list, "Ignore" (spell-checker FR-11). Absent reads as `[]`. */
  spellingIgnoredWords: z.array(z.string().trim().min(1)).optional(),
  /**
   * Per-project exclusion list of specific words from the cross-project
   * global noise-word list (FR-6, entity-mention-noise-flagging). Recording
   * a word here means this project does not flag it even though the global
   * list does — distinct from simply never adding it to `customNoiseWords`,
   * since the global list applies by default to every project that hasn't
   * excluded a given word.
   */
  excludedGlobalNoiseWords: z.array(z.string().trim().min(1)).optional(),
  /**
   * How long, in seconds, a navigated-to entity mention stays highlighted
   * in the editor (entity-mention-navigation, FR-10). An integer bounded
   * 1-10 inclusive, with no default persisted when unset — this is the
   * first field on `ProjectConfigSchema` bounded by both a minimum and a
   * maximum; every prior numeric setting (`wordCountGoal`, `dailyWordGoal`)
   * is floor-only.
   */
  mentionHighlightDurationSeconds: z.number().int().min(1).max(10).optional(),
  compileDefaults: SavedDefaultsSchema.optional(),
  exportDefaults: SavedDefaultsSchema.optional(),
  autoPrune: z.boolean().optional(),
  tags: z
    .array(
      z.object({ id: UUID, name: z.string(), color: z.string().optional() }),
    )
    .optional(),
  tagAssignments: z.record(z.string(), z.array(UUID)).optional(),
  editorConfig: StoredEditorConfigSchema.optional(),
  defaultRevisionName: z.string().optional(),
  metadataSchema: MetadataSchemaSchema.optional(),
  metadataRevision: z.number().int().nonnegative().optional(),
  /**
   * Set once the "Story Date" default labels have been handled for a stored
   * metadata schema (flexible-dates SR-24), so a later rename is kept.
   */
  eventDateLabelsRenamed: z.boolean().optional(),
  features: ProjectFeatureFlagsSchema.optional(),
  /**
   * Per-project module on/off flags keyed by module id (sources-module-seam,
   * FR-5). A record, not a fixed object, so an id this build does not know is
   * kept on write. Absent entry and absent record both parse.
   */
  modules: z.record(z.string(), z.boolean()).optional(),
  organizerCardBody: OrganizerCardBodyConfigSchema.optional(),
  /** Saved Organizer grid arrangements (Feature 109, FR-14, OQ-2); at most 50. */
  organizerArrangements: OrganizerArrangementListSchema.optional(),
  /** Inbox folder id (Feature 106, FR-3); a UUID, absent until first capture. */
  inboxFolderId: UUID.optional(),
});

/**
 * Full project document schema for `project.json`.
 */
export const ProjectSchema = z.object({
  id: UUID,
  slug: z.string().optional(),
  name: z.string(),
  createdAt: IsoDateString,
  updatedAt: IsoDateString.optional(),
  projectType: z.string().optional(),
  rootPath: z.string().optional(),
  config: ProjectConfigSchema.optional(),
  metadata: z.record(z.string(), MetadataValue).optional(),
});

/**
 * Metadata source configuration shape shared by `FolderSchema`,
 * `ProjectTypeFolderSchema`, and `ProjectTypeDefaultFolderSchema`.
 *
 * Not exported — the three schemas that use it are the public API.
 */
const MetadataSourceSchema = z.object({
  isMetadataSource: z.boolean(),
  metadataInputType: z.enum(["text", "multiselect", "autocomplete"]).optional(),
});

/**
 * Folder schema used for logical project hierarchy.
 */
export const FolderSchema = z.object({
  id: UUID,
  slug: z.string(),
  name: z.string(),
  type: z.literal("folder"),
  parentId: UUID.nullable().optional(),
  orderIndex: z.number().default(0),
  createdAt: IsoDateString,
  updatedAt: IsoDateString.optional(),
  special: z.boolean().optional(),
  metadataSource: MetadataSourceSchema.optional(),
});

/**
 * Allowed runtime resource categories.
 */
export const ResourceTypeSchema = z.enum(["text", "image", "audio", "source"]);

/**
 * A mark applied to a TipTap text node (`bold`, `italic`, `link`, ...).
 *
 * Declared so {@link TipTapNodeSchema} can carry `marks` rather than strip
 * them — see that schema's note on why omitting a field is lossy here.
 */
export const TipTapMarkSchema: z.ZodTypeAny = z.object({
  type: z.string(),
  attrs: z.record(z.string(), MetadataValue).optional(),
});

/**
 * Recursive TipTap node schema representing a subset of editor AST nodes.
 *
 * `text` and `marks` are declared even though nothing validates on them,
 * because Zod **strips** undeclared keys rather than rejecting them: while
 * they were absent, parsing a text node silently discarded its prose and its
 * formatting — `{ type: "text", text: "..." }` parsed to `{ type: "text" }`,
 * which ProseMirror then rejects as `Invalid text node in JSON`. Any caller
 * that used the parsed result instead of the input would have persisted the
 * stripped document. Keep every field a TipTap node can carry declared here.
 */
export const TipTapNodeSchema: z.ZodTypeAny = z.lazy(() =>
  z.object({
    type: z.string(),
    attrs: z.record(z.string(), MetadataValue).optional(),
    content: z.array(TipTapNodeSchema).optional(),
    text: z.string().optional(),
    marks: z.array(TipTapMarkSchema).optional(),
  }),
);

/**
 * TipTap document root schema (`type: "doc"`).
 */
export const TipTapDocumentSchema: z.ZodTypeAny = z.object({
  type: z.literal("doc"),
  content: z.array(TipTapNodeSchema),
});

/**
 * Entity-layer sidecar fields (`entityKind` / `aliases`).
 *
 * - `entityKind` marks a resource as an entity. It is intentionally an open,
 *   user-definable string rather than an enum — this is a closed design
 *   decision from the entity-layer spec gate (FR-1/FR-2). Values like
 *   `"faction"` or `"mechanic"` must validate identically to `"character"` /
 *   `"place"` / `"object"`. Absent means the resource is not an entity.
 * - `aliases`, when present, is an ordered (insertion order preserved) array
 *   of non-empty strings. Length or common-word screening is intentionally
 *   out of scope here — that belongs to a later, non-blocking warning
 *   system.
 * - `dismissedNoiseTerms` (entity-mention-noise-flagging FR-8/FR-9/FR-13)
 *   records, per this one entity, which exact terms (its `name` or one of
 *   its `aliases`) a writer has dismissed the noise observation for.
 *   Entries are normalized/case-folded the same way `checkNoiseFlag`
 *   (`entity-noise-check.ts`) normalizes a term for comparison, scoped to
 *   this entity's own sidecar
 *   only — the same literal term dismissed here still surfaces its
 *   observation on a different entity that also uses it (FR-13).
 */
export const EntitySidecarFieldsSchema = z.object({
  entityKind: z.string().min(1).optional(),
  aliases: z.array(z.string().min(1)).optional(),
  dismissedNoiseTerms: z.array(z.string().min(1)).optional(),
});

/** Longest `capturedLink` accepted, in characters (Feature 106, FR-22). */
export const CAPTURED_LINK_MAX_LENGTH = 2048;

/**
 * Shared base schema for resource records regardless of subtype.
 */
export const ResourceBaseSchema = z
  .object({
    id: UUID,
    slug: z.string(),
    name: z.string(),
    type: ResourceTypeSchema,
    folderId: UUID.nullable().optional(),
    sizeBytes: z.number().int().nonnegative().optional(),
    notes: z.string().optional(),
    orderIndex: z.number().default(0),
    statuses: z.array(z.string()).optional(),
    /** At most one subtype label (Feature 72, FR-5); independent of entity fields. */
    resourceSubtype: z.string().trim().min(1).optional(),
    /**
     * The merged mark (Feature 121, FR-5), server-written only. Declared so a
     * response parse keeps it for the readers that decide on it (tree label,
     * eligibility, rules); its shape is checked where it is read
     * (`merge-mark-core.ts`), and left `unknown` here so a malformed stored
     * value cannot make a whole project list fail to load.
     */
    mergedMark: z.unknown().optional(),
    userMetadata: z.record(z.string(), MetadataValue).optional(),
    /** Capture time and link (Feature 106, FR-22); server-written only. */
    capturedAt: IsoDateString.optional(),
    capturedLink: z.string().max(CAPTURED_LINK_MAX_LENGTH).optional(),
    createdAt: IsoDateString,
    updatedAt: IsoDateString.optional(),
  })
  .extend(EntitySidecarFieldsSchema.shape);

/** A locator's optional type (Feature 103, FR-21). */
const AnnotationLocatorSchema = z.object({
  type: z.enum(["page", "timestamp", "paragraph", "line"]).optional(),
  value: z.string(),
});

/**
 * An annotation's optional `target` (Feature 103, FR-24). Limits and the
 * unknown-key refusal are enforced by `annotation-validation.ts` at the
 * write boundary, not here.
 */
export const AnnotationTargetSchema = z.object({
  sourceId: UUID,
  attachmentId: UUID.optional(),
  excerptId: UUID.optional(),
  locator: AnnotationLocatorSchema.optional(),
  sourceName: z.string().optional(),
});

/**
 * An annotation's optional `claim` marker (Feature 108, FR-7, FR-10). The
 * status is any string here so a stored sidecar is never made unreadable by a
 * value from a newer build; the status list is enforced at the write boundary.
 */
const ClaimMarkerSchema = z.object({
  status: z.string(),
  statusChangedAt: IsoDateString,
});

/**
 * One annotation in a text resource's sidecar (Feature 101, FR-10). The
 * passage is the `annotation` mark with the same id; an optional `target`
 * ties it to a Source (Feature 103, FR-24). Length limits and the per-resource count are enforced by
 * `annotation-validation.ts` at the write boundary, not here, so a stored
 * sidecar is never made unreadable by a limit.
 */
export const AnnotationSchema = z.object({
  id: UUID,
  body: z.string(),
  quote: z.string(),
  target: AnnotationTargetSchema.optional(),
  claim: ClaimMarkerSchema.optional(),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
});

/**
 * One attachment in a Source's sidecar `attachments` array (Feature 102,
 * FR-22; shape recorded in `experiments.md`, Part 2 FR-18 survey). Array
 * order is display order. Strict: an undeclared key is rejected. The
 * per-Source count (500) and the stored-name checks are enforced by the
 * attachment core at the write boundary, not here.
 */
export const AttachmentEntrySchema = z.strictObject({
  id: UUID,
  /** Bare stored file name inside the Source's `resources/<id>/` directory. */
  fileName: z.string().min(1),
  /** Display only; never used as a path. */
  originalName: z.string(),
  /** Set from the magic-byte check, not from the client. */
  mime: z.string().min(1),
  size: z.number().int().nonnegative(),
  addedAt: IsoDateString,
});

/** The ordered attachment list held under a Source sidecar's `attachments` key. */
export const AttachmentListSchema = z.array(AttachmentEntrySchema);

/**
 * Shape of a folder sidecar, `meta/folder-<id>.meta.json` (Feature 102,
 * FR-3, FR-4). Notes live only at `userMetadata.notes` (plain text); field
 * values are the other `userMetadata` keys; the subtype is the top-level
 * `resourceSubtype`, as in resource sidecars. Strict and body-less: a
 * `plainText`, `tiptap` or top-level `notes` key is rejected. The
 * client-writable allowlist belongs to the folder core, not this schema.
 */
export const FolderSidecarSchema = z
  .strictObject({
    userMetadata: z.record(z.string(), MetadataValue).optional(),
    resourceSubtype: z.string().trim().min(1).optional(),
  })
  .refine(
    (value) =>
      value.userMetadata === undefined ||
      !("notes" in value.userMetadata) ||
      typeof value.userMetadata.notes === "string",
    { message: "userMetadata.notes must be a string", path: ["userMetadata"] },
  );

/**
 * Text resource schema extending base fields with editor/text metrics.
 */
export const TextResourceSchema = ResourceBaseSchema.extend({
  type: z.literal("text"),
  plainText: z.string().optional(),
  tiptap: TipTapDocumentSchema.optional(),
  wordCount: z.number().int().nonnegative().optional(),
  charCount: z.number().int().nonnegative().optional(),
  paragraphCount: z.number().int().nonnegative().optional(),
  wordCountGoal: z.number().int().nonnegative().optional(),
  annotations: z.array(AnnotationSchema).optional(),
});

/**
 * Image resource schema extending base fields with dimensions and EXIF data.
 */
export const ImageResourceSchema = ResourceBaseSchema.extend({
  type: z.literal("image"),
  file: z.string().optional(),
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
  exif: z.record(z.string(), MetadataValue).optional(),
});

/**
 * Audio resource schema extending base fields with duration/format metadata.
 */
export const AudioResourceSchema = ResourceBaseSchema.extend({
  type: z.literal("audio"),
  file: z.string().optional(),
  durationSeconds: z.number().nonnegative().optional(),
  format: z.string().optional(),
});

/**
 * Source resource schema (Feature 102, FR-22): a text-like resource whose body
 * is stored as a text resource's is, plus an ordered `attachments` list in its
 * sidecar. Absent `attachments` means none.
 */
export const SourceResourceSchema = ResourceBaseSchema.extend({
  type: z.literal("source"),
  plainText: z.string().optional(),
  tiptap: TipTapDocumentSchema.optional(),
  wordCount: z.number().int().nonnegative().optional(),
  charCount: z.number().int().nonnegative().optional(),
  paragraphCount: z.number().int().nonnegative().optional(),
  wordCountGoal: z.number().int().nonnegative().optional(),
  annotations: z.array(AnnotationSchema).optional(),
  attachments: AttachmentListSchema.optional(),
});

/**
 * Union schema for any supported resource subtype.
 */
export const AnyResourceSchema = z.union([
  TextResourceSchema,
  ImageResourceSchema,
  AudioResourceSchema,
  SourceResourceSchema,
]);

/**
 * Revision metadata schema persisted under each revision folder.
 */
export const RevisionSchema = z.object({
  id: UUID,
  resourceId: UUID,
  versionNumber: z.number().int().nonnegative(),
  createdAt: IsoDateString,
  savedAt: IsoDateString.optional(),
  author: z.string().optional(),
  filePath: z.string(),
  isCanonical: z.boolean(),
});

/**
 * Resource template schema used for generated/default resources.
 */
export const ResourceTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: ResourceTypeSchema,
  folderId: UUID.nullable().optional(),
  userMetadata: z.record(z.string(), MetadataValue).optional(),
  plainText: z.string().optional(),
  resourceSubtype: z.string().trim().min(1).optional(),
});

/**
 * Single entry in a trash ref record (FR-8), capturing one nullified
 * `resource-ref` field value cleared by `nullifyResourceRefs` at soft-delete
 * time.
 *
 * `arrayIndex` is present only when the cleared field was a multi-valued
 * (array) `resource-ref` field; it is omitted entirely (not `undefined`) for
 * a scalar field, matching how the value is captured on disk.
 */
export const TrashRefRecordEntrySchema = z.object({
  referencingResourceId: UUID,
  fieldKey: z.string(),
  arrayIndex: z.number().int().nonnegative().optional(),
  priorValue: ResourceRefValueSchema,
});

/**
 * Trash ref record schema persisted at
 * `.trash/meta/refs-<resourceId>.json` (FR-8, resolved OQ-5): every
 * referencing sidecar field `nullifyResourceRefs` cleared for a deleted
 * resource, so a later restore (FR-9) can re-link fields still in their
 * cleared state.
 */
export const TrashRefRecordSchema = z.object({
  resourceId: UUID,
  entries: z.array(TrashRefRecordEntrySchema),
});

/**
 * Inferred TypeScript shape of a single trash ref record entry.
 */
export type TrashRefRecordEntry = z.infer<typeof TrashRefRecordEntrySchema>;

/**
 * Inferred TypeScript shape of a trash ref record.
 */
export type TrashRefRecord = z.infer<typeof TrashRefRecordSchema>;

/**
 * Single descendant entry in a trash folder manifest (FR-20, resolved
 * OQ-6): one folder or resource that lived beneath the trashed folder at
 * delete time, capturing the `parentId`/`orderIndex` pair restore needs to
 * rebuild the tree.
 */
export const TrashFolderManifestEntrySchema = z.object({
  id: UUID,
  kind: z.enum(["resource", "folder"]),
  parentId: UUID.nullable(),
  orderIndex: z.number(),
});

/**
 * Trash folder manifest schema persisted at
 * `.trash/meta/folder-<folderId>.json` (FR-20, resolved OQ-6): the trashed
 * folder's own descriptor plus every descendant folder and resource id
 * together with its `parentId` and order index at delete time, so restore
 * can rebuild the tree.
 */
export const TrashFolderManifestSchema = z.object({
  folder: FolderSchema,
  descendants: z.array(TrashFolderManifestEntrySchema),
});

/**
 * Inferred TypeScript shape of a single trash folder manifest entry.
 */
export type TrashFolderManifestEntry = z.infer<
  typeof TrashFolderManifestEntrySchema
>;

/**
 * Inferred TypeScript shape of a trash folder manifest.
 */
export type TrashFolderManifest = z.infer<typeof TrashFolderManifestSchema>;

/**
 * Kinds of item the project Trash holds. `attachment` (Feature 102, FR-26)
 * is a removed or replaced Source attachment, listed as "Attachment of
 * <Source name>".
 */
export const TrashItemKindSchema = z.enum(["resource", "folder", "attachment"]);

/**
 * Trash record of one removed or replaced Source attachment (Feature 102,
 * FR-26): the owning Source id, the list entry it had, and the stored file
 * name under `.trash/`.
 */
export const TrashAttachmentRecordSchema = z.object({
  kind: z.literal("attachment"),
  sourceId: UUID,
  entry: AttachmentEntrySchema,
  storedName: z.string().min(1),
});

/** Inferred shape of one attachment list entry. */
export type AttachmentEntry = z.infer<typeof AttachmentEntrySchema>;

/** Inferred shape of an attachment Trash record. */
export type TrashAttachmentRecord = z.infer<typeof TrashAttachmentRecordSchema>;

/**
 * Convenience object bundling core model schemas.
 *
 * Prefer named imports for tree-shaking in runtime bundles.
 */
export const Schemas = {
  UUID,
  MetadataValue,
  ResourceRefValueSchema,
  MetadataFieldTypeSchema,
  MetadataFieldSchema,
  MetadataGroupSchema,
  MetadataSchemaSchema,
  ProjectConfigSchema,
  ProjectSchema,
  FolderSchema,
  ResourceBaseSchema,
  EntitySidecarFieldsSchema,
  TextResourceSchema,
  ImageResourceSchema,
  AudioResourceSchema,
  AnyResourceSchema,
  RevisionSchema,
  ResourceTemplateSchema,
  TipTapDocumentSchema,
  TipTapNodeSchema,
  QueryASTSchema,
  TrashRefRecordEntrySchema,
  TrashRefRecordSchema,
  TrashFolderManifestEntrySchema,
  TrashFolderManifestSchema,
};

/**
 * Project-type default resource schema used inside project-type specs.
 */
export const ProjectTypeResourceSchema = z.object({
  folder: z.string().optional(),
  name: z.string().trim().min(1, "Starter document name must not be blank."),
  type: ResourceTypeSchema,
  template: z.string().optional(),
  userMetadata: z.record(z.string(), MetadataValue).optional(),
});

/**
 * Project-type folder schema defining folder seed structure.
 */
export const ProjectTypeFolderSchema = z.object({
  name: z.string().trim().min(1, "Folder name must not be blank."),
  special: z.boolean().optional(),
  metadataSource: MetadataSourceSchema.optional(),
  defaultResources: z.array(ProjectTypeResourceSchema).optional(),
});

/**
 * Project-type default subfolder declaration.
 * Each entry declares one subfolder under a named parent folder.
 */
export const ProjectTypeDefaultFolderSchema = z.object({
  folder: z.string().trim().min(1, "Parent folder must not be blank."),
  name: z.string().trim().min(1, "Subfolder name must not be blank."),
  special: z.boolean().optional(),
  metadataSource: MetadataSourceSchema.optional(),
});

export type ProjectTypeDefaultFolder = z.infer<
  typeof ProjectTypeDefaultFolderSchema
>;

/**
 * Feature 90, FR-28: a trimmed list of labels that refuses blank entries and
 * entries equal under `normalizeSubtypeLabel`, reporting the second of a pair
 * at its index. An empty list is valid.
 */
function labelListSchema(blankMessage: string, duplicateMessage: string) {
  return z.array(z.string().trim()).superRefine((labels, ctx) => {
    const seen = new Set<string>();
    labels.forEach((label, index) => {
      const key = normalizeSubtypeLabel(label);
      if (key === "") {
        ctx.addIssue({ code: "custom", path: [index], message: blankMessage });
        return;
      }
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: [index],
          message: duplicateMessage,
        });
      }
      seen.add(key);
    });
  });
}

/**
 * Feature 99, FR-11: the project status list. Each entry is trimmed, not
 * blank, and unique under `normalizeSubtypeLabel`; an empty list is valid.
 * Used by the features write (`updateFeatureConfig`) and the project-type
 * `statuses` field, so the rules live in one place.
 */
export const StatusListSchema = labelListSchema(
  "Status label must not be blank.",
  "Duplicate status label.",
);

/**
 * Feature 90, FR-28 (c): adds an issue at `path(index)` for each entry whose
 * `slugify` value equals that of an earlier entry in the same group, naming
 * both. Blank names are skipped (the field schema already refuses them).
 */
function addSlugClashIssues(
  ctx: z.RefinementCtx,
  entries: ReadonlyArray<{ group: string; name: string; path: PropertyKey[] }>,
  label: string,
): void {
  const firstByKey = new Map<string, string>();
  for (const entry of entries) {
    if (entry.name === "") continue;
    const key = `${entry.group}\u0000${slugify(entry.name)}`;
    const first = firstByKey.get(key);
    if (first === undefined) {
      firstByKey.set(key, entry.name);
      continue;
    }
    ctx.addIssue({
      code: "custom",
      path: entry.path,
      message: `${label} \u201c${entry.name}\u201d is too similar to \u201c${first}\u201d.`,
    });
  }
}

/** Longest project-type id a save accepts (it becomes `<id>.json` on disk). */
export const MAX_PROJECT_TYPE_ID_LENGTH = 64;

const WORD_COUNT_GOAL_MESSAGE =
  "Word count goal must be a whole number of 0 or more.";

/** Form section titles for each top-level project-type key, for fallback messages. */
const PROJECT_TYPE_SECTION_LABELS: Record<string, string> = {
  id: "ID",
  name: "Name",
  description: "Description",
  folders: "Folders",
  defaultFolders: "Default Folders",
  defaultResources: "Default Resources",
  editorConfig: "Editor settings",
  statuses: "Statuses",
  relationshipTypes: "Relationship types",
  subtypes: "Subtypes",
  wordCountGoal: "Word Count Goal",
  modules: "Modules",
  arrangements: "Arrangements",
};

/** Refusal text for a malformed `modules` declaration; names no client input. */
const PROJECT_TYPE_MODULES_MESSAGE =
  "Modules must list each module as on (true) or off (false).";

/** Refusal text for a malformed `arrangements` list; names no client input. */
const PROJECT_TYPE_ARRANGEMENTS_MESSAGE =
  "Arrangements must each have a name, a folder source, rows (none or a field) and columns (order or a field), with no repeated names.";

/**
 * Axis spelled as `OrganizerAxis`, with its own refusal text so a
 * nested unknown key is never echoed. Rows offer `none` or a field, Columns
 * offer `order` or a field (the arrangements core's rule), so a seed that the
 * core would skip at creation is refused when the type is validated.
 */
function seedAxisSchema(position: "rows" | "columns") {
  const objects = z.union([
    z.strictObject(
      { kind: z.literal("status") },
      { error: PROJECT_TYPE_ARRANGEMENTS_MESSAGE },
    ),
    z.strictObject(
      { kind: z.literal("subtype") },
      { error: PROJECT_TYPE_ARRANGEMENTS_MESSAGE },
    ),
    z.strictObject(
      { kind: z.literal("field"), key: z.string().trim().min(1).max(200) },
      { error: PROJECT_TYPE_ARRANGEMENTS_MESSAGE },
    ),
  ]);
  return z.union([z.literal(position === "rows" ? "none" : "order"), objects], {
    error: PROJECT_TYPE_ARRANGEMENTS_MESSAGE,
  });
}

/**
 * One arrangement a project type seeds (Feature 109, FR-17). The folder has no
 * id yet, so it is named by `folderName` (a name or its slug, resolved by
 * `slugify` when the project is created). Same shape as the module registry's
 * `ModuleArrangementSeed`. Folder sources only; no smart-folder source and no
 * id (the project assigns one when it copies the seed).
 */
const ProjectTypeArrangementSchema = z.strictObject(
  {
    name: z.string().trim().min(1).max(100),
    source: z.strictObject({
      kind: z.literal("folder"),
      folderName: z.string().trim().min(1).max(200),
      scope: z.enum(["children", "descendants"]),
    }),
    rows: seedAxisSchema("rows"),
    columns: seedAxisSchema("columns"),
  },
  { error: PROJECT_TYPE_ARRANGEMENTS_MESSAGE },
);

const ProjectTypeArrangementListSchema = z
  .array(ProjectTypeArrangementSchema, {
    error: PROJECT_TYPE_ARRANGEMENTS_MESSAGE,
  })
  .max(50, PROJECT_TYPE_ARRANGEMENTS_MESSAGE)
  .refine(
    (list) =>
      new Set(list.map((a) => a.name.toLowerCase())).size === list.length,
    PROJECT_TYPE_ARRANGEMENTS_MESSAGE,
  );

/**
 * Per-parse fallback for refusals the schema gives no message of its own
 * (values the manager's form cannot produce, as in a hand-edited file), so a
 * writer never sees a default validator message. Schema messages take
 * precedence over this.
 */
function readableProjectTypeIssue(issue: {
  code?: string;
  path?: PropertyKey[];
  keys?: string[];
}): string {
  if (issue.code === "unrecognized_keys" && issue.keys?.length) {
    return `This project type has a setting GetWrite does not recognise: ${issue.keys.join(", ")}.`;
  }
  const top = issue.path?.[0];
  const section =
    typeof top === "string" ? PROJECT_TYPE_SECTION_LABELS[top] : undefined;
  return section
    ? `A value under ${section} is not valid.`
    : "This project type is not valid.";
}

/**
 * Project-type specification schema.
 *
 * Constraints:
 * - `id` must be lowercase slug-like text (`[a-z0-9-_]+`).
 * - At least one folder is required.
 * - Type, folder, subfolder and starter document names are trimmed and not
 *   blank; statuses and relationship types are trimmed, not blank and unique
 *   (Feature 90, FR-28); sibling folders and sibling subfolders must differ
 *   under `slugify`. Starter documents with equal slugs are allowed.
 *
 * Authors may use any folder layout; no folder name carries application
 * semantics. The deprecated `special` folder flag is still accepted (and
 * ignored) for backward compatibility with project types created before the
 * Workspace requirement was removed.
 */
export const ProjectTypeSchema = z
  .object({
    id: z
      .string()
      .min(1, "ID must not be blank.")
      .max(
        MAX_PROJECT_TYPE_ID_LENGTH,
        `ID must be ${MAX_PROJECT_TYPE_ID_LENGTH} characters or fewer.`,
      )
      .regex(
        /^[a-z0-9-_]*$/,
        "ID can use only lowercase letters, numbers, hyphens (-) and underscores (_).",
      ),
    name: z.string().trim().min(1, "Name must not be blank."),
    description: z.string().optional(),
    folders: z
      .array(ProjectTypeFolderSchema)
      .min(
        1,
        "Add at least one folder. A new project needs a folder to hold its documents.",
      ),
    defaultResources: z.array(ProjectTypeResourceSchema).optional(),
    defaultFolders: z.array(ProjectTypeDefaultFolderSchema).optional(),
    editorConfig: EditorConfigSchema.optional(),
    statuses: StatusListSchema.optional(),
    relationshipTypes: labelListSchema(
      "Relationship type must not be blank.",
      "Duplicate relationship type.",
    ).optional(),
    /** Seeds the new project's subtype list (Feature 72, FR-26). */
    subtypes: SubtypeListSchema.optional(),
    wordCountGoal: z
      .number()
      .int(WORD_COUNT_GOAL_MESSAGE)
      .nonnegative(WORD_COUNT_GOAL_MESSAGE)
      .optional(),
    /**
     * Module declaration (Feature 108, FR-4): module id to on/off for a new
     * project, the shape of `config.modules`. An id this build does not know
     * is kept as given. Absent means the type declares nothing.
     */
    modules: z
      .record(z.string(), z.boolean({ error: PROJECT_TYPE_MODULES_MESSAGE }), {
        error: PROJECT_TYPE_MODULES_MESSAGE,
      })
      .optional(),
    /**
     * Arrangements seeded into a new project (Feature 109, FR-17): folder
     * sources named by name or slug; copied once at creation by a later task.
     */
    arrangements: ProjectTypeArrangementListSchema.optional(),
  })
  .strict()
  .superRefine((spec, ctx) => {
    addSlugClashIssues(
      ctx,
      spec.folders.map((f, i) => ({
        group: "",
        name: f.name,
        path: ["folders", i, "name"],
      })),
      "Folder name",
    );
    addSlugClashIssues(
      ctx,
      (spec.defaultFolders ?? []).map((f, i) => ({
        group: slugify(f.folder),
        name: f.name,
        path: ["defaultFolders", i, "name"],
      })),
      "Subfolder name",
    );
  });

/**
 * Inferred TypeScript shape of a valid project-type spec.
 */
export type ProjectTypeSpec = z.infer<typeof ProjectTypeSchema>;

/**
 * Validates an in-memory unknown value as a project-type specification.
 *
 * @param spec - Unknown value to validate.
 * @returns Success object with parsed value, or failure object with formatted
 *   Zod errors.
 *
 * @example
 * const result = validateProjectType(input);
 * if (result.success) {
 *   console.log(result.value.id);
 * }
 */
export function validateProjectType(spec: unknown) {
  const result = ProjectTypeSchema.safeParse(spec, {
    error: readableProjectTypeIssue,
  });
  if (result.success) return { success: true as const, value: result.data };
  return {
    success: false as const,
    errors: result.error.format(),
    issues: result.error.issues.map(
      (issue): ProjectTypeIssue => ({
        path: issue.path.filter(
          (segment): segment is string | number => typeof segment !== "symbol",
        ),
        message: issue.message,
      }),
    ),
  };
}

/** One schema refusal with the path of the offending entry (Feature 90, FR-28 d). */
export interface ProjectTypeIssue {
  path: Array<string | number>;
  message: string;
}

/**
 * Keys each issue that has a path by that path joined with "." (for example
 * `statuses.1` or `folders.0.name`). Two issues at one path share the key,
 * their messages joined with a space.
 */
export function projectTypeFieldErrors(
  issues: ReadonlyArray<ProjectTypeIssue>,
): Record<string, string> {
  const keyed: Record<string, string> = {};
  for (const issue of issues) {
    if (issue.path.length === 0) continue;
    const key = issue.path.join(".");
    keyed[key] =
      key in keyed ? `${keyed[key]} ${issue.message}` : issue.message;
  }
  return keyed;
}

/**
 * Reads and validates a project-type JSON file from disk.
 *
 * @param filePath - Absolute path to a JSON file.
 * @returns Validation result from {@link validateProjectType}, or an explicit
 *   invalid-JSON failure payload.
 * @throws {Error} If the file cannot be read.
 *
 * @example
 * const result = await validateProjectTypeFile("/tmp/novel.project-type.json");
 */
export async function validateProjectTypeFile(filePath: string) {
  const { default: fs } = await import("node:fs/promises");
  const raw = await fs.readFile(filePath, "utf8");
  try {
    return validateProjectType(JSON.parse(raw));
  } catch (err) {
    return {
      success: false,
      errors: [`Invalid JSON: ${(err as Error).message}`],
    };
  }
}

/**
 * Generic helper type for inferring static TypeScript types from Zod schemas.
 *
 * @example
 * type Project = Infer<typeof ProjectSchema>;
 */
export type Infer<T extends z.ZodTypeAny> = z.infer<T>;

/**
 * Strict ISO 8601 instant (Feature 59). Stricter than `IsoDateString`, which
 * accepts anything `Date.parse` does (e.g. "2026" or "Sep 26 2026").
 */
const StrictIsoTimestamp = z.string().datetime({ offset: true });

/** Origin of a bulk word addition; absent for ordinary save-diff entries. */
const WritingLogSourceSchema = z.enum(["docx", "scrivener", "plaintext"]);

/**
 * One writing-log word entry (Feature 59, FR-1/FR-3). `net` is stored and
 * must equal `added - deleted`.
 */
export const WritingLogWordEntrySchema = z
  .object({
    added: z.number().int().nonnegative(),
    deleted: z.number().int().nonnegative(),
    net: z.number().int(),
    timestamp: StrictIsoTimestamp,
    source: WritingLogSourceSchema.optional(),
    /** Resource the save belonged to (Feature 98, FR-24); never on imports. */
    documentId: UUID.optional(),
  })
  .strict()
  .refine((e) => e.net === e.added - e.deleted, {
    message: "net must equal added minus deleted",
    path: ["net"],
  })
  .refine((e) => e.source === undefined || e.documentId === undefined, {
    message: "an import entry carries no documentId",
    path: ["documentId"],
  });

/** Marker entry recording a save whose diff could not be logged (FR-5). */
export const WritingLogMarkerEntrySchema = z
  .object({
    skipped: z.literal(true),
    timestamp: StrictIsoTimestamp,
    /** Resource whose save was skipped, when known (Feature 98, FR-24). */
    documentId: UUID.optional(),
  })
  .strict();

/** Either writing-log entry variant. */
const WritingLogEntrySchema = z.union([
  WritingLogWordEntrySchema,
  WritingLogMarkerEntrySchema,
]);

/** Contents of `meta/writing-log/YYYY-MM-DD.json`. */
export const WritingLogDayFileSchema = z.object({
  entries: z.array(WritingLogEntrySchema),
});

/** One repeated-word tally entry within a `DiagnosticsRecord` (Feature 62). */
const DiagnosticsRepeatedWordSchema = z
  .object({ word: z.string(), count: z.number().int().nonnegative() })
  .strict();

/**
 * One resource's computed prose diagnostics (Feature 62), keyed by
 * `resourceId` in `DiagnosticsIndexSchema`. `heuristicVersion` identifies
 * which heuristic revision produced the record, so a future heuristic change
 * can distinguish stale records from current ones.
 */
export const DiagnosticsRecordSchema = z
  .object({
    dialogueRatio: z.number().min(0).max(1),
    averageSentenceLength: z.number().nonnegative(),
    topRepeatedWords: z.array(DiagnosticsRepeatedWordSchema),
    heuristicVersion: z.number().int().nonnegative(),
  })
  .strict();

/**
 * Contents of `meta/index/diagnostics.json`, keyed by `resourceId`.
 *
 * Unlike `mention-index.ts`'s `loadMentionIndex` (a plain `JSON.parse` cast
 * with no schema validation), this index's load path validates the parsed
 * file against this schema before returning it — new ground for this
 * codebase's index modules, not an oversight in the earlier one.
 */
export const DiagnosticsIndexSchema = z.record(
  z.string(),
  DiagnosticsRecordSchema,
);

/**
 * Default export for compatibility with modules expecting grouped schema access.
 */
export default Schemas;
