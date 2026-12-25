### D-45: A date that does not parse, with a duration set, would crash the Timeline and the sidebar

- Area: work-area
- What happens: Read in code, not reproduced. When a resource has a `storyDate` that `Date.parse` does not accept and a `storyDuration`, the end date is computed as `new Date(NaN).toISOString()`, which throws `RangeError`. The Timeline does this when no `storyEndDate` is stored; the metadata sidebar does it for the selected resource.
- Reproduce: Not yet run. In a project with the Timeline on, set a resource's `userMetadata.storyDate` to `the 1880s` in its sidecar and `userMetadata.storyDuration` to `60`, leaving `storyEndDate` unset. Open the project and select the resource; then open the Timeline view.
- Evidence: `frontend/components/WorkArea/Views/TimelineView/TimelineView.tsx:90-96`, `frontend/components/Sidebar/MetadataSidebar.tsx:294-299`
- Found: flexible-dates, 2026-12-24

### D-46: Queries on custom and Timeline date fields miss dates that carry a time

- Area: search
- What happens: Read in code, not reproduced. These fields compare as raw strings; only `createdAt` and `updatedAt` compare by calendar day. "Is on" a day would not match a value on that day with a time, and "is between" would drop timed values on the end day, because `2024-01-05T10:00` sorts after `2024-01-05`. FR-10 says "is on" a date returns resources whose date falls on that calendar day.
- Reproduce: Not yet run. Give a resource a Story Date of 5 January 2024 at 10:00. In the query builder, try "Story Date is on 2024-01-05", then "Story Date is between 2024-01-01 and 2024-01-05".
- Evidence: `frontend/src/lib/models/query-evaluator.ts:295-305` (string comparison), `:423-432`, `:539-545`, `:587-593`
- Found: flexible-dates, 2026-12-24

### D-47: An imported Scrivener date would show an empty date box, and an edit would overwrite it

- Area: metadata
- What happens: Read in code, not reproduced. The Scrivener importer stores a date field's value verbatim, as `YYYY-MM-DD HH:MM:SS ±HHMM` with optional fractional seconds. The sidebar's date control splits a value only on `T`, so it would pass the whole string to a date input, which would show empty. Changing the date or the time would then write a new value over the imported one.
- Reproduce: Not yet run. Import a Scrivener project that has a custom Date field with a value. Select that document and look at the field in the sidebar; then enter a time and read the sidecar.
- Evidence: `frontend/src/lib/models/scrivener/metadata-mapper.ts:171-176, 483-494`, `frontend/components/Sidebar/controls/DateTimeInput.tsx:11-42`
- Found: flexible-dates, 2026-12-24

### D-48: West of UTC, the Timeline would show a date as the previous day

- Area: work-area
- What happens: Read in code, not reproduced. A date-only value is read with `Date.parse`, which takes `YYYY-MM-DD` as midnight UTC, and is then formatted in local time. In a time zone west of UTC that instant falls on the day before.
- Reproduce: Not yet run. Set the system time zone to one west of UTC, give a resource a Story Date with no time, open the Timeline view and read the date on its tooltip and the axis.
- Evidence: `frontend/components/Timeline/utils.ts:4-6` (parsing), `:203-210` and `:228-242` (local formatting)
- Found: flexible-dates, 2026-12-24

### D-49: The Timeline tooltip omits the year and shows a clock time for a date with no time

- Area: work-area
- What happens: Read in code, not reproduced. The tooltip's date is built as month, day, hours and minutes, with no year. A date with no time still gets hours and minutes: the local time of midnight UTC, which is `00:00` at UTC. The function's comment and the view's `STYLE.md:586` both ask for `00:00` when there is no time, so fixing this changes that design note.
- Reproduce: Not yet run. Give a resource a Story Date with no time, open the Timeline view and hover its chip.
- Evidence: `frontend/components/Timeline/utils.ts:199-210`, `frontend/components/Timeline/TimelineTooltip.tsx:99-102`
- Found: flexible-dates, 2026-12-24

### D-50: A saved "is between" on a date field would reopen as two conditions, the upper one with no value box

- Area: search
- What happens: Read in code, not reproduced. "Is between" is saved as an `and` of a `gte` and an `lte`. Reopening reads each as its own condition: on a date field `gte` becomes "is after" and `lte` becomes `is-at-most`. The date operator list has no `is-at-most`, and the chip draws no value box for an operator that is not in the list.
- Reproduce: Not yet run. In the query builder, set "Story Date is between" two dates, save it as a smart folder, then edit the smart folder and look at both conditions.
- Evidence: `frontend/components/QueryBuilder/ast-chip-bridge.ts:131-142` (saved shape), `:255-262` (operators on reopening), `:474-486` (one group of two conditions); `frontend/components/QueryBuilder/operator-utils.ts:55-64` (date operators), `:116-126`; `frontend/components/QueryBuilder/FilterChip.tsx:183-184` (no value box)
- Found: flexible-dates, 2026-12-25
