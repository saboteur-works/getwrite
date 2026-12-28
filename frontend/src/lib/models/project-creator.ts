/**
 * @module frontend/lib/models/project-creator
 *
 * Module responsibilities:
 * - Load and validate project-type templates (JSON) provided as objects or
 *   file paths.
 * - Create a persisted project scaffold on disk under a provided
 *   `projectRoot`: writes `project.json`, creates a `folders/` tree with
 *   folder descriptor files, and scaffolds default resources under
 *   `resources/` with accompanying sidecar metadata in `meta/`.
 * - Return a runtime `Project` model alongside the created `Folder` and
 *   `TextResource` objects so callers can integrate the newly-created
 *   project into application state immediately.
 *
 * Error handling and guarantees:
 * - Template validation is performed via `validateProjectTypeFile` or
 *   `validateProjectType`. Validation failures throw an `Error` with
 *   details. Filesystem errors (mkdir/write) are propagated to the caller.
 * - Resource sidecars are written and awaited before this module resolves
 *   so callers can read metadata immediately after `createProjectFromType`
 *   completes.
 *
 * Usage example:
 * ```ts
 * import { createProjectFromType } from "./project-creator";
 *
 * await createProjectFromType({
 *   projectRoot: "/tmp/my-novel",
 *   spec: "getwrite-config/templates/project-types/novel_project_type.json",
 *   name: "My Novel",
 * });
 * ```
 *
 * Notes:
 * - This module implements minimal, filesystem-backed scaffolding intended
 *   for local/offline development flows. It intentionally keeps behavior
 *   synchronous from the caller's perspective (async API) and attempts to
 *   ensure on-disk invariants before returning.
 *
 * See: `frontend/src/lib/models/schemas.ts`, `resource.ts`, and `sidecar.ts`.
 */
import { atomicWriteFile, mkdir, writeFile } from "./io";
import path from "node:path";
import { createProject } from "./project";
import { generateUUID } from "./uuid";
import { validateProjectTypeFile, validateProjectType } from "./schemas";
import type {
  Project,
  Folder,
  TextResource,
  ResourceType,
  MetadataSource,
  EditorHeadings,
  EditorHeading,
  EditorBodyConfig,
} from "./types";
import { createResourceOfType, writeResourceToFile } from "./resource";
import { writeRevision } from "./revision";
import { plainTextToTipTapDocument } from "./tiptap-doc";
import { slugify } from "../utils";
import {
  createModuleRegistry,
  type ModuleArrangementSeed,
  type ModuleManifestEntry,
} from "./modules/registry";
import { MODULE_MANIFEST } from "./modules/manifest";
import {
  OrganizerArrangementRefusalError,
  validateOrganizerArrangementDraft,
} from "./organizer-arrangements-core";
import {
  ORGANIZER_ARRANGEMENT_LIMIT,
  type OrganizerArrangement,
  type OrganizerAxis,
} from "./organizer-grid-types";

/**
 * Minimal spec types for project-type JSON files.
 *
 * These interfaces model the minimal shape expected in the project-type
 * templates stored under `getwrite-config/templates/project-types`.
 */
export interface ProjectTypeSpecFolder {
  /** Human-friendly folder name (displayed in the UI). */
  name: string;
  /**
   * @deprecated Accepted and propagated for backward compatibility with
   * project types written before the Workspace requirement was removed, but
   * nothing reads it: no folder name or flag confers ordering, protection, or
   * UI semantics. To make a folder's contents referenceable as typed
   * metadata, use `metadataSource` instead.
   */
  special?: boolean;
  metadataSource?: MetadataSource;
}

/**
 * Minimal spec type for resources declared in a project-type template.
 *
 * - `folder` is the name of the folder (as declared in `folders`) where the
 *   resource should be created. It is matched by slug (see `slugify`).
 * - `name` is the human-friendly resource name.
 * - `type` is the resource type (currently supports `text`, `image`, `audio`).
 * - `template` contains initial text content for text resources.
 */
export interface ProjectTypeSpecResource {
  /**
   * Optional folder name (not slug) to place the resource under.
   * When omitted, callers should default placement to the first folder.
   */
  folder?: string;
  /** Display name for the resource. */
  name: string;
  /** Resource type; aligns with runtime `ResourceType`. */
  type: ResourceType;
  /** Optional template content used when creating text resources. */
  template?: string;
}

/**
 * Minimal spec type for a subfolder declared in a project-type template.
 *
 * - `folder` is the name of the parent folder (matched by slug).
 * - `name` is the human-friendly name for the subfolder.
 */
export interface ProjectTypeSpecDefaultFolder {
  folder: string;
  name: string;
  special?: boolean;
  metadataSource?: MetadataSource;
}

/**
 * Minimal project-type specification.
 *
 * These files describe a project scaffold (folders and optional default
 * resources) that can be used to create a new project via
 * `createProjectFromType`.
 */
export interface ProjectTypeSpec {
  /** Stable identifier for the project type (used when persisting). */
  id: string;
  /** Human-friendly name shown in the UI for the template. */
  name: string;
  /** Optional longer description explaining the template's intent. */
  description?: string;
  /** List of folders to create for the new project. */
  folders: ProjectTypeSpecFolder[];
  /** Optional list of default resources to scaffold inside the folders. */
  defaultResources?: ProjectTypeSpecResource[];
  /** Optional list of subfolders to scaffold under named parent folders. */
  defaultFolders?: ProjectTypeSpecDefaultFolder[];
  /** Optional default project configuration to apply when creating a project. */
  editorConfig?: {
    headings?: { [index in EditorHeadings]?: EditorHeading };
    body?: EditorBodyConfig;
  };
  /** Default project-scoped status values to seed on creation. */
  statuses?: string[];
  /** Default project-scoped relationship-type values to seed on creation. */
  relationshipTypes?: string[];
  /** Default project-scoped resource-subtype labels to seed on creation (Feature 72, FR-26). */
  subtypes?: string[];
  /** Target word count for the project. */
  wordCountGoal?: number;
  /**
   * Module on/off entries to write to `config.modules` on creation (Feature
   * 108, FR-4). Unknown ids are stored as given; absent or empty writes none.
   */
  modules?: Record<string, boolean>;
  /**
   * Organizer arrangements to seed on creation (Feature 109, FR-18). Each
   * names its source folder; creation resolves the name to the created
   * folder's id. Same element shape as a module's `ModuleArrangementSeed`.
   */
  arrangements?: ModuleArrangementSeed[];
}

/** Why a declared arrangement was left out of a new project. */
type SkippedArrangementReason =
  | "folder-not-found"
  | "invalid"
  | "duplicate-name"
  | "limit-reached";

/** An arrangement seed that was not written, with the reason (no folder id). */
export interface SkippedArrangement {
  name: string;
  reason: SkippedArrangementReason;
}

/** Load and validate a project-type spec from a file path or an inline object. */
async function loadSpec(
  spec: ProjectTypeSpec | string,
): Promise<ProjectTypeSpec> {
  if (typeof spec === "string") {
    const res = await validateProjectTypeFile(spec);
    if (!res.success || !("value" in res))
      throw new Error(
        `Invalid project-type spec file: ${JSON.stringify(res.errors)}`,
      );
    if (!res.value)
      throw new Error("Invalid project-type spec file: missing value");
    return res.value;
  }

  const res = validateProjectType(spec);
  if (!res.success || !("value" in res))
    throw new Error(
      `Invalid project-type spec object: ${JSON.stringify(res.errors)}`,
    );
  if (!res.value)
    throw new Error("Invalid project-type spec object: missing value");
  return res.value;
}

/**
 * Create a new project on disk from a project-type spec object or JSON file
 * path.
 *
 * This function performs the following steps:
 * - Validates and loads the provided project-type spec (either object or
 *   path to a JSON template file).
 * - Ensures the `projectRoot` directory exists and writes a `project.json`.
 * - Creates a `folders/` directory with folder descriptor files.
 * - Creates default resources (currently only text resources) under
 *   `resources/` and writes their sidecar metadata.
 *
 * @param options.projectRoot - Root path where the project will be created.
 * @param options.spec - The project-type specification object or an absolute
 *   / relative path to a JSON file containing the spec. When a path is
 *   provided, it is validated with `validateProjectTypeFile`.
 * @param options.name - Optional project name. Defaults to the template's
 *   `name` if omitted.
 * @returns An object containing the created `project` model, the list of
 * created `folders`, and any scaffolded `resources`.
 * @throws {Error} If the provided spec (file or object) fails validation.
 * @throws {Error} If filesystem operations fail while creating files or
 * directories.
 *
 * @example
 * await createProjectFromType({
 *   projectRoot: "/tmp/my-project",
 *   spec: "getwrite-config/templates/project-types/novel_project_type.json",
 *   name: "My Novel",
 * });
 */
export async function createProjectFromType(options: {
  projectRoot: string;
  spec: ProjectTypeSpec | string;
  name?: string;
  /** Module manifest whose arrangements are seeded; defaults to the build's. */
  moduleManifest?: readonly ModuleManifestEntry[];
}): Promise<{
  project: Project;
  folders: Folder[];
  resources: TextResource[];
  /** Arrangement seeds not written, each with a reason; empty when none. */
  skippedArrangements: SkippedArrangement[];
}> {
  const { projectRoot, spec, name } = options;

  const specObj = await loadSpec(spec);

  // Ensure project root exists
  await mkdir(projectRoot, { recursive: true });
  const projectName = name ?? specObj.name;
  // Create Project JSON
  const project = createProject({
    name: projectName,
    projectType: specObj.id,
    rootPath: projectRoot,
    slug: slugify(projectName),
    config: {
      editorConfig: specObj.editorConfig ?? {},
      statuses: specObj.statuses,
      relationshipTypes: specObj.relationshipTypes,
      ...(specObj.subtypes !== undefined ? { subtypes: specObj.subtypes } : {}),
      wordCountGoal: specObj.wordCountGoal,
    },
  });
  // `normalizeProjectConfig` does not carry `modules` (it is read from
  // `project.json` as stored), so the declared entries are set here, before
  // the single `project.json` write. Nothing is written for a type that
  // declares none.
  if (
    project.config !== undefined &&
    specObj.modules !== undefined &&
    Object.keys(specObj.modules).length > 0
  ) {
    project.config.modules = { ...specObj.modules };
  }

  const projectJsonPath = path.join(projectRoot, "project.json");
  await writeFile(projectJsonPath, JSON.stringify(project, null, 2), "utf8");

  // Create folders (directories) and folder model objects
  const foldersDir = path.join(projectRoot, "folders");
  await mkdir(foldersDir, { recursive: true });
  const folders: Folder[] = [];
  // Tracks the relative path from foldersDir to each folder (keyed by folder ID).
  // Needed so subfolders of subfolders resolve the correct on-disk path rather
  // than collapsing to the bare slug at the top level.
  const folderRelPaths = new Map<string, string>();

  for (const [orderIndex, f] of specObj.folders.entries()) {
    const id = generateUUID();
    const slug = slugify(String(f.name));
    const dir = path.join(foldersDir, slug);
    await mkdir(dir, { recursive: true });
    const folderObj: Folder = {
      id,
      slug,
      name: f.name,
      parentId: null,
      orderIndex,
      createdAt: new Date().toISOString(),
      type: "folder",
      special: f.special,
      metadataSource: f.metadataSource ?? { isMetadataSource: false },
    };
    folders.push(folderObj);
    folderRelPaths.set(id, slug);
    // write a small folder descriptor file so the structure is discoverable
    await atomicWriteFile(
      path.join(dir, "folder.json"),
      JSON.stringify(folderObj, null, 2),
      "utf8",
    );
  }

  // Create subfolders declared via defaultFolders
  const subfolderOrderCounters = new Map<string, number>();
  for (const sf of specObj.defaultFolders ?? []) {
    const parentSlug = slugify(sf.folder);
    const parentFolder = folders.find((f) => f.slug === parentSlug);
    if (!parentFolder) {
      console.warn(`defaultFolders: parent "${sf.folder}" not found, skipping`);
      continue;
    }
    const orderIndex = subfolderOrderCounters.get(parentFolder.id) ?? 0;
    subfolderOrderCounters.set(parentFolder.id, orderIndex + 1);
    const subId = generateUUID();
    const subSlug = slugify(sf.name);
    const parentRelPath =
      folderRelPaths.get(parentFolder.id) ?? parentFolder.slug;
    const relPath = `${parentRelPath}/${subSlug}`;
    const subDir = path.join(foldersDir, relPath);
    await mkdir(subDir, { recursive: true });
    const subFolder: Folder = {
      id: subId,
      slug: subSlug,
      name: sf.name,
      parentId: parentFolder.id,
      orderIndex,
      createdAt: new Date().toISOString(),
      type: "folder",
      special: sf.special,
      metadataSource: sf.metadataSource ?? { isMetadataSource: false },
    };
    folders.push(subFolder);
    folderRelPaths.set(subId, relPath);
    await atomicWriteFile(
      path.join(subDir, "folder.json"),
      JSON.stringify(subFolder, null, 2),
      "utf8",
    );
  }

  // Create default resources (placeholders) and sidecars
  const resources: TextResource[] = [];
  const resourcesDir = path.join(projectRoot, "resources");
  await mkdir(resourcesDir, { recursive: true });

  for (const [orderIndex, r] of (specObj.defaultResources ?? []).entries()) {
    const folderSlug = r.folder ? slugify(String(r.folder)) : folders[0].slug;
    const folder = folders.find((f) => f.slug === folderSlug) ?? folders[0];

    // For MVP, only support text resource templates
    if (r.type === "text") {
      const typedResource = createResourceOfType("text", {
        name: r.name,
        slug: slugify(r.name),
        type: "text",
        folderId: folder.id,
        text: { plainText: r.template ?? "" },
        orderIndex,
      });
      const seededTextResource = typedResource as TextResource;

      resources.push(seededTextResource);
      await writeResourceToFile(projectRoot, seededTextResource);
      // Serialized document, not plain text: the editor only parses a JSON
      // revision payload, and a plain-text one is loaded as HTML — collapsing
      // a seeded template's paragraphs into one the first time it is opened.
      await writeRevision(
        projectRoot,
        seededTextResource.id,
        1,
        JSON.stringify(
          seededTextResource.tiptap ??
            plainTextToTipTapDocument(seededTextResource.plainText ?? ""),
        ),
        { isCanonical: true },
      );
    }
  }

  const skippedArrangements = await seedArrangements({
    project,
    projectJsonPath,
    folders,
    specArrangements: specObj.arrangements ?? [],
    manifest: options.moduleManifest ?? MODULE_MANIFEST,
  });

  return { project, folders, resources, skippedArrangements };
}

/** Folder id for a seed's folder name: `slugify` equality, first match. */
function resolveSeedFolderId(
  folderName: string,
  folders: readonly Folder[],
): string | undefined {
  const wanted = slugify(folderName);
  return folders.find((f) => f.slug === wanted)?.id;
}

/**
 * Whether an axis is one a seed may not supply (telling-and-date-order SR-29):
 * the core accepts these from a normal save, so seeds need their own check.
 */
function isUnseedableAxis(axis: OrganizerAxis): boolean {
  if (axis === "as-written") return true;
  return typeof axis === "object" && axis.kind === "chronological";
}

/** Case-folded name key, the arrangements core's uniqueness rule. */
function seedNameKey(seedName: string): string {
  return seedName.trim().toLowerCase();
}

/**
 * Builds the arrangements for a new project: the type's seeds, then the
 * enabled modules' (a duplicate name loses to the earlier one). Each seed is
 * resolved to a folder id and validated with the core's validator; a seed that
 * cannot be written is returned with its reason and logged, never dropped
 * silently. Returns the seeds left out.
 */
function buildSeededArrangements(params: {
  folders: readonly Folder[];
  specArrangements: readonly ModuleArrangementSeed[];
  moduleSeeds: readonly ModuleArrangementSeed[];
}): { arrangements: OrganizerArrangement[]; skipped: SkippedArrangement[] } {
  const arrangements: OrganizerArrangement[] = [];
  const skipped: SkippedArrangement[] = [];
  const seen = new Set<string>();
  for (const seedItem of [...params.specArrangements, ...params.moduleSeeds]) {
    const skip = (reason: SkippedArrangementReason): void => {
      skipped.push({ name: seedItem.name, reason });
    };
    const folderId = resolveSeedFolderId(
      seedItem.source.folderName,
      params.folders,
    );
    if (folderId === undefined) {
      skip("folder-not-found");
      continue;
    }
    let draft;
    try {
      draft = validateOrganizerArrangementDraft({
        name: seedItem.name,
        source: { kind: "folder", folderId, scope: seedItem.source.scope },
        rows: seedItem.rows,
        columns: seedItem.columns,
      });
    } catch (error) {
      if (!(error instanceof OrganizerArrangementRefusalError)) throw error;
      skip("invalid");
      continue;
    }
    if (isUnseedableAxis(draft.rows) || isUnseedableAxis(draft.columns)) {
      skip("invalid");
      continue;
    }
    const key = seedNameKey(draft.name);
    if (seen.has(key)) {
      skip("duplicate-name");
      continue;
    }
    if (arrangements.length >= ORGANIZER_ARRANGEMENT_LIMIT) {
      skip("limit-reached");
      continue;
    }
    seen.add(key);
    arrangements.push({ id: generateUUID(), ...draft });
  }
  return { arrangements, skipped };
}

/**
 * Seeds `config.organizerArrangements` after the folders exist, with a second
 * `project.json` write. Writes nothing (and adds no key) when no seed
 * resolved. Applies only at creation: nothing else calls this.
 */
async function seedArrangements(params: {
  project: Project;
  projectJsonPath: string;
  folders: readonly Folder[];
  specArrangements: readonly ModuleArrangementSeed[];
  manifest: readonly ModuleManifestEntry[];
}): Promise<SkippedArrangement[]> {
  const moduleSeeds = createModuleRegistry(params.manifest).arrangements(
    params.project.config,
  );
  if (params.specArrangements.length === 0 && moduleSeeds.length === 0) {
    return [];
  }
  const { arrangements, skipped } = buildSeededArrangements({
    folders: params.folders,
    specArrangements: params.specArrangements,
    moduleSeeds,
  });
  for (const s of skipped) {
    console.warn(`arrangements: "${s.name}" not seeded (${s.reason})`);
  }
  if (arrangements.length > 0 && params.project.config !== undefined) {
    params.project.config.organizerArrangements = arrangements;
    await writeFile(
      params.projectJsonPath,
      JSON.stringify(params.project, null, 2),
      "utf8",
    );
  }
  return skipped;
}

const projectCreator = { createProjectFromType };
export default projectCreator;
