import { generateUUID } from "./uuid";
import type {
  Project as ProjectType,
  ProjectConfig,
  MetadataValue,
} from "./types";
import { ProjectSchema, Infer } from "./schemas";

/** Apply sensible defaults to a `ProjectConfig` object. */
export function normalizeProjectConfig(config?: ProjectConfig): ProjectConfig {
  return {
    maxRevisions: config?.maxRevisions ?? 50,
    wordCountGoal: config?.wordCountGoal,
    dailyWordGoal: config?.dailyWordGoal,
    // Feature 98, FR-1: omitted entirely when absent so a project that never
    // sets a goal filter never gains the key.
    ...(config?.goalFilter !== undefined
      ? { goalFilter: config.goalFilter }
      : {}),
    statuses: config?.statuses ?? [],
    // Left undefined (not defaulted to []) when absent, unlike `statuses`:
    // FR-18's DEFAULT_RELATIONSHIP_TYPES fallback is applied at read time by
    // `createEntityRelationship` and `selectActiveProjectRelationshipTypes`,
    // which must be able to distinguish "never persisted" (undefined, falls
    // back to the default vocabulary) from "explicitly emptied" ([], FR-15)
    // — the same undefined-preserving treatment `metadataSchema` already
    // gets in this function for the same reason.
    relationshipTypes: config?.relationshipTypes,
    // Feature 72, FR-1: omitted entirely (not `undefined`, not `[]`) when
    // absent, so a project that never sets a subtype list never gains the key.
    ...(config?.subtypes !== undefined ? { subtypes: config.subtypes } : {}),
    // Defaulted to [] (not left undefined) for a project created before this
    // feature, mirroring `statuses` above: both are writer add/remove lists
    // read directly as arrays by their UI, not vocabulary fallbacks like
    // `relationshipTypes`.
    customNoiseWords: config?.customNoiseWords ?? [],
    excludedGlobalNoiseWords: config?.excludedGlobalNoiseWords ?? [],
    // Spell-checker FR-11: omitted when absent (consumers read absent as []),
    // so a project that never uses them never gains the keys.
    ...(config?.spellingProjectWords !== undefined
      ? { spellingProjectWords: config.spellingProjectWords }
      : {}),
    ...(config?.spellingIgnoredWords !== undefined
      ? { spellingIgnoredWords: config.spellingIgnoredWords }
      : {}),
    // Feature 106, FR-3: omitted when absent, so a project with no Inbox
    // never gains the key.
    ...(config?.inboxFolderId !== undefined
      ? { inboxFolderId: config.inboxFolderId }
      : {}),
    autoPrune: config?.autoPrune ?? true,
    editorConfig: config?.editorConfig ?? {},
    defaultRevisionName: config?.defaultRevisionName,
    metadataRevision: config?.metadataRevision,
    // flexible-dates SR-24: omitted when absent, so only a handled schema
    // ever carries the key.
    ...(config?.eventDateLabelsRenamed !== undefined
      ? { eventDateLabelsRenamed: config.eventDateLabelsRenamed }
      : {}),
    features: config?.features,
    organizerCardBody: config?.organizerCardBody,
    // Feature 109, FR-14: omitted when absent, so a project that never saves
    // an arrangement never gains the key.
    ...(config?.organizerArrangements !== undefined
      ? { organizerArrangements: config.organizerArrangements }
      : {}),
  };
}

/**
 * Create a new `Project` model object with generated identity and timestamps.
 * The result is validated against the runtime `ProjectSchema` before being returned.
 */
export function createProject(params: {
  name: string;
  slug?: string;
  projectType?: string;
  rootPath?: string;
  config?: ProjectConfig;
  metadata?: Record<string, MetadataValue>;
}): ProjectType {
  const now = new Date().toISOString();
  const project: ProjectType = {
    id: generateUUID(),
    name: params.name,
    slug: params.slug,
    createdAt: now,
    updatedAt: undefined,
    projectType: params.projectType,
    rootPath: params.rootPath,
    config: normalizeProjectConfig(params.config),
    metadata: params.metadata,
  };

  // Validate runtime shape; will throw on invalid fields which surfaces issues
  // during development and in unit tests.
  ProjectSchema.parse(project);
  return project;
}

/** Validate and return a typed Project; throws on invalid input. */
export function validateProject(input: unknown): Infer<typeof ProjectSchema> {
  return ProjectSchema.parse(input);
}

export default { createProject, validateProject, normalizeProjectConfig };
