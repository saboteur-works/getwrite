// Type definitions for GetWrite models
// Follow docs/standards/typescript-implementation.md: no `any`, explicit types, and clear documentation.
import type { OrganizerArrangement } from "./organizer-grid-types";

/** UUID v4 represented as a string. Use for stable opaque identities. */
export type UUID = string;

/**
 * A reference to another resource, used as the value shape for `resource-ref`
 * metadata fields. `id` is null when the referenced resource has been deleted
 * but the display name is preserved.
 */
export type ResourceRef = { id: string | null; name: string };

/**
 * MetadataValue: recursive union representing allowed sidecar metadata values.
 * Designed to be JSON-friendly while allowing nested structured metadata.
 * Includes ResourceRef and ResourceRef[] to support resource-ref field types.
 */
export type MetadataValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | number[]
  | boolean[]
  | ResourceRef
  | ResourceRef[]
  | { [key: string]: MetadataValue };

/** Union of heading levels supported in the editor. */
export type EditorHeadings = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
/** Per-heading visual styling overrides applied in the editor. All fields are optional. */
export type EditorHeading = {
  fontSize?: string;
  fontFamily?: string;
  fontWeight?: string;
  letterSpacing?: string;
  color?: string;
};
/** Body text styling configuration for the editor. All fields are optional. */
export type EditorBodyConfig = {
  fontFamily?: string;
  fontSize?: string;
  lineHeight?: string;
  paragraphSpacing?: string;
};

/**
 * Per-project opt-in flags gating the previously-locked built-in metadata
 * features. An absent flag is treated as disabled.
 */
export interface ProjectFeatureFlags {
  /** Activates the story-timeline metadata fields (`storyDate`/`storyDuration`/`storyEndDate`) in the sidebar. */
  timeline?: boolean;
  /**
   * Activates the Timeline view/tab. Independent of {@link ProjectFeatureFlags.timeline}
   * (the date fields the view reads): a project can keep the fields without the
   * view, or vice versa.
   */
  timelineView?: boolean;
  /** Activates the Point of View (`pov`) metadata field. */
  pov?: boolean;
  /** Activates the Synopsis (`synopsis`) metadata field. */
  synopsis?: boolean;
  /** Activates the Notes (`notes`) metadata field. */
  notes?: boolean;
  /** Activates the entity metadata UI (Entity, Entities Mentioned, Entity Mentions sections). */
  entities?: boolean;
  /** Activates view-layer inline entity name/alias highlighting in the editor. */
  entityHighlighting?: boolean;
}

/** Source that drives the body text shown on Organizer cards. */
export type OrganizerCardBodySource = "none" | "text-excerpt" | "field";

/** Per-project configuration for what Organizer cards render as their body. */
export interface OrganizerCardBodyConfig {
  /** Where the card body text comes from. */
  source: OrganizerCardBodySource;
  /** Metadata field key whose value is shown; only meaningful when `source` is `"field"`. */
  fieldKey?: string;
  /** Max characters of the resource's text content to show; only meaningful when `source` is `"text-excerpt"`. */
  excerptLength?: number;
}

/** Saved per-project defaults for compile or export (Feature 101, FR-1): exactly this one field. */
export interface SavedDefaults {
  excludedResourceIds: string[];
}

/**
 * Project-level configuration persisted with the project (project.json).
 * Contains user-editable preferences that affect model behavior.
 */
export interface ProjectConfig {
  /** Maximum revisions to retain per resource. Defaults to 50 when omitted. */
  maxRevisions?: number;
  /** Target word count for the project (e.g. 80000 for a novel). */
  wordCountGoal?: number;
  /** Target net words per day (Feature 59). Unset means no daily goal. */
  dailyWordGoal?: number;
  /**
   * Query AST limiting which text documents count toward the goals (Feature
   * 98). Typed `unknown` because a stored value may fail the AST schema and
   * must still load; validate it before use. Absent means no filter.
   */
  goalFilter?: unknown;
  /** How long (seconds, 1-10) a mention-jump highlight lasts (Entity mention navigation, FR-10). Unset means the 2-second default. */
  mentionHighlightDurationSeconds?: number;
  /** Custom status values available to the project (e.g., ["Draft","Complete"]). */
  statuses?: string[];
  /** Custom relationship-type values available to the project (e.g., ["ally of","rival of"]). */
  relationshipTypes?: string[];
  /** Ordered resource-subtype labels (Feature 72, FR-1). Absent means none. */
  subtypes?: string[];
  /** Per-project custom noise-word list, additive to the bundled noise-word list (FR-3). */
  customNoiseWords?: string[];
  /** Per-project exclusion list of specific global noise-word-list words (FR-6). */
  excludedGlobalNoiseWords?: string[];
  /** Per-project spelling word list, "Add to project dictionary" (spell-checker FR-11). Absent reads as `[]`. */
  spellingProjectWords?: string[];
  /** Per-project spelling ignore list, "Ignore" (spell-checker FR-11). Absent reads as `[]`. */
  spellingIgnoredWords?: string[];
  /**
   * Saved compile defaults (Feature 101, FR-1): resources left out of a
   * compile by default. Headers, format and name stay per-run. Absent means
   * no saved defaults.
   */
  compileDefaults?: SavedDefaults;
  /** Saved export defaults (Feature 101, FR-1); same shape and meaning as `compileDefaults`. */
  exportDefaults?: SavedDefaults;
  /**
   * When true, automatically prune oldest non-canonical revisions when limit is exceeded.
   * When false, the UI should prompt the user (interactive) or abort in headless contexts.
   */
  autoPrune?: boolean;
  /** Optional list of project-scoped tags. */
  tags?: Tag[];
  /** Optional map of resourceId -> tagId[] assignments persisted in project config. */
  tagAssignments?: Record<string, string[]>;
  /** Editor configuration for the project. */
  editorConfig: {
    headings?: { [index in EditorHeadings]?: EditorHeading };
    body?: EditorBodyConfig;
  };
  /** Default name applied to the initial canonical revision when a new text resource is created. */
  defaultRevisionName?: string;
  /** User-defined (and built-in locked) metadata field schema for the project. */
  metadataSchema?: MetadataSchema;
  /** Monotonically-increasing counter bumped on every sidecar or schema write. Used as a cache-invalidation key by the query evaluator. */
  metadataRevision?: number;
  /** Set once the "Story Date" default labels were handled for the stored schema, so a later rename is kept. */
  eventDateLabelsRenamed?: boolean;
  /** Per-project opt-in flags gating the previously-locked built-in metadata features. Absent flag = disabled. */
  features?: ProjectFeatureFlags;
  /** Per-project module enabled flags keyed by module id. Unknown ids are kept; an absent entry is resolved by the module registry, not here. */
  modules?: Record<string, boolean>;
  /** Configures what Organizer cards render as their body text. */
  organizerCardBody?: OrganizerCardBodyConfig;
  /**
   * Saved Organizer grid arrangements (Feature 109, FR-14). Absent means none;
   * a project that never saves one never gains the key.
   */
  organizerArrangements?: OrganizerArrangement[];
  /**
   * Id of the project's Inbox folder (Feature 106, FR-3). The Inbox is
   * identified by this id alone, not by name or the `special` flag. Absent
   * until something is first captured. Written only by the capture core.
   */
  inboxFolderId?: UUID;
}

/** Allowed field types for user-defined metadata fields. */
export type MetadataFieldType =
  | "text"
  | "number"
  | "date"
  | "boolean"
  | "select"
  | "multiselect"
  | "resource-ref"
  | "multi-resource-ref";

/** A single metadata field definition within a schema group. */
export interface MetadataField {
  /** URL-safe slug (`[a-z0-9-]+`), unique within the project schema. */
  key: string;
  /** Display label shown in the sidebar and schema manager. */
  label: string;
  type: MetadataFieldType;
  /** Locked fields cannot be removed or have their key renamed. */
  locked?: boolean;
  /** When true, the field is hidden from the sidebar but remains queryable; sidecar values are preserved. */
  deprecated?: boolean;
  /** Allowed values for `select` / `multiselect` types. */
  options?: string[];
  /** When true, a `resource-ref` field stores an array of refs. */
  multiple?: boolean;
  /** Scopes autocomplete candidates to resources in this folder (by folder id). Only meaningful for `resource-ref` / `multi-resource-ref`. */
  refFolder?: string;
  /** When true and refFolder is set, candidates include descendant folders. Only meaningful for `resource-ref` / `multi-resource-ref`. */
  includeSubfolders?: boolean;
  /** Maximum number of selections; unset means unbounded. Only meaningful for `multi-resource-ref`. */
  maxSelections?: number;
  /** Subtype labels this field is restricted to (Feature 72, FR-13). Absent or empty means unrestricted. */
  appliesTo?: string[];
  /** When true the field is also offered on folders (Feature 102, FR-9). Does not restrict it to folders. */
  appliesToFolders?: boolean;
}

/** A named group of metadata fields, optionally scoped to one folder. */
export interface MetadataGroup {
  id: string;
  label: string;
  /** When present, this group is only rendered for resources in this folder. */
  folderId?: string;
  fields: MetadataField[];
}

/** Top-level metadata schema for a project, consisting of ordered groups. */
export interface MetadataSchema {
  groups: MetadataGroup[];
}

/** Simple Tag type for project-scoped tagging. */
export interface Tag {
  id: UUID;
  name: string;
  color?: string;
}

/** Represents a single GetWrite project (local-first). */
export interface Project {
  /** Immutable UUID v4 identity for the project. */
  id: UUID;
  /** Optional human-readable slug, unique within the project. */
  slug?: string;
  /** Display name provided by the user. */
  name: string;
  /** Creation timestamp in ISO 8601 format. */
  createdAt: string;
  /** Last-modified timestamp (ISO 8601). */
  updatedAt?: string;
  /** Optional project type identifier (e.g., 'novel'). */
  projectType?: string;
  /** Filesystem root path for the project (local-first storage). */
  rootPath?: string;
  /** Project-specific configuration (see ProjectConfig). */
  config?: ProjectConfig;
  /** Arbitrary project-scoped metadata stored in sidecar or project config. */
  metadata?: Record<string, MetadataValue>;
}

export type ResourceType = "text" | "image" | "audio" | "source" | "folder";

/**
 * UI view names used by the WorkArea view switcher and related components.
 * Added to canonical models to provide a single source-of-truth for small UI unions.
 */
export type ViewName =
  | "edit"
  | "organizer"
  | "data"
  | "diff"
  | "timeline"
  | "entityRoster"
  | "entityGraph"
  | "trash"
  // The Sources module's view id (Feature 103, FR-15). Pinned equal to the
  // manifest's view id by tests/work-area-view-gating.test.tsx.
  | "sources"
  // The Claims module's view id (Feature 108, FR-3), pinned equal to the
  // manifest's view id like "sources".
  | "claims"
  // The Narratives module's view id (Feature 110, FR-2), pinned equal to the
  // manifest's view id like "sources".
  | "folklore";

/** Input types for metadata collection. */
export type MetadataInputType = "text" | "multiselect" | "autocomplete";

/** Metadata source configuration for a folder or resource. */
export type MetadataSource = {
  /** `true` if this folder or resource is a metadata source. */
  isMetadataSource: boolean;
  /** Type of input used for metadata collection. Should only be set if `isMetadataSource` is true. */
  metadataInputType?: MetadataInputType;
};

/**
 * Reserved `userMetadata` keys used by the story timeline feature.
 * These are stored as plain values in the `userMetadata` record — no schema change required.
 *
 * - `storyDate`     string  Flexible date text, read by `parseFlexibleDate` (a decade, year, month, day or time,
 *                           approximate or not, BCE or CE); text it does not understand is kept as typed.
 *                           An understood date places the resource on the story timeline
 * - `storyTime`     string  No longer read. A value written by an earlier version is left on disk
 * - `storyDuration` number  Optional duration in minutes; used to work out an end when the start is a day or a time
 * - `storyEndDate`  string  Optional flexible date text for the end, read the same way; any stored value means no
 *                           end is worked out from storyDuration
 */

/** Base attributes common to all resource types (text/image/audio). */
export interface ResourceBase {
  /** Resource UUID (immutable identity independent of path). */
  id: UUID;
  /** Human-friendly slug, unique per-project. */
  slug: string;
  /** Display name (without extension). */
  name: string;
  /** Resource media type. */
  type: ResourceType;
  /** Owning folder UUID or null for root. */
  folderId?: UUID | null;
  /** Derived filesystem size in bytes (optional). */
  sizeBytes?: number;
  /** User-editable notes. */
  notes?: string;
  /** Ordering index used for tree ordering within a parent. */
  orderIndex: number;
  /** Status tags (project-scoped values). */
  statuses?: string[];
  /** At most one subtype label for this resource (Feature 72, FR-5). */
  resourceSubtype?: string;
  /**
   * Marks this resource as an entity of the given kind (e.g. "character",
   * "place", "faction"). Open, user-definable value — not an enum. Absent
   * means the resource is not an entity.
   */
  entityKind?: string;
  /**
   * Ordered list of alternate names for this entity. Order is
   * insertion-preserved and significant (e.g. a later "primary alias"
   * feature may read the first entry). Each entry must be a non-empty
   * string.
   */
  aliases?: string[];
  /**
   * Normalized (trimmed, lowercased) terms this entity has dismissed the
   * noise observation for (entity-mention-noise-flagging FR-8/FR-9/FR-13).
   * Scoped to this one entity's own sidecar only — the identical term
   * dismissed on a different entity is unaffected. Mirrors
   * `EntitySidecarFieldsSchema.dismissedNoiseTerms` (`schemas.ts`), which
   * this hand-written type otherwise drifted from after Task 3 added the
   * schema field. See `resource-crud-core.ts`'s `setNoiseTermDismissedCore`/
   * `normalizeNoiseTerm`.
   */
  dismissedNoiseTerms?: string[];
  /**
   * Full ISO UTC timestamp of a capture (Feature 106, FR-22). Written only
   * by the capture core; not client-writable.
   */
  capturedAt?: string;
  /**
   * Link supplied with a capture (Feature 106, FR-22), at most
   * `CAPTURED_LINK_MAX_LENGTH` characters. Written only by the capture core;
   * not client-writable.
   */
  capturedLink?: string;
  /** User-set key/value metadata stored in sidecar (distinct from system fields like sizeBytes, createdAt, orderIndex). */
  userMetadata?: Record<string, MetadataValue>;
  /** Creation timestamp (ISO 8601). */
  createdAt: string;
  /** Last-modified timestamp (ISO 8601). */
  updatedAt?: string;
}

/** Logical container within a project used to group resources. */
export interface Folder extends ResourceBase {
  /** Discriminant for folder resources. */
  type: "folder";
  /** Parent folder UUID; null or undefined for top-level. */
  parentId?: UUID | null;
  /** @deprecated Legacy folder flag from older project-type files; still accepted and propagated, but assigns no special semantics. */
  special?: boolean;
  /** When set, marks this folder as a metadata collection source (see {@link MetadataSource}). */
  metadataSource?: MetadataSource;
}

// Minimal TipTap AST-safe types used for editor persistence.
/** Minimal TipTap AST node used for storing editor state. */
export interface TipTapNode {
  /** Node type name (e.g., 'paragraph', 'text', 'heading'). */
  type: string;
  /** Text payload for leaf `text` nodes. */
  text?: string;
  /** Optional attributes for the node (formatting, links, etc.). */
  attrs?: Record<string, MetadataValue>;
  /** Marks applied to a leaf `text` node (`bold`, `italic`, `link`, ...). */
  marks?: TipTapMark[];
  /** Child nodes for nested structures. */
  content?: TipTapNode[];
}

/** A mark applied to a TipTap text node. */
export interface TipTapMark {
  type: string;
  attrs?: Record<string, MetadataValue>;
}

/** Minimal TipTap document root used for persistence. */
export interface TipTapDocument {
  type: "doc";
  content: TipTapNode[];
}

/** The kinds of place a locator can name (Feature 103, FR-21). */
export type AnnotationLocatorType = "page" | "timestamp" | "paragraph" | "line";

/** Where in a Source an excerpt or citation sits: an optional type and free text. */
export interface AnnotationLocator {
  type?: AnnotationLocatorType;
  value: string;
}

/**
 * What an annotation points at (Feature 103, FR-24). `sourceName` is the
 * Source's name when the citation was made; it is not updated on rename.
 */
export interface AnnotationTarget {
  sourceId: UUID;
  attachmentId?: UUID;
  excerptId?: UUID;
  locator?: AnnotationLocator;
  sourceName?: string;
}

/**
 * The claim marker on an annotation (Feature 108, FR-7, FR-10); its presence
 * makes the annotation a claim. `status` is a `ClaimStatus` when written by
 * this build; a stored value from elsewhere is read as stored, so it is typed
 * `string`. `statusChangedAt` is a full ISO timestamp set by the core.
 */
export interface ClaimMarker {
  status: string;
  statusChangedAt: string;
}

/**
 * A writer's note on a passage of a text resource (Feature 101, FR-10).
 * Stored in the sidecar `annotations` array and written only by the
 * annotation core through `mutateSidecar`. The passage is found by the
 * `annotation` mark carrying the same `id` in the document. `quote` is the
 * selected text when the note was added. The optional `target` ties the
 * annotation to a Source (Feature 103, FR-24); absent on every other one.
 */
export interface Annotation {
  id: UUID;
  body: string;
  quote: string;
  target?: AnnotationTarget;
  /** Present only on a claim (Feature 108); absent on every other annotation. */
  claim?: ClaimMarker;
  createdAt: string;
  updatedAt: string;
}

/** Text resource model: stores both plain and TipTap representations. */
export interface TextResource extends ResourceBase {
  type: "text";
  /** Canonical plain-text representation used for exports and search. */
  plainText?: string;
  /** TipTap document used for editor persistence and rich editing. */
  tiptap?: TipTapDocument;
  /** Derived metrics for quick display. */
  wordCount?: number;
  charCount?: number;
  paragraphCount?: number;
  /** Target word count for this resource (Feature 61). Unset means no goal. */
  wordCountGoal?: number;
  /** Annotations on passages of this resource (Feature 101); absent means none. */
  annotations?: Annotation[];
}

/**
 * One attachment in a Source's sidecar `attachments` array (Feature 102,
 * FR-22). Array order is display order.
 */
interface AttachmentEntry {
  id: UUID;
  /** Bare stored file name inside the Source's `resources/<id>/` directory. */
  fileName: string;
  /** Display only; never used as a path. */
  originalName: string;
  mime: string;
  size: number;
  addedAt: string;
}

/**
 * Source resource model (Feature 102): a text-like resource with a rich-text
 * body and an ordered attachment list.
 */
export interface SourceResource extends ResourceBase {
  type: "source";
  plainText?: string;
  tiptap?: TipTapDocument;
  wordCount?: number;
  charCount?: number;
  paragraphCount?: number;
  wordCountGoal?: number;
  annotations?: Annotation[];
  /** Ordered attachments; absent means none. */
  attachments?: AttachmentEntry[];
}

/** Image resource model with common image metadata. */
export interface ImageResource extends ResourceBase {
  type: "image";
  /** Stored binary filename relative to the resource directory (e.g. 'original.png'). */
  file?: string;
  /** Optional image width in pixels. */
  width?: number;
  /** Optional image height in pixels. */
  height?: number;
  /** EXIF and related metadata extracted from the image. */
  exif?: Record<string, MetadataValue>;
}

/** Audio resource model with common audio metadata. */
export interface AudioResource extends ResourceBase {
  type: "audio";
  /** Stored binary filename relative to the resource directory (e.g. 'original.mp3'). */
  file?: string;
  /** Duration in seconds if available. */
  durationSeconds?: number;
  /** File format (e.g., 'mp3', 'wav'). */
  format?: string;
}

/** Revision metadata describing stored copies for a resource. */
export interface Revision {
  /** Revision UUID. */
  id: UUID;
  /** Parent resource UUID. */
  resourceId: UUID;
  /** Monotonic version number for the resource's revision history. */
  versionNumber: number;
  /** Creation timestamp for the revision (ISO 8601). */
  createdAt: string;
  /** Optional timestamp when the revision was saved to disk. */
  savedAt?: string;
  /** Optional author identifier or display name. */
  author?: string;
  /**
   * Absolute server path of the stored revision file, as written at creation.
   * Never sent to clients ({@link RevisionSummary}) and never read back: it
   * goes stale when a project is moved or a revision is trashed and restored.
   * The content path is derived from `versionNumber` instead.
   */
  filePath: string;
  /** True when this revision is the canonical/current revision for the resource. */
  isCanonical: boolean;
  /** Optional arbitrary metadata persisted alongside the revision (e.g., preserve flags). */
  metadata?: Record<string, unknown>;
}

/**
 * A revision as API responses send it: everything but the server-side
 * `filePath` (task_d53cf256).
 */
export type RevisionSummary = Omit<Revision, "filePath">;

/** Origin of a bulk word addition in the writing log (Feature 59). */
export type WritingLogSource = "docx" | "scrivener" | "plaintext";

/** Writing-log word entry; `net` always equals `added - deleted`. */
interface WritingLogWordEntry {
  added: number;
  deleted: number;
  net: number;
  /** ISO 8601 instant. */
  timestamp: string;
  source?: WritingLogSource;
  /** Resource id of the saved document; absent on imports and older entries. */
  documentId?: string;
}

/** Writing-log marker: a save whose diff could not be logged. */
interface WritingLogMarkerEntry {
  skipped: true;
  /** ISO 8601 instant. */
  timestamp: string;
  /** Resource id of the document whose save was skipped, when known. */
  documentId?: string;
}

export type WritingLogEntry = WritingLogWordEntry | WritingLogMarkerEntry;

/** Contents of one `meta/writing-log/YYYY-MM-DD.json` day file. */
export interface WritingLogDayFile {
  entries: WritingLogEntry[];
}

/** Discriminated union of all concrete resource types, keyed by `type`. */
export type AnyResource =
  | TextResource
  | ImageResource
  | AudioResource
  | SourceResource
  | Folder;
