import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildTimeAxisTicks,
  computeTimeAxisBounds,
  type TimeAxisBounds,
} from "../../components/Timeline/time-axis";
import { parseFlexibleDate } from "../../src/lib/models/flexible-date";

const ZOOM_STEPS = [1, 1.5, 2, 3, 4, 6, 8, 10];
const BASE_TRACK_WIDTH = 900;
/** Advance of one 9px IBM Plex Mono character with 0.08em letter spacing. */
const LABEL_CHAR_PX = 6.2;

const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)";
/** A CE year of 1000 or more, or any year with its era. */
const YEAR = "(?:\\d+ (?:BCE|CE)|[1-9]\\d{3,})";
const YEAR_LABEL = new RegExp(`^${YEAR}$`);
const MONTH_LABEL = new RegExp(`^${MONTH} ${YEAR}$`);
const DAY_LABEL = new RegExp(`^\\d{1,2} ${MONTH} ${YEAR}$`);
const TIME_LABEL = new RegExp(`^\\d{1,2} ${MONTH} ${YEAR}, \\d{2}:\\d{2}$`);

/** Bounds around the items written as `first` and `last`. */
function boundsOf(first: string, last: string): TimeAxisBounds {
  const periods = [first, last].map((text) => {
    const date = parseFlexibleDate(text);
    if (!date) throw new Error(`Not a date: ${text}`);
    return { start: date.start, end: date.end };
  });
  return computeTimeAxisBounds(periods);
}

const SPANS: Array<{
  name: string;
  first: string;
  last: string;
  /** The finest label this span may carry, at any zoom. */
  allowed: RegExp[];
}> = [
  {
    name: "hours",
    first: "31 December 1 BCE 20:00",
    last: "1 January 1 CE 04:00",
    allowed: [TIME_LABEL],
  },
  {
    name: "days",
    first: "26 December 1 BCE",
    last: "6 January 1 CE",
    allowed: [DAY_LABEL, MONTH_LABEL, YEAR_LABEL],
  },
  {
    name: "years",
    first: "3 BCE",
    last: "3 CE",
    allowed: [MONTH_LABEL, YEAR_LABEL],
  },
  {
    name: "centuries",
    first: "300 BCE",
    last: "300 CE",
    allowed: [YEAR_LABEL],
  },
  { name: "millennia", first: "9000 BCE", last: "2000", allowed: [YEAR_LABEL] },
];

describe.each(SPANS)(
  "a span of $name crossing 1 BCE",
  ({ first, last, allowed }) => {
    const bounds = boundsOf(first, last);

    describe.each(ZOOM_STEPS)("at zoom %s", (zoom) => {
      const width = BASE_TRACK_WIDTH * zoom;
      const ticks = buildTimeAxisTicks(bounds, width);
      const toPx = (position: number): number =>
        ((position - bounds.start) / (bounds.end - bounds.start)) * width;

      it("labels both sides of the boundary with year and era", () => {
        expect(ticks.some(({ label }) => label.includes("BCE"))).toBe(true);
        // A CE year of 1000 or more is written without its era.
        expect(ticks.some(({ position }) => position >= 0)).toBe(true);
        for (const { position, label } of ticks) {
          expect(allowed.some((pattern) => pattern.test(label))).toBe(true);
          expect(label.includes("BCE")).toBe(position < 0);
        }
      });

      it("bounds the tick count and keeps labels apart", () => {
        expect(ticks.length).toBeGreaterThanOrEqual(2);
        expect(ticks.length).toBeLessThanOrEqual(Math.floor(width / 90) + 1);
        ticks.forEach((tick, index) => {
          expect(tick.position).toBeGreaterThanOrEqual(bounds.start);
          expect(tick.position).toBeLessThanOrEqual(bounds.end);
          if (index === 0) return;
          const previous = ticks[index - 1];
          const gap = toPx(tick.position) - toPx(previous.position);
          const half = (previous.label.length + tick.label.length) / 2;
          expect(gap).toBeGreaterThan(half * LABEL_CHAR_PX);
        });
      });
    });
  },
);

describe("buildTimeAxisTicks labels", () => {
  const labels = (first: string, last: string, width: number): string[] =>
    buildTimeAxisTicks(boundsOf(first, last), width).map((tick) => tick.label);

  it("puts year ticks on round years of each era", () => {
    expect(labels("300 BCE", "300 CE", 900)).toEqual([
      "300 BCE",
      "200 BCE",
      "100 BCE",
      "100 CE",
      "200 CE",
      "300 CE",
    ]);
  });

  it("steps from 1 BCE to 1 CE with no year zero", () => {
    const yearly = labels("3 BCE", "3 CE", 9000);
    expect(yearly).toContain("Jan 1 BCE");
    expect(yearly).toContain("Jan 1 CE");
    expect(yearly.join()).not.toMatch(/\b0 (BCE|CE)/);
  });

  it("writes days and times in English, on the 24-hour clock", () => {
    expect(labels("26 December 1 BCE", "6 January 1 CE", 1800)).toContain(
      "1 Jan 1 CE",
    );
    expect(
      labels("31 December 1 BCE 20:00", "1 January 1 CE 04:00", 900),
    ).toContain("31 Dec 1 BCE, 21:00");
  });

  it("gives no ticks for bounds or widths that are not finite spans", () => {
    expect(buildTimeAxisTicks({ start: NaN, end: 10 }, 900)).toEqual([]);
    expect(buildTimeAxisTicks({ start: 10, end: 10 }, 900)).toEqual([]);
    expect(buildTimeAxisTicks({ start: 0, end: 10 }, 0)).toEqual([]);
  });
});

describe("computeTimeAxisBounds", () => {
  it("pads the extent of the items by 5% on each side", () => {
    expect(
      computeTimeAxisBounds([
        { start: -1000, end: -900 },
        { start: 0, end: 1000 },
      ]),
    ).toEqual({ start: -1100, end: 1100 });
  });

  it("gives a single instant a span around it", () => {
    expect(computeTimeAxisBounds([{ start: 500, end: 500 }])).toEqual({
      start: 428,
      end: 572,
    });
  });

  it("gives finite, ordered bounds for empty or unusable input", () => {
    for (const extents of [[], [{ start: NaN, end: Infinity }]]) {
      const { start, end } = computeTimeAxisBounds(extents);
      expect(Number.isFinite(start)).toBe(true);
      expect(Number.isFinite(end)).toBe(true);
      expect(end).toBeGreaterThan(start);
    }
  });
});

describe("time-axis source", () => {
  it("uses no Date", () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, "../../components/Timeline/time-axis.ts"),
      "utf8",
    );
    expect(source).not.toMatch(/\bDate\b\s*[(.]|new\s+Date\b|Intl\./);
  });
});
