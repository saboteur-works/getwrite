# Task 17: area pages

Base commit: `706ba5de`. Date: 2026-12-28.

## What changed

- `docs/areas/organizer.md`: order choices, chronological columns, both drag
  rules, the D-53 title click, the card cap under a date order.
- `docs/areas/organizer-arrangements.md`: stored order values, availability,
  unrecognised arrangements, older versions, the seed refusal.
- `docs/areas/work-area.md` (new): the Timeline's "No date" group and the
  comparison.

Statements about behaviour come from reading the merged source, except the
older-versions paragraph, which summarises `../spec-evidence.md` and the spec's
release condition. The app, the test suites and a build were not run.

## Built behaviour that differs from the spec, or is open

- **SR-12.** The comparison's "As written" list shows gaps; SR-12 says the
  gaps apply to the table only. Recorded as open in `work-area.md`.
- **FR-290, "about".** It says a gap is marked "about" where either date is
  approximate. An overlapping pair reads "same period" with no "about"
  (`getDateGap`), as Task 3 recorded.
- **Drag announcements in a chronological order** name the row only, and a
  cross-row drop that changes no value gives no reason. Read from the code.

## Outside the task's file list, not changed

`docs/glossary.md` has no entry for "As written", "Chronological order" or
"Folders first". Its "Organizer grid", "Arrangement" and "Axis" entries do not
mention the new orders.

## Checks, run on the three area pages

| Check                                    | Result                       |
| ---------------------------------------- | ---------------------------- |
| `prettier --check docs/areas/*.md`       | passed                       |
| Relative links and heading anchors       | 37 distinct links, none broken |
