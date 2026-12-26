# Flexible dates: spec evidence

Gathered 2026-12-24. "Read" means the code was read and not run. Paths are
under `frontend/` unless they start with `docs/`, `cli/` or `specs/`.

## consumers

Every place found that writes, reads, compares or shows a date field's value
(read).

| Consumer | Where | Today |
| --- | --- | --- |
| Sidebar date control, all date fields | `components/Sidebar/controls/DateTimeInput.tsx`; `MetadataSidebar.tsx:366-428` | date and time inputs; splits on `T`; label fixed at "Story Date / Time" |
| Sidebar end date | `controls/EndDateInput.tsx` | datetime-local; shows the computed UTC string sliced to 16 characters |
| Folder sidebar date fields | `FolderMetadataSection.tsx:138-147` | same control, inside a draft written by Save |
| Computed end | `MetadataSidebar.tsx:293-299`; `TimelineView.tsx:90-96` | `Date.parse` plus minutes, then `toISOString` |
| Timeline | `TimelineView.tsx:72-150`; `components/Timeline/utils.ts`, `TimelineRow.tsx`, `TimelineChip.tsx`, `TimelineTooltip.tsx` | `Date.parse`, local-time formatting; tooltip on mouse hover only; reads `storyTime` |
| Query value boxes | `components/QueryBuilder/FilterChip.tsx:250-285, 341-355`; `ValuePicker.tsx:220-245` | native date inputs |
| Query evaluator | `src/lib/models/query-evaluator.ts:290-440, 530-595` | strings compared as strings; `createdAt`/`updatedAt` by local day; "in the last" through `parseDateValue` |
| Smart folders, Data view queries, Organizer smart-folder cards | `components/Layout/AppShell.tsx` (`evaluateQuery`), `useOrganizerSmartFolderCards.ts`, then the query transport | the route `app/api/project/query/evaluate` or `store/transport/native-query-backend.ts`, both `executeEvaluate` (`query-evaluate-core.ts`) |
| Goal filter | `goal-filter-membership-core.ts:144`, called by `goal-filtered-total-core.ts:98` and `writing-log-core.ts:183` | same `evaluate`; the native backends use the same two cores |
| Organizer card body (`field` source) | `components/WorkArea/Views/OrganizerView/cardBody.ts` | the stored string, trimmed |
| Narratives tab fields | `src/lib/models/folklore-variant-fields.ts` (`isVariantField`) | text, select and multiselect only; a date field is not listed |
| Template variables | `resource-templates.ts:255-320`; `cli/src/templates.ts` | substituted into `userMetadata` as strings; no other caller of `createResourceFromTemplate` found |
| Field type change | `components/SchemaManager/MigrationPreview.tsx`; `metadata-schema.ts:916-980` | keep, clear or replace each distinct value |
| Scrivener import | `scrivener/metadata-mapper.ts:171-176, 483-494` | stored verbatim |
| Organizer field write | `organizer-field-write-core.ts:255-265` | accepts any string for a date field |
| Merge dialog metadata offers | `components/Merge/MergeDialog.tsx:81-87, 265-310` | shows each document's stored value as a raw string, under the field key |

Close handling: `src/lib/pending-saves.ts` (`registerSaveFlusher`, `trackSave`,
`flushPendingSaves`) is given to the desktop close guard at
`AppShell.tsx:628-631`. `useCanonicalAutosave.ts:194-223` registers a `queued`
flusher and also flushes on `beforeunload` without holding the page. The sidebar
sidecar write (`app/(app)/page.tsx`, `updateResource`) is not passed to
`trackSave`. No `keepalive` or `sendBeacon` was found in `src`, `app` or
`components`.

The evaluator (`query-evaluator.ts`, read): with no value, `ne` is true and
`eq`, `in`, `contains` and `matches` are false; an ordered comparison is false
for an absent value, but an empty string compares as a string and so is "before"
any date. `FilterChip.tsx` draws no value box for an operator that is not in the
field type's list, and `ast-chip-bridge.ts` reopens a date `lte` (the upper end
of "is between") as `is-at-most`, which the date list lacks. Read, not run.

No `userMetadata` reference was found in `compile-core.ts`, `export-core.ts` or
`src/lib/export`. `src/lib/models/query-cache.ts` has no importer in `src`,
`app` or `cli/src` (grep). Data view queries and the native paths, which the
OQ-274 work had not traced, are in the table.

`query-evaluate-core.ts` `loadProjectConfig` returns an empty config when
`project.json` cannot be read (read), so a schema-dependent comparison would
fall back silently unless it is changed.

## labels

- Default labels: `src/lib/models/default-metadata-schema.ts:29-31`.
- Load migration: `metadata-schema.ts:209-260` (`applySchemaMigrations`), run by
  `migrateProjectOnLoad` (`:396`, from `project-loader.ts:97`, which the native
  project backend reaches through `project-crud-core.ts`) and by `getSchema`.
  `:223-233` renames the Timeline group whatever its label is.
- Other places naming the fields: `DateTimeInput.tsx:45`, `EndDateInput.tsx`,
  `components/Timeline/Timeline.tsx:246`,
  `components/preferences/ProjectFeatureToggles.tsx:56`,
  `components/help/help-content.ts:376-386, 585`. No "Story Date" was found in
  `getwrite-config/` or `scripts/`.
- A writer who renamed a field back to exactly "Story Date" before this change
  cannot be told from one who never renamed it.

## older-builds

Measured with `node v24.15.0` (V8 13.6), `TZ=UTC`, by a throwaway script
calling `Date.parse` and then `new Date(t + 3600000).toISOString()`.

| Stored text | `Date.parse` | With a Duration |
| --- | --- | --- |
| `1847`, `c. 1847` | 1 January 1847 | no error |
| `March 1847`, `c. March 1847` | 1 March 1847 | no error |
| `1847-03-04`, `c. 1847-03-04`, `1847-03-04T21:30`, `0079-08-24` | that date | no error |
| `1880s`, `c. 1880s`, `1800s decade` | `NaN` | `RangeError` |
| `c. 1847-03-04T21:30` | `NaN` | `RangeError` |
| `79 CE`, `August 79 CE` | `NaN` | `RangeError` |
| every form ending ` BCE` | `NaN` | `RangeError` |

From reading the code of the current build: its sidebar would pass such a
string to a date input, and an edit there would write over it; its queries
compare the strings (`"c. 1850" < "1900-01-01"` is false, measured). No older
build was run.

Inferred: a Timeline whose dated items all have unparseable Event Dates would
also throw, with no Duration set. `computeAxisBounds`
(`components/Timeline/utils.ts`) would give a start of `Infinity` and an end of
`-Infinity`, and `TimelineAxis.tsx` formats the ticks. A script reproducing that
arithmetic got those bounds, and `Intl.DateTimeFormat` threw `RangeError` on
`new Date(Infinity)`. The component was not run.

The owner accepted the Duration case on 2026-12-24 and the no-Duration case on
2026-12-25, both at Gate 5 (OQ-281).

## leap-days

Owner's answer at Gate 5 (OQ-282): today's (Gregorian) leap rule, for all years.
A day such as 29 February 1500, real in the Julian calendar, is then kept text.

## era

Owner's answer at Gate 5. Before it, the draft asked an era only of one- and
two-digit years. Related: `Date.parse("99")` gives 1999 (measured), and a
half-typed year could be committed on leaving the box (SR-11).

## one-day-bar

Owner's answer at Gate 5, 2026-12-25: SR-18 stands, and the sidebar's
worked-out end stays as computed today. Two other options were offered:

- Draw through the worked-out end day. A one-day event then looks like two.
- Have the sidebar show the last day covered. This would amend the Gate 4
  decision on OQ-279.

Accepted cost: for a start of 1 March and a Duration of one day, the sidebar
says 2 March while the bar stops at the end of 1 March.

## narratives

Owner's answer at Gate 5. The tab lists text, select and multiselect fields only
(`folklore-variant-fields.ts`, `isVariantField`), and FR-192 has the seeded date
as a text field.

## type-change

Owner's answer at Gate 5. The existing dialog (`MigrationPreview.tsx`, opened
from `SchemaManager.tsx` for a type change) lists distinct stored values and
offers keep, clear or a typed replacement; the replacement exists today.

## date-parse

Same script, `TZ=America/New_York` and `TZ=UTC`:

- `"-0199"` parses as the year 199, not a BCE year.
- `"99"` parses as 1999.
- `"2024-02-30"` parses as 1 March 2024.
- `"2024-01-05 10:00:00 +0000"` and `"2024-01-05 10:00:00.12345 -0500"` parse.
- In New York, `"c. 1847-03-04"` gives `1847-03-04T04:56:02Z`, an offset with
  seconds, and `"1847-03-04T21:30"` gives `1847-03-05T02:26:02Z`.

So the spec requires that date values are not read, ordered or shown through
`Date`. Other engines (Safari, Firefox) were not measured.

## stored-form

Choice made while writing the spec, for the owner to check.

- The stored form of an understood date is itself text the date box accepts, so
  one reader serves typing, templates and stored values, and kept text is by
  definition text that reader rejects. No marker is needed.
- A compact form (ISO 8601-2: `188X`, `1850~`, `-0199`) was not used: typed
  text that happens to match it would be stored verbatim and later read as a
  date, or the box would have to accept it, where `-0200` meaning 201 BCE is a
  trap. `YYYY-MM` is also ruled out by FR-270.
- `YYYY-MM-DD` and `YYYY-MM-DDTHH:mm` are kept for CE days and times (FR-272).
- Consequence: a later, wider reader (centuries) turns some kept text into
  dates without rewriting it.
- Consequence: a stored value in another form that `Date.parse` accepts, such as
  `2024-01-05T10:00:00Z`, is on the Timeline today and would be "not
  understood" (FR-272 names only the two forms). A search of `src`, `app`,
  `components`, `cli/src` and `electron/src` for a line writing a `Date`-derived
  string into `userMetadata` found none; templates and sidecar writes accept any
  string, so one can still arrive. The search matched single lines only. No user
  project was searched.

## documentation

Made wrong by this feature (read): `docs/user/handbook/views/timeline.md`;
`story/metadata.md` (lines 28, 38, 129);
`story/metadata-queries.md` (lines 30, 46, 73, 95, 103-104);
`views/narratives.md:45`; `protect-and-finish/resources.md:59`;
`components/help/help-content.ts`. `docs/glossary.md` has no entry for a date,
its precision or kept text. `docs/architecture/code-map/models.md:13` says
custom date fields compare unchanged. `docs/features/data/metadata.md:108`
describes a `timeframe` value that no file in the consumers table reads.
`docs/features/` has no page for the Timeline or for queries, and there is no
`docs/areas/`.

`components/WorkArea/Views/TimelineView/STYLE.md:586` asks for `Mon DD  HH:MM`
with `00:00` when there is no time.

## not-found

No date-format setting, no shared tree-order comparison dedicated to dates, and
no existing schema-version marker for a one-time label change were found. The
last two were not searched exhaustively.
