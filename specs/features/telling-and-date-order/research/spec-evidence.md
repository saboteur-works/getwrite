# Telling and date order: spec evidence

Read on 2026-12-28 on branch `feat/telling-and-date-order`. Where a passage
says something was run, it was run on made-up data in a temporary directory;
neither app was started or built. Paths are under `frontend/` unless shown.

## Scope

Owner, 2026-12-28, in the instruction for this spec: D-53 is included, as its
own work that reproduces first; D-58 is logged only; the handbook correction is
accepted. Both defects are in `planning/defects.md`.

D-53, read: `OrganizerView.tsx` and `OrganizerGridView.tsx` (`handleSelect`)
set `suppressNextViewAutoSwitch`, then select. The effect in `AppShell.tsx`
that reads and clears the flag depends on the selected id and type only. No
product requirement covers the title click
(`organizer-card-icons-and-open` owns none), so SR-25 cites FR-13.

## Timeline

- `components/WorkArea/Views/TimelineView/TimelineView.tsx` builds items from
  `resources` only, in tree order, and drops those with no stored Event Date.
- `components/Timeline/utils.ts` (`placeTimelineItems`) drops and counts dates
  not understood. `Timeline.tsx` applies the point-of-view filter to what was
  placed, and shows "No dated scenes" when nothing is drawn.
- `TimelineRow.tsx` (`renderGapLabels`): a label only between two non-vague
  items in one row, measured from the previous drawn end to the next start, and
  only when over 5% of the axis.
- `app/(app)` shell: `AppShell.tsx` disables the Timeline view while
  `features.timelineView` is off. `ProjectFeatureToggles.tsx`: turning the
  Timeline fields (`features.timeline`) off also turns the view off.
- `docs/areas/` has no page for the Timeline or the work area.

## Dates

- `src/lib/models/flexible-date.ts`: positions are minutes; a day or coarser
  date has a `start` and an exclusive `end`.
- `flexible-date-format.ts` (`compareFlexibleDates`): start, then broader
  first; the approximate mark is ignored.
- The range examples in FR-290 fit whole units with periods as above and a time
  taken as an instant. See [Gap ranges](#gap-ranges).
- flexible-dates SR-19 limits chart gap labels. FR-290 speaks of the
  comparison's table only, so SR-19 stands for the chart.
- flexible-dates SR-21 words the panel's tie rule as "the order of the resource
  tree"; FR-283 names that order "As written".

## Organizer

- `organizerSource.ts`: `listChildrenSource` puts folders first, then
  documents. `listDescendantsSource` and `resolveSmartFolderSource` walk the
  tree with folders and documents interleaved (documents only returned).
- `OrganizerView.tsx`: the default arrangement is Rows none, Columns `order`,
  "This folder".
- `organizerGridModel.ts`: the 500-card cap takes the first cards in the order
  given, which today is source order.
- `useOrganizerCardReorder.ts`: a drop renumbers `orderIndex` 0 to n across all
  direct children in the order shown. In the folders-first view, that order has
  the folders first, so one drag makes the tree interleaving folders-first. See
  [Folders-first drag](#folders-first-drag).
- `organizerArrangementAvailability.ts` checks folder, smart folder and axis
  field. It has no notion of an order's date field.
- organizer-grid SR-9 and OQ-15: with a field on Rows and `order` on Columns, a
  drop into another row writes nothing. SR-16: an unavailable remembered
  arrangement falls back to the whole default, with a message.

## Older versions

- `src/lib/models/schemas.ts`: `OrganizerArrangementListSchema` is strict, and
  an axis is `none`, `order` or a status, subtype or field object. It is part
  of `ProjectSchema`.
- `project-crud-core.ts` (`classifyManifest`): a `project.json` failing
  `ProjectSchema` is listed as `invalid-manifest`, which the Start page shows
  as "cannot be opened".
- `lib/api/schemas.ts` has its own copy of the axis shapes;
  `organizer-arrangements-core.ts` (`validateAxis`) refuses other values.
- `git show getwrite-v2.3.0:frontend/src/lib/models/schemas.ts` has no
  `organizerArrangements`.
- `git tag --contains 958231242` (the commit that added the strict arrangement
  schema) lists nothing, so no released version holds it (local tags).
- Project type seeds (`schemas.ts`, `seedAxisSchema`) accept `order` or a
  field on Columns only. Run: the current check refuses an unknown string there
  with the arrangements message.

Measured by running the listing, load, save and availability code extracted
with `git archive` from `getwrite-v2.3.0` and from this branch's `HEAD` (which
has no code for this feature) on made-up projects, against the current
`node_modules`. The apps were not run.

Six shapes were stored: a new string axis value, a new axis object kind, a
field axis naming a date field, a field axis with a reserved key, an extra
field on an arrangement, and a separate config key.

- 2.3.0: all six list as usable and load. A rename of the project, a preference
  save and a tag creation each kept the stored keys.
- `HEAD`, the new string value, the new object kind and the extra field: the
  project lists as unusable (`invalid-manifest`). The server load call does not
  validate and did not throw; the Start page's "cannot be opened" state was not
  run.
- `HEAD`, the two field shapes: the project lists; the arrangement is
  unavailable, and adding, renaming and deleting other arrangements kept it.
- `HEAD`, the separate key: the project lists and the arrangement shows as
  available, so the old order would be applied.

SR-27 was added by the owner after these runs and is not measured. Read for it:
`lib/models/schemas.ts` (`OrganizerArrangementListSchema`, inside
`ProjectConfigSchema` and `ProjectSchema`), so server readers that parse the
project or its whole config meet it (`project-crud-core.ts`,
`project-config.ts`, `goal-filtered-total-core.ts`,
`goal-evaluation-input.ts`); `organizer-arrangements-core.ts`
(`readStoredList` throws on a list that does not parse, and rename copies the
entry with a new name); `lib/api/schemas.ts` (the client's axis and source
unions refuse an unknown value, and its objects drop unknown fields); and
`project.ts` (`normalizeProjectConfig` passes the list through).

## Gap ranges

Run: the current date parser with candidate gap arithmetic written for the
purpose. With the units and downward rounding of SR-10 it gave FR-290's
examples exactly ("2 to 14 months", "about 29 to 40 years", "45 minutes") and
every other gap SR-10 lists except the two-day count, which is FR-290's own
rule. Rounding to nearest also gave FR-290's examples, but read 12 March to
14 March 21:30 as "2 to 3 days". Taking a time as its whole minute gave "44 to
46 minutes". Counting the longest to the last day of the later period, not its
end, read c. 1850 to the 1880s as 39 years.

## Folders-first drag

Run in memory on made-up data: a folder held A, B, a subfolder and C in that
order. Dragging C onto B in the folders-first view left the tree as subfolder,
A, C, B. Read, not run: release 2.3.0's card drag also sorts folders first and
renumbers every card shown.

## End date

FR-294 offers other date fields only where the metadata sidebar offers them,
and FR-9 hides Event Date, Event End Date and Duration under one toggle.

## Card limit

organizer-grid SR-12: "Which cards are not shown MUST follow tree order".
FR-295 supersedes only the order within a cell. `organizerGridModel.ts` keeps
the first cards in source order, which for "This folder" is folders first.

## Tree order

Run: `buildResourceTree` and `resolveSmartFolderSource` gave the same document
order on 3,000 random made-up trees with ties, folders listed first in the
input. Orphaned and cyclic data were not tried.

## Owner answers

The owner answered OQ-297 to OQ-305 at Gate 5, 2026-12-28. The spec's
Decisions hold each answer.

At the same gate the owner also settled two further points (SR-27 leaves
over-limit and malformed entries refused, and a saved arrangement's order counts
as chosen) and confirmed that an unrecognised arrangement can be renamed.

## Handbook

`docs/user/handbook/views/organizer.md` says the tree lists documents first.
`organizerSource.ts` documents the tree as sorting each parent's children by
`orderIndex`, interleaved, and says a test pins it to
`buildResourceTree.ts`. The test was not run.

## Gaps after the in-app check

The owner answered three points on 2026-12-28, after the feature was built,
outside a numbered gate.

- Lists: the "As written" list shows gaps, while SR-12 said the table only.
  SR-9 has the table and the two lists give the same information
  ([task 17](experiments/task-17.md)).
- Overlap: `getDateGap` (`src/lib/models/telling-gap.ts`) wrote "same period"
  with no "about" for an approximate date ([task 3](experiments/task-3.md)).
- Day counts: in the in-app check with 500 documents, two exact days 40 years
  apart read "14615 days earlier". The owner was told that the larger units drop
  odd days.

## Not found

Before the Gate 5 answers, no record said: the unit or rounding of a gap range; what activating an entry
in the "No date" group or comparison does; whether an empty "No date" group
shows; which cards the 500 limit keeps in chronological order; or what happens
to an open grid when its custom date field is deleted or changed, or to an
Event End Date order when the Timeline fields are turned off.
