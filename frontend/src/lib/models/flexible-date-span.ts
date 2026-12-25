/**
 * @module flexible-date-span
 * Where a dated item ends: the Event End Date worked out from a Duration, and
 * the extent a Timeline draws (`specs/features/flexible-dates/`, SR-12 and
 * SR-18). Pure, shared as `flexible-date` is, and free of time zones.
 */
//Last Updated: 2026-12-25

import {
  calendarToMinutes,
  minutesToCalendar,
  parseFlexibleDate,
  type FlexibleDate,
  type FlexibleDay,
  type FlexibleTime,
} from "./flexible-date";
import { formatDisplayDate, formatStoredDate } from "./flexible-date-format";

const MINUTES_PER_DAY = 1440;
/** The last year a stored date can be written with. */
const LAST_YEAR = 9999;

/** A date precise enough to add a Duration to. */
type DayOrTime = FlexibleDay | FlexibleTime;

/**
 * The Event End Date worked out for an item, or why there is none. The reasons
 * are checked in the order listed.
 */
export type WorkedOutEnd =
  /** An end is stored, whether or not it is understood. */
  | { status: "stored-end" }
  /** The start is absent or not understood. */
  | { status: "no-start" }
  /** The start is coarser than a day. */
  | {
      status: "too-vague";
      /** Whether there is a Duration that was left unused. */
      hasDuration: boolean;
    }
  /** There is no Duration, or the value is not a number. */
  | { status: "no-duration" }
  /** The end would fall in a year that no stored date can hold. */
  | { status: "out-of-range" }
  | {
      status: "worked-out";
      /** The end, at the start's precision and with its approximate mark. */
      date: FlexibleDay | FlexibleTime;
      /** `date` in its stored form. */
      stored: string;
      /** `date` in its display form. */
      display: string;
    };

/** The stretch of the axis an item covers, in `calendarToMinutes` positions. */
export interface DateExtent {
  /** The item's start date. */
  date: FlexibleDate;
  /** Position of the start. */
  start: number;
  /**
   * Where the item stops: the minute after its last, or a timed end's own
   * position. Equal to `start` for a zero length.
   */
  end: number;
  /**
   * What decided `end`: a stored end date, the Duration, or, with neither, the
   * start's own period.
   */
  endSource: "stored" | "duration" | "period";
  /** The end date that is drawn, absent when `endSource` is `period`. */
  endDate?: FlexibleDate;
  /** Whether the start or the drawn end is coarser than a day or approximate. */
  isVague: boolean;
}

/** An end date and the position it takes an item to. */
type DrawnEnd = Pick<DateExtent, "end" | "endSource"> & {
  /** The end date drawn. */
  endDate: FlexibleDate;
};

/** A Duration and the end it leads to. */
interface DurationEnd {
  /** The exact end position, `Duration` minutes after the start. */
  end: number;
  /** The end as a date, cut to the start's precision. */
  date: DayOrTime;
}

/** Whether a stored end is one: anything but absent, null or empty. */
function hasStoredEnd(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

/** Whether a date is precise enough to add a Duration to. */
function isDayOrTime(date: FlexibleDate): date is DayOrTime {
  return date.precision === "day" || date.precision === "time";
}

/** Whether a date is coarser than a day or approximate. */
function isVagueDate(date: FlexibleDate): boolean {
  return !isDayOrTime(date) || date.isApproximate;
}

/** A Duration in minutes, held as a number or as text, or null. */
function readDuration(value: unknown): number | null {
  const isText = typeof value === "string" && value.trim() !== "";
  if (!isText && typeof value !== "number") return null;
  const minutes = Number(value);
  return Number.isFinite(minutes) ? minutes : null;
}

/**
 * The day or minute at a position, at the precision of `start`, or null past
 * the years a stored date can hold.
 */
function dateAt(position: number, start: DayOrTime): DayOrTime | null {
  const point = minutesToCalendar(Math.floor(position));
  // Written so that a year that is not a number fails too.
  if (!(point.year <= LAST_YEAR)) return null;
  const { era, year, month, day, hour, minute } = point;
  const { isApproximate } = start;
  const shared = { era, year, month, day, isApproximate };
  if (start.precision === "time") {
    const first = calendarToMinutes(point);
    const end = first + 1;
    return { precision: "time", ...shared, hour, minute, start: first, end };
  }
  const midnight = calendarToMinutes({ ...point, hour: 0, minute: 0 });
  const end = midnight + MINUTES_PER_DAY;
  return { precision: "day", ...shared, start: midnight, end };
}

/** The end a Duration leads to, or null when no stored date can hold it. */
function addDuration(start: DayOrTime, minutes: number): DurationEnd | null {
  const end = start.start + minutes;
  const date = dateAt(end, start);
  return date && { end, date };
}

/**
 * Works out the Event End Date from a Duration, by calendar arithmetic.
 *
 * @param startValue - The stored Event Date.
 * @param endValue - The stored Event End Date; anything but absent, null or
 * empty means none is worked out.
 * @param duration - The Duration in minutes, a number or numeric text.
 * @returns The end with its stored and display forms, or why there is none.
 * @example
 * workOutEndDate("c. 1847-03-01", undefined, 1440); // stored "c. 1847-03-02"
 */
export function workOutEndDate(
  startValue: unknown,
  endValue: unknown,
  duration: unknown,
): WorkedOutEnd {
  if (hasStoredEnd(endValue)) return { status: "stored-end" };
  const start = parseFlexibleDate(startValue);
  if (!start) return { status: "no-start" };
  const minutes = readDuration(duration);
  if (!isDayOrTime(start)) {
    return { status: "too-vague", hasDuration: minutes !== null };
  }
  if (minutes === null) return { status: "no-duration" };
  const result = addDuration(start, minutes);
  if (!result) return { status: "out-of-range" };
  return {
    status: "worked-out",
    date: result.date,
    stored: formatStoredDate(result.date),
    display: formatDisplayDate(result.date),
  };
}

/** A stored end that can be drawn from `start`, or null. */
function readStoredEnd(start: FlexibleDate, value: unknown): DrawnEnd | null {
  const endDate = parseFlexibleDate(value);
  if (!endDate || endDate.end <= start.start) return null;
  const end = endDate.precision === "time" ? endDate.start : endDate.end;
  return { end, endDate, endSource: "stored" };
}

/** A worked-out end that can be drawn from `start`, or null. */
function readDurationEnd(
  start: FlexibleDate,
  duration: unknown,
): DrawnEnd | null {
  const minutes = readDuration(duration);
  // A negative Duration ends before the start, so there is nothing to draw.
  if (!isDayOrTime(start) || minutes === null || minutes < 0) return null;
  const result = addDuration(start, minutes);
  return (
    result && { end: result.end, endDate: result.date, endSource: "duration" }
  );
}

/**
 * The extent of a dated item. A worked-out end makes it exactly the Duration
 * long, which stops short of the worked-out day of a day start.
 *
 * @param startValue - The stored Event Date.
 * @param endValue - The stored Event End Date.
 * @param duration - The Duration in minutes, used only with no stored end.
 * @returns The extent, or null when the start is not understood.
 * @example
 * getDateExtent("1847-03-01", undefined, 1440)?.endSource; // "duration"
 */
export function getDateExtent(
  startValue: unknown,
  endValue: unknown,
  duration: unknown,
): DateExtent | null {
  const date = parseFlexibleDate(startValue);
  if (!date) return null;
  const drawn = hasStoredEnd(endValue)
    ? readStoredEnd(date, endValue)
    : readDurationEnd(date, duration);
  const isVague =
    isVagueDate(date) || (drawn !== null && isVagueDate(drawn.endDate));
  const period = { end: date.end, endSource: "period" as const };
  return { date, start: date.start, ...(drawn ?? period), isVague };
}
