/**
 * @module flexible-date-format
 * How an understood date is written back: the stored form, the display form,
 * the value kept for typed text, and the one comparison
 * (`specs/features/flexible-dates/`, SR-5, SR-6, SR-7 and SR-13). Pure, shared
 * as `flexible-date` is, and independent of locale and time zone.
 */
//Last Updated: 2026-12-25

import {
  parseFlexibleDate,
  type DatePrecision,
  type FlexibleDate,
  type FlexibleDay,
  type FlexibleTime,
} from "./flexible-date";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Order of precisions that share a start: the broader comes first. */
const PRECISION_RANK: Record<DatePrecision, number> = {
  decade: 0,
  year: 1,
  month: 2,
  day: 3,
  time: 4,
};

/** A number with leading zeros up to `width` digits. */
function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

/** The era written after a year: none for a CE year of 1000 or more. */
function eraSuffix({ era, year }: FlexibleDate): string {
  if (era === "BCE") return " BCE";
  return year < 1000 ? " CE" : "";
}

/** `12 March 1847`, with the era where one is written. */
function writeNamedDay(date: FlexibleDay | FlexibleTime): string {
  const month = MONTH_NAMES[date.month - 1];
  return `${date.day} ${month} ${date.year}${eraSuffix(date)}`;
}

/** `21:30`, on the 24-hour clock. */
function writeClock(date: FlexibleTime): string {
  return `${pad(date.hour)}:${pad(date.minute)}`;
}

/** `1847-03-04`, for CE days only. */
function writeIsoDay(date: FlexibleDay | FlexibleTime): string {
  return `${pad(date.year, 4)}-${pad(date.month)}-${pad(date.day)}`;
}

/** A decade, year or month, which is stored as it is shown. */
function writeCoarseDate(
  date: Exclude<FlexibleDate, FlexibleDay | FlexibleTime>,
): string {
  switch (date.precision) {
    case "decade": {
      // "1800s" alone could mean a century.
      const explicit = date.year % 100 === 0 ? " decade" : "";
      return `${date.year}s${explicit}${eraSuffix(date)}`;
    }
    case "year":
      return `${date.year}${eraSuffix(date)}`;
    case "month":
      return `${MONTH_NAMES[date.month - 1]} ${date.year}${eraSuffix(date)}`;
  }
}

/** A date in its stored form, without the approximate mark. */
function writeStoredBody(date: FlexibleDate): string {
  switch (date.precision) {
    case "day":
      return date.era === "BCE" ? writeNamedDay(date) : writeIsoDay(date);
    case "time":
      return date.era === "BCE"
        ? `${writeNamedDay(date)} ${writeClock(date)}`
        : `${writeIsoDay(date)}T${writeClock(date)}`;
    default:
      return writeCoarseDate(date);
  }
}

/** A date in its display form, without the approximate mark. */
function writeDisplayBody(date: FlexibleDate): string {
  switch (date.precision) {
    case "day":
      return writeNamedDay(date);
    case "time":
      return `${writeNamedDay(date)}, ${writeClock(date)}`;
    default:
      return writeCoarseDate(date);
  }
}

/** Adds the approximate mark to a written date that carries it. */
function markApproximate(date: FlexibleDate, body: string): string {
  return date.isApproximate ? `c. ${body}` : body;
}

/**
 * The form an understood date is stored in. It reads back to the same date.
 *
 * @param date - A date from {@link parseFlexibleDate}.
 * @returns `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm` for a CE day or time, words
 * otherwise, prefixed `c. ` when approximate.
 * @example
 * formatStoredDate(parseFlexibleDate("about 4 March 1847")!); // "c. 1847-03-04"
 */
export function formatStoredDate(date: FlexibleDate): string {
  return markApproximate(date, writeStoredBody(date));
}

/**
 * The form an understood date is shown in, at the precision recorded. It reads
 * back to the same date and does not depend on the device.
 *
 * @param date - A date from {@link parseFlexibleDate}.
 * @returns For example `c. 1880s` or `4 March 850 CE, 21:30`.
 * @example
 * formatDisplayDate(parseFlexibleDate("1847-03-12")!); // "12 March 1847"
 */
export function formatDisplayDate(date: FlexibleDate): string {
  return markApproximate(date, writeDisplayBody(date));
}

/**
 * The value to store for typed text. It normalises any understood wording, so a
 * caller holding a value the writer did not change must not store this result.
 *
 * @param text - Text as typed.
 * @returns The stored form of an understood date, or else `text` exactly.
 * @example
 * toStoredDateValue("12 March 1847"); // "1847-03-12"
 * toStoredDateValue("the 1800s"); // "the 1800s"
 */
export function toStoredDateValue(text: string): string {
  const date = parseFlexibleDate(text);
  return date ? formatStoredDate(date) : text;
}

/**
 * Orders dates by where their period starts, then from broader to finer. The
 * approximate mark is ignored.
 *
 * @param a - A date.
 * @param b - Another date.
 * @returns Negative when `a` comes first, positive when `b` does, and 0 for
 * equal positions, which the caller orders by the resource tree.
 * @example
 * dates.sort(compareFlexibleDates); // a stable sort of dates in tree order
 */
export function compareFlexibleDates(a: FlexibleDate, b: FlexibleDate): number {
  return (
    a.start - b.start ||
    PRECISION_RANK[a.precision] - PRECISION_RANK[b.precision]
  );
}
