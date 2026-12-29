/**
 * @module organizer-arrangement-recognition
 *
 * Whether a stored Organizer arrangement holds only values and fields this
 * version knows (telling-and-date-order SR-27). An unrecognised one is never
 * applied or rewritten. Shared by the availability check and the field-key
 * rename.
 *
 * No React, JSX, JSON import or `node:*`: reachable from client and server.
 */
import type {
  OrganizerArrangement,
  OrganizerAxis,
  OrganizerSource,
} from "./organizer-grid-types";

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
 * Whether this version knows everything a stored arrangement holds. Nothing
 * else of an unrecognised one is read.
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
