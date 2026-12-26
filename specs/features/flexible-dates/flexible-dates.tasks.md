# Flexible dates: tasks

**Spec:** [flexible-dates.spec.md](flexible-dates.spec.md) (SR-N)
**Evidence:** [research/spec-evidence.md](research/spec-evidence.md)

Commands run from `frontend/`. "Checks pass" means `pnpm typecheck`,
`pnpm lint` and the named `pnpm test:ci` filters exit 0.
Implementers write or update e2e specs but do not run them: Chromium is refused
in the command sandbox, and the suite takes port 6006 exclusively. The lead
runs them in Task 24. "E2E cases" below are written by that task, covered by
its typecheck and lint, and unproven until then. In them phone is a 412×915
viewport, desktop 1280×800, dark the `colorMode:dark` global. No task's
condition needs `next build`.

Until Task 17, query boxes are native date pickers; their ISO values stay
valid. Tasks 15 and 16, which let new forms be typed, come after the readers
(Tasks 8 and 11).

### Task 1: Date reader and calendar
**What:** A pure reader for the SR-2 grammar, with SR-3 rejections and SR-4 year numbering, returning precision, era, approximate flag and period start and end (SR-1).
**Files:** `frontend/src/lib/models/flexible-date.ts`, `frontend/tests/unit/flexible-date.test.ts`, `frontend/tests/unit/flexible-date-import-graph.test.ts`
**Done when:** Checks pass for `flexible-date`, with a case for every SR-2 row, every SR-3 example, BCE leap years, both decade directions and a non-string; the import-graph test shows that no `src/lib/models/flexible-date*.ts` file imports React, JSON or `node:*`, or uses `Date`.
**Depends on:** none
**Estimate:** 5
**Notes:** Expose start and exclusive end as integers (minutes) so that no consumer redoes calendar arithmetic. Match the import-graph files by pattern, so later modules need no edit to it.
**Done:** [x]

### Task 2: Stored form, display form and comparison
**What:** The SR-5 stored form, the SR-7 display form, the SR-6 text-to-stored-value function and the SR-13 comparison.
**Files:** `frontend/src/lib/models/flexible-date-format.ts`, `frontend/tests/unit/flexible-date-format.test.ts`
**Done when:** Checks pass for `flexible-date`, covering every SR-5 cell and SR-7 example, each reading back to the same date, kept text returned unchanged, and every SR-13 tie rule (equal positions return 0, for the caller's tree order).
**Depends on:** 1
**Estimate:** 3
**Done:** [x]

### Task 3: Read-back and not-understood messages
**What:** The SR-9 read-back and SR-10 messages as pure functions.
**Files:** `frontend/src/lib/models/flexible-date-feedback.ts`, `frontend/tests/unit/flexible-date-feedback.test.ts`
**Done when:** Checks pass for `flexible-date-feedback`, covering each SR-9 and SR-10 example, the row order, and the sidebar-only closing sentence.
**Depends on:** 2
**Estimate:** 2
**Done:** [x]

### Task 4: Worked-out ends and drawn extents
**What:** SR-12 end-from-Duration arithmetic and the SR-18 rules for a bar's extent and vagueness.
**Files:** `frontend/src/lib/models/flexible-date-span.ts`, `frontend/tests/unit/flexible-date-span.test.ts`
**Done when:** Checks pass for `flexible-date-span`, covering: no end from a date vaguer than a day or from kept text; `c. ` carried over; a stored end of any non-empty value suppressing the worked-out one; a day, coarser, timed, unreadable and too-early stored end; a one-day Duration spanning exactly one day; crossing 1 BCE to 1 CE.
**Depends on:** 2
**Estimate:** 3
**Done:** [x]

### Task 5: Event Date labels and one-time rename
**What:** SR-24: new default labels, the recorded once-only load rename, and the feature toggle text.
**Files:** `frontend/src/lib/models/default-metadata-schema.ts`, `frontend/src/lib/models/metadata-schema.ts`, `frontend/src/lib/models/types.ts`, `frontend/src/lib/models/schemas.ts`, `frontend/src/lib/models/project.ts`, `frontend/components/preferences/ProjectFeatureToggles.tsx`, `frontend/tests/unit/metadata-load-migration.test.ts`, `frontend/tests/unit/default-metadata-schema.test.ts`, `frontend/tests/unit/metadata-schema-types.test.ts`, `frontend/tests/unit/metadata-schema-api.test.ts`, `frontend/tests/metadataSidebar.test.tsx`, `frontend/tests/projectFeatureToggles.test.tsx`, `frontend/tests/fixtures/project-json-lock/single-writer-baseline.json`
**Done when:** `pnpm test:ci` and `pnpm typecheck` pass, with tests for: exact old labels renamed once; a later rename back kept; no record for a schema-less project, so a label written later is renamed; the record set when this build first creates a schema, and surviving project normalisation; keys, values and other labels unchanged. Desktop browser and phone width: the toggle text change is covered by the component test.
**Depends on:** none
**Estimate:** 5
**Notes:** Both paths that apply schema migrations (`migrateProjectOnLoad`, `getSchema`) need it; `getOrInitSchema` creates schemas. Project writes go through `updateProjectJson`.
**Done:** [x]

### Task 6: Saved "is between" reopens as one condition
**What:** The chip bridge restores a paired `gte`/`lte` on one date field as "is between" (SR-16, D-50).
**Files:** `frontend/components/QueryBuilder/ast-chip-bridge.ts`, `frontend/tests/unit/ast-chip-bridge.test.ts`
**Done when:** Checks pass for `ast-chip-bridge` and `goal-filter-draft`: round trips of "is between" alone, beside other chips, across groups, and on `createdAt`, keep both values and the same AST.
**Depends on:** none
**Estimate:** 3
**Notes:** A lone `lte` or `gte` on a date field has no chip with the same SR-14 meaning; use the existing advanced-mode fallback rather than reshape it. Relative "in the last" `gte` is unchanged.
**Done:** [x]

### Task 7: Evaluator date comparisons
**What:** SR-14 position and period comparisons with three-valued kept text, and SR-15 queried-value errors (D-46).
**Files:** `frontend/src/lib/models/query-evaluator.ts`, `frontend/src/lib/models/query-intrinsics.ts`, `frontend/tests/unit/query-evaluator.test.ts`
**Done when:** Checks pass for `query-evaluator`, covering each operator including `in` and `ne`, `not`/`and`/`or` over kept text, absent, null and empty values, "in the last" for each unit across time zones, each SR-15 failure as a typed error with a message, unchanged `createdAt`/`updatedAt` and non-date fields, and an unknown-schema context failing only queries on non-built-in fields.
**Depends on:** 2
**Estimate:** 5
**Notes:** The context gains the set of schema `date` keys, or "schema unreadable". Until Task 8 supplies it, behaviour is unchanged. No `Date` for field values.
**Done:** [x]

### Task 8: Supply field types to query and goal evaluation
**What:** Both cores pass date field keys (stored schema, else default) to the evaluator; failures surface as errors, and as "unavailable" in the goal filter (SR-14, SR-15).
**Files:** `frontend/src/lib/models/query-evaluate-core.ts`, `frontend/src/lib/models/goal-evaluation-input.ts`, `frontend/src/lib/models/goal-filter-membership-core.ts`, `frontend/tests/unit/query-routes.test.ts`, `frontend/tests/unit/native-query-backend.test.ts`, `frontend/tests/unit/goal-evaluation-input.test.ts`, `frontend/tests/unit/goal-filter-membership-core.test.ts`, `frontend/tests/integration/goal-filter-parity.test.ts`
**Done when:** Checks pass for `query-routes`, `native-query-backend` and `goal`: a custom date field matches by period over both transports; an unreadable schema fails a custom-field query and not a built-in one; a bad queried value gives a route error and a goal failure carrying the message, never an empty result. Home-network sharing server gate: no route or gate change.
**Depends on:** 7
**Estimate:** 3
**Notes:** Map the goal case to the existing `invalid-filter` reason. Keep locked-access errors rethrown.
**Done:** [x]

### Task 9: The date box component
**What:** One labelled text box with read-back and the SR-11 commit behaviour, used by sidebars and queries (SR-8 to SR-11).
**Files:** `frontend/components/common/DateBox.tsx`, `frontend/stories/Common/DateBox.stories.tsx`, `frontend/tests/dateBox.test.tsx`, `frontend/tests/a11y/dateBox.a11y.test.tsx`, `frontend/e2e/date-box.e2e.spec.ts`
**Done when:** Checks pass for `dateBox`: no commit on keystroke; commit on Enter, blur and unmount to the target captured when typing; Escape restores; an unchanged box commits nothing; empty clears; the `queued` flusher and `beforeunload` commit uncommitted text; label, accessible description and `autocorrect`/`autocapitalize` attributes; kept or non-string values show their "not understood" text unfocused. E2E cases (`date-box`): typing, Enter and blur commit at desktop; no horizontal overflow at phone width; read-back and message legible in dark and the message not marked by colour alone.
**Depends on:** 3
**Estimate:** 5
**Notes:** `aria-describedby` with polite announcement; `autoCorrect` and `autoCapitalize` off; no beforeunload prompt. The commit callback stays synchronous so a flusher reaches `trackSave`.
**Done:** [x]

### Task 10: Timeline axis maths
**What:** A pure axis module over date positions: bounds, ticks and labels for BCE and long spans (SR-17).
**Files:** `frontend/components/Timeline/time-axis.ts`, `frontend/tests/unit/timelineTimeAxis.test.ts`
**Done when:** Checks pass for `timelineTimeAxis`, for spans of hours, days, years, centuries and millennia crossing 1 BCE: every label carries the year and BCE, none is finer than the span needs, tick count is bounded at each zoom, no `Date` is used, and empty input gives finite bounds.
**Depends on:** 2
**Estimate:** 3
**Done:** [x]

### Task 11: Move the Timeline to date positions
**What:** Items are placed by the reader and comparison, with tree order, the left-out count and new empty-state names (SR-6, SR-12, SR-17, SR-19 gaps, SR-20, SR-24, SR-25; D-45, D-48).
**Files:** `frontend/components/WorkArea/Views/TimelineView/TimelineView.tsx`, `frontend/components/Timeline/types.ts`, `frontend/components/Timeline/utils.ts`, `frontend/components/Timeline/Timeline.tsx`, `frontend/components/Timeline/TimelineRow.tsx`, `frontend/components/Timeline/TimelineAxis.tsx`, `frontend/components/Timeline/TimelineTooltip.tsx`, `frontend/stories/Timeline/Timeline.stories.tsx`, `frontend/stories/Timeline/TimelineRow.stories.tsx`, `frontend/stories/Timeline/TimelineAxis.stories.tsx`, `frontend/stories/Timeline/TimelineChip.stories.tsx`, `frontend/stories/WorkArea/TimelineView.stories.tsx`, `frontend/tests/timelineView.test.tsx`, `frontend/tests/component/Timeline.test.tsx`, `frontend/tests/unit/timelineUtils.test.ts`, `frontend/tests/timelineTooltip.test.tsx`, `frontend/tests/appShellTimelineGating.test.tsx`, `frontend/e2e/timeline-view.e2e.spec.ts`
**Done when:** Checks pass for `timeline`: BCE and millennia data render with year and BCE labels; equal positions are in tree order in DOM, and so keyboard, order; kept, non-string and dated-only-by-kept-text data render with the singular or plural count, also under a POV filter; `storyTime` has no effect; gap labels only between exact days or times. E2E cases (`timeline-view`): BCE and millennia stories have axis labels not overlapping (bounding boxes) at desktop and phone width, and legible in dark; equal positions are in tree order as drawn and on Tab.
**Depends on:** 4, 10
**Estimate:** 8
**Notes:** The tooltip only shows the item's display string here; Task 13 finishes it. Set the vague flag and extent from Task 4 for Task 12.
**Done:** [x]

### Task 12: Dashed bars for vague dates
**What:** The SR-18 bar style, extents, label, accessible name and legend.
**Files:** `frontend/components/Timeline/TimelineChip.tsx`, `frontend/components/Timeline/TimelineRow.tsx`, `frontend/components/Timeline/Timeline.tsx`, `frontend/components/Timeline/timeline.css`, `frontend/stories/Timeline/Timeline.stories.tsx`, `frontend/stories/Timeline/TimelineChip.stories.tsx`, `frontend/tests/component/Timeline.test.tsx`, `frontend/e2e/timeline-view.e2e.spec.ts`
**Done when:** Checks pass for `component/Timeline`: vague items carry the dashed-bar class or style attribute and exact, pin and Outline items do not; accessible names include the display form; a one-day Duration item's computed end is the next day. E2E cases (`timeline-view`): computed dashed border and minimum width, visibly distinct from solid, pin and Outline hatch; outline contrast at least 3:1 against the track in light and dark, and not red; the one-day bar's drawn length; bars visible at phone width.
**Depends on:** 11
**Estimate:** 5
**Done:** [x]

### Task 13: Tooltip and design note
**What:** The SR-19 tooltip and matching `STYLE.md` (D-49).
**Files:** `frontend/components/Timeline/TimelineTooltip.tsx`, `frontend/components/Timeline/utils.ts`, `frontend/components/WorkArea/Views/TimelineView/STYLE.md`, `frontend/tests/timelineTooltip.test.tsx`, `frontend/e2e/timeline-tooltip.e2e.spec.ts`
**Done when:** Checks pass for `timelineTooltip`: display form with year and no invented time; no Duration or "Point event" row for a vague date without a stored Duration. `STYLE.md` no longer asks for `00:00` and describes the dashed bar and gap rule. E2E cases (`timeline-tooltip`): hover shows the tooltip, unclipped and legible, at desktop and in dark.
**Depends on:** 11
**Estimate:** 2
**Done:** [x]

### Task 14: "Why is it here" panel
**What:** The SR-21 panel, opened by activating an item.
**Files:** `frontend/components/Timeline/TimelinePanel.tsx`, `frontend/components/Timeline/Timeline.tsx`, `frontend/components/Timeline/TimelineChip.tsx`, `frontend/stories/Timeline/Timeline.stories.tsx`, `frontend/tests/component/Timeline.test.tsx`, `frontend/e2e/timeline-panel.e2e.spec.ts`
**Done when:** Checks pass for `component/Timeline`: click, Enter and Space select the resource and open an announced, labelled panel with the SR-21 content for each precision; it stays without hover; close button and Escape return focus to the item. E2E cases (`timeline-panel`): the same activation in a real browser, tap included; the panel fits a 412 wide viewport and is legible at desktop and in dark.
**Depends on:** 12
**Estimate:** 5
**Done:** [x]

### Task 15: Resource sidebar date fields
**What:** Event Date, Event End Date and custom date fields use the date box, with safe commit routing and worked-out ends (SR-8, SR-11, SR-12, SR-25; D-45, D-47).
**Files:** `frontend/components/Sidebar/MetadataSidebar.tsx`, `frontend/components/Sidebar/controls/EndDateInput.tsx`, `frontend/components/Layout/AppShell.tsx`, `frontend/app/(app)/page.tsx`, `frontend/stories/Sidebar/MetadataSidebar.stories.tsx`, `frontend/tests/metadataSidebar.test.tsx`, `frontend/tests/sidebarDynamicControls.test.tsx`, `frontend/tests/page-stale-sidecar-save.test.tsx`, `frontend/e2e/metadata-sidebar.e2e.spec.ts`
**Done when:** Checks pass for `metadataSidebar`, `sidebarDynamicControls` and `page-stale-sidecar-save`: each box is labelled with the field's current label; text typed for item A is written to A after selecting B, without disturbing either item's other metadata; date writes reach `trackSave` (false on failure) and failures are reported as other saves are; the empty end box shows the worked-out value or the vaguer-than-a-day line, and emptying returns to it; kept and non-string values render. E2E cases (`metadata-sidebar`): typing, commit and the worked-out end, with boxes and lines fitting and legible at desktop, phone width and dark. Packaged desktop close and Android are in Task 24.
**Depends on:** 4, 5, 8, 9, 11
**Estimate:** 5
**Notes:** `onChangeField` must carry the item id: AppShell and `updateResource` otherwise use the current selection and possibly stale local metadata.
**Done:** [x]

### Task 16: Folder sidebar date fields
**What:** Folder date fields use the date box, committing to the draft that Save writes (SR-8, SR-11).
**Files:** `frontend/components/Sidebar/FolderMetadataSection.tsx`, `frontend/stories/Sidebar/FolderMetadataSection.stories.tsx`, `frontend/tests/folderMetadataSection.test.tsx`, `frontend/tests/a11y/folderMetadataSection.a11y.test.tsx`, `frontend/e2e/folder-date.e2e.spec.ts`
**Done when:** Checks pass for `folderMetadataSection`: commit changes only the draft; blur then Save saves the typed value once; switching folders never writes it to another folder; boxes carry the field labels. E2E cases (`folder-date`): pressing Save with the pointer straight from a focused box saves the typed value once; the section fits and is legible at desktop, phone width and dark.
**Depends on:** 8, 9, 11
**Estimate:** 3
**Done:** [x]

### Task 17: Date boxes in query conditions
**What:** Query value boxes for schema date fields, both "between" ends included, become date boxes with messages (SR-16).
**Files:** `frontend/components/QueryBuilder/FilterChip.tsx`, `frontend/components/QueryBuilder/ValuePicker.tsx`, `frontend/stories/QueryBuilder/FilterChip.stories.tsx`, `frontend/stories/QueryBuilder/ValuePicker.stories.tsx`, `frontend/tests/filterChip.test.tsx`, `frontend/e2e/query-date.e2e.spec.ts`
**Done when:** Checks pass for `filterChip`: commit on Enter or blur; an empty box shows `Enter a date.`, a bad or non-text stored value shows as text with the SR-10 message and is not altered; both "between" boxes are named; `createdAt`/`updatedAt` keep date pickers. E2E cases (`query-date`): entry and messages in single and "between" conditions, fitting and legible at desktop, phone width and dark.
**Depends on:** 6, 8, 9
**Estimate:** 5
**Notes:** Tell timestamps apart with `getIntrinsicField`.
**Done:** [x]

### Task 18: Refuse save and apply on bad date conditions
**What:** A check over the query AST that blocks saving a query or goal filter with an empty or not-understood date value, without dropping the condition (SR-16).
**Files:** `frontend/src/lib/date-condition-validity.ts`, `frontend/components/QueryBuilder/QueryBuilder.tsx`, `frontend/components/QueryBuilder/SaveQueryDialog.tsx`, `frontend/src/lib/goal-filter-draft.ts`, `frontend/components/Layout/GoalFilterSection.tsx`, `frontend/tests/saveQueryDialog.test.tsx`, `frontend/tests/unit/goal-filter-draft.test.ts`, `frontend/tests/components/GoalFilterSection.test.tsx`, `frontend/tests/unit/date-condition-validity.test.ts`
**Done when:** Checks pass for `date-condition-validity`, `saveQueryDialog` and `goal`: chip and advanced-mode queries with such values cannot be saved or applied and say why; correcting or removing the condition allows it; timestamps and "in the last" are unaffected. Desktop and phone width: no layout change.
**Depends on:** 3
**Estimate:** 3
**Notes:** If Task 17 lands first, such a condition can be saved until this task lands; it then fails with a message (Task 8), never silently.
**Done:** [x]

### Task 19: Organizer card dates
**What:** A card body showing a date field displays the SR-22 form or kept text.
**Files:** `frontend/components/WorkArea/Views/OrganizerView/cardBody.ts`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerView.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridView.tsx`, `frontend/tests/organizerCardBody.test.ts`, `frontend/tests/organizerView.test.tsx`
**Done when:** Checks pass for `organizer`: display form, kept text and non-string values render in list and grid; a Text field holding a date is unchanged. Desktop, phone width and dark: text content only.
**Depends on:** 2
**Estimate:** 2
**Done:** [x]

### Task 20: Merge dialog dates
**What:** Merge metadata offers show date fields in display form or as kept text (SR-7).
**Files:** `frontend/components/Merge/MergeDialog.tsx`, `frontend/tests/component/MergeDialog.test.tsx`
**Done when:** Checks pass for `MergeDialog`: date values display formatted, other fields are unchanged, and the chosen stored value is what the merge keeps. Desktop, phone width: text content only.
**Depends on:** 2
**Estimate:** 2
**Done:** [x]

### Task 21: Template and type-change values
**What:** Text placed in a date field by a template or a type-change replacement passes through the reader (SR-23).
**Files:** `frontend/src/lib/models/resource-templates.ts`, `frontend/src/lib/models/metadata-schema.ts`, `frontend/tests/unit/resource-templates.test.ts`, `frontend/tests/unit/metadata-schema-migration.test.ts`
**Done when:** Checks pass for `resource-templates`, `metadata-schema`, `builtin-templates` and `core-import-graph`: after substitution, understood text is stored per SR-5 and other text per SR-6, for schema and default date fields; other fields and "keep" are unchanged; `pnpm cli:build` from the root exits 0.
**Depends on:** 2, 5
**Estimate:** 3
**Done:** [x]

### Task 22: Help and handbook
**What:** The SR-26 corrections.
**Files:** `frontend/components/help/help-content.ts`, `docs/user/handbook/views/timeline.md`, `docs/user/handbook/story/metadata.md`, `docs/user/handbook/story/metadata-queries.md`, `docs/user/handbook/views/narratives.md`, `docs/user/handbook/protect-and-finish/resources.md`
**Done when:** `pnpm typecheck` and `pnpm test:ci help` pass; `git grep -n "Story Date\|Story End Date" -- docs/user frontend/components/help` prints nothing; the handbook tells writers to update every install before sharing or copying a project; the narratives page keeps the Text-field advice and does not say a Date field cannot take `c. 1850`. Desktop and phone width: help text only.
**Depends on:** 5, 15, 17
**Estimate:** 3
**Done:** [x]

### Task 23: Sweep, guards and defect register
**What:** Removes the old control, guards SR-1 and SR-25, and updates D-45 to D-50.
**Files:** `frontend/components/Sidebar/controls/DateTimeInput.tsx`, `frontend/tests/controls.test.tsx`, `frontend/stories/Sidebar/controls/Controls.stories.tsx`, `frontend/tests/unit/flexible-date-consumers.test.ts`, `frontend/tests/component/NarrativesView.test.tsx`, `planning/defects.md`
**Done when:** `DateTimeInput.tsx` is gone; a test fails on `Date.parse`, `new Date` or `type="date"` applied to date field values in the consumer files; the Narratives tab opens with unexpected values; `pnpm typecheck`, `pnpm lint`, `pnpm test:ci` and root `pnpm knip` show no new failure. D-45, D-46, D-48, D-49 and D-50 are removed; D-47 states only what remains (imported dates are not understood).
**Depends on:** 13, 14, 15, 16, 17, 18, 19, 20, 21, 22
**Estimate:** 3
**Notes:** Allow `Date` for `createdAt`, `updatedAt` and "now".
**Done:** [x]

### Task 24: Stage 8.5 e2e run and app checks (pipeline lead)
**What:** The e2e suite, then the checks that need the running app, the packaged app or a device, run after everything else.
**Files:** `specs/features/flexible-dates/research/experiments/task-24.md`
**Done when:** First, the full `pnpm test:e2e` passes in the main checkout on the feature branch, outside the command sandbox, with nothing on port 6006; a failure goes back to an implementer and the run is repeated. Then the file records pass or fail, with commit, for that run and for: desktop browser, phone width and dark under `pnpm dev` (typing, Timeline, panel, queries, goal filter, label rename, old stored values west of UTC, reload with uncommitted text); `pnpm smoke:sharing`; the unpacked desktop app closing and quitting with uncommitted text (SR-11); and, handed to the owner as hardware checks, a second device over home-network sharing and the Android app. Hosted auth is not needed.
**Depends on:** 23
**Estimate:** 5
**Notes:** Safari and Firefox stay unverified, as the spec says.
**Done:** [x]

## Summary
- Total tasks: 24
- Total estimated effort: 91 story points
- Critical path: Tasks 1 → 2 → 4 → 11 → 12 → 14 → 23 → 24
- Risks: Task 11 is large and Task 12 builds on it (cost over millennia is unverified). Layout, label overlap, contrast, viewport fit and dark scheme are first proven in Task 24, so a failure there reopens Tasks 9 or 11 to 17 late. Task 15's commit routing and Task 9's close and unload behaviour are unproven until Task 24. Android has no close signal.
