### D-47: An imported Scrivener date is not understood as a date

- Area: metadata
- What happens: The Scrivener importer stores a date field's value verbatim, as `YYYY-MM-DD HH:MM:SS ±HHMM` with optional fractional seconds. The date reader does not accept that form, so the date box shows the stored text and says it is not understood, and date comparisons in queries do not match it.
- Reproduce: Call `parseFlexibleDate("2024-01-05 10:00:00 +0000")`, which returns `null`. An import followed by a look at the field in the app has not been run.
- Evidence: `frontend/src/lib/models/scrivener/metadata-mapper.ts:171-176, 483-494`, `frontend/src/lib/models/flexible-date.ts`
- Found: flexible-dates, 2026-12-24
