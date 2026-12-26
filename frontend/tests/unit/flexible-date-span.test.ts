import { describe, expect, it } from "vitest";
import {
  calendarToMinutes,
  parseFlexibleDate,
  type DateEra,
} from "../../src/lib/models/flexible-date";
import {
  getDateExtent,
  workOutEndDate,
  type DateExtent,
  type WorkedOutEnd,
} from "../../src/lib/models/flexible-date-span";

const MINUTES_PER_DAY = 1440;

/** The position of a day, or of a minute on it. */
function at(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  era: DateEra = "CE",
): number {
  return calendarToMinutes({ era, year, month, day, hour, minute });
}

/** The extent of a start that the test expects to be understood. */
function extent(start: unknown, end?: unknown, duration?: unknown): DateExtent {
  const result = getDateExtent(start, end, duration);
  if (!result) throw new Error(`no extent: ${String(start)}`);
  return result;
}

/** The stored and display forms of an end the test expects to be worked out. */
function forms(start: unknown, duration: unknown): [string, string] {
  const result = workOutEndDate(start, undefined, duration);
  if (result.status !== "worked-out") throw new Error(result.status);
  return [result.stored, result.display];
}

describe("workOutEndDate (SR-12)", () => {
  it("cuts the end of a day to the day", () => {
    expect(forms("1847-03-01", 1440)).toEqual(["1847-03-02", "2 March 1847"]);
    expect(forms("1847-03-01", 1439)).toEqual(["1847-03-01", "1 March 1847"]);
    expect(forms("1847-03-01", 3000)).toEqual(["1847-03-03", "3 March 1847"]);
    expect(forms("1847-03-01", 0)).toEqual(["1847-03-01", "1 March 1847"]);
  });

  it("keeps the time of a timed start", () => {
    expect(forms("1847-03-01T23:30", 45)).toEqual([
      "1847-03-02T00:15",
      "2 March 1847, 00:15",
    ]);
  });

  it("carries the approximate mark over", () => {
    expect(forms("c. 1847-03-01", 1440)).toEqual([
      "c. 1847-03-02",
      "c. 2 March 1847",
    ]);
    expect(forms("about 1 March 1847 9:00pm", 60)).toEqual([
      "c. 1847-03-01T22:00",
      "c. 1 March 1847, 22:00",
    ]);
  });

  it("steps from 1 BCE to 1 CE and back", () => {
    expect(forms("31 December 1 BCE", 1440)).toEqual([
      "0001-01-01",
      "1 January 1 CE",
    ]);
    expect(forms("31 December 1 BCE 23:30", 60)).toEqual([
      "0001-01-01T00:30",
      "1 January 1 CE, 00:30",
    ]);
    expect(forms("0001-01-01", -1440)).toEqual([
      "31 December 1 BCE",
      "31 December 1 BCE",
    ]);
  });

  it("goes through 29 February of a leap year", () => {
    expect(forms("28 February 1 BCE", 1440)[0]).toBe("29 February 1 BCE");
  });

  it("gives a date that reads back", () => {
    const result = workOutEndDate("c. 15 March 44 BCE 9:00", null, 90);
    if (result.status !== "worked-out") throw new Error(result.status);
    expect(parseFlexibleDate(result.stored)).toEqual(result.date);
    const day = workOutEndDate("1847-03-01", "", 3000);
    if (day.status !== "worked-out") throw new Error(day.status);
    expect(parseFlexibleDate(day.stored)).toEqual(day.date);
  });

  it("reads a Duration held as text, and truncates a part minute", () => {
    expect(forms("1847-03-01", "1440")[0]).toBe("1847-03-02");
    expect(forms("1847-03-01T10:00", 1.5)[0]).toBe("1847-03-01T10:01");
  });

  it("works none out from a date vaguer than a day", () => {
    for (const start of ["1880s", "1847", "c. March 1847", "200 BCE"]) {
      expect(workOutEndDate(start, undefined, 1440), start).toEqual({
        status: "too-vague",
        hasDuration: true,
      });
    }
    expect(workOutEndDate("1847", undefined, undefined)).toEqual({
      status: "too-vague",
      hasDuration: false,
    });
  });

  it("works none out without an understood start", () => {
    for (const start of [
      "03/04/1850",
      "the 1800s",
      "",
      null,
      undefined,
      1847,
    ]) {
      expect(workOutEndDate(start, undefined, 1440), String(start)).toEqual({
        status: "no-start",
      });
    }
  });

  it("works none out without a usable Duration", () => {
    const unusable = [undefined, null, "", "  ", "a day", NaN, Infinity, true];
    for (const duration of unusable) {
      expect(
        workOutEndDate("1847-03-01", undefined, duration),
        String(duration),
      ).toEqual({ status: "no-duration" });
    }
  });

  it("is suppressed by any stored end that is not absent, null or empty", () => {
    for (const end of ["1847-03-05", "1800s", "nonsense", "  ", 0, false, {}]) {
      expect(
        workOutEndDate("1847-03-01", end, 1440),
        JSON.stringify(end),
      ).toEqual({ status: "stored-end" });
    }
    const expected: WorkedOutEnd["status"] = "worked-out";
    for (const end of [undefined, null, ""]) {
      expect(workOutEndDate("1847-03-01", end, 1440).status).toBe(expected);
    }
  });

  it("works none out past the years a stored date can hold", () => {
    for (const duration of [1e10, -1e10, 1e300, -1e300]) {
      expect(
        workOutEndDate("1847-03-01", undefined, duration),
        String(duration),
      ).toEqual({ status: "out-of-range" });
    }
    expect(forms("9999-12-30", 1440)[0]).toBe("9999-12-31");
    expect(workOutEndDate("9999-12-31", undefined, 1440).status).toBe(
      "out-of-range",
    );
  });
});

describe("getDateExtent (SR-18)", () => {
  it("gives nothing for a start that is not understood", () => {
    for (const start of ["the 1800s", "", null, undefined, 3]) {
      expect(getDateExtent(start, "1847", 60), String(start)).toBeNull();
    }
  });

  it("spans the start's period with no end", () => {
    expect(extent("March 1847")).toEqual({
      date: parseFlexibleDate("March 1847"),
      start: at(1847, 3, 1),
      end: at(1847, 4, 1),
      endSource: "period",
      isVague: true,
    });
    expect(extent("1847-03-01")).toMatchObject({
      end: at(1847, 3, 2),
      endSource: "period",
      isVague: false,
    });
  });

  it("marks decades, years, months and approximate dates as vague", () => {
    for (const start of ["1880s", "1847", "March 1847", "c. 1847-03-01"]) {
      expect(extent(start).isVague, start).toBe(true);
    }
    for (const start of ["1847-03-01", "1847-03-01T10:00"]) {
      expect(extent(start).isVague, start).toBe(false);
    }
  });

  it("includes the whole of a stored end day", () => {
    expect(extent("1847-03-01", "1847-03-04")).toMatchObject({
      start: at(1847, 3, 1),
      end: at(1847, 3, 5),
      endSource: "stored",
      endDate: parseFlexibleDate("1847-03-04"),
      isVague: false,
    });
    expect(extent("1847-03-01", "1847-03-01").end).toBe(at(1847, 3, 2));
  });

  it("runs to the end of a coarser stored end's period", () => {
    expect(extent("1847-03-01", "May 1847")).toMatchObject({
      end: at(1847, 6, 1),
      endSource: "stored",
      isVague: true,
    });
    // The end's period begins before the start and finishes after it.
    expect(extent("1847-03-01", "1847").end).toBe(at(1848, 1, 1));
  });

  it("is dashed when only the stored end is approximate", () => {
    expect(extent("1847-03-01", "c. 1847-03-04").isVague).toBe(true);
  });

  it("stops at the position of a timed stored end", () => {
    expect(extent("1847-03-01", "1847-03-02T12:00")).toMatchObject({
      end: at(1847, 3, 2, 12),
      endSource: "stored",
    });
    expect(extent("1847-03-01T12:00", "1847-03-01T12:00")).toMatchObject({
      start: at(1847, 3, 1, 12),
      end: at(1847, 3, 1, 12),
      endSource: "stored",
    });
  });

  it("does not draw an unreadable stored end, nor work one out", () => {
    for (const end of ["the 1800s", "soon", 12]) {
      const result = extent("1847-03-01", end, 2880);
      expect(result, String(end)).toMatchObject({
        end: at(1847, 3, 2),
        endSource: "period",
        isVague: false,
      });
      expect(result.endDate).toBeUndefined();
    }
  });

  it("does not draw a stored end that finishes before the start", () => {
    const tooEarly: [string, string][] = [
      ["1847-03-05", "1847-03-04"],
      ["1847-03-05", "c. 1846"],
      ["1847-03-05T12:00", "1847-03-05T11:59"],
      ["0001-01-01", "1 BCE"],
    ];
    for (const [start, end] of tooEarly) {
      const result = extent(start, end);
      expect(result.endSource, end).toBe("period");
      expect(result.endDate, end).toBeUndefined();
      // A vague end that is not drawn does not dash the bar.
      expect(result.isVague, end).toBe(false);
    }
  });

  it("makes a one-day Duration span exactly one day", () => {
    expect(extent("1847-03-01", undefined, 1440)).toMatchObject({
      start: at(1847, 3, 1),
      end: at(1847, 3, 2),
      endSource: "duration",
      endDate: parseFlexibleDate("1847-03-02"),
    });
  });

  it("is exactly as long as the Duration", () => {
    for (const duration of [0, 60, 2000]) {
      const result = extent("1847-03-01", null, duration);
      expect(result.end - result.start, String(duration)).toBe(duration);
      expect(result.endSource).toBe("duration");
    }
  });

  it("spans a Duration across 1 BCE to 1 CE", () => {
    const result = extent("31 December 1 BCE", "", 2 * MINUTES_PER_DAY);
    expect(result.start).toBe(at(1, 12, 31, 0, 0, "BCE"));
    expect(result.end).toBe(at(1, 1, 2));
  });

  it("ignores a Duration that gives no drawable end", () => {
    // Vague start, end before the start, and past the last storable year.
    expect(extent("1847", undefined, 1440)).toMatchObject({
      end: at(1848, 1, 1),
      endSource: "period",
    });
    for (const duration of [-60, 1e10]) {
      expect(extent("1847-03-01", undefined, duration)).toMatchObject({
        end: at(1847, 3, 2),
        endSource: "period",
      });
    }
  });
});
