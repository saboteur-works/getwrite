/**
 * @module flexible-date
 * The one reader of date text (decade, year, month, day or day with a time,
 * approximate or not, BCE or CE) and the calendar arithmetic behind it
 * (`specs/features/flexible-dates/`, SR-1 to SR-4). Pure, and shared by the web
 * app, the native backends and the CLI.
 *
 * Positions are whole minutes counted from 00:00 on 1 January 1 CE in the
 * Gregorian calendar, applied to all years, with no time zone. Years are
 * numbered as historians do: 1 BCE is followed by 1 CE.
 */
//Last Updated: 2026-12-29

/** Era of a year. */
export type DateEra = "BCE" | "CE";

/** How precisely a date is recorded; `time` is a day with a time of day. */
export type DatePrecision = "decade" | "year" | "month" | "day" | "time";

/** A minute on the calendar. */
export interface CalendarPoint {
  /** Era of `year`. */
  era: DateEra;
  /** Year within the era, 1 or more. */
  year: number;
  /** Month, 1 to 12. */
  month: number;
  /** Day of the month, from 1. */
  day: number;
  /** Hour, 0 to 23. */
  hour: number;
  /** Minute, 0 to 59. */
  minute: number;
}

/** What every understood date carries. */
interface FlexibleDateBase {
  /** Era the date was written in. */
  era: DateEra;
  /** Whether the writer marked the date as approximate. */
  isApproximate: boolean;
  /** Position: the first minute of the period. */
  start: number;
  /** The first minute after the period. */
  end: number;
}

/** A decade, such as `1880s` or `480s BCE`. */
export interface FlexibleDecade extends FlexibleDateBase {
  /** Discriminant. */
  precision: "decade";
  /** The number written before the `s`; 0 for the first decade of an era. */
  year: number;
  /** Year, in `era`, that the decade begins with (489 for `480s BCE`). */
  firstYear: number;
  /** Year, in `era`, that the decade ends with (480 for `480s BCE`). */
  lastYear: number;
}

/** A year. */
interface FlexibleYear extends FlexibleDateBase {
  /** Discriminant. */
  precision: "year";
  /** Year within the era. */
  year: number;
}

/** A month. */
interface FlexibleMonth extends FlexibleDateBase {
  /** Discriminant. */
  precision: "month";
  /** Year within the era. */
  year: number;
  /** Month, 1 to 12. */
  month: number;
}

/** A day. */
export interface FlexibleDay extends FlexibleDateBase {
  /** Discriminant. */
  precision: "day";
  /** Year within the era. */
  year: number;
  /** Month, 1 to 12. */
  month: number;
  /** Day of the month. */
  day: number;
}

/** A day with a time of day. */
export interface FlexibleTime extends FlexibleDateBase {
  /** Discriminant. */
  precision: "time";
  /** Year within the era. */
  year: number;
  /** Month, 1 to 12. */
  month: number;
  /** Day of the month. */
  day: number;
  /** Hour, 0 to 23. */
  hour: number;
  /** Minute, 0 to 59. */
  minute: number;
}

/** An understood date. */
export type FlexibleDate =
  | FlexibleDecade
  | FlexibleYear
  | FlexibleMonth
  | FlexibleDay
  | FlexibleTime;

const MINUTES_PER_DAY = 1440;
/** Days in the Gregorian calendar's 400-year cycle. */
const DAYS_PER_CYCLE = 146097;
/** Days from 1 March of year 0 (the cycle's origin) to 1 January 1 CE. */
const EPOCH_OFFSET_DAYS = 306;

/** Numbers a year on a line with a zero: 1 BCE is 0, 2 BCE is -1. */
function toLinearYear(era: DateEra, year: number): number {
  return era === "BCE" ? 1 - year : year;
}

/** Days from 1 January 1 CE; a day past the month's end rolls over. */
function daysFromEpoch(linearYear: number, month: number, day: number): number {
  // Counting years from 1 March puts the leap day last.
  const marchYear = month <= 2 ? linearYear - 1 : linearYear;
  const cycle = Math.floor(marchYear / 400);
  const yearOfCycle = marchYear - cycle * 400;
  const dayOfYear = Math.floor((153 * ((month + 9) % 12) + 2) / 5) + day - 1;
  const dayOfCycle =
    yearOfCycle * 365 +
    Math.floor(yearOfCycle / 4) -
    Math.floor(yearOfCycle / 100) +
    dayOfYear;
  return cycle * DAYS_PER_CYCLE + dayOfCycle - EPOCH_OFFSET_DAYS;
}

/**
 * The position of a calendar minute.
 *
 * @param point - A calendar minute; its fields are not range checked.
 * @returns Minutes from 00:00 on 1 January 1 CE, negative before it.
 * @example
 * calendarToMinutes({ era: "CE", year: 1, month: 1, day: 2, hour: 0, minute: 0 }); // 1440
 */
export function calendarToMinutes(point: CalendarPoint): number {
  const days = daysFromEpoch(
    toLinearYear(point.era, point.year),
    point.month,
    point.day,
  );
  return days * MINUTES_PER_DAY + point.hour * 60 + point.minute;
}

/**
 * The calendar minute at a position; the inverse of {@link calendarToMinutes}.
 *
 * @param minutes - Whole minutes from 00:00 on 1 January 1 CE.
 * @returns The calendar minute. Its year is not limited to 9999.
 * @example
 * minutesToCalendar(-1).era; // "BCE"
 */
export function minutesToCalendar(minutes: number): CalendarPoint {
  const days = Math.floor(minutes / MINUTES_PER_DAY);
  const minuteOfDay = minutes - days * MINUTES_PER_DAY;
  const shifted = days + EPOCH_OFFSET_DAYS;
  const cycle = Math.floor(shifted / DAYS_PER_CYCLE);
  const dayOfCycle = shifted - cycle * DAYS_PER_CYCLE;
  const yearOfCycle = Math.floor(
    (dayOfCycle -
      Math.floor(dayOfCycle / 1460) +
      Math.floor(dayOfCycle / 36524) -
      Math.floor(dayOfCycle / 146096)) /
      365,
  );
  const dayOfYear =
    dayOfCycle -
    (365 * yearOfCycle +
      Math.floor(yearOfCycle / 4) -
      Math.floor(yearOfCycle / 100));
  const marchMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const month = marchMonth < 10 ? marchMonth + 3 : marchMonth - 9;
  const linearYear = yearOfCycle + cycle * 400 + (month <= 2 ? 1 : 0);
  return {
    era: linearYear > 0 ? "CE" : "BCE",
    year: linearYear > 0 ? linearYear : 1 - linearYear,
    month,
    day: dayOfYear - Math.floor((153 * marchMonth + 2) / 5) + 1,
    hour: Math.floor(minuteOfDay / 60),
    minute: minuteOfDay % 60,
  };
}

/** Days in a month of a linear year. */
function daysInMonth(linearYear: number, month: number): number {
  const nextMonth =
    month === 12
      ? daysFromEpoch(linearYear + 1, 1, 1)
      : daysFromEpoch(linearYear, month + 1, 1);
  return nextMonth - daysFromEpoch(linearYear, month, 1);
}

const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

// The patterns below match normalised text: trimmed, single spaces, lower case.
const APPROXIMATE_PREFIX =
  /^(?:circa|approximately|approx\.|about|ca\.|ca|c\.|c|~) ?/;
const MONTH = `(?<month>${[
  ...MONTH_NAMES,
  "sept",
  ...MONTH_NAMES.map((name) => name.slice(0, 3)),
].join("|")})\\.?`;
const AD_BEFORE = "(?:(?<adBefore>ad|a\\.d\\.) )?";
const ERA_AFTER =
  "(?: (?<eraAfter>bce|b\\.c\\.e\\.|bc|b\\.c\\.|ce|c\\.e\\.|ad|a\\.d\\.))?";
const YEAR = `${AD_BEFORE}(?<year>[1-9]\\d{0,3})${ERA_AFTER}`;
const DAY_NUMBER = "(?<day>\\d{1,2})(?<ordinal>st|nd|rd|th)?";
const TIME =
  "(?:(?:, ?| at | )(?<hour>\\d{1,2}):(?<minute>\\d{2})(?: ?(?<half>am|pm|a\\.m\\.|p\\.m\\.))?)?";

const YEAR_PATTERN = new RegExp(`^${YEAR}$`);
const MONTH_PATTERN = new RegExp(`^${MONTH},? ${YEAR}$`);
const DECADE_PATTERN = new RegExp(
  `^(?:the )?${AD_BEFORE}(?<decade>0|[1-9]\\d{0,2}0)(?:s|'s|’s)(?<explicit> decade)?${ERA_AFTER}$`,
);
const DAY_PATTERNS = [
  new RegExp(`^${DAY_NUMBER} ${MONTH},? ${YEAR}${TIME}$`),
  new RegExp(`^${MONTH} ${DAY_NUMBER},? ${YEAR}${TIME}$`),
];
const ISO_DATE = "^(?<year>\\d{4})-(?<monthNumber>\\d{2})-(?<day>\\d{2})";
const ISO_PATTERNS = [
  new RegExp(`${ISO_DATE}t(?<hour>\\d{2}):(?<minute>\\d{2})$`),
  new RegExp(`${ISO_DATE}${TIME}$`),
];

/** Named groups of a match; an optional group that did not take part is absent. */
type Groups = Partial<Record<string, string>>;

/** The parts of a date that the approximate prefix does not decide. */
type ExactDate<T extends FlexibleDate = FlexibleDate> = T extends FlexibleDate
  ? Omit<T, "isApproximate">
  : never;

/** A written year and its era. */
interface EraYear {
  era: DateEra;
  year: number;
}

/**
 * The year and its era, or null when the era is written twice, or is missing
 * from a year under 1000.
 */
function readEraYear(groups: Groups, digits: string): EraYear | null {
  const { adBefore, eraAfter } = groups;
  if (adBefore && eraAfter) return null;
  const year = Number(digits);
  if (!adBefore && !eraAfter && year < 1000) return null;
  return { era: eraAfter?.startsWith("b") ? "BCE" : "CE", year };
}

/** Midnight at the start of a day of a linear year, in minutes. */
function startOfDay(linearYear: number, month: number, day: number): number {
  return daysFromEpoch(linearYear, month, day) * MINUTES_PER_DAY;
}

function readDecade(groups: Groups): ExactDate<FlexibleDecade> | null {
  const eraYear = readEraYear(groups, groups.decade ?? "");
  if (!eraYear) return null;
  const { era, year } = eraYear;
  // "1800s" alone could mean a century.
  if (year % 100 === 0 && !groups.explicit) return null;
  const low = Math.max(year, 1);
  const high = year + 9;
  const firstYear = era === "BCE" ? high : low;
  const lastYear = era === "BCE" ? low : high;
  return {
    precision: "decade",
    era,
    year,
    firstYear,
    lastYear,
    start: startOfDay(toLinearYear(era, firstYear), 1, 1),
    end: startOfDay(toLinearYear(era, lastYear) + 1, 1, 1),
  };
}

function readYear(groups: Groups): ExactDate<FlexibleYear> | null {
  const eraYear = readEraYear(groups, groups.year ?? "");
  if (!eraYear) return null;
  const linearYear = toLinearYear(eraYear.era, eraYear.year);
  return {
    precision: "year",
    ...eraYear,
    start: startOfDay(linearYear, 1, 1),
    end: startOfDay(linearYear + 1, 1, 1),
  };
}

/** The month number of a name, abbreviated or not. */
function monthNumber(name: string): number {
  const prefix = name.slice(0, 3);
  return MONTH_NAMES.findIndex((full) => full.startsWith(prefix)) + 1;
}

function readMonth(groups: Groups): ExactDate<FlexibleMonth> | null {
  const eraYear = readEraYear(groups, groups.year ?? "");
  if (!eraYear) return null;
  const linearYear = toLinearYear(eraYear.era, eraYear.year);
  const month = monthNumber(groups.month ?? "");
  const start = startOfDay(linearYear, month, 1);
  const end = start + daysInMonth(linearYear, month) * MINUTES_PER_DAY;
  return { precision: "month", ...eraYear, month, start, end };
}

/** Whether a suffix, when written, is the one English gives the number. */
function isOrdinalCorrect(day: number, suffix: string | undefined): boolean {
  if (!suffix) return true;
  const isTeen = day % 100 >= 11 && day % 100 <= 13;
  const expected = isTeen ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return suffix === expected;
}

/** Minutes after midnight, or null for a time no clock shows. */
function readMinuteOfDay(groups: Groups): number | null {
  const hour = Number(groups.hour);
  const minute = Number(groups.minute);
  const { half } = groups;
  if (minute > 59) return null;
  if (!half) return hour > 23 ? null : hour * 60 + minute;
  if (hour < 1 || hour > 12) return null;
  return ((hour % 12) + (half.startsWith("p") ? 12 : 0)) * 60 + minute;
}

/** Adds the time of day, when one is written, to a valid day. */
function readDayOrTime(
  groups: Groups,
  eraYear: EraYear,
  month: number,
): ExactDate<FlexibleDay | FlexibleTime> | null {
  const day = Number(groups.day);
  const linearYear = toLinearYear(eraYear.era, eraYear.year);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(linearYear, month)) return null;
  const midnight = startOfDay(linearYear, month, day);
  const date = { ...eraYear, month, day };
  if (groups.hour === undefined) {
    const end = midnight + MINUTES_PER_DAY;
    return { precision: "day", ...date, start: midnight, end };
  }
  const minuteOfDay = readMinuteOfDay(groups);
  if (minuteOfDay === null) return null;
  const start = midnight + minuteOfDay;
  return {
    precision: "time",
    ...date,
    hour: Math.floor(minuteOfDay / 60),
    minute: minuteOfDay % 60,
    start,
    end: start + 1,
  };
}

/** A day written with a month name. */
function readNamedDay(groups: Groups): ExactDate | null {
  const eraYear = readEraYear(groups, groups.year ?? "");
  if (!eraYear) return null;
  if (!isOrdinalCorrect(Number(groups.day), groups.ordinal)) return null;
  return readDayOrTime(groups, eraYear, monthNumber(groups.month ?? ""));
}

/** A `YYYY-MM-DD` day: CE, and needing no era under 1000. */
function readIsoDay(groups: Groups): ExactDate | null {
  const year = Number(groups.year);
  if (year < 1) return null;
  const month = Number(groups.monthNumber);
  return readDayOrTime(groups, { era: "CE", year }, month);
}

/** Each form of the grammar with its reader; no text matches two forms. */
const FORMS: ReadonlyArray<[RegExp, (groups: Groups) => ExactDate | null]> = [
  ...ISO_PATTERNS.map((pattern): [RegExp, typeof readIsoDay] => [
    pattern,
    readIsoDay,
  ]),
  ...DAY_PATTERNS.map((pattern): [RegExp, typeof readNamedDay] => [
    pattern,
    readNamedDay,
  ]),
  [MONTH_PATTERN, readMonth],
  [YEAR_PATTERN, readYear],
  [DECADE_PATTERN, readDecade],
];

/**
 * The form the Scrivener importer stores, matched against the value exactly as
 * it is: `YYYY-MM-DD HH:MM:SS[.fffff] ±HHMM`.
 */
const SCRIVENER_PATTERN = new RegExp(
  `${ISO_DATE} (?<hour>\\d{2}):(?<minute>\\d{2}):(?<second>\\d{2})(?:\\.\\d+)? [+-]\\d{4}$`,
);

/**
 * A stored Scrivener date: the day and time as written. Positions are whole
 * minutes with no time zone, so the seconds and the offset are not used.
 */
function readScrivenerTime(value: string): FlexibleDate | null {
  const groups: Groups | undefined = SCRIVENER_PATTERN.exec(value)?.groups;
  if (!groups || Number(groups.second) > 59) return null;
  const date = readIsoDay(groups);
  return date && { ...date, isApproximate: false };
}

/**
 * Reads a date value: typed text, a template value or a stored value. Only a
 * whole string in the grammar of SR-2, or exactly in the form a Scrivener
 * import stores, is a date.
 *
 * @param value - Anything; a non-string is never a date.
 * @returns The date, or null when the value is not understood. Null is also the
 * answer for an empty or absent value, so a caller that must tell "no date"
 * from text it has to keep checks the value itself.
 * @example
 * parseFlexibleDate("c. 12 March 44 BCE")?.precision; // "day"
 * parseFlexibleDate("03/04/1850"); // null
 */
export function parseFlexibleDate(value: unknown): FlexibleDate | null {
  if (typeof value !== "string") return null;
  const imported = readScrivenerTime(value);
  if (imported) return imported;
  const text = value.trim().replace(/\s+/g, " ").toLowerCase();
  const body = text.replace(APPROXIMATE_PREFIX, "");
  const isApproximate = body !== text;
  for (const [pattern, read] of FORMS) {
    const match = pattern.exec(body);
    if (!match) continue;
    const date = read(match.groups ?? {});
    return date && { ...date, isApproximate };
  }
  return null;
}
