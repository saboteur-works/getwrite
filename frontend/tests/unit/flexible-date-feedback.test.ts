/**
 * Flexible dates, Task 3: the read-back (SR-9) and the not-understood messages
 * (SR-10) shown under a date box.
 */
import { describe, expect, it } from "vitest";
import { parseFlexibleDate } from "../../src/lib/models/flexible-date";
import {
  describeDateValue,
  type DateBoxPlace,
} from "../../src/lib/models/flexible-date-feedback";

const CLOSING = "It will be kept as typed and left out of date order.";
const NUMERIC =
  "Not understood. Write the month as a word, for example 12 March 1847.";
const NEEDS_ERA =
  "Not understood. A year under 1000 needs CE or BCE, for example 850 CE.";
const PLAIN = "Not understood.";

/** The message for a value in a query box, which has no closing sentence. */
function messageFor(value: unknown, place: DateBoxPlace = "query"): string {
  return describeDateValue(value, place)?.message ?? "";
}

describe("read-back of an understood date (SR-9)", () => {
  it.each([
    ["1880s", "Read as decade: 1880s (1880 to 1889). CE."],
    ["480s BCE", "Read as decade: 480s BCE (489 to 480 BCE)."],
    ["the 1800s decade", "Read as decade: 1800s decade (1800 to 1809). CE."],
    ["0s decade CE", "Read as decade: 0s decade CE (1 to 9)."],
    ["0s decade BCE", "Read as decade: 0s decade BCE (9 to 1 BCE)."],
    ["850s CE", "Read as decade: 850s CE (850 to 859)."],
    ["1847", "Read as year: 1847. CE."],
    ["1000 CE", "Read as year: 1000. CE."],
    ["999 CE", "Read as year: 999 CE."],
    ["200 bc", "Read as year: 200 BCE."],
    ["c. 200 bc", "Read as year: c. 200 BCE. Approximate."],
    ["march 200 bc", "Read as month: March 200 BCE."],
    ["march 850 ce", "Read as month: March 850 CE."],
    ["12 march 44 bc", "Read as day: 12 March 44 BCE."],
    ["12 march 850 ce", "Read as day: 12 March 850 CE."],
    ["12 march 44 bc 9:30 pm", "Read as day and time: 12 March 44 BCE, 21:30."],
    [
      "12 march 850 ce 9:30 pm",
      "Read as day and time: 12 March 850 CE, 21:30.",
    ],
    ["march 1847", "Read as month: March 1847. CE."],
    ["1847-03-12", "Read as day: 12 March 1847. CE."],
    [
      "12 March 1847 9:30 pm",
      "Read as day and time: 12 March 1847, 21:30. CE.",
    ],
    ["c.1850", "Read as year: c. 1850. CE. Approximate."],
    [
      "about the 1880s",
      "Read as decade: c. 1880s (1880 to 1889). CE. Approximate.",
    ],
  ])("reads %j back", (typed, message) => {
    expect(describeDateValue(typed, "query")).toEqual({
      isUnderstood: true,
      message,
    });
  });

  it("adds no closing sentence in a sidebar", () => {
    expect(messageFor("1847", "sidebar")).toBe("Read as year: 1847. CE.");
  });
});

describe("a century-like decade (SR-10, first row)", () => {
  /** The first row's message. */
  function century(typed: string, years: string, write: string): string {
    return `Not understood. "${typed}" could mean a century, which GetWrite does not support yet. For ${years}, write "${write}".`;
  }

  it.each([
    ["1800s", century("1800s", "1800 to 1809", "the 1800s decade")],
    ["the 1800s", century("1800s", "1800 to 1809", "the 1800s decade")],
    ["1900's", century("1900s", "1900 to 1909", "the 1900s decade")],
    ["2000’s", century("2000s", "2000 to 2009", "the 2000s decade")],
    ["c. 1800s", century("1800s", "1800 to 1809", "the 1800s decade")],
    ["800s", century("800s", "800 to 809", "the 800s decade CE")],
    ["800s CE", century("800s CE", "800 to 809", "the 800s decade CE")],
    ["AD 1800s", century("1800s CE", "1800 to 1809", "the 1800s decade CE")],
    [
      "the 400s BC",
      century("400s BCE", "409 to 400 BCE", "the 400s decade BCE"),
    ],
    [
      "1800s BCE",
      century("1800s BCE", "1809 to 1800 BCE", "the 1800s decade BCE"),
    ],
    ["0s", century("0s", "1 to 9", "the 0s decade CE")],
  ])("explains %j", (typed, message) => {
    expect(messageFor(typed)).toBe(message);
  });

  it("suggests wording the reader accepts", () => {
    for (const typed of ["1800s", "800s", "400s BCE", "0s"]) {
      const suggestion = /write "([^"]+)"/.exec(messageFor(typed))?.[1];
      expect(parseFlexibleDate(suggestion)?.precision).toBe("decade");
    }
  });
});

describe("the other rows of SR-10", () => {
  it.each([
    "03/04/1850",
    "25/12/1850",
    "03/04/1850 21:30",
    "c. 03/04/1850",
    "1847-03",
    "3.4.1850",
    "3 4 1850",
    "3-4-1850 at 9:30 pm",
    "12/03/44 BCE, 21:30",
    "AD 3/4/1850",
    "1847-3-4T21:30",
    "0850-03",
    "3/850",
  ])("asks for the month as a word for %j", (typed) => {
    expect(messageFor(typed)).toBe(NUMERIC);
  });

  it.each([
    "850",
    "185",
    "99",
    "March 850",
    "12 March 850",
    "850s",
    "c. 850",
    "800s decade",
    "12 March 850 21:30",
    "March 12, 850 at 9:30 am",
  ])("asks for an era for %j", (typed) => {
    expect(messageFor(typed)).toBe(NEEDS_ERA);
  });

  it.each([
    "1847-1850",
    "'80s",
    "1850s decade ago",
    "30 February 1847",
    "1847-02-30",
    "0",
    "sometime",
    "03/04/1850 21:30:00",
    "2024-01-05 10:00:00 +0000",
    "AD 1800s BCE",
    "10000s",
  ])("says only that %j is not understood", (typed) => {
    expect(messageFor(typed)).toBe(PLAIN);
  });
});

describe("the sidebar's closing sentence", () => {
  it.each(["1800s", "03/04/1850", "850", "sometime"])(
    "ends the message for %j, and not in a query box",
    (typed) => {
      expect(describeDateValue(typed, "sidebar")).toEqual({
        isUnderstood: false,
        message: `${messageFor(typed, "query")} ${CLOSING}`,
      });
      expect(messageFor(typed, "query")).not.toContain(CLOSING);
    },
  );
});

describe("values that are not text", () => {
  it.each(["", null, undefined])("says nothing for %j", (value) => {
    expect(describeDateValue(value, "sidebar")).toBeNull();
  });

  it.each([1847, true, ["1847"], { year: 1847 }])(
    "does not understand %j",
    (value) => {
      expect(describeDateValue(value, "query")).toEqual({
        isUnderstood: false,
        message: PLAIN,
      });
    },
  );
});

describe("a stored value of only spaces (flexible-dates SR-16)", () => {
  it.each([" ", "   ", "\t"])("asks a query box for a date for %j", (value) => {
    expect(describeDateValue(value, "query")).toEqual({
      isUnderstood: false,
      message: "Enter a date.",
    });
  });

  it("leaves the sidebar message as it was", () => {
    expect(describeDateValue("   ", "sidebar")?.message).toBe(
      "Not understood. It will be kept as typed and left out of date order.",
    );
  });
});
