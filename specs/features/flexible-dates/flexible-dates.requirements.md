# Flexible dates: requirements

**Index entry:** [flexible-dates](../../../planning/index.md#flexible-dates)
**Pitch:** [flexible-dates.pitch.md](flexible-dates.pitch.md)

In this file, "a date" means a value of a Timeline date field or of a custom
field of type date. A record's created and updated times, and the dates of
cited sources, are not covered.

## User stories

- US-57: As a writer working from incomplete sources, I want to record a date only as precisely as I know it so that my project never claims more than my sources do.
  Source: pitch, Problem and value; Who it is for
- US-58: As a writer checking a chronology, I want to see every view order my dates by one rule that I can find out so that I can trust the order and explain it.
  Source: pitch, Core idea; owner, 2026-12-23

## Functional requirements

1. FR-268: A writer MUST be able to record a date as a decade, a year, a month, a day, or a day with a time of day, in a Timeline date field and in a custom date field.
   Source: pitch, Key capabilities; owner, 2026-11-04 and 2026-12-23
2. FR-269: A writer MUST be able to mark a date of any of those precisions as approximate, and to record it as before the common era.
   Source: pitch, Key capabilities; owner, 2026-11-04
3. FR-270: A writer MUST be able to enter a date by typing it into one text box. The box MUST understand at least the forms "c. 1850", "March 1847", "the 1880s" and "200 BCE", a full day, and a day with a time, and MUST show how the text was understood (precision, approximate or not, era) before the writer has to rely on it. The form `YYYY-MM-DD` MUST be understood. Any other date written wholly in numbers with a month or day in it, such as "03/04/1850" or "25/12/1850", MUST NOT be understood, and the box MUST tell the writer to write the month as a word. "the 1800s", "the 1900s", "the 2000s" and the like MUST NOT be understood as a decade; the box MUST accept another explicit wording for the first decade of a century. Text the box does not understand MUST be kept as typed, replacing any earlier value, and treated as FR-273 says.
   Source: pitch, Core idea; owner, 2026-12-23; owner, Gate 4, 2026-12-24 (OQ-276, OQ-277, OQ-278)
4. FR-271: Wherever a date is shown, it MUST be shown at the precision recorded, with its year, and with its approximate and era marks. No view MUST add a month, day or time the writer did not give, or show a different day or time because of the device's time zone. No end date MUST be computed from a Duration when the start is coarser than a day; the Duration stays stored and shown. An end computed from a day, or a day with a time, MUST NOT be more precise than the start, and MUST be marked approximate if the start is.
   Source: pitch, Core idea and Key capabilities; owner, 2026-12-23 (false precision); owner, Gate 4, 2026-12-24 (OQ-279)
5. FR-272: Every date stored before this feature as `YYYY-MM-DD` (a day) or `YYYY-MM-DDTHH:mm` (a day with a time) MUST be read at that precision and value, with no step by the writer and no rewrite of the stored value.
   Source: pitch, Who it is for and What it is not; owner, Gate 4, 2026-12-24
6. FR-273: A stored date that GetWrite does not understand, including text kept from the date box and the date forms the Scrivener import stores, MUST be shown as stored, MUST NOT be rewritten unless the writer changes it, and MUST NOT be given a position in any order or match a condition that compares dates. Its field MUST say that it is not understood. It matches "has any value" and does not match "is empty". No view MUST fail to open because of it.
   Source: owner, Gate 3, 2026-12-24 (OQ-274); owner, Gate 4, 2026-12-24 (OQ-276, OQ-280); defects D-45 and D-47
7. FR-274: A date that arrives as text from a template variable MUST be understood exactly as the same text typed into the date box.
   Source: owner, Gate 3, 2026-12-24 (OQ-274)
8. FR-275: Dates MUST be ordered by where their period starts, the earliest point in time it covers. On equal starts the broader date MUST come first, so a day precedes the times on that day. An approximate mark MUST NOT move a date. Dates before the common era MUST come before dates in it. Dates in equal positions MUST follow tree order.
   Source: pitch, Core idea; owner, Gate 3, 2026-12-24 (OQ-271)
9. FR-276: A date's time of day MUST be part of the date itself. A separately stored `storyTime` value MUST NOT affect what is shown or how dates are ordered, and MUST be left on disk.
   Source: owner, Gate 3, 2026-12-24 (OQ-275)
10. FR-277: The Timeline MUST place every understood date by FR-275, and MUST draw a date coarser than a day, or marked approximate, so that it cannot be taken for an exact day. When it leaves items out because their date is not understood, it MUST say how many, for example "2 dates not understood".
    Source: pitch, Key capabilities; owner, 2026-12-23; owner, Gate 4, 2026-12-24 (OQ-280)
11. FR-278: For any dated item in the Timeline, the writer MUST be able to find out inside GetWrite why it sits where it does: the date as recorded, the point used as its position, and the rule of FR-275.
    Source: pitch, Key capabilities; owner, 2026-12-23
12. FR-279: In the query builder, smart folders, the goal filter and Data view queries, date conditions MUST compare a date's position (FR-275) with the queried period. The writer MUST be able to give the queried value in any form the date box understands. "Is before" matches a position before the period starts; "is after", one after it ends; "is on", one inside it; "is between", one from the start of the first period to the end of the second; "in the last", one inside the span ending at the time of evaluation. So "is on 1 January 1894" matches a date recorded as "1894", and "is on 1894" does not match "the 1890s".
    Source: owner, Gate 3, 2026-12-24 (OQ-272); owner, Gate 4, 2026-12-24 (broader dates under "is on"); in FR-10 it supersedes only how a date is judged to fall on a day or within a span; the rest of FR-10 stands
13. FR-280: The two built-in fields that FR-9 calls "Story Date" and "Story End Date" MUST be called "Event Date" and "Event End Date" wherever GetWrite names them, including in existing projects whose stored label is still the old default. A label the writer renamed MUST be kept. Field keys and stored values MUST NOT change.
    Source: owner, Gate 3, 2026-12-24 (OQ-273); in FR-9 it supersedes only those two field names; the rest of FR-9 stands
14. FR-281: The control for a date field MUST be labelled with that field's own name.
    Source: pitch, Key capabilities (names that suit nonfiction)

## Decisions

- Year, month, day and time of day, approximate dates and dates before the
  common era are in scope at launch; relative time and invented calendars come
  later. Shapes FR-268 and FR-269. (Owner, 2026-11-04)
- Queries understand the new dates at launch, and custom fields can use them.
  Shapes FR-268 and FR-279. (Owner, 2026-11-29)
- Decades are added and seasons are not. A date is typed into one text box that
  reads back how it was understood. The owner named the failures: false
  precision, views that disagree about order, and an order a writer cannot find
  the reason for. Shapes FR-268, FR-270, FR-271, FR-275 and FR-278.
  (Owner, 2026-12-23)
- Centuries and the dates of cited sources are out of scope for now. In the
  owner's words, "Later updates may add more compatibility for things like
  centuries." Centuries are possible later, and nothing in this file rules them
  out. Shapes FR-268. (Gate 3, 2026-12-24)
- OQ-271, where a vague or approximate date sits in an order: a date's position
  is where its period starts, and on a tie the broader date comes first. Circa
  adds no margin ("c. 1894" sits next to "1894"), BCE comes before CE, and
  equal positions fall back to tree order. Shapes FR-275. Evidence: the owner's
  answer at Gate 3, choosing this over ordering by where the period ends and by
  its middle. It can be stated in one sentence, against the owner's named
  failure of an order a writer cannot find the reason for (2026-12-23), and a
  day still precedes its timed entries, as the stored strings compare today
  (`frontend/src/lib/models/query-evaluator.ts:295-304`, read). Accepted cost:
  "the 1890s" precedes everything in 1890. (Gate 3, 2026-12-24)
- OQ-272, how a query treats a date that straddles its boundary: queries use
  the ordering position. For a queried period P, "before" means the date's
  position is before P starts, "after" means it is after P ends, and "is on"
  means it is inside P. Shapes FR-279. Evidence: the owner's answer at Gate 3,
  choosing this over matching only when certain and matching when any part
  could. Every dated document falls in exactly one of the three, and queries
  agree with the Timeline, against the owner's named failure of views that
  disagree (2026-12-23). "Is on" stays consistent with FR-10's "date falls on
  that calendar day". Accepted consequences: "before 1895" includes "the
  1890s", "before 1900" excludes "c. 1900", and "is on 1894" does not return
  "the 1890s". (Gate 3, 2026-12-24)
- OQ-273, what the built-in date fields are called: the built-in labels "Story
  Date" and "Story End Date" become "Event Date" and "Event End Date". Existing
  projects show the new names wherever the stored label is still the old
  default; a label the writer renamed is kept, and keys and values do not
  change. Shapes FR-280. Evidence: the owner decided on 2026-12-23 that this
  feature renames the fields, and chose these names at Gate 3 over "Date"/"End
  Date" and "Start Date"/"End Date". Reasons given to the owner: "Date" could
  clash with a writer's own field, since
  `docs/user/handbook/views/narratives.md:45` suggests naming a Variant's field
  "Date"; "Start Date" can read as when work started. Read, not run: labels are
  copied into `project.json` after a schema edit
  (`frontend/src/lib/models/metadata-schema.ts:65-73`) and a writer can rename
  them (`renameField`, `:655`). The sidebar controls hardcode their own labels
  (`DateTimeInput.tsx:45`, `EndDateInput.tsx`). FR-9 names the old labels; a
  feature is behind the change, so at the requirements stage it goes in a new
  requirement with a new FR ID naming what it supersedes, not an amendment.
  (Gate 3, 2026-12-24)
- OQ-274, how dates are carried as text: there is no separate interchange form.
  Text that is not understood, the Scrivener date shapes included, is shown as
  stored and never rewritten; text from a template variable is read by the same
  reader as the entry box; the stored syntax is left to the spec. Shapes FR-273
  and FR-274. Evidence: the owner's answer at Gate 3. Read, not run: the
  Scrivener importer stores `YYYY-MM-DD HH:MM:SS[.f] ±HHMM` verbatim
  (`frontend/src/lib/models/scrivener/metadata-mapper.ts:171-176, 483-494`);
  templates substitute variables into `userMetadata`
  (`resource-templates.ts:271-307`); no `userMetadata` reference was found in
  `compile-core.ts`, `export-core.ts` or `frontend/src/lib/export`.
  `frontend/CLAUDE.md` ("Failures") already says a stored value that does not
  parse is shown as stored and never rewritten on load. (Gate 3, 2026-12-24)
- OQ-275, where time of day lives: time of day stays inside the date value, and
  existing values with a time read unchanged. A separately stored `storyTime`
  is no longer read; any stored key is left on disk. Shapes FR-272 and FR-276.
  Evidence: the owner's answer at Gate 3, with time of day already in launch
  scope (2026-11-04) and stored data unchanged (2026-12-23). The date control
  stores `YYYY-MM-DDTHH:mm`
  (`frontend/components/Sidebar/controls/DateTimeInput.tsx:11-42`). `storyTime`
  is read by the Timeline (`TimelineView.tsx:82, 88`) and not by queries. No
  writer of it was found in `frontend`, `cli`, `electron`, `scripts` or `demo`,
  and `git log --all -G storyTime` showed only the reader and documentation.
  (Gate 3, 2026-12-24)
- OQ-276, text the date box does not understand: it is kept as typed, shown as
  typed, marked as not understood and given no position. It replaces the
  earlier value, an accepted cost. Shapes FR-270 and FR-273. Evidence: the
  owner's answer at Gate 4, choosing this over keeping the earlier value and
  saving nothing. Constraint carried to the spec, which follows from reading
  the code and is not the owner's words: when the box commits an entry is for
  the spec, but no half-typed text may be saved as the writer types. Sidebar
  edits are sent on every change today
  (`frontend/app/(app)/page.tsx:534-625`, read). (Gate 4, 2026-12-24)
- OQ-277, all-numeric dates: a date such as "03/04/1850" is not understood,
  unambiguous ones such as "25/12/1850" included, and the box tells the writer
  to write the month as a word. The stored `YYYY-MM-DD` form is still
  understood. Shapes FR-270. Evidence: the owner's answer at Gate 4, choosing
  this over taking the day and month order from the device and over a project
  setting. A search of `frontend/src`, `frontend/components`, `frontend/app`
  and `electron/src` found no date-format setting. (Gate 4, 2026-12-24)
- OQ-278, "the 1800s": "the 1800s", "the 1900s", "the 2000s" and the like are
  not understood as a decade. Another explicit wording records the first decade
  of a century, so that every decade can be entered (FR-268); the spec settles
  the wording. Shapes FR-270. Evidence: the owner's answer at Gate 4, to keep
  "the 1800s" free for centuries, which the owner may add later.
  (Gate 4, 2026-12-24)
- OQ-279, computed end dates: no end is computed for a date coarser than a day,
  and the Duration stays stored and shown. For a day, or a day with a time, the
  end is computed as today, is never more precise than the date given, and is
  marked approximate if the start is. Shapes FR-271. Evidence: the owner's
  answer at Gate 4, choosing this over computing an end at the start's
  precision. The computed end feeds the sidebar and the Timeline
  (`MetadataSidebar.tsx:294-299`, `TimelineView.tsx:90-96`, read).
  (Gate 4, 2026-12-24)
- OQ-280, telling the writer: a date that is not understood is reported on the
  field itself and by a count in the Timeline. Queries, smart folders and the
  goal total stay silent; this is an accepted cost and a known gap against
  `docs/standards/failure-visibility.md`. The count is not the "No date" group,
  which belongs to `telling-and-date-order`. Shapes FR-273 and FR-277.
  Evidence: the owner's answer at Gate 4, choosing this over saying so on the
  field alone and over also saying so in query results and goal totals.
  (Gate 4, 2026-12-24)
- "Is on" for a period more precise than the date, extending the accepted
  consequences of OQ-272: the rule is kept. "Is on 1 January 1894" matches
  "1894", and "is on 1890" matches "the 1890s". Every understood date stays
  exactly one of before, on or after, and queries agree with the Timeline.
  Accepted cost: "1894" answers for 1 January and not for 2 January; the owner
  was told this is close to the false-precision failure. Shapes FR-279.
  Evidence: the owner's answer at Gate 4, choosing this over leaving broader
  dates out of "is on", whether they then matched none of the three or counted
  as "before". (Gate 4, 2026-12-24)
