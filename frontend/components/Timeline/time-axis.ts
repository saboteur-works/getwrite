/**
 * @module time-axis
 * The Timeline's time axis over date positions, the whole minutes of
 * `flexible-date`: bounds, tick positions and tick labels, for BCE and for
 * spans from minutes to millennia (SR-17). Pure, and independent of locale and
 * time zone.
 */
//Last Updated: 2026-12-25

import {
  calendarToMinutes,
  minutesToCalendar,
  type CalendarPoint,
} from "../../src/lib/models/flexible-date";

/** The positions the two ends of the axis stand for. */
export interface TimeAxisBounds {
  /** Position at the left edge. */
  start: number;
  /** Position at the right edge, after `start`. */
  end: number;
}

/** What one item covers on the axis; `end` may equal `start`. */
export interface TimeAxisExtent {
  /** Position the item begins at. */
  start: number;
  /** Position the item ends at. */
  end: number;
}

/** One labelled mark on the axis. */
export interface TimeAxisTick {
  /** Position of the mark. */
  position: number;
  /** Label, always with its year, and its era where one is written. */
  label: string;
}

/** Calendar unit a tick step counts in, which also sets what a label shows. */
type StepUnit = "minute" | "day" | "month" | "year";

/** The distance between neighbouring ticks. */
interface TickStep {
  /** Unit of `size`. */
  unit: StepUnit;
  /** Number of units. */
  size: number;
}

const MINUTES_PER_DAY = 1440;
const DAYS_PER_YEAR = 365;
const PADDING_FRACTION = 0.05;

/** Fewest minutes one unit can last. */
const SHORTEST_MINUTES: Record<StepUnit, number> = {
  minute: 1,
  day: MINUTES_PER_DAY,
  month: 28 * MINUTES_PER_DAY,
  year: DAYS_PER_YEAR * MINUTES_PER_DAY,
};

/** Least room, in pixels, between two labels of the 9px monospace axis. */
const LABEL_SPACING_PX: Record<StepUnit, number> = {
  minute: 160,
  day: 120,
  month: 100,
  year: 90,
};

const UNIT_RANK: Record<StepUnit, number> = {
  minute: 0,
  day: 1,
  month: 2,
  year: 3,
};

/** Every step below a year, finest first. */
const SUB_YEAR_STEPS: readonly TickStep[] = [
  ...[1, 5, 10, 15, 30, 60, 180, 360, 720].map(
    (size): TickStep => ({ unit: "minute", size }),
  ),
  ...[1, 2, 7, 14].map((size): TickStep => ({ unit: "day", size })),
  ...[1, 2, 3, 6].map((size): TickStep => ({ unit: "month", size })),
];

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Shown when there is nothing to place: the first 30 days of 1 CE. */
const EMPTY_BOUNDS: Readonly<TimeAxisBounds> = {
  start: 0,
  end: 30 * MINUTES_PER_DAY,
};

/**
 * The axis bounds for what is to be drawn, with 5% of the span added on each
 * side. Extents with a non-finite end are ignored.
 *
 * @param extents - What each item covers.
 * @returns Finite bounds with `end` after `start`, also for no extents.
 * @example
 * computeTimeAxisBounds([{ start: 0, end: 1000 }]); // { start: -50, end: 1050 }
 */
export function computeTimeAxisBounds(
  extents: readonly TimeAxisExtent[],
): TimeAxisBounds {
  let min = Infinity;
  let max = -Infinity;
  for (const { start, end } of extents) {
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    min = Math.min(min, start);
    max = Math.max(max, end);
  }
  if (min > max) return { ...EMPTY_BOUNDS };
  // A single instant is padded as though it spanned a day.
  const span = max - min || MINUTES_PER_DAY;
  const padding = Math.round(span * PADDING_FRACTION);
  return { start: min - padding, end: max + padding };
}

/** The finest unit a span of this many minutes calls for, at any width. */
function finestUnit(span: number): StepUnit {
  const days = span / MINUTES_PER_DAY;
  if (days >= 20 * DAYS_PER_YEAR) return "year";
  if (days >= 2 * DAYS_PER_YEAR) return "month";
  return days >= 3 ? "day" : "minute";
}

/** The finest step whose labels have room on a track of `widthPx`. */
function chooseStep(span: number, widthPx: number): TickStep {
  const floor = UNIT_RANK[finestUnit(span)];
  const hasRoom = ({ unit, size }: TickStep): boolean =>
    ((size * SHORTEST_MINUTES[unit]) / span) * widthPx >=
    LABEL_SPACING_PX[unit];
  const subYear = SUB_YEAR_STEPS.find(
    (step) => UNIT_RANK[step.unit] >= floor && hasRoom(step),
  );
  if (subYear) return subYear;
  // Years go 1, 2, 5, 10, 20, 50 and so on without limit.
  for (let magnitude = 1; ; magnitude *= 10) {
    for (const factor of [1, 2, 5]) {
      const step: TickStep = { unit: "year", size: factor * magnitude };
      if (hasRoom(step)) return step;
    }
  }
}

/** Midnight starting a month of a year counted with a zero (1 BCE is 0). */
function monthStart(linearYear: number, month: number): number {
  return calendarToMinutes({
    era: linearYear > 0 ? "CE" : "BCE",
    year: linearYear > 0 ? linearYear : 1 - linearYear,
    month,
    day: 1,
    hour: 0,
    minute: 0,
  });
}

/** A year counted with a zero, so that months can be stepped through. */
function toLinearYear({ era, year }: CalendarPoint): number {
  return era === "BCE" ? 1 - year : year;
}

/** Multiples of a fixed number of minutes, counted from 1 January 1 CE. */
function fixedPositions(bounds: TimeAxisBounds, minutes: number): number[] {
  const first = Math.ceil(bounds.start / minutes) * minutes;
  const positions: number[] = [];
  // Adding 0 turns a -0 from the rounding above into 0.
  for (let at = first + 0; at <= bounds.end; at += minutes) positions.push(at);
  return positions;
}

/** Starts of every `size`th month, counted from January. */
function monthPositions(bounds: TimeAxisBounds, size: number): number[] {
  const from = minutesToCalendar(bounds.start);
  const fromIndex = toLinearYear(from) * 12 + from.month - 1;
  const positions: number[] = [];
  for (let index = Math.floor(fromIndex / size) * size; ; index += size) {
    const year = Math.floor(index / 12);
    const at = monthStart(year, index - year * 12 + 1);
    if (at > bounds.end) return positions;
    if (at >= bounds.start) positions.push(at);
  }
}

/**
 * Starts of the years that are multiples of `size` as written, in either era,
 * so that both sides of 1 BCE carry round numbers.
 */
function yearPositions(bounds: TimeAxisBounds, size: number): number[] {
  const from = toLinearYear(minutesToCalendar(bounds.start));
  const linearYears: number[] = [];
  for (let n = Math.floor((1 - from) / size); n >= 1; n -= 1) {
    linearYears.push(1 - n * size);
  }
  const to = toLinearYear(minutesToCalendar(bounds.end));
  for (let n = Math.max(1, Math.floor(from / size)); n * size <= to; n += 1) {
    linearYears.push(n * size);
  }
  return linearYears
    .map((year) => monthStart(year, 1))
    .filter((at) => at >= bounds.start && at <= bounds.end);
}

/** The positions of one step's ticks within the bounds, in order. */
function stepPositions(bounds: TimeAxisBounds, step: TickStep): number[] {
  switch (step.unit) {
    case "minute":
      return fixedPositions(bounds, step.size);
    case "day":
      return fixedPositions(bounds, step.size * MINUTES_PER_DAY);
    case "month":
      return monthPositions(bounds, step.size);
    case "year":
      return yearPositions(bounds, step.size);
  }
}

/** A position written no more finely than the unit its step counts in. */
function writeLabel(position: number, unit: StepUnit): string {
  const point = minutesToCalendar(position);
  const { era, year, month, day, hour, minute } = point;
  const suffix = era === "BCE" ? " BCE" : year < 1000 ? " CE" : "";
  const yearText = `${year}${suffix}`;
  if (unit === "year") return yearText;
  const monthText = `${MONTH_NAMES[month - 1]} ${yearText}`;
  if (unit === "month") return monthText;
  const dayText = `${day} ${monthText}`;
  if (unit === "day") return dayText;
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${dayText}, ${pad(hour)}:${pad(minute)}`;
}

/**
 * The ticks for an axis drawn `trackWidthPx` wide. A wider track, as zooming
 * gives, holds more ticks; their number grows with the width and never with the
 * span. Labels are never finer than the span calls for: years from 20 years,
 * months from two years, days from three days.
 *
 * @param bounds - The axis bounds.
 * @param trackWidthPx - Width of the whole track in pixels.
 * @returns Ticks in position order; none when the bounds are not a finite,
 * positive span or the width is not positive.
 * @example
 * buildTimeAxisTicks({ start: 0, end: 525600 * 600 }, 900)[0].label; // "100 CE"
 */
export function buildTimeAxisTicks(
  bounds: TimeAxisBounds,
  trackWidthPx: number,
): TimeAxisTick[] {
  const span = bounds.end - bounds.start;
  if (!(Number.isFinite(span) && span > 0 && trackWidthPx > 0)) return [];
  const step = chooseStep(span, trackWidthPx);
  return stepPositions(bounds, step).map((position) => ({
    position,
    label: writeLabel(position, step.unit),
  }));
}
