// Last Updated: 2026-11-01

/**
 * @module goal-evaluation-input
 *
 * Strict {@link EvaluationInput} loader for the writing-goal filter
 * (Feature 98, FR-17, FR-18). It builds the same input shape as the smart
 * folder's loader in `query-evaluate-core.ts`, reusing its sidecar mapping,
 * but fails where that loader degrades: a config read error, a resource
 * listing error, a sidecar read error and a `resources/<id>` directory with no
 * sidecar all throw, so a goal total is never computed over a partial set.
 * The one exception is a malformed metadata schema, which is passed on as
 * unreadable (see `loadGoalConfig`).
 *
 * Word counts: the goal total sums `userMetadata.wordCount ?? wordCount ?? 0`
 * (Task 5/6), taken from the sidecar. This loader therefore does not read
 * `content.txt`, unlike the smart-folder loader, which derives counts from it.
 */
import path from "node:path";
import { ZodError } from "zod";
import { loadBacklinks } from "./backlinks";
import { readFile } from "./io";
import { loadMentionIndex, invertMentionIndex } from "./mention-index";
import { listResourceIdsStrict } from "./list-resource-ids-strict";
import { getEffectiveDateFieldKeys } from "./metadata-schema";
import { normalizeProjectConfig } from "./project";
import { loadProjectConfig, PROJECT_FILENAME } from "./project-config";
import type { QueryAST } from "./query-ast";
import type { QueryContext } from "./query-intrinsics";
import { ProjectConfigSchema } from "./schemas";
import {
  flattenUserMetadata,
  sidecarToResourceBase,
} from "./query-evaluate-core";
import type { EvaluationInput } from "./query-evaluator";
import { readQuery } from "./saved-queries";
import { readSidecar } from "./sidecar";
import type { MetadataValue, ProjectConfig, ResourceBase } from "./types";

/** Why a goal evaluation input could not be built. */
export type GoalEvaluationInputFailureReason = "missing-sidecar";

/** A listed resource directory has no sidecar, so its fields are unknown. */
export class GoalEvaluationInputError extends Error {
  readonly reason: GoalEvaluationInputFailureReason;
  readonly resourceId: string;

  constructor(reason: GoalEvaluationInputFailureReason, resourceId: string) {
    super(`Resource "${resourceId}" has no sidecar (${reason}).`);
    this.name = "GoalEvaluationInputError";
    this.reason = reason;
    this.resourceId = resourceId;
  }
}

/** True when every problem found in the config is inside its metadata schema. */
function isSchemaOnlyError(err: unknown): boolean {
  return (
    err instanceof ZodError &&
    err.issues.every((issue) => issue.path[0] === "metadataSchema")
  );
}

/** The config as {@link loadProjectConfig} reads it, less its metadata schema. */
async function loadConfigWithoutSchema(
  projectRoot: string,
): Promise<ProjectConfig> {
  const raw = await readFile(path.join(projectRoot, PROJECT_FILENAME), "utf8");
  const parsed = JSON.parse(raw) as { config?: Record<string, unknown> } | null;
  const config: Record<string, unknown> = { ...parsed?.config };
  delete config.metadataSchema;
  ProjectConfigSchema.parse(config);
  return normalizeProjectConfig(config as unknown as ProjectConfig);
}

/**
 * {@link loadProjectConfig}, except that a malformed metadata schema alone does
 * not fail the load: the config is returned without it and the schema is
 * reported as unreadable (flexible-dates SR-15). Every other error throws,
 * unchanged, locked-access errors included.
 *
 * @param projectRoot - Absolute path to the project root.
 */
export async function loadConfigToleratingSchema(
  projectRoot: string,
): Promise<{ config: ProjectConfig; isSchemaUnreadable: boolean }> {
  try {
    const config = await loadProjectConfig(projectRoot);
    return { config, isSchemaUnreadable: false };
  } catch (err) {
    if (!isSchemaOnlyError(err)) throw err;
    const config = await loadConfigWithoutSchema(projectRoot);
    return { config, isSchemaUnreadable: true };
  }
}

/**
 * The config and date field keys. An unreadable schema is passed on, so the
 * evaluator fails only a query that depends on it.
 */
async function loadGoalConfig(
  projectRoot: string,
): Promise<Pick<QueryContext, "config" | "dateFields">> {
  const { config, isSchemaUnreadable } =
    await loadConfigToleratingSchema(projectRoot);
  if (isSchemaUnreadable) return { config, dateFields: "schema-unreadable" };
  return { config, dateFields: await getEffectiveDateFieldKeys(projectRoot) };
}

/**
 * Load the evaluation input for a goal filter.
 *
 * @param projectRoot - Absolute path to the project root.
 * @param evaluationTime - Fixed evaluation time carried into the evaluator.
 * @returns The input, with one resource and one flattened sidecar per listed id.
 * @throws {GoalEvaluationInputError} A listed directory has no sidecar.
 * @throws Any config, listing or sidecar read error, unchanged (including
 *   locked-access errors and `SyntaxError`/`ZodError` from stored files).
 */
export async function loadGoalEvaluationInput(
  projectRoot: string,
  evaluationTime?: Date,
): Promise<EvaluationInput> {
  const [{ config, dateFields }, backlinks, mentionIndex, resourceIds] =
    await Promise.all([
      loadGoalConfig(projectRoot),
      loadBacklinks(projectRoot),
      loadMentionIndex(projectRoot),
      listResourceIdsStrict(projectRoot),
    ]);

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
    if (!rawSidecar) throw new GoalEvaluationInputError("missing-sidecar", id);
    sidecars[id] = flattenUserMetadata(rawSidecar);
    resources.push(sidecarToResourceBase(id, rawSidecar));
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
