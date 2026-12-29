/**
 * @module field-key-references
 *
 * Pure rewrites of the stored references to a metadata field's key, for "Rename
 * key". The server applies them to what is on disk and the client applies the
 * same ones to what it holds, so both read alike afterwards.
 *
 * Every function returns its input unchanged (the same object) when there is
 * nothing to rewrite, and keeps whatever it does not recognise.
 *
 * No React, JSX, JSON import or `node:*`: reachable from client and server.
 */
import { INTRINSIC_FIELD_KEYS } from "./query-intrinsics";
import { isRecognisedArrangement } from "./organizer-arrangement-recognition";
import type {
  OrganizerArrangement,
  OrganizerAxis,
} from "./organizer-grid-types";
import type { MetadataSchema } from "./types";

/** A field key's old and new name. */
export interface FieldKeyRename {
  oldKey: string;
  newKey: string;
}

/** What a rename did to the references, reported to the caller. */
export interface FieldKeyRenameOutcome {
  /** Whether references by key resolved to the renamed field and moved. */
  referencesFollowed: boolean;
  /**
   * Whether another field still holds the old key, so values were copied to the
   * new key and left under the old one too.
   */
  isOldKeyKept: boolean;
  /** Stored items that could not be updated, named by project-relative path. */
  referencesNotUpdated: string[];
}

/**
 * The values held under field keys, after a rename: the value under the old key
 * moves to the new one, or is copied there when another field still holds the
 * old key. Returns `values` itself when it has nothing under the old key.
 */
export function renameValueKey<V>(
  values: Record<string, V>,
  { oldKey, newKey }: FieldKeyRename,
  isOldKeyKept: boolean,
): Record<string, V> {
  if (!(oldKey in values)) return values;
  const next = { ...values, [newKey]: values[oldKey] };
  if (!isOldKeyKept) delete next[oldKey];
  return next;
}

/** Query leaf operators that name a field. */
const FIELD_OPS: ReadonlySet<string> = new Set([
  "eq",
  "ne",
  "lt",
  "gt",
  "gte",
  "lte",
  "in",
  "exists",
  "contains",
  "matches",
]);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Whether a reference to `key` resolves to the field in `groupId`, judged on
 * the schema before the rename. A key can be held by more than one group, and a
 * reference then means the first in group order.
 */
export function resolvesToFieldInGroup(
  schema: MetadataSchema,
  groupId: string,
  key: string,
): boolean {
  const first = schema.groups.find((group) =>
    group.fields.some((field) => field.key === key),
  );
  return first?.id === groupId;
}

/**
 * Whether a query can follow the rename. A query field named like a built-in
 * one means the built-in, so neither name may be one.
 */
export function canQueriesFollow({ oldKey, newKey }: FieldKeyRename): boolean {
  return !INTRINSIC_FIELD_KEYS.has(oldKey) && !INTRINSIC_FIELD_KEYS.has(newKey);
}

/** Whether any condition of a stored query names `key`. */
export function queryNamesField(ast: unknown, key: string): boolean {
  return renameQueryField(ast, { oldKey: key, newKey: `${key}\u0000` }) !== ast;
}

/** Renames the field of every condition that names it, at any depth. */
export function renameQueryField<T>(ast: T, rename: FieldKeyRename): T {
  if (!isObject(ast)) return ast;
  const { op, children, child, field } = ast;
  if ((op === "and" || op === "or") && Array.isArray(children)) {
    const next = children.map((c) => renameQueryField(c, rename));
    return next.some((c, i) => c !== children[i])
      ? ({ ...ast, children: next } as T)
      : ast;
  }
  if (op === "not") {
    const next = renameQueryField(child, rename);
    return next !== child ? ({ ...ast, child: next } as T) : ast;
  }
  return typeof op === "string" && FIELD_OPS.has(op) && field === rename.oldKey
    ? ({ ...ast, field: rename.newKey } as T)
    : ast;
}

/**
 * {@link renameQueryField} for a query held as typed JSON text, which may not
 * parse yet. Only `"field": "<oldKey>"` changes; the rest stays as typed.
 */
export function renameQueryFieldInText(
  text: string,
  { oldKey, newKey }: FieldKeyRename,
): string {
  const name = JSON.stringify(oldKey).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(
    new RegExp(`("field"\\s*:\\s*)${name}`, "g"),
    (_match, label: string) => `${label}${JSON.stringify(newKey)}`,
  );
}

/** Renames the field of one Rows or Columns choice, if it names one. */
export function renameAxisField<T extends OrganizerAxis | string | null>(
  axis: T,
  { oldKey, newKey }: FieldKeyRename,
): T {
  if (!isObject(axis)) return axis;
  if (axis.kind !== "field" && axis.kind !== "chronological") return axis;
  return axis.key === oldKey
    ? ({ ...(axis as Record<string, unknown>), key: newKey } as T)
    : axis;
}

/**
 * Renames the Rows and Columns field of a recognised arrangement. One this
 * version does not recognise is kept as it is (SR-27).
 */
export function renameArrangementField(
  arrangement: OrganizerArrangement,
  rename: FieldKeyRename,
): OrganizerArrangement {
  if (!isRecognisedArrangement(arrangement)) return arrangement;
  const rows = renameAxisField(arrangement.rows, rename);
  const columns = renameAxisField(arrangement.columns, rename);
  return rows === arrangement.rows && columns === arrangement.columns
    ? arrangement
    : { ...arrangement, rows, columns };
}

/** Renames the field an Organizer card body shows. */
export function renameCardBodyField<T extends { fieldKey?: string }>(
  cardBody: T,
  { oldKey, newKey }: FieldKeyRename,
): T {
  return cardBody.fieldKey === oldKey
    ? { ...cardBody, fieldKey: newKey }
    : cardBody;
}
