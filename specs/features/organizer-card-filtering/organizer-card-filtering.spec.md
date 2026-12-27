# Organizer View — Card Filtering

**Requirements:** FR-26 and US-23, in [product.md](../../product.md); owned in [planning/index.md](../../../planning/index.md#organizer-card-filtering)
**Evidence:** [research/spec-evidence.md](research/spec-evidence.md)
**Labels:** reshaped 2026-12-26 from the spec as shipped, in form only. SR-1 to SR-16 were FR-1 to FR-16, the labels the task list, records and code comments still use. The US and OQ-1 to OQ-5 IDs here are this spec's own, not product IDs. FR-26 is the product requirement.

## Overview

The Organizer view (`OrganizerView.tsx`) renders the direct children of a
selected folder as a card grid, with a single in-view control: a show/hide
toggle for card bodies. It offers no way to narrow that grid. A writer with a
folder of many cards — characters, locations, scenes — cannot find a subset
without scrolling and reading every card. This feature adds filtering by
Status, word count, and the project's resource-reference metadata fields, so
a writer can narrow the visible cards to the ones that matter for the task at
hand.

## Goals

- A writer can filter the currently visible Organizer folder's cards by
  Status.
- A writer can filter cards by a word-count range.
- A writer can filter cards by the value of any resource-reference
  (`resource-ref` / `multi-resource-ref`) field the project's metadata schema
  defines.
- Filters combine (AND) and can be cleared individually or all at once.
- Filtering works entirely from data already loaded client-side, with no new
  fetch on filter change.

## Non-goals

- Filtering is scoped to the currently selected folder's direct children only
  — it does not extend Organizer to a recursive/whole-project card view.
- Saving a filter combination as a smart folder or saved query is out of
  scope.
- Filtering by free-text search of card body/content is out of scope.
- Sorting cards (independent of filtering) is out of scope.

## User stories

- US-1: As a plain-file writer with a large characters or locations folder, I
  want to filter the Organizer's card grid by Status so that I can see only
  the entries in a given state (e.g. "Needs revision") without scanning every
  card.
- US-2: As a plain-file writer, I want to filter Organizer cards by word
  count so that I can find stub or oversized entries in a folder at a
  glance.
- US-3: As a novelist using resource-reference metadata (e.g. a scene's
  "Characters" field), I want to filter Organizer cards by a reference field's
  value so that I can see only the scenes or entries tied to a particular
  character or location.
- US-4: As a plain-file writer, I want to clear an active filter or all
  filters at once so that I can return to the unfiltered view without
  reselecting the folder.

## Spec requirements

1. SR-1: The Organizer view MUST provide a filter control for Status,
   populated from the active project's configured `config.statuses` list plus
   an option for resources with no status set. [US-1] (Product FR-26.)
2. SR-2: Selecting a Status filter value MUST hide any card whose resolved
   status (or default status, per existing `OrganizerCard` resolution) does
   not match. [US-1] (Product FR-26.)
3. SR-3: The Organizer view MUST provide a word-count filter as a free-form
   minimum, maximum, or both, entered via numeric range inputs — not preset
   buckets (e.g. "Stub", "Short", "Long") and not a hybrid of the two. This
   is the decided, firm UI shape (resolved, see OQ-5 below), matching the
   app's one existing numeric-filter precedent (QueryBuilder's `gte`/`lte`
   comparison operators for numeric fields). [US-2] (Product FR-26.)
4. SR-4: The word-count filter MUST apply only to text resources; non-text
   resources (image, audio, folder) MUST be excluded from the visible set
   when a word-count filter is active, since they carry no word count. [US-2] (Product FR-26.)
5. SR-5: The Organizer view MUST provide one filter control per
   `resource-ref` or `multi-resource-ref` field defined in the active
   project's metadata schema, each populated with the distinct values present
   among the currently visible folder's children. [US-3] (Product FR-26.)
6. SR-6: Selecting a resource-reference filter value MUST hide any card whose
   corresponding field does not include that value (a `multi-resource-ref`
   field matches if the selected value is any one of its entries). [US-3] (Product FR-26.)
7. SR-7: When more than one filter is active, a card MUST be visible only if
   it matches every active filter (logical AND). [US-1][US-2][US-3] (Product FR-26.)
8. SR-8: The Organizer view MUST provide a control to clear each filter
   independently and a single control to clear all active filters at once.
   [US-4] (Product FR-26.)
9. SR-9: When a filter (or combination of filters) matches no cards, the
   Organizer view MUST show a distinct empty-state message rather than the
   existing "This folder is empty" message, so a writer can tell filtered-out
   from actually-empty. [US-1][US-2][US-3][US-4] (Product FR-26.)
10. SR-10: Filter state MUST reset when the writer navigates to a different
    folder (decided, see OQ-3 below — not persisted across folder
    navigation), so a filter set in one folder does not silently hide cards
    after navigating to another. Implementation may clear filter state via a
    `useEffect` keyed on `selectedFolder.id`, or scope state so it naturally
    resets with folder selection. [US-1][US-4] (Product FR-26.)
11. SR-11: Filtering MUST NOT trigger a network request; it MUST operate on
    resource data already present in the Redux store. [US-1][US-2][US-3] (Product FR-26.)

### Added 2026-09-29

12. SR-12: The Organizer view MUST provide a single top-level toggle control
    that shows or hides the entire filter area — all filter controls (Status,
    word-count, and resource-reference) together with their per-filter and
    clear-all controls (SR-8). The filter area's default state MUST be
    collapsed: filters are hidden until the writer explicitly opens them.
    [US-1][US-2][US-3][US-4] (Product FR-26.)
13. SR-13: When the top-level filter area is expanded, the Status filter
    (SR-1/SR-2) and the word-count filter (SR-3/SR-4) MUST always be directly
    visible within it — these two MUST NOT be placed behind any further
    (nested) collapse. [US-1][US-2] (Product FR-26.)
14. SR-14: A second, nested collapsible section MUST be provided beneath the
    Status and word-count filters, inside the (already-expanded) top-level
    filter area, containing the resource-reference (`resource-ref` /
    `multi-resource-ref`) filter controls added by SR-5/SR-6 (e.g. a "Point of
    View" filter). This nested section's default state MUST be collapsed,
    independent of the top-level filter area's own open/closed state — i.e.
    even when the top-level area is expanded, the nested section starts
    closed. Rationale: not all writers use these deeper metadata filters, so
    they should not add visual clutter for writers who only use
    Status/word-count. [US-3] (Product FR-26.)
15. SR-15: Both collapse states — the top-level filter area (SR-12) and the
    nested deeper-metadata section (SR-14) — MUST persist as the writer
    navigates between folders within the same session. This is UI chrome
    (whether a section is open), not filter *values*, and is explicitly NOT
    subject to SR-10's reset-on-folder-navigation rule, which governs active
    filter values (e.g. a selected status or word-count range) only. Neither
    collapse state is required to persist across a page reload or new
    session — session-only persistence is sufficient; persisting either state
    beyond the session (e.g. via `localStorage`) is a possible future
    refinement, not a requirement of this spec. [US-1][US-2][US-3][US-4] (Product FR-26.)
16. SR-16: Both toggle controls (SR-12's top-level toggle and SR-14's nested
    toggle) MUST be accessible: each MUST be a native `<button>` or
    equivalent keyboard-operable control, MUST expose its open/closed state
    via `aria-expanded`, and MUST be labeled so a screen-reader user
    understands what it controls (e.g. "Filters" for the top-level toggle and
    "Advanced filters" for the nested toggle, or similar — exact copy is an
    implementation detail and not prescribed here). [US-1][US-2][US-3][US-4] (Product FR-26.)

## Areas changed

- [docs/areas/organizer.md](../../../docs/areas/organizer.md): the filter area and its reset and collapse rules.

## Out of scope

- Saving an active filter combination as a persistent Smart Folder / saved
  query.
- Recursive (whole-subtree or whole-project) Organizer filtering beyond the
  selected folder's direct children.
- Free-text filtering of card body/excerpt content.
- Sorting cards by any field.
- Filtering by fields other than Status, word count, and resource-reference
  fields (e.g. arbitrary text/select/date metadata fields) — a plausible
  follow-on, not requested by FR-26.

## Decisions

- Implementation architecture (resolved, see OQ-1 and OQ-4 below): filtering is
  implemented as standalone, view-local filter state inside `OrganizerView.tsx`
  (`useState`/`useReducer`), mirroring the existing `isShowingBody` local-state
  pattern — not the query-AST/evaluator pipeline (`query-ast.ts`,
  `query-evaluator.ts`, `query-intrinsics.ts`) used by Smart Folders. Filter
  predicates (status equality, word-count range, resource-ref field membership)
  are implemented as plain `Array.filter` logic over `AnyResource` objects
  already present in `resourcesSlice`, with no separate fetch or `QueryContext`
  construction. No new props are added to `OrganizerViewProps` for this
  feature; filter state is not lifted for a hypothetical future controlled
  caller (YAGNI — `AppShell.tsx` renders `<OrganizerView />` with no props
  today and there is no evidence of an incoming controlled caller).
  (Owner, 2026-09-29)
- OQ-1: **RESOLVED** (from evidence, confirmed). Should Organizer filtering
  be built as a standalone, view-local filter-state model (mirroring the
  existing `isShowingBody` local state pattern), or should it reuse the
  existing query AST/evaluator pipeline (`query-ast.ts`,
  `query-evaluator.ts`, `query-intrinsics.ts`) used by Smart Folders,
  treating an active filter set as an ephemeral, unsaved query? Resolution:
  standalone, view-local filter state inside `OrganizerView.tsx`, mirroring
  `isShowingBody` — not the query-AST/evaluator pipeline. Rationale:
  `query-evaluator.ts`'s `evaluate()` requires a separately-constructed
  `sidecars` map and `QueryContext`, and is async; `OrganizerCard.tsx`
  already reads `status`/`wordCount` directly off the `AnyResource` objects
  already sitting in `resourcesSlice` with no separate fetch, and SR-11 (no
  new network request on filter change) rules out the fetch-heavy path
  anyway. A standalone filter is three simple predicates (status equality,
  word-count range, resource-ref field membership) implementable as
  `Array.filter` over data already in state/props. — Impact: SR-1 through
  SR-8 (implementation shape, now stated explicitly in the "Implementation
  architecture" note preceding the Functional requirements list); does not
  change observable behavior.
  (Owner, 2026-09-29)
- OQ-2: **RESOLVED** (flagged discrepancy, confirmed real, deliberately left
  unfixed here — correctly out of this spec's scope). The product spec's
  FR-26 (`specs/product/getwrite.md:524`) cites [US-7] as the user story
  this feature serves, but US-7 (`specs/product/getwrite.md:137`, status
  "Shipped") reads "As a plain-file writer, I want to search full text with
  metadata filters and follow backlinks so that I can navigate a project too
  large to hold in memory" — that is full-text search, not Organizer card
  filtering, and it is already shipped. No existing user story in the
  product spec actually describes filtering Organizer's card view. This
  spec's own User Stories section (US-1 through US-4 above) was written
  fresh rather than reusing the mismatched citation. Resolution: confirmed
  real; deliberately left unfixed here, since correcting product-spec
  content is out of scope for a feature spec; tracked as a separate
  follow-up to correct `specs/product/getwrite.md`'s FR-26 citation (and
  likely add a new user story there) outside this pipeline run. — Impact:
  none on this feature's implementation.
  (Owner, 2026-09-29)
- OQ-3: **RESOLVED** (owner decision). Should filter state persist across a
  folder change within the same session (e.g. "Status: Draft" stays active
  as the writer navigates between folders), or should it reset on every
  folder change? Resolution: filters reset on every folder navigation — not
  persisted across folders. Rationale: avoids the "cards silently missing
  after navigating to an unrelated folder" surprise; no existing precedent
  in the app ties transient view state to folder navigation in either
  direction, so this is the simpler, safer default. — Impact: SR-10, now
  stated as a firm requirement.
  (Owner, 2026-09-29)
- OQ-4: **RESOLVED** (from evidence, confirmed). Should the currently-unused
  `showBody`/`onToggleBody` props on `OrganizerViewProps` (verified:
  `AppShell.tsx` renders `<OrganizerView />` with no props, so these are
  only exercised by stories/tests) inform where filter state should live —
  i.e., should filter state follow the same local-only pattern as
  `isShowingBody`, or should it be lifted to `OrganizerViewProps` now in
  anticipation of a future caller needing controlled filter state?
  Resolution: no — new filter state is local `useState`/`useReducer` inside
  `OrganizerView`, exactly like `isShowingBody`, not lifted to new props.
  No evidence of an incoming controlled caller, so no new props are added
  speculatively (YAGNI). — Impact: SR-1 through SR-8 (implementation shape,
  now stated explicitly in the "Implementation architecture" note).
  (Owner, 2026-09-29)
- OQ-5: **RESOLVED** (owner decision). What word-count filter UI does a
  writer expect — a single min/max numeric range, or a small set of preset
  buckets (e.g. "Stub (0)", "Short", "Long")? Resolution: free-form min/max
  numeric range inputs, not preset buckets, not a hybrid. Rationale: matches
  SR-3 as originally written and the one existing numeric-filter precedent
  in the app (QueryBuilder's `gte`/`lte` comparison operators for numeric
  fields) — most flexible, no new UI pattern needs inventing for a first
  pass. — Impact: SR-3, now stated as the firm, decided shape.
  (Owner, 2026-09-29)
- Amendment of 2026-09-29. The requirements below, numbered starting at SR-12, were added after the
  owner reviewed the first implementation (the original eleven, all shipped)
  and requested a UI restructuring: the filter bar should be collapsible as a
  whole, with the resource-reference filters added earlier further tucked
  behind a second, nested collapsible section so they don't add visual clutter
  for writers who only use Status/word-count. These new requirements are
  additive to the original set — none of the original eleven are changed,
  renumbered, or superseded — which is why the numbering picks up after the
  original set rather than being interleaved with it.
  (Owner, 2026-09-29)
- Amendment of 2026-11-02, Feature 99. Feature 99 (`specs/features/explicit-document-status.md`, FR-5, FR-9) amends
  SR-2 above. The owner decided that a document has no status unless one is
  chosen, so the Organizer no longer resolves a missing status to a default.
  SR-2's "(or default status, per existing `OrganizerCard` resolution)" no longer
  applies: the resolved status is the stored status only, a card with no stored
  status shows no status, and it matches only the "no status set" option of SR-1,
  which governs (this resolves D-28). A stored status that is not in the list
  still shows on its card and still matches a filter on that exact value. The
  original text of SR-2 is kept above unchanged.
  (Owner, 2026-11-02)

## Outcome

Branch `feat/organizer-card-filtering`, pull request #249, merged 2026-09-29.

**Verified**, as recorded in the branch's commits and task list:

- Integration and accessibility tests for every requirement (Tasks 8, 10, 16
  and 17).
- The owner reviewed the first version and asked for the collapsible filter
  area (SR-12 to SR-16), then for the layouts of Tasks 20 to 22.

**Not verified**, as no record was found:

- The result of a full test, end-to-end or build run on the finished branch.
- The filters with a real screen reader.

Shipped with one known gap, by owner decision: the "No status" option could
not be reached in a project with configured statuses. The amendment of
2026-11-02 records how it was settled. The FR-26 citation that OQ-2 left for
later was corrected in `f3e60479`.
