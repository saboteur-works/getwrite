/**
 * @module flexible-date-feedback
 * What a date box says about its text: how it was read, or why it was not
 * (`specs/features/flexible-dates/`, SR-9 and SR-10). Pure, and shared as
 * `flexible-date` is. It decides no meaning: only the reader says what is a
 * date, and the patterns here choose a message for text it rejected.
 */
//Last Updated: 2026-12-26

import {
  parseFlexibleDate,
  type DatePrecision,
  type FlexibleDate,
  type FlexibleDecade,
} from "./flexible-date";
import { formatDisplayDate } from "./flexible-date-format";

/**
 * Where the box is. A sidebar keeps text that is not understood, and says so; a
 * query condition cannot be saved with it.
 */
export type DateBoxPlace = "sidebar" | "query";

/** What to show below a date box. */
export interface DateFeedback {
  /** Whether the value is a date. */
  isUnderstood: boolean;
  /** The read-back, or the not-understood message. */
  message: string;
}

const PRECISION_NAMES: Record<DatePrecision, string> = {
  decade: "decade",
  year: "year",
  month: "month",
  day: "day",
  time: "day and time",
};

const KEPT_SENTENCE = "It will be kept as typed and left out of date order.";

// The patterns below match normalised text: trimmed, single spaces, lower case.
const APPROXIMATE_PREFIX =
  /^(?:circa|approximately|approx\.|about|ca\.|ca|c\.|c|~) ?/;
const ERA_WORDS = "bce|b\\.c\\.e\\.|bc|b\\.c\\.|ce|c\\.e\\.|ad|a\\.d\\.";
const ERA_AFTER = new RegExp(` (?:${ERA_WORDS})$`);
const AD_BEFORE = /^(?:ad|a\.d\.) /;
const TRAILING_TIME =
  /(?:, ?| at | |t)\d{1,2}:\d{2}(?: ?(?:am|pm|a\.m\.|p\.m\.))?$/;
const BARE_CENTURY = new RegExp(
  `^(?:the )?(?<adBefore>(?:ad|a\\.d\\.) )?(?<number>0|[1-9]\\d?00)(?:s|'s|’s)(?: (?<eraAfter>${ERA_WORDS}))?$`,
);
const DIGIT_GROUPS = /^\d+(?:[/. -]+\d+)+$/;
const ISO_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

/** The years a decade covers, such as `489 to 480 BCE`. */
function writeDecadeYears(decade: FlexibleDecade): string {
  const era = decade.era === "BCE" ? " BCE" : "";
  return `${decade.firstYear} to ${decade.lastYear}${era}`;
}

/**
 * The read-back of an understood date (SR-9). It names the era only when the
 * display form does not.
 */
function writeReadBack(date: FlexibleDate): string {
  const display = formatDisplayDate(date);
  const years =
    date.precision === "decade" ? ` (${writeDecadeYears(date)})` : "";
  // Whole words only: "CE" must not match inside "BCE".
  const isEraShown = new RegExp(`\\b${date.era}\\b`).test(display);
  const era = isEraShown ? "" : ` ${date.era}.`;
  const approximate = date.isApproximate ? " Approximate." : "";
  const precision = PRECISION_NAMES[date.precision];
  return `Read as ${precision}: ${display}${years}.${era}${approximate}`;
}

/**
 * The message for a multiple of 100 plus `s`, which could mean a century, or
 * null for other text.
 */
function explainCentury(body: string): string | null {
  const groups = BARE_CENTURY.exec(body)?.groups;
  if (!groups) return null;
  const { adBefore, eraAfter, number } = groups;
  if (adBefore && eraAfter) return null;
  const written = eraAfter?.startsWith("b") ? "BCE" : "CE";
  const typedEra = adBefore || eraAfter ? ` ${written}` : "";
  const neededEra = !typedEra && Number(number) < 1000 ? " CE" : typedEra;
  const suggestion = `the ${number}s decade${neededEra}`;
  const decade = parseFlexibleDate(suggestion);
  if (decade?.precision !== "decade") return null;
  return `Not understood. "${number}s${typedEra}" could mean a century, which GetWrite does not support yet. For ${writeDecadeYears(decade)}, write "${suggestion}".`;
}

/** Whether what is left without era and time is a date written in numbers. */
function isAllNumeric(body: string): boolean {
  const rest = body
    .replace(TRAILING_TIME, "")
    .replace(ERA_AFTER, "")
    .replace(AD_BEFORE, "");
  if (!DIGIT_GROUPS.test(rest) || ISO_SHAPE.test(rest)) return false;
  return rest.split(/[/. -]+/).some((group) => group.length <= 2);
}

/** Whether `CE` after the year or decade, so before any time, makes a date. */
function isMissingEra(body: string): boolean {
  const time = TRAILING_TIME.exec(body)?.[0] ?? "";
  const beforeTime = body.slice(0, body.length - time.length);
  return parseFlexibleDate(`${beforeTime} ce${time}`) !== null;
}

/** The message of the first row of SR-10 that fits rejected text. */
function explainRejection(text: string): string {
  const body = text
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(APPROXIMATE_PREFIX, "");
  const century = explainCentury(body);
  if (century) return century;
  if (isAllNumeric(body)) {
    return "Not understood. Write the month as a word, for example 12 March 1847.";
  }
  if (isMissingEra(body)) {
    return "Not understood. A year under 1000 needs CE or BCE, for example 850 CE.";
  }
  return "Not understood.";
}

/**
 * What to say below a date box holding a value, whether it is being typed or
 * was stored.
 *
 * @param value - The box's text, or a stored value; a non-string is never a
 * date.
 * @param place - Where the box is.
 * @returns Null when there is no value (absent, null or empty text).
 * @example
 * describeDateValue("1880s", "sidebar")?.message;
 * // "Read as decade: 1880s (1880 to 1889). CE."
 */
export function describeDateValue(
  value: unknown,
  place: DateBoxPlace,
): DateFeedback | null {
  if (value === undefined || value === null || value === "") return null;
  const date = parseFlexibleDate(value);
  if (date) return { isUnderstood: true, message: writeReadBack(date) };
  // Only spaces is an empty query box, as the save refusal says (SR-16).
  if (place === "query" && typeof value === "string" && value.trim() === "") {
    return { isUnderstood: false, message: "Enter a date." };
  }
  const reason =
    typeof value === "string" ? explainRejection(value) : "Not understood.";
  const message = place === "sidebar" ? `${reason} ${KEPT_SENTENCE}` : reason;
  return { isUnderstood: false, message };
}
