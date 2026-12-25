import { describe, expect, it } from "vitest";
import {
  parseFlexibleDate,
  type FlexibleDate,
} from "../../src/lib/models/flexible-date";
import {
  compareFlexibleDates,
  formatDisplayDate,
  formatStoredDate,
  toStoredDateValue,
} from "../../src/lib/models/flexible-date-format";

/** Reads a date that the test expects to be understood. */
function read(text: string): FlexibleDate {
  const date = parseFlexibleDate(text);
  if (!date) throw new Error(`not understood: ${text}`);
  return date;
}

/** Every SR-5 cell, as the stored form of its own reading. */
const STORED_FORMS = [
  // Decade, CE
  "1880s",
  "1800s decade",
  "850s CE",
  "800s decade CE",
  // Decade, BCE
  "480s BCE",
  "400s decade BCE",
  // Year
  "1847",
  "850 CE",
  "200 BCE",
  // Month
  "March 1847",
  "March 850 CE",
  "March 44 BCE",
  // Day
  "1847-03-04",
  "0850-03-04",
  "15 March 44 BCE",
  // Time
  "1847-03-04T21:30",
  "15 March 44 BCE 21:30",
];

/** Every SR-7 example, with ` BCE` and `c. ` where they apply. */
const DISPLAY_FORMS = [
  "1880s",
  "1800s decade",
  "1847",
  "850 CE",
  "March 1847",
  "12 March 1847",
  "12 March 1847, 21:30",
  "4 March 850 CE, 21:30",
  "480s BCE",
  "400s decade BCE",
  "200 BCE",
  "March 44 BCE",
  "15 March 44 BCE",
  "15 March 44 BCE, 21:30",
  "c. 1880s",
  "c. 1847",
  "c. 12 March 1847, 21:30",
  "c. 15 March 44 BCE",
];

/** Dates at the edges of each form's padding and era rules. */
const EDGE_TEXTS = [
  "0s decade CE",
  "0s decade BCE",
  "10s CE",
  "990s CE",
  "1000s decade",
  "9990s",
  "1 CE",
  "999 CE",
  "1000",
  "9999",
  "1 January 1 CE",
  "29 February 1 BCE",
  "1 January 1 CE, 0:00",
  "3 May 1200 BCE, 9:05",
];

describe("formatStoredDate (SR-5)", () => {
  it.each(STORED_FORMS)("stores %s", (form) => {
    expect(formatStoredDate(read(form))).toBe(form);
  });

  it.each(STORED_FORMS)("prefixes c. to an approximate %s", (form) => {
    const stored = formatStoredDate(read(`circa ${form}`));
    expect(stored).toBe(`c. ${form}`);
    expect(read(stored)).toEqual(read(`circa ${form}`));
  });

  it.each(EDGE_TEXTS)("reads %s back to the same date", (text) => {
    expect(read(formatStoredDate(read(text)))).toEqual(read(text));
  });

  it("pads the hour and minute of a time", () => {
    expect(formatStoredDate(read("4 March 1847, 9:05 am"))).toBe(
      "1847-03-04T09:05",
    );
  });
});

describe("formatDisplayDate (SR-7)", () => {
  it.each(DISPLAY_FORMS)("shows %s", (form) => {
    expect(formatDisplayDate(read(form))).toBe(form);
  });

  it.each([...STORED_FORMS, ...DISPLAY_FORMS, ...EDGE_TEXTS])(
    "reads the display form of %s back to the same date",
    (text) => {
      expect(read(formatDisplayDate(read(text)))).toEqual(read(text));
    },
  );

  it("shows a stored ISO day and time in words", () => {
    expect(formatDisplayDate(read("1847-03-12"))).toBe("12 March 1847");
    expect(formatDisplayDate(read("1847-03-12T21:30"))).toBe(
      "12 March 1847, 21:30",
    );
    expect(formatDisplayDate(read("0850-03-04T21:30"))).toBe(
      "4 March 850 CE, 21:30",
    );
  });
});

describe("toStoredDateValue (SR-6)", () => {
  it("returns the stored form of understood text", () => {
    expect(toStoredDateValue("  ca 12th mar. 1847 ")).toBe("c. 1847-03-12");
    expect(toStoredDateValue("the 1880's")).toBe("1880s");
    expect(toStoredDateValue("AD 850")).toBe("850 CE");
  });

  it.each([
    "the 1800s",
    "03/04/1850",
    "1847-03",
    "  Spring of   1850 ",
    "30 February 1847",
    "   ",
    "",
  ])("returns kept text %j exactly as typed", (text) => {
    expect(toStoredDateValue(text)).toBe(text);
  });
});

/** The comparison of two texts, reduced to its sign. */
function order(a: string, b: string): number {
  return Math.sign(compareFlexibleDates(read(a), read(b)));
}

/** Asserts `earlier` sorts before `later`, whichever way they are passed. */
function expectBefore(earlier: string, later: string): void {
  expect(order(earlier, later), `${earlier} < ${later}`).toBe(-1);
  expect(order(later, earlier), `${later} > ${earlier}`).toBe(1);
}

describe("compareFlexibleDates (SR-13)", () => {
  it("orders by the start of the period before precision", () => {
    expectBefore("31 December 1846, 23:59", "1847");
    expectBefore("1847", "2 January 1847");
    expectBefore("1880s", "1881");
  });

  it("orders BCE before CE, and earlier BCE years first", () => {
    expectBefore("200 BCE", "100 BCE");
    expectBefore("1 BCE", "1 CE");
    expectBefore("480s BCE", "480 BCE");
  });

  it.each([
    ["1880s", "1880"],
    ["1880", "January 1880"],
    ["January 1880", "1 January 1880"],
    ["1 January 1880", "1 January 1880, 0:00"],
    ["489 BCE", "January 489 BCE"],
  ])("puts %s before %s at the same start", (broader, finer) => {
    expectBefore(broader, finer);
  });

  it("puts a decade before a year sharing its start", () => {
    expectBefore("480s BCE", "489 BCE");
  });

  it.each([
    ["1850", "c. 1850"],
    ["c. 1880s", "1880s"],
    ["1847-03-04T21:30", "4 March 1847, 9:30 pm"],
    ["1 CE", "1 CE"],
  ])("returns 0 for equal positions %s and %s", (a, b) => {
    expect(compareFlexibleDates(read(a), read(b))).toBe(0);
    expect(compareFlexibleDates(read(b), read(a))).toBe(0);
  });

  it("does not let an approximate mark move a date", () => {
    expectBefore("c. 1849", "1850");
    expectBefore("1849", "c. 1850");
  });

  it("leaves equal positions in the order given to sort", () => {
    const tree = ["1900", "c. 1850", "1850", "1850s"];
    const sorted = [...tree].sort((a, b) =>
      compareFlexibleDates(read(a), read(b)),
    );
    expect(sorted).toEqual(["1850s", "c. 1850", "1850", "1900"]);
  });
});
