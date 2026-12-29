# Task 3: gaps between Event Dates

Base commit a091c779. 2026-12-28.

## Built

`frontend/src/lib/models/telling-gap.ts`, with
`frontend/tests/unit/telling-gap.test.ts`. Built on `flexible-date.ts`;
`flexible-date-span.ts` is unchanged. Nothing imports the module yet.

## Exported API

- `getDateGap(from: FlexibleDate, to: FlexibleDate): TellingGap`
- `getGapsAsWritten(documents: readonly GapDocument[]): DocumentGap[]`
- `GapDocument`: `{ id, eventDate: unknown }`, given in As written order.
- `DocumentGap`: `{ id, gap, measuredFrom }`, one per input document, in input
  order. `gap` and `measuredFrom` are both null for an undated document and for
  the first dated one. `measuredFrom` is `{ id, isNamed }`; `isNamed` is true
  when an undated document stands between, and the table then names it (SR-11).
- `TellingGap`: `SamePeriodGap` (`kind: "same-period"`, `isApproximate`,
  `text`) or `SpanGap` (`kind: "span"`, `direction`, `unit`, `shortest`,
  `longest`, `isApproximate`, `text`).
- `TellingGapUnit`: `"minutes" | "hours" | "days" | "months" | "years"`.

## Readings taken where SR-10 and FR-290 do not say

- An approximate date beside an overlapping one reads "same period", with no
  "about". FR-290 says the gap "MUST read 'same period'" and also that it is
  marked "about" where either date is approximate; neither sentence says which
  governs here. `isApproximate` is on the result. A test pins this reading, and
  it needs the owner's or lead's confirmation.
- A range whose two rounded ends are equal is written as one value.
- A single value of 1 takes the singular unit ("1 day later").
- The count of calendar days applies only when both dates have day precision. A
  date with a time is measured as a range or an exact moment.
- A calendar month is complete once the starting day and time are reached
  again: 31 January to 30 March is under 2 months.
- Two equal moments read "same period".

## Checks, from `frontend/`

- `pnpm test:ci telling-gap`: 1 file, 52 tests passed. The test run before the
  module existed failed on the missing import.
- `pnpm typecheck`: exit 0.
- `pnpm lint`: exit 0, 0 errors, 458 warnings; ESLint on the two new files
  printed none.
- Prettier check on the two new files: passed.

The time zone test sets `TZ` to `America/Los_Angeles` and `Pacific/Kiritimati`,
asserts that the two offsets differ, and compares the twelve listed gaps.

## Not verified

- No full test suite, build or app run.
- No use by a component yet (Task 9).
