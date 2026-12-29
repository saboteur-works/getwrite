import { afterEach, describe, expect, it, vi } from "vitest";
import { parseFlexibleDate } from "../../src/lib/models/flexible-date";
import {
  getDateGap,
  getGapsAsWritten,
  type GapDocument,
  type TellingGap,
} from "../../src/lib/models/telling-gap";

/** The gap between two dates the test expects to be understood. */
function gap(from: string, to: string): TellingGap {
  const start = parseFlexibleDate(from);
  const end = parseFlexibleDate(to);
  if (!start || !end) throw new Error(`not understood: ${from} | ${to}`);
  return getDateGap(start, end);
}

/** The words of the gap between two dates. */
function text(from: string, to: string): string {
  return gap(from, to).text;
}

/** Every pair SR-10 lists, with its gap word for word. */
const LISTED: ReadonlyArray<[string, string, string]> = [
  ["12 March 1847", "14 March 1847", "2 days later"],
  ["12 March 1847", "14 March 1847 21:30", "1 to 2 days later"],
  ["12 March 1847 21:30", "12 March 1847 22:15", "45 minutes later"],
  ["1847", "12 March 1848", "2 to 14 months later"],
  ["c. 1850", "the 1880s", "about 29 to 40 years later"],
  ["March 1848", "12 June 1848", "2 to 3 months later"],
  ["the 1850s", "the 1880s", "20 to 40 years later"],
  ["the 1850s", "the 1860s", "0 to 20 years later"],
  ["490 BCE", "480 BCE", "9 to 11 years later"],
  ["1847", "1848", "0 to 2 years later"],
  ["1 BCE", "1 CE", "0 to 2 years later"],
  ["12 March 1847 21:30", "12 March 1849 08:00", "23 months later"],
  ["12 March 1847", "13 March 1847", "1 day later"],
  ["1 March 1847", "6 March 1887", "40 years later"],
];

describe("getDateGap (SR-10)", () => {
  it.each(LISTED)("%s to %s is %s", (from, to, expected) => {
    expect(text(from, to)).toBe(expected);
  });

  it.each(LISTED)("%s to %s reversed reads earlier", (from, to, expected) => {
    expect(text(to, from)).toBe(expected.replace(/later$/, "earlier"));
  });

  it("carries the parts of a range", () => {
    expect(gap("the 1880s", "c. 1850")).toEqual({
      kind: "span",
      direction: "earlier",
      unit: "years",
      shortest: 29,
      longest: 40,
      isApproximate: true,
      text: "about 29 to 40 years earlier",
    });
  });

  it.each([
    ["12 March 1847", "12 March 1847"],
    ["1847", "1847"],
    ["1847", "3 May 1847"],
    ["3 May 1894", "1894"],
    ["the 1850s", "1859"],
    ["12 March 1847", "12 March 1847 00:00"],
    ["12 March 1847", "12 March 1847 23:59"],
    ["12 March 1847 21:30", "12 March 1847 21:30"],
    ["March 1847", "31 March 1847"],
  ])("reads %s and %s as the same period", (from, to) => {
    expect(text(from, to)).toBe("same period");
    expect(text(to, from)).toBe("same period");
  });

  it("reads about the same period where either date is approximate", () => {
    expect(gap("c. 1847", "1847")).toEqual({
      kind: "same-period",
      isApproximate: true,
      text: "about the same period",
    });
    expect(text("12 March 1847", "c. 12 March 1847")).toBe(
      "about the same period",
    );
  });

  it("marks a gap about where either date is approximate", () => {
    expect(text("c. 12 March 1847", "14 March 1847")).toBe(
      "about 2 days later",
    );
    expect(text("14 March 1847", "c. 12 March 1847")).toBe(
      "about 2 days earlier",
    );
  });

  it("writes a shortest of zero for periods that touch", () => {
    expect(text("12 March 1847", "13 March 1847 00:00")).toBe(
      "0 to 24 hours later",
    );
    expect(text("March 1847", "April 1847")).toBe("0 to 2 months later");
  });

  it.each([
    ["31 December 1 BCE", "1 January 1 CE", "1 day later"],
    ["28 February 1848", "1 March 1848", "2 days later"],
    // Start to start: 1 May to 30 June is 60 days, a day short of 2 months.
    ["1 May 1847", "30 June 1847", "60 days later"],
    ["1 May 1847", "1 July 1847", "2 months later"],
    ["1 May 1847", "30 April 1849", "23 months later"],
    ["1 May 1847", "1 May 1849", "2 years later"],
    ["1 March 1847", "28 February 1887", "39 years later"],
  ])("counts days as one value by size (%s to %s)", (from, to, expected) => {
    expect(text(from, to)).toBe(expected);
    expect(text(to, from)).toBe(expected.replace(/later$/, "earlier"));
  });

  it("marks a count in years about where a day is approximate", () => {
    expect(text("c. 1 March 1847", "6 March 1887")).toBe(
      "about 40 years later",
    );
  });

  it.each([
    ["00:00", "00:01", "1 minute later"],
    ["00:00", "00:59", "59 minutes later"],
    ["00:00", "01:00", "1 hour later"],
    ["00:00", "01:59", "1 hour later"],
  ])("changes unit at one hour (%s to %s)", (from, to, expected) => {
    expect(text(`1 May 1847 ${from}`, `1 May 1847 ${to}`)).toBe(expected);
  });

  it.each([
    ["1 May 1847 00:00", "2 May 1847 23:59", "47 hours later"],
    ["1 May 1847 00:00", "3 May 1847 00:00", "2 days later"],
    ["1 May 1847 00:00", "30 June 1847 23:59", "60 days later"],
    ["1 May 1847 00:00", "1 July 1847 00:00", "2 months later"],
    ["1 May 1847 00:00", "30 April 1849 23:59", "23 months later"],
    ["1 May 1847 00:00", "1 May 1849 00:00", "2 years later"],
  ])("changes unit by the calendar (%s to %s)", (from, to, expected) => {
    expect(text(from, to)).toBe(expected);
  });

  it("counts a month only once its day is reached", () => {
    expect(text("31 January 1847 00:00", "31 March 1847 00:00")).toBe(
      "2 months later",
    );
    expect(text("31 January 1847 00:00", "30 March 1847 00:00")).toBe(
      "58 days later",
    );
  });
});

describe("getGapsAsWritten (SR-11)", () => {
  const documents: GapDocument[] = [
    { id: "a", eventDate: undefined },
    { id: "b", eventDate: "12 March 1847" },
    { id: "c", eventDate: "14 March 1847" },
    { id: "d", eventDate: "sometime later" },
    { id: "e", eventDate: "" },
    { id: "f", eventDate: "13 March 1847" },
    { id: "g", eventDate: "13 March 1847" },
  ];

  it("measures each dated document from the last dated one", () => {
    const gaps = getGapsAsWritten(documents).map((entry) => [
      entry.id,
      entry.gap?.text ?? null,
      entry.measuredFrom,
    ]);

    expect(gaps).toEqual([
      ["a", null, null],
      ["b", null, null],
      ["c", "2 days later", { id: "b", isNamed: false }],
      ["d", null, null],
      ["e", null, null],
      ["f", "1 day earlier", { id: "c", isNamed: true }],
      ["g", "same period", { id: "f", isNamed: false }],
    ]);
  });

  it("returns nothing for no documents", () => {
    expect(getGapsAsWritten([])).toEqual([]);
  });
});

describe("time zones", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  /** Every listed gap, and the offset the zone really had. */
  function resultsIn(zone: string): { offset: number; texts: string[] } {
    vi.stubEnv("TZ", zone);
    return {
      offset: new Date(2000, 0, 1).getTimezoneOffset(),
      texts: LISTED.map(([from, to]) => text(from, to)),
    };
  }

  it("gives the same results under two TZ values", () => {
    const west = resultsIn("America/Los_Angeles");
    const east = resultsIn("Pacific/Kiritimati");

    expect(west.offset).not.toBe(east.offset);
    expect(west.texts).toEqual(LISTED.map(([, , expected]) => expected));
    expect(east.texts).toEqual(west.texts);
  });
});
