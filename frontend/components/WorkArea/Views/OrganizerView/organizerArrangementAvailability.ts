/**
 * @module organizerArrangementAvailability
 * Pure availability model for saved Organizer arrangements (Feature 109, FR-15).
 *
 * Decides whether a saved arrangement can be applied and, if not, why. A
 * missing referent is reported with a reason in text, never as an empty grid.
 * While any of folders, saved queries or the metadata schema is still loading
 * the result is `pending`: "not yet loaded" is a different fact from "gone"
 * (docs/standards/failure-visibility.md).
 *
 * The caller reports `loaded` only when the list truly loaded for the open
 * project (for queries: `queryState.projectId` equals the project and
 * `isLoadingQueries` is false; see experiments/task-3.md). A failed load must
 * not be passed as `loaded`. The function never changes its inputs and
 * returns no arrangement.
 */
import type {
  OrganizerArrangement,
  OrganizerArrangementAvailability,
  OrganizerAxis,
  OrganizerSource,
  OrganizerUnavailableReason,
} from "../../../../src/lib/models/organizer-grid-types";
import { isOrderAxis } from "./organizerAxisFields";

/** One list that is either still loading or loaded with the ids it holds. */
type LoadableIds =
  | { state: "loading" }
  | { state: "loaded"; ids: ReadonlyArray<string> };

/** The part of a metadata field the model reads. */
export interface AvailabilityField {
  key: string;
  type: string;
  deprecated?: boolean;
}

type LoadableFields =
  | { state: "loading" }
  | {
      state: "loaded";
      fields: ReadonlyArray<AvailabilityField>;
      /** `features.timeline`, loaded with the schema. */
      isTimelineEnabled: boolean;
    };

export interface ArrangementAvailabilityInputs {
  folders: LoadableIds;
  queries: LoadableIds;
  schema: LoadableFields;
}

/** Field types an axis may use (FR-4). */
const AXIS_FIELD_TYPES: ReadonlySet<string> = new Set([
  "select",
  "multiselect",
  "resource-ref",
  "multi-resource-ref",
]);

/** Texts name the problem and echo no stored id, key or name. */
const MESSAGES: Record<OrganizerUnavailableReason, string> = {
  "folder-missing": "The folder this arrangement shows no longer exists.",
  "query-missing": "The smart folder this arrangement shows no longer exists.",
  "field-missing": "A field this arrangement groups by no longer exists.",
  "field-not-axis-type":
    "A field this arrangement groups by can no longer be used to group cards.",
  "date-field-missing":
    "The date field this arrangement is ordered by no longer exists.",
  "date-field-retyped":
    "The field this arrangement is ordered by is no longer a date field.",
  "event-date-off":
    "This arrangement is ordered by Event Date, and the Timeline fields are off.",
  "event-end-date-off":
    "This arrangement is ordered by Event End Date, and the Timeline fields are off.",
  "axis-not-allowed":
    "This arrangement uses a Rows or Columns choice that cannot be applied.",
  unrecognised:
    "This arrangement holds a setting this version of GetWrite does not recognise.",
};

const ARRANGEMENT_KEYS = ["id", "name", "source", "rows", "columns"];

/** Whether `value` is an object holding no field outside `keys`. */
function holdsOnly(value: unknown, keys: readonly string[]): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.keys(value).every((key) => keys.includes(key))
  );
}

function isKnownSource(source: OrganizerSource): boolean {
  if (source.kind === "folder") {
    return (
      holdsOnly(source, ["kind", "folderId", "scope"]) &&
      (source.scope === "children" || source.scope === "descendants")
    );
  }
  return (
    source.kind === "smart-folder" && holdsOnly(source, ["kind", "queryId"])
  );
}

function isKnownAxis(axis: OrganizerAxis): boolean {
  if (typeof axis === "string") {
    return axis === "none" || axis === "order" || axis === "as-written";
  }
  if (axis.kind === "status" || axis.kind === "subtype") {
    return holdsOnly(axis, ["kind"]);
  }
  return (
    (axis.kind === "field" || axis.kind === "chronological") &&
    holdsOnly(axis, ["kind", "key"])
  );
}

/**
 * Whether a stored arrangement holds only values and fields this version knows
 * (telling-and-date-order SR-27). An unrecognised one is never applied, and
 * nothing else of it is read.
 */
export function isRecognisedArrangement(
  arrangement: OrganizerArrangement,
): boolean {
  return (
    holdsOnly(arrangement, ARRANGEMENT_KEYS) &&
    isKnownSource(arrangement.source) &&
    isKnownAxis(arrangement.rows) &&
    isKnownAxis(arrangement.columns)
  );
}

const unavailable = (
  reason: OrganizerUnavailableReason,
): OrganizerArrangementAvailability => ({
  status: "unavailable",
  reason,
  message: MESSAGES[reason],
});

/** The date fields `features.timeline` governs, and why each is off. */
const TIMELINE_DATE_REASONS: ReadonlyMap<string, OrganizerUnavailableReason> =
  new Map([
    ["storyDate", "event-date-off"],
    ["storyEndDate", "event-end-date-off"],
  ]);

/**
 * Why a chronological order by `key` cannot apply, or `null`: the field is
 * turned off with the Timeline fields, deleted, or no longer a date
 * (telling-and-date-order SR-17, SR-18). A deprecated date field, or one the
 * sidebar offers none of the current cards, is none of these.
 */
export function getDateOrderProblem(
  key: string,
  fields: ReadonlyArray<AvailabilityField>,
  isTimelineEnabled: boolean,
): OrganizerUnavailableReason | null {
  const offReason = TIMELINE_DATE_REASONS.get(key);
  if (!isTimelineEnabled && offReason) return offReason;
  const field = fields.find((f) => f.key === key);
  if (!field) return "date-field-missing";
  return field.type === "date" ? null : "date-field-retyped";
}

function axisProblem(
  axis: OrganizerAxis,
  schema: Extract<LoadableFields, { state: "loaded" }>,
  position: "rows" | "columns",
): OrganizerUnavailableReason | null {
  // The core refuses to save Columns "none" or an order on Rows; a stored one
  // (the schema still loads it) is shown as unavailable, never applied.
  if (position === "columns" && axis === "none") return "axis-not-allowed";
  if (position === "rows" && isOrderAxis(axis)) return "axis-not-allowed";
  if (typeof axis !== "string" && axis.kind === "chronological") {
    return getDateOrderProblem(
      axis.key,
      schema.fields,
      schema.isTimelineEnabled,
    );
  }
  if (typeof axis === "string" || axis.kind !== "field") return null;
  const field = schema.fields.find((f) => f.key === axis.key);
  if (!field) return "field-missing";
  if (field.deprecated === true || !AXIS_FIELD_TYPES.has(field.type)) {
    return "field-not-axis-type";
  }
  return null;
}

/**
 * Availability of one saved arrangement. An unrecognised one is reported first,
 * whether or not the lists have loaded. Otherwise checks source, then rows,
 * then columns, and reports the first problem found.
 */
export function getArrangementAvailability(
  arrangement: OrganizerArrangement,
  inputs: ArrangementAvailabilityInputs,
): OrganizerArrangementAvailability {
  if (!isRecognisedArrangement(arrangement)) {
    return unavailable("unrecognised");
  }
  const { folders, queries, schema } = inputs;
  if (
    folders.state === "loading" ||
    queries.state === "loading" ||
    schema.state === "loading"
  ) {
    return { status: "pending" };
  }

  const { source } = arrangement;
  if (source.kind === "folder" && !folders.ids.includes(source.folderId)) {
    return unavailable("folder-missing");
  }
  if (source.kind === "smart-folder" && !queries.ids.includes(source.queryId)) {
    return unavailable("query-missing");
  }

  const problem =
    axisProblem(arrangement.rows, schema, "rows") ??
    axisProblem(arrangement.columns, schema, "columns");
  return problem ? unavailable(problem) : { status: "available" };
}
