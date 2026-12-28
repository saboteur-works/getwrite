/**
 * @module telling-order
 * A list of documents as written and in chronological order by one date field,
 * with each step where the telling jumps
 * (`specs/features/telling-and-date-order/`, SR-2, SR-6 and SR-7). The
 * Timeline's comparison and the Organizer share this one ordering. Pure, and
 * independent of locale and time zone.
 *
 * The caller supplies As written (resource-tree) order and narrows the list
 * first: every place and jump is worked out over the list given.
 */
//Last Updated: 2026-12-28

import { parseFlexibleDate, type FlexibleDate } from "./flexible-date";
import { compareFlexibleDates } from "./flexible-date-format";

/** What the ordering reads from a resource. */
export interface TellingDocument {
  id: string;
  /** `"folder"` takes no part; every other type is a document. */
  type: string;
  userMetadata?: Readonly<Record<string, unknown>>;
}

/**
 * Where a jump goes: `back` to a document earlier in chronological order,
 * `ahead` to a later one.
 */
export type JumpDirection = "back" | "ahead";

/**
 * A step, as written, from one dated document to the next dated one that is
 * not the next in chronological order (FR-288).
 */
export interface TellingJump {
  fromId: string;
  toId: string;
  direction: JumpDirection;
}

/** A document whose date is understood. */
export interface DatedEntry<T extends TellingDocument> {
  status: "dated";
  /** The object the caller passed in. */
  document: T;
  /** Place as written, from 1. */
  writtenPlace: number;
  /** Place in chronological order, from 1, counting dated documents only. */
  chronologicalPlace: number;
  date: FlexibleDate;
  /** The jump that arrives at this document, if the step to it is one. */
  jump: TellingJump | null;
}

/** A document with no date in the field, or one that is not understood. */
export interface UndatedEntry<T extends TellingDocument> {
  status: "undated";
  /** The object the caller passed in. */
  document: T;
  /** Place as written, from 1. */
  writtenPlace: number;
  /**
   * The stored value that is not understood, as text, or null when there is no
   * value. Test against null, not for truth.
   */
  notUnderstood: string | null;
}

/** One document's entry. */
export type TellingEntry<T extends TellingDocument> =
  | DatedEntry<T>
  | UndatedEntry<T>;

/** Both orders over one list of documents. */
export interface TellingOrder<T extends TellingDocument> {
  /** Every document, in As written order. */
  asWritten: TellingEntry<T>[];
  /** Dated documents by date; equal positions follow As written. */
  chronological: DatedEntry<T>[];
  /** Undated documents, in As written order. */
  undated: UndatedEntry<T>[];
  /** Jumps, in the As written order of the documents they arrive at. */
  jumps: TellingJump[];
}

/** A dated entry before the other dated documents have been looked at. */
type Unplaced<T extends TellingDocument> = Omit<
  DatedEntry<T>,
  "chronologicalPlace" | "jump"
>;

/** An entry before places and jumps are worked out. */
type Reading<T extends TellingDocument> = Unplaced<T> | UndatedEntry<T>;

/** Reads one document's value in the field. */
function readEntry<T extends TellingDocument>(
  document: T,
  writtenPlace: number,
  dateField: string,
): Reading<T> {
  const value = document.userMetadata?.[dateField];
  const date = parseFlexibleDate(value);
  if (date) return { status: "dated", document, writtenPlace, date };
  const isEmpty = value === undefined || value === null || value === "";
  const notUnderstood = isEmpty ? null : String(value);
  return { status: "undated", document, writtenPlace, notUnderstood };
}

/** The jump in the step between two dated documents, or null for none. */
function findJump(
  fromId: string,
  fromPlace: number,
  toId: string,
  toPlace: number,
): TellingJump | null {
  // Equal dates that are adjacent as written are also adjacent here, because
  // ties follow As written, so they never count.
  if (toPlace === fromPlace + 1) return null;
  const direction: JumpDirection = toPlace < fromPlace ? "back" : "ahead";
  return { fromId, toId, direction };
}

/**
 * Orders documents as written and by a date field, and finds the jumps.
 * Folders in the list are ignored.
 *
 * @param documents - In As written (resource-tree) order, already narrowed.
 * @param dateField - The `userMetadata` key to order by, such as `storyDate`,
 * `storyEndDate` or a custom date field's key.
 * @returns Both orders, the undated documents and the jumps.
 * @example
 * orderByTelling(documents, "storyDate").jumps[0]?.direction; // "back"
 */
export function orderByTelling<T extends TellingDocument>(
  documents: readonly T[],
  dateField: string,
): TellingOrder<T> {
  const readings = documents
    .filter((document) => document.type !== "folder")
    .map((document, index) => readEntry(document, index + 1, dateField));

  // The sort is stable, so equal positions stay as written.
  const places = new Map<Reading<T>, number>(
    readings
      .filter((entry): entry is Unplaced<T> => entry.status === "dated")
      .sort((a, b) => compareFlexibleDates(a.date, b.date))
      .map((entry, index) => [entry, index + 1]),
  );

  let previous: DatedEntry<T> | undefined;
  const asWritten = readings.map((entry): TellingEntry<T> => {
    if (entry.status === "undated") return entry;
    const chronologicalPlace = places.get(entry) ?? 0;
    const jump = previous
      ? findJump(
          previous.document.id,
          previous.chronologicalPlace,
          entry.document.id,
          chronologicalPlace,
        )
      : null;
    previous = { ...entry, chronologicalPlace, jump };
    return previous;
  });

  const dated = asWritten.filter(
    (entry): entry is DatedEntry<T> => entry.status === "dated",
  );
  return {
    asWritten,
    chronological: [...dated].sort(
      (a, b) => a.chronologicalPlace - b.chronologicalPlace,
    ),
    undated: asWritten.filter(
      (entry): entry is UndatedEntry<T> => entry.status === "undated",
    ),
    jumps: dated.flatMap((entry) => (entry.jump ? [entry.jump] : [])),
  };
}
