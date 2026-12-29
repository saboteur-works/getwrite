import { describe, expect, it } from "vitest";
import {
  calendarToMinutes,
  minutesToCalendar,
  parseFlexibleDate,
  type CalendarPoint,
  type DateEra,
} from "../../src/lib/models/flexible-date";

/** Midnight at the start of a day. */
function at(
  year: number,
  month = 1,
  day = 1,
  era: DateEra = "CE",
  hour = 0,
  minute = 0,
): number {
  return calendarToMinutes({ era, year, month, day, hour, minute });
}

const DAY = 1440;

/** Asserts every text reads as the same date as `canonical`. */
function expectSameReading(canonical: string, variants: string[]): void {
  const expected = parseFlexibleDate(canonical);
  expect(expected, canonical).not.toBeNull();
  for (const text of variants) {
    expect(parseFlexibleDate(text), JSON.stringify(text)).toEqual(expected);
  }
}

/** Asserts no text is understood. */
function expectNotUnderstood(texts: string[]): void {
  for (const text of texts) {
    expect(parseFlexibleDate(text), JSON.stringify(text)).toBeNull();
  }
}

describe("parseFlexibleDate: what it returns", () => {
  it("returns a year with its period", () => {
    expect(parseFlexibleDate("1847")).toEqual({
      precision: "year",
      era: "CE",
      isApproximate: false,
      year: 1847,
      start: at(1847),
      end: at(1848),
    });
  });

  it("returns a month, a day and a day with a time", () => {
    expect(parseFlexibleDate("December 1847")).toMatchObject({
      precision: "month",
      month: 12,
      start: at(1847, 12),
      end: at(1848),
    });
    expect(parseFlexibleDate("1847-03-04")).toMatchObject({
      precision: "day",
      month: 3,
      day: 4,
      start: at(1847, 3, 4),
      end: at(1847, 3, 5),
    });
    expect(parseFlexibleDate("1847-03-04T21:30")).toMatchObject({
      precision: "time",
      month: 3,
      day: 4,
      hour: 21,
      minute: 30,
      start: at(1847, 3, 4, "CE", 21, 30),
      end: at(1847, 3, 4, "CE", 21, 31),
    });
  });

  it("trims, collapses inner spaces and ignores case", () => {
    expectSameReading("c. 12 March 1847, 21:30", [
      "  C.   12  MARCH\t1847,  21:30 ",
    ]);
  });
});

describe("SR-2 rows", () => {
  it("approximate prefix, with or without the space", () => {
    const prefixes = [
      "c.",
      "c",
      "ca.",
      "ca",
      "circa",
      "about",
      "approx.",
      "approximately",
      "~",
    ];
    for (const prefix of prefixes) {
      for (const text of [`${prefix} 1850`, `${prefix}1850`]) {
        expect(parseFlexibleDate(text), text).toMatchObject({
          precision: "year",
          year: 1850,
          isApproximate: true,
          start: at(1850),
        });
      }
    }
    expectNotUnderstood(["approx 1850", "c.. 1850", "c. c. 1850", "1850 c."]);
  });

  it("approximate applies to every precision", () => {
    for (const text of [
      "c. the 1880s",
      "c. 1800s decade",
      "c. March 1847",
      "c. 1847-03-04",
      "c. 1847-03-04T21:30",
    ]) {
      expect(parseFlexibleDate(text)?.isApproximate, text).toBe(true);
    }
  });

  it("era, with or without dots, after the year", () => {
    expectSameReading("200 BCE", [
      "200 BC",
      "200 B.C.E.",
      "200 B.C.",
      "200 bce",
    ]);
    expectSameReading("850 CE", [
      "850 C.E.",
      "850 AD",
      "850 A.D.",
      "AD 850",
      "A.D. 850",
    ]);
    expectSameReading("12 March 850 CE", [
      "12 March AD 850",
      "March 12, AD 850",
    ]);
    expectSameReading("850s CE", ["AD 850s", "the AD 850s"]);
    expect(parseFlexibleDate("200 BCE")?.era).toBe("BCE");
    expect(parseFlexibleDate("1847")?.era).toBe("CE");
    expectNotUnderstood([
      "200BCE",
      "BCE 200",
      "CE 850",
      "AD 850 CE",
      "200 BCE CE",
    ]);
  });

  it("year 1 to 9999, and 0 is not a year", () => {
    expect(parseFlexibleDate("1 CE")?.year).toBe(1);
    expect(parseFlexibleDate("9999")?.year).toBe(9999);
    expect(parseFlexibleDate("1000")?.year).toBe(1000);
    expectNotUnderstood([
      "0",
      "0 CE",
      "0 BCE",
      "10000",
      "0000-01-01",
      "0850",
      "999",
      "-200",
    ]);
  });

  it("month names in full or by three letters, and Sept", () => {
    const names = [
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
    names.forEach((name, index) => {
      const short = name.slice(0, 3);
      for (const written of [name, `${name}.`, short, `${short}.`]) {
        expect(parseFlexibleDate(`${written} 1847`), written).toMatchObject({
          precision: "month",
          month: index + 1,
        });
      }
    });
    expectSameReading("September 1847", ["Sept 1847", "Sept. 1847"]);
    expectNotUnderstood(["Marc 1847", "Septem 1847", "mars 1847"]);
  });

  it("month precision takes an optional comma", () => {
    expectSameReading("March 1847", ["March, 1847"]);
    expectNotUnderstood(["March1847", "1847 March"]);
  });

  it("day forms, with ordinals", () => {
    expectSameReading("1847-03-12", [
      "12 March 1847",
      "12 March, 1847",
      "March 12, 1847",
      "March 12 1847",
      "12th March 1847",
      "March 12th, 1847",
      "12th Mar. 1847",
    ]);
    expectSameReading("1847-03-01", ["1st March 1847"]);
    expectSameReading("1847-03-22", ["March 22nd 1847"]);
    expectSameReading("1847-03-23", ["23rd March 1847"]);
    expectNotUnderstood([
      "1th March 1847",
      "12st March 1847",
      "1847 March 12",
      "1847-03-04 CE",
      "1847-3-4",
    ]);
  });

  it("day with a time", () => {
    expectSameReading("1847-03-12T21:30", [
      "12 March 1847 21:30",
      "12 March 1847, 21:30",
      "12 March 1847 at 21:30",
      "March 12, 1847 9:30 pm",
      "March 12 1847 at 9:30pm",
      "12 March 1847, 9:30 p.m.",
      "12 March 1847 9:30p.m.",
      "1847-03-12 21:30",
    ]);
    expectSameReading("1847-03-12T09:30", [
      "12 March 1847 9:30",
      "12 March 1847 09:30",
      "12 March 1847 9:30 am",
      "12 March 1847 9:30 a.m.",
    ]);
    expectSameReading("1847-03-12T00:05", ["12 March 1847 12:05 am"]);
    expectSameReading("1847-03-12T12:05", ["12 March 1847 12:05 pm"]);
    expectNotUnderstood([
      "12 March 1847 24:00",
      "12 March 1847 9:60",
      "12 March 1847 9:5",
      "12 March 1847 9 pm",
      "12 March 1847 13:00 pm",
      "12 March 1847 0:30 am",
      "1847-03-12T9:30",
      "1847-03-12T09:30 pm",
      "March 1847 21:30",
      "21:30",
    ]);
  });

  it("decade", () => {
    expectSameReading("1880s", [
      "the 1880s",
      "1880's",
      "the 1880’s",
      "1880s decade",
    ]);
    expect(parseFlexibleDate("1880s")).toMatchObject({
      precision: "decade",
      era: "CE",
      year: 1880,
    });
    expect(parseFlexibleDate("480s BCE")).toMatchObject({
      precision: "decade",
      era: "BCE",
      year: 480,
    });
    expect(parseFlexibleDate("80s CE")?.year).toBe(80);
    expectNotUnderstood(["1885s", "the 1880", "1880 s", "the March 1847"]);
  });

  it("explicit decade", () => {
    expectSameReading("1800s decade", [
      "the 1800s decade",
      "the 1800's decade",
      "1800’s decade",
    ]);
    expect(parseFlexibleDate("the 1800s decade")).toMatchObject({
      precision: "decade",
      year: 1800,
    });
    expect(parseFlexibleDate("0s decade CE")).toMatchObject({
      year: 0,
      era: "CE",
    });
    expect(parseFlexibleDate("400s decade BCE")).toMatchObject({
      year: 400,
      era: "BCE",
    });
    expectNotUnderstood(["0s decade", "0s CE", "800s decade", "1805s decade"]);
  });
});

describe("SR-3 rejections", () => {
  it.each([
    "the 1800s",
    "1900's",
    "2000s",
    "03/04/1850",
    "25/12/1850",
    "1847-03",
    "'80s",
    "185",
    "March 850",
    "12 March 850",
    "850s",
    "30 February 2000",
    "2024-02-30",
    "31 April 1847",
    "0 March 1847",
    "1847-13-01",
    "1847-00-10",
    "12 March 1847 21:30:00",
    "1847-03-04T21:30:00",
    "1847-03-04T21:30Z",
    "1847-03-04T21:30+01:00",
    "",
    "   ",
    "yesterday",
    "1847-1850",
  ])("does not understand %j", (text) => {
    expect(parseFlexibleDate(text)).toBeNull();
  });

  it.each([undefined, null, 1847, true, ["1847"], { year: 1847 }])(
    "does not understand the non-string %j",
    (value) => {
      expect(parseFlexibleDate(value)).toBeNull();
    },
  );
});

describe("the form a Scrivener import stores (D-47)", () => {
  it.each([
    "2024-01-05 10:00:00 +0000",
    "2024-01-05 10:00:00 -0500",
    "2024-01-05 10:00:00 +1345",
    "2024-01-05 10:00:59 +0000",
    "2024-01-05 10:00:00.12345 -0500",
    "2024-01-05 10:00:59.99999 +0000",
  ])("reads %j as written, without seconds or offset", (text) => {
    expect(parseFlexibleDate(text)).toEqual(
      parseFlexibleDate("2024-01-05T10:00"),
    );
  });

  it("reads a leap day and the last minute of a day", () => {
    expect(parseFlexibleDate("2024-02-29 23:59:59 +0000")).toMatchObject({
      precision: "time",
      month: 2,
      day: 29,
      hour: 23,
      minute: 59,
    });
  });

  it.each([
    "2024-13-05 10:00:00 +0000",
    "2024-00-05 10:00:00 +0000",
    "2023-02-29 10:00:00 +0000",
    "0000-01-05 10:00:00 +0000",
    "2024-01-05 25:00:00 +0000",
    "2024-01-05 24:00:00 +0000",
    "2024-01-05 10:60:00 +0000",
    "2024-01-05 10:00:60 +0000",
    "2024-01-05 10:00 +0000",
    "2024-01-05 10:00:00",
    "2024-01-05 10:00:00 0000",
    "2024-01-05 10:00:00 +00:00",
    "2024-01-05 10:00:00 Z",
    "2024-01-05 10:00:00. +0000",
    "2024-01-05T10:00:00 +0000",
    "2024-01-05  10:00:00 +0000",
    " 2024-01-05 10:00:00 +0000",
    "2024-01-05 10:00:00 +0000 ",
    "c. 2024-01-05 10:00:00 +0000",
  ])("does not understand %j", (text) => {
    expect(parseFlexibleDate(text)).toBeNull();
  });
});

describe("leap years", () => {
  it("follows the Gregorian rule in CE", () => {
    expect(parseFlexibleDate("29 February 2000")).not.toBeNull();
    expect(parseFlexibleDate("29 February 1848")).not.toBeNull();
    expectNotUnderstood(["29 February 1900", "29 February 1500", "1847-02-29"]);
  });

  it("counts BCE years with 1 BCE as year zero", () => {
    for (const year of ["1", "5", "401"]) {
      expect(parseFlexibleDate(`29 February ${year} BCE`), year).not.toBeNull();
    }
    expectNotUnderstood([
      "29 February 4 BCE",
      "29 February 101 BCE",
      "29 February 100 BCE",
    ]);
  });
});

describe("SR-4 year numbering and periods", () => {
  it("steps from 1 BCE to 1 CE with no year zero", () => {
    expect(parseFlexibleDate("1 BCE")?.end).toBe(
      parseFlexibleDate("1 CE")?.start,
    );
    expect(parseFlexibleDate("31 December 1 BCE")?.end).toBe(at(1));
    expect(parseFlexibleDate("December 1 BCE")?.end).toBe(at(1));
  });

  it("orders BCE before CE, counting down", () => {
    const starts = ["200 BCE", "199 BCE", "1 BCE", "1 CE", "2 CE"].map(
      (text) => parseFlexibleDate(text)?.start ?? Number.NaN,
    );
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(new Set(starts).size).toBe(starts.length);
  });

  it("covers N to N+9 for a CE decade", () => {
    expect(parseFlexibleDate("1880s")).toMatchObject({
      firstYear: 1880,
      lastYear: 1889,
      start: at(1880),
      end: at(1890),
    });
    expect(parseFlexibleDate("0s decade CE")).toMatchObject({
      firstYear: 1,
      lastYear: 9,
      start: at(1),
      end: at(10),
    });
  });

  it("covers N+9 BCE down to N BCE for a BCE decade", () => {
    expect(parseFlexibleDate("480s BCE")).toMatchObject({
      firstYear: 489,
      lastYear: 480,
      start: at(489, 1, 1, "BCE"),
      end: at(479, 1, 1, "BCE"),
    });
    expect(parseFlexibleDate("0s decade BCE")).toMatchObject({
      firstYear: 9,
      lastYear: 1,
      start: at(9, 1, 1, "BCE"),
      end: at(1),
    });
  });
});

describe("calendar arithmetic", () => {
  it("counts minutes from the start of 1 CE", () => {
    expect(at(1)).toBe(0);
    expect(at(1, 1, 2)).toBe(DAY);
    expect(at(1, 12, 31, "BCE")).toBe(-DAY);
    expect(at(1, 1, 1, "BCE")).toBe(-366 * DAY);
    expect(at(401) - at(1)).toBe(146097 * DAY);
  });

  it("turns minutes back into the same calendar point", () => {
    const points: CalendarPoint[] = [
      { era: "BCE", year: 9999, month: 1, day: 1, hour: 0, minute: 0 },
      { era: "BCE", year: 5, month: 2, day: 29, hour: 23, minute: 59 },
      { era: "BCE", year: 1, month: 12, day: 31, hour: 12, minute: 30 },
      { era: "CE", year: 1, month: 1, day: 1, hour: 0, minute: 0 },
      { era: "CE", year: 1900, month: 3, day: 1, hour: 0, minute: 0 },
      { era: "CE", year: 2000, month: 2, day: 29, hour: 9, minute: 5 },
      { era: "CE", year: 9999, month: 12, day: 31, hour: 23, minute: 59 },
    ];
    for (const point of points) {
      expect(minutesToCalendar(calendarToMinutes(point))).toEqual(point);
    }
  });

  it("steps one day at a time across a century boundary and the era", () => {
    for (const [from, to] of [
      [at(5, 1, 1, "BCE"), at(2)],
      [at(1899, 12, 1), at(1901, 4, 1)],
    ]) {
      let previous = minutesToCalendar(from);
      for (let minutes = from + DAY; minutes <= to; minutes += DAY) {
        const point = minutesToCalendar(minutes);
        expect(calendarToMinutes(point)).toBe(minutes);
        expect(point.day === previous.day + 1 || point.day === 1).toBe(true);
        previous = point;
      }
    }
  });
});
