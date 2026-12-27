# Organizer View — Drag-and-Drop Card Reordering

**Requirements:** none of its own; see its entry in [planning/index.md](../../../planning/index.md#organizer-card-drag-reorder)
**Evidence:** [research/spec-evidence.md](research/spec-evidence.md)
**Labels:** reshaped 2026-12-26 from the spec as shipped, in form only. SR-1 to SR-8 were FR-1 to FR-8, the labels the task list, records and code comments still use. The US and OQ-1 to OQ-4 IDs here are this spec's own, not product IDs.

## Overview

The Organizer view (`OrganizerView.tsx`) renders a flat grid of cards
(`OrganizerCard.tsx`) for a folder's direct children, with filtering
(Feature 24) and click-to-open (Feature 65) already shipped. There is
currently no way to change the order of cards within that grid short of
leaving the view and reordering in the sidebar resource tree. This feature
adds direct drag-and-drop reordering of cards inside the Organizer grid,
built on `@dnd-kit` (chosen this session over `react-beautiful-dnd`/
`@hello-pangea/dnd`, `react-dnd`, Pragmatic drag-and-drop, and
`react-sortablejs` for React 19 compatibility, headless behavior that
won't fight `Card.tsx`'s Tailwind cascade-layer setup the way Feature 65
was bitten, and a built-in keyboard sensor), including a keyboard-operable
path so the interaction meets this repo's WCAG 2.1 AA target — unlike the
entity-relationship-graph's node-dragging feature (`EntityGraphCanvas.tsx`),
which is pointer/touch-only by deliberate design, this feature's bar is
different and must support keyboard reordering.

## Goals

- A writer can reorder cards in the Organizer grid by dragging one card to
  a new position among its siblings.
- The same reorder is achievable via keyboard alone (dnd-kit's keyboard
  sensor), satisfying WCAG 2.1 AA.
- The resulting order persists to disk and survives a project reload.
- Reordering does not regress existing Organizer filtering (Feature 24) or
  click-to-open (Feature 65) behavior.

## Non-goals

- Dragging a card into a different folder (re-parenting) — this feature
  only reorders siblings within the currently browsed folder.
- Reordering in any view other than Organizer (sidebar resource tree
  drag-reorder already exists and is unchanged by this feature).
- Any new sort/auto-order mode (e.g. sort by date, alphabetical) — this is
  purely manual drag-to-position.
- Touch-gesture-specific tuning beyond what `@dnd-kit`'s default pointer
  sensor provides out of the box.

## User stories

- US-1: As a writer browsing a folder in the Organizer view, I want to drag
  a card to a new position so that the grid reflects the order I want
  without switching to the sidebar tree.
- US-2: As a keyboard-only or screen-reader-using writer, I want to reorder
  Organizer cards without a mouse so that I have the same capability as a
  pointer user.
- US-3: As a writer who has narrowed the grid with a filter (Feature 24), I
  want to reorder cards predictably with respect to the filtered-out
  siblings so that reordering doesn't silently scramble items I can't
  currently see.

## Spec requirements

1. SR-1: Users MUST be able to drag an `OrganizerCard` via a dedicated drag
   handle (a small grip-icon affordance in the card, distinct from the
   existing title-select button and Open button) to a new position within
   the visible grid and have the grid visually reflect the new order
   immediately. [US-1]
2. SR-2: Users MUST be able to perform the equivalent reorder using the
   keyboard alone, via that same drag handle as the keyboard-sensor's
   interaction target (dnd-kit's keyboard sensor: focus the handle, select
   the card, move it earlier or later among its siblings, confirm), with
   visible focus indication throughout. [US-2]
3. SR-3: The reordered position MUST persist such that reloading the
   project or navigating away from and back to the folder shows the same
   order. [US-1]
4. SR-4: Reordering MUST NOT change which cards are visible under the
   active filter state (Feature 24) — a drag operation only changes
   order, never visibility. [US-3]
5. SR-5: Reordering MUST be disabled whenever any Organizer filter is
   active (the same active-filter condition `OrganizerView.tsx` already
   uses), with a visible reason shown to the user (e.g. a disabled drag
   handle plus a hint string explaining why); reordering is only available
   against the full, unfiltered sibling order. [US-3]
6. SR-6: The feature MUST reuse the existing `@dnd-kit` library with its
   keyboard sensor enabled alongside the pointer sensor; no alternate
   library MAY be introduced. [US-1]
7. SR-7: Reordering MUST NOT regress existing Organizer card click-to-open
   (Feature 65) or filter-bar (Feature 24) behavior — both MUST continue
   to function identically after this feature ships. [US-1]
8. SR-8: A completed keyboard reorder MUST be announced to assistive
   technology via a programmatic, non-visual status message (dnd-kit's
   `announcements` callback wired to its keyboard sensor), since a position
   change that occurs without a focus change is not otherwise conveyed to a
   screen-reader user — required to meet WCAG 2.1 AA Success Criterion
   4.1.3 ("Status Messages"), this repo's accessibility target
   (`docs/standards/accessibility.md`). [US-2]

## Areas changed

- [docs/areas/organizer.md](../../../docs/areas/organizer.md): reordering cards by pointer and keyboard.

## Out of scope

- Re-parenting cards across folders via drag (moving a card to a different
  folder from within the Organizer grid).
- Any sort-by mode (date, name, word count) as an alternative to manual
  drag order.
- Multi-card drag (selecting several cards and moving them together).
- Any change to the sidebar resource tree's own drag-reorder behavior.

## Decisions

- OQ-1. **Resolved (mooted by OQ-2):** Since OQ-2 resolved reordering to be
  disabled whenever any filter is active, there is no "filtered reorder"
  case left to resolve — reordering always operates on the full, unfiltered
  sibling order. The existing reorder transport
  (`reorderResourcesCore`/`reorderResources`/`persistReorder`, evidenced
  above) can therefore be reused as-is: a dense `orderIndex` recompute over
  every child of the affected parent, with no filtered-subset special-casing
  needed.
  (Owner, 2026-09-30) Evidence:
  [where reordering writes](research/spec-evidence.md#where-reordering-writes)
- OQ-2: Should Organizer reordering be disabled/hidden entirely while any
  filter is active (avoiding OQ-1's ambiguity outright), or always available
  regardless of filter state? — Impact: SR-5.
  **Resolved (owner decision):** Disabled. Reordering is turned off whenever
  any Organizer filter is active (the same active-filter condition
  `OrganizerView.tsx` already uses), with a visible reason shown to the user
  (e.g. a disabled drag handle plus an explanatory hint string). This avoids
  the ambiguity of reordering a filtered subset entirely, rather than
  choosing between "always allow" alternatives that would leave the
  filtered-out siblings' `orderIndex` handling unresolved. See SR-5.
  (Owner, 2026-09-30)
- OQ-3: Does reordering need its own drag handle on `OrganizerCard`, or is
  the whole card (excluding its title-select button and Open button, both of
  which have their own click behavior per Feature 65) the drag surface? A
  poorly scoped drag surface could conflict with the existing `onSelect`
  title button and `onOpen` button hit areas. — Impact: SR-1, SR-7.
  **Resolved (owner decision):** Dedicated drag handle. A small grip-icon
  affordance on `OrganizerCard` (e.g. in the card header) is the sole
  drag-initiation target, for both pointer and keyboard, distinct from the
  existing title-select button and Open button. See SR-1, SR-2.
  (Owner, 2026-09-30)
- OQ-4: Is there an existing or needed screen-reader-facing live
  announcement for a completed keyboard reorder (dnd-kit supports
  `announcements` callbacks), or does visible focus plus the persisted order
  change satisfy this repo's accessibility bar on its own? — Impact: SR-2.
  **Resolved (from evidence, high confidence):** Yes, a screen-reader live
  announcement is needed — wire dnd-kit's `announcements` callback. WCAG 2.1
  AA Success Criterion 4.1.3 ("Status Messages") requires a programmatic
  announcement for a position change that occurs without a focus change;
  visible focus alone does not satisfy it, and this repo targets WCAG 2.1 AA
  (`docs/standards/accessibility.md`). See SR-8 (new).
  (Owner, 2026-09-30)

## Outcome

Branch `feat/organizer-card-drag-reorder`, pull request #251, merged 2026-09-30.

**Verified**, as recorded in the branch's commits:

- `5aa655d9` and `c6c9fc5c`: typecheck clean, lint with no errors, and
  `test:ci` with 4,713 of 4,714 tests passing and one skipped.
- `c6c9fc5c`, in the running app: a pointer drag shows a full-size copy of the
  card following the pointer, with the card's own slot faded. Live testing had
  found the drag janky; both commits changed that without changing a
  requirement.

**Not verified**, as no record was found:

- The keyboard reorder and its announcement in the running app or with a real
  screen reader. Tests cover both.
- A reordered folder after a project reload in the running app.
- The end-to-end suite and a production build on the finished branch.
