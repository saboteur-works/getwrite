import { describe, it, expect } from "vitest";
import {
  dateToPercent,
  formatDuration,
  formatGapLabel,
  formatLeftOutCount,
  formatTooltipDuration,
  getDrawnEnd,
  placeTimelineItems,
} from "../../components/Timeline/utils";
import type { TimelineItem } from "../../components/Timeline/types";

const item = (
  id: string,
  startDate: unknown,
  overrides: Partial<TimelineItem> = {},
): TimelineItem => ({ id, label: id, startDate, ...overrides });

const DAY = 1440;
const HOUR = 60;

const ids = (items: TimelineItem[]): string[] =>
  placeTimelineItems(items).placed.map((i) => i.id);

describe("placeTimelineItems", () => {
  it("orders BCE before CE and by position across millennia", () => {
    expect(
      ids([
        item("ce", "1847-03-04"),
        item("late-bce", "15 March 44 BCE"),
        item("early-bce", "3000 BCE"),
      ]),
    ).toEqual(["early-bce", "late-bce", "ce"]);
  });

  it("puts the broader date first on equal starts", () => {
    expect(
      ids([
        item("time", "1847-01-01T00:00"),
        item("day", "1847-01-01"),
        item("year", "1847"),
      ]),
    ).toEqual(["year", "day", "time"]);
  });

  it("keeps the given order for equal positions, ignoring approximate marks", () => {
    expect(
      ids([item("b", "c. 1847"), item("a", "1847"), item("c", "1847")]),
    ).toEqual(["b", "a", "c"]);
  });

  it("counts kept text and non-strings, but not absent dates", () => {
    const result = placeTimelineItems([
      item("kept", "the 1800s"),
      item("number", 1847),
      item("object", { year: 1847 }),
      item("empty", ""),
      item("absent", undefined),
      item("ok", "1847"),
    ]);
    expect(result.leftOutCount).toBe(3);
    expect(result.placed.map((i) => i.id)).toEqual(["ok"]);
  });

  it("flags vague items for drawing", () => {
    const [exact, vague] = placeTimelineItems([
      item("exact", "1847-03-04"),
      item("vague", "c. 1847-03-05"),
    ]).placed;
    expect(exact.extent.isVague).toBe(false);
    expect(vague.extent.isVague).toBe(true);
  });
});

describe("getDrawnEnd", () => {
  const drawn = (
    startDate: string,
    overrides: Partial<TimelineItem> = {},
  ): number => {
    const [placed] = placeTimelineItems([
      item("a", startDate, overrides),
    ]).placed;
    return getDrawnEnd(placed.extent) - placed.extent.start;
  };

  it("is a point for an exact day with no end", () => {
    expect(drawn("1847-03-04")).toBe(0);
  });

  it("covers the period of a vague date with no end", () => {
    expect(drawn("March 1847")).toBe(31 * DAY);
  });

  it("is the Duration long with a worked-out end", () => {
    expect(drawn("1847-03-04", { durationMinutes: DAY })).toBe(DAY);
  });

  it("includes the whole of a stored end day", () => {
    expect(drawn("1847-03-04", { endDate: "1847-03-05" })).toBe(2 * DAY);
  });
});

describe("formatLeftOutCount", () => {
  it("is singular for one and plural otherwise", () => {
    expect(formatLeftOutCount(1)).toBe("1 date not understood");
    expect(formatLeftOutCount(2)).toBe("2 dates not understood");
  });
});

describe("dateToPercent", () => {
  const start = 0;
  const end = 1000;

  it("maps start to 0%", () => {
    expect(dateToPercent(0, start, end)).toBe(0);
  });

  it("maps end to 100%", () => {
    expect(dateToPercent(1000, start, end)).toBe(100);
  });

  it("maps midpoint to 50%", () => {
    expect(dateToPercent(500, start, end)).toBe(50);
  });

  it("clamps below 0", () => {
    expect(dateToPercent(-100, start, end)).toBe(0);
  });

  it("clamps above 100", () => {
    expect(dateToPercent(1100, start, end)).toBe(100);
  });

  it("returns 0 when start equals end", () => {
    expect(dateToPercent(500, 500, 500)).toBe(0);
  });
});

describe("formatDuration", () => {
  it("returns minutes for durations under 1 hour", () => {
    expect(formatDuration(30)).toBe("30m");
  });

  it("returns hours for durations under 1 day", () => {
    expect(formatDuration(3 * HOUR)).toBe("3h");
  });

  it("returns days for durations under 7 days", () => {
    expect(formatDuration(3 * DAY)).toBe("3d");
  });

  it("returns weeks for durations 7 days or more", () => {
    expect(formatDuration(14 * DAY)).toBe("2w");
  });

  it("uses the largest unit ≥ 1", () => {
    expect(formatDuration(DAY - 1)).toBe("24h");
    expect(formatDuration(DAY)).toBe("1d");
  });
});

describe("formatGapLabel", () => {
  it("wraps duration in middle-dot separators", () => {
    expect(formatGapLabel(DAY)).toMatch(/·.*1d.*·/);
  });
});

describe("formatTooltipDuration", () => {
  it("returns 'Point event' for 0 hours", () => {
    expect(formatTooltipDuration(0)).toBe("Point event");
  });

  it("returns minutes when less than 1 hour", () => {
    expect(formatTooltipDuration(0.5)).toBe("30m");
  });

  it("returns hours when 1 or more", () => {
    expect(formatTooltipDuration(2)).toBe("2h");
    expect(formatTooltipDuration(1)).toBe("1h");
  });
});
