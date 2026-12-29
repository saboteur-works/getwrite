# AMD-3: A gap between two days uses months and years at longer distances

(Owner, 2026-12-28)

Driven by the feature `telling-and-date-order`.

## What it supersedes

- `specs/features/telling-and-date-order/telling-and-date-order.requirements.md`, FR-290, replaced by the requirement below. Supersedes FR-290
- The same file's Decisions, "The gap between two dates both given to the day is one count of whole calendar days", which now holds only under 2 months. It stays one count, not a range.

## The change

- FR-297: The comparison MUST also be available as a table giving, for each document in scope, its place as written, its name, its place in chronological order or "No date", its date as FR-271 says, and the gap from the previous document as written. Between two dates both given to the day, approximate or not, the gap MUST be one count, not a range, rounded down and counted by the calendar: in days under 2 months, in months under 2 years, then in years, and never in hours (12 March to 14 March is "2 days later"; one day is "1 day later"; two days 40 years and some days apart are "40 years later"). Otherwise it MUST be given as the shortest to the longest the two dates allow (1847 to 12 March 1848 is "2 to 14 months later"), or as one value where only one is possible ("45 minutes later"). Where the date goes back, the size MUST be given the same way, with "earlier" ("2 to 14 months earlier"). Where the two periods overlap, two equal days included, the gap MUST read "same period", or "about the same period" where either date is approximate, also where the step is a jump. It MUST be marked "about" where either date is approximate. A dated document that follows an undated one MUST have its gap measured from the last dated document before it, which MUST be named. The table MUST point out the same jumps as FR-288 and MUST hold all the information the lines give. [US-59]

Where another requirement or decision refers to FR-290, read FR-297.

## Evidence

- In the in-app check with 500 documents, two exact days 40 years apart read "14615 days earlier".
- The owner accepted the cost that odd days are dropped at longer distances.
- FR-290 marked a gap "about" where either date is approximate and also had overlapping periods read "same period"; the built comparison showed "same period" with no "about" (`specs/features/telling-and-date-order/research/experiments/task-3.md`).
- The owner settled both points on 2026-12-28, outside a numbered gate.
