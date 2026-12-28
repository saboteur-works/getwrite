/**
 * @module telling-gap
 * The gap between two Event Dates, and each document's gap from the last dated
 * document as written (`specs/features/telling-and-date-order/`, SR-10 and
 * SR-11; FR-297 for the wording). Pure, built on the minute positions of
 * `flexible-date`, and free of time zones.
 */
//Last Updated: 2026-12-28

import {
  minutesToCalendar,
  parseFlexibleDate,
  type FlexibleDate,
} from "./flexible-date";

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;
const MONTHS_PER_YEAR = 12;

/** The unit a gap is written in. */
type TellingGapUnit = "minutes" | "hours" | "days" | "months" | "years";

/** Two periods that overlap. */
interface SamePeriodGap {
  /** Discriminant. */
  kind: "same-period";
  /** Whether either date is approximate. */
  isApproximate: boolean;
  /** The gap in words. */
  text: string;
}

/** Two periods that do not overlap, and how far apart they can be. */
interface SpanGap {
  /** Discriminant. */
  kind: "span";
  /** `earlier` where the date goes back. */
  direction: "later" | "earlier";
  /** Unit of `shortest` and `longest`. */
  unit: TellingGapUnit;
  /** The fewest whole units the dates allow, which can be 0. */
  shortest: number;
  /** The most whole units the dates allow; `shortest` where only one is. */
  longest: number;
  /** Whether either date is approximate. */
  isApproximate: boolean;
  /** The gap in words, such as `about 29 to 40 years later`. */
  text: string;
}

/** The gap from one date to another. */
export type TellingGap = SamePeriodGap | SpanGap;

/** A document as the gaps need it. */
export interface GapDocument {
  /** The document's id. */
  id: string;
  /** Its stored Event Date, understood or not. */
  eventDate: unknown;
}

/** The document a gap is measured from. */
interface GapSource {
  /** Its id. */
  id: string;
  /**
   * Whether the gap must name it, which it must when an undated document stands
   * between the two.
   */
  isNamed: boolean;
}

/** A document's gap from the last dated document as written. */
export type DocumentGap =
  | {
      /** The document's id. */
      id: string;
      /** The gap from `measuredFrom` to this document. */
      gap: TellingGap;
      /** The last dated document before this one. */
      measuredFrom: GapSource;
    }
  | {
      /** The document's id. */
      id: string;
      /** None: the document is undated, or is the first dated one. */
      gap: null;
      /** None, as there is no gap. */
      measuredFrom: null;
    };

/** Two positions, the second no earlier than the first. */
interface Stretch {
  /** Position counted from. */
  from: number;
  /** Position counted to. */
  to: number;
}

/**
 * The position a date's period stops at when a gap is measured: a time is an
 * exact moment, anything coarser is its whole period.
 */
function lastPosition(date: FlexibleDate): number {
  return date.precision === "time" ? date.start : date.end;
}

/** Months on a line, and minutes into the month, of a position. */
function monthAndOffset(position: number): [number, number] {
  const { era, year, month, day, hour, minute } = minutesToCalendar(position);
  // 1 BCE is followed by 1 CE, so it takes the place of a year zero.
  const linearYear = era === "BCE" ? 1 - year : year;
  const offset = day * MINUTES_PER_DAY + hour * MINUTES_PER_HOUR + minute;
  return [linearYear * MONTHS_PER_YEAR + month - 1, offset];
}

/**
 * Whole calendar months in a stretch. A month is complete once the day and time
 * it started on are reached again.
 */
function wholeMonths({ from, to }: Stretch): number {
  const [fromMonth, fromOffset] = monthAndOffset(from);
  const [toMonth, toOffset] = monthAndOffset(to);
  return toMonth - fromMonth - (toOffset < fromOffset ? 1 : 0);
}

/** The unit for a gap, chosen by the longest it can be. */
function chooseUnit(longest: Stretch): TellingGapUnit {
  const minutes = longest.to - longest.from;
  if (minutes < MINUTES_PER_HOUR) return "minutes";
  if (minutes < 2 * MINUTES_PER_DAY) return "hours";
  return calendarUnit(longest);
}

/** Days, months or years, by the calendar months the stretch holds. */
function calendarUnit(stretch: Stretch): "days" | "months" | "years" {
  const months = wholeMonths(stretch);
  if (months < 2) return "days";
  return months < 2 * MONTHS_PER_YEAR ? "months" : "years";
}

/** Whole units in a stretch, rounded down. */
function countUnits(stretch: Stretch, unit: TellingGapUnit): number {
  const minutes = stretch.to - stretch.from;
  switch (unit) {
    case "minutes":
      return minutes;
    case "hours":
      return Math.floor(minutes / MINUTES_PER_HOUR);
    case "days":
      return Math.floor(minutes / MINUTES_PER_DAY);
    case "months":
      return wholeMonths(stretch);
    case "years":
      return Math.floor(wholeMonths(stretch) / MONTHS_PER_YEAR);
  }
}

/** A gap that is not `same period`, with its words. */
function writeSpan(parts: Omit<SpanGap, "kind" | "text">): SpanGap {
  const { direction, unit, shortest, longest, isApproximate } = parts;
  const isRange = shortest !== longest;
  const amount = isRange ? `${shortest} to ${longest}` : `${longest}`;
  const word = !isRange && longest === 1 ? unit.slice(0, -1) : unit;
  const about = isApproximate ? "about " : "";
  const text = `${about}${amount} ${word} ${direction}`;
  return { kind: "span", ...parts, text };
}

/**
 * The gap from one date to another. Two dates given to the day are one count,
 * from start to start, in days, months or years by its size; any others run
 * from the shortest to the longest they allow.
 *
 * @param from - The date measured from.
 * @param to - The date measured to; `earlier` when it comes before `from`.
 * @returns `same period` (`about the same period` where either date is
 *   approximate) for overlapping periods, otherwise the span.
 * @example
 * getDateGap(parseFlexibleDate("1847")!, parseFlexibleDate("1848")!).text;
 * // "0 to 2 years later"
 */
export function getDateGap(from: FlexibleDate, to: FlexibleDate): TellingGap {
  const isApproximate = from.isApproximate || to.isApproximate;
  // A time's parsed period is its one minute, so this holds for moments too.
  if (from.start < to.end && to.start < from.end) {
    const text = isApproximate ? "about the same period" : "same period";
    return { kind: "same-period", isApproximate, text };
  }
  const isBack = to.start < from.start;
  const [first, second] = isBack ? [to, from] : [from, to];
  const direction = isBack ? "earlier" : "later";
  if (from.precision === "day" && to.precision === "day") {
    const between = { from: first.start, to: second.start };
    const unit = calendarUnit(between);
    const count = countUnits(between, unit);
    const ends = { shortest: count, longest: count };
    return writeSpan({ direction, unit, ...ends, isApproximate });
  }
  const near = { from: lastPosition(first), to: second.start };
  const far = { from: first.start, to: lastPosition(second) };
  const unit = chooseUnit(far);
  const shortest = countUnits(near, unit);
  const longest = countUnits(far, unit);
  return writeSpan({ direction, unit, shortest, longest, isApproximate });
}

/**
 * Each document's gap from the last dated document as written. An absent date
 * and one that is not understood both make a document undated; a caller that
 * shows the stored text reads it from the document.
 *
 * @param documents - The documents in scope, in As written order.
 * @returns One entry per document, in the order given.
 * @example
 * getGapsAsWritten([
 *   { id: "a", eventDate: "1847-03-12" },
 *   { id: "b", eventDate: "1847-03-14" },
 * ])[1].gap?.text; // "2 days later"
 */
export function getGapsAsWritten(
  documents: readonly GapDocument[],
): DocumentGap[] {
  let previous: { id: string; date: FlexibleDate } | null = null;
  let hasUndatedSince = false;
  return documents.map(({ id, eventDate }): DocumentGap => {
    const date = parseFlexibleDate(eventDate);
    if (!date) {
      hasUndatedSince = true;
      return { id, gap: null, measuredFrom: null };
    }
    const entry: DocumentGap = previous
      ? {
          id,
          gap: getDateGap(previous.date, date),
          measuredFrom: { id: previous.id, isNamed: hasUndatedSince },
        }
      : { id, gap: null, measuredFrom: null };
    previous = { id, date };
    hasUndatedSince = false;
    return entry;
  });
}
