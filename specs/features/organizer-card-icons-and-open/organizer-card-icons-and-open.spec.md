# Organizer view — card type icons and click-to-open

**Requirements:** none of its own; see its entry in [planning/index.md](../../../planning/index.md#organizer-card-icons-and-open)
**Evidence:** [research/spec-evidence.md](research/spec-evidence.md)
**Labels:** reshaped 2026-12-26 from the spec as shipped, in form only. SR-1 to SR-8 were FR-1 to FR-8, the labels the task list, records and code comments still use. The US and OQ-1 to OQ-6 IDs here are this spec's own, not product IDs.

## Overview

Today, `OrganizerCard` (`frontend/components/WorkArea/Views/OrganizerView/OrganizerCard.tsx`)
identifies a resource's kind only via a plain "{type} file" text line, and
offers exactly one interactive element — a footer "Open" button — to select
it. A plain-file writer scanning a grid of cards has to read text to tell a
Text resource from an Audio, Image, or Folder card, and has to aim for a
small button in the corner rather than clicking the card's own name. This
feature adds a per-type icon to each card and makes the card's title
clickable, selecting the resource without leaving Organizer view. It is the
first increment of an open-ended "enhance the Organizer view" effort — later
Organizer work is expected as separate, later features.

## Goals

- A writer can tell a card's resource kind (Text, Audio, Image, Folder) at a
  glance from an icon, without reading the "{type} file" line.
- A writer can select a resource by clicking its card title, not only via the
  footer "Open" button.
- Clicking a card's title keeps the active work-area view on Organizer.
- The existing "Open" button's behavior is unchanged.

## Non-goals

- Changing Organizer's grid layout, filtering, sorting, or card-body
  rendering (Feature 24 and prior Organizer work).
- Adding icons or click-to-open elsewhere (resource tree, Data view, Timeline,
  Entity roster) — those already have their own, separate interaction
  patterns.
- Introducing a new resource kind or icon for anything beyond the four
  `AnyResource`/`Folder` variants (`text`, `image`, `audio`, `folder`).
- Removing or relabeling the existing "Open" button.

## User stories

US-1: As a plain-file writer scanning the Organizer grid, I want to see an icon that shows each card's resource kind, so that I don't have to read a text line to tell a Text card from an Audio, Image, or Folder card.

US-2: As a plain-file writer, I want to click a card's name to select it, so that I can open it without leaving the Organizer view or aiming for the separate "Open" button.

## Spec requirements

1. SR-1: `OrganizerCard` MUST render a type icon distinguishing exactly four resource kinds — Text, Audio, Image, Folder — derived from the rendered resource's `type` field. [US-1]

2. SR-2: The type icon MUST reuse the existing icon-to-kind mapping already established in `frontend/components/ResourceTree/ResourceTreeIcons.tsx` (`FileTextIcon`, `AudioIcon`, `ImageIcon`, `FolderIcon`) rather than introducing a new icon set. [US-1]

3. SR-3: `OrganizerCard`'s title element MUST be clickable and, when clicked, MUST invoke a new, distinct `onSelect` prop (separate from the existing `onOpen` prop wired to the card's "Open" button); that `onSelect` handler MUST dispatch a new, transient, one-shot Redux suppression flag on `resourcesSlice.ts` (e.g. `suppressNextViewAutoSwitch: boolean`, exact naming an implementation detail) immediately before, in the same event-handler tick as, its `setSelectedResourceId` dispatch — so the resource becomes active/selected, but `AppShell.tsx`'s global auto-switch-to-edit-view `useEffect` (~line 338) skips its `setView` calls for this specific trigger, per SR-4 and the OQ-4 resolution. The effect reads the flag once and immediately clears it, so the next ordinary selection change (sidebar tree, Data view, Entity roster, Entity relationship graph, Search, Timeline, multi-ref input, or the Open button) behaves exactly as it does today. [US-2]

4. SR-4: Clicking the card title MUST NOT cause `AppShell.tsx`'s active work-area view to change — this requires the title click's resource-selection dispatch to be distinguishable from the existing Open-button dispatch, since `AppShell.tsx`'s global view-auto-switch `useEffect` currently cannot tell them apart and fires on any `selectedResource` type/id change regardless of source. [US-2]

5. SR-5: The title element MUST be implemented as a native `<button type="button">` (not a `<span>`/`<div>` with a click handler), styled with the established background-tint hover convention already used by `ResourceListItem.tsx`/`EntityRosterRow.tsx` (e.g. `hover:bg-gw-chrome2 rounded transition-colors duration-150`) rather than underline-on-hover, and relying on the existing shared `:focus-visible` utility/token styling (`getwrite-utilities.css`/`getwrite-theme.css`'s `--color-gw-focus-ring`) for its focus indicator rather than a new one. As a native `<button>`, it is reachable and activatable by keyboard (Enter and Space) by default, consistent with `docs/standards/accessibility.md`'s keyboard-operability requirement. [US-2]

6. SR-6: The existing footer "Open" button MUST remain present and MUST continue to invoke the exact same resource-selection action it does today, unchanged in behavior, label, and position — including its existing side effect (via `AppShell.tsx`'s global view-auto-switch `useEffect`) of switching the active view to Edit when the selected resource is a text resource. This switch-to-edit behavior is confirmed pre-existing and intentional, not a bug to fix; it is the deliberate contrast the new title-click path (SR-3, SR-4) diverges from, not something this feature changes. [US-2]

### Amendment 2 (2026-09-30)

What led to it: [spec-evidence.md](research/spec-evidence.md#amendment-2-2026-09-30).

7. SR-7: `OrganizerView` MUST track which folder it is browsing as component-local state (e.g. `browsingFolderId`), independent of and no longer derived solely from the global `selectedResourceId`, initialized to `null` (resolved, OQ-6) — matching `resourcesSlice.ts`'s existing `selectedResourceId: null` initialization precedent, which no project-load code path ever pre-populates to a project root or first top-level folder, since no analogous pre-population exists for folder-browsing state either; this preserves the current "Select a folder" empty-state behavior on first mount or whenever nothing is yet selected. This local state MUST still sync to the global selection whenever `selectedResourceId` newly resolves to an actual folder — i.e. whenever the writer navigates via a path that legitimately changes which folder Organizer is browsing (clicking a folder in the sidebar resource tree, clicking a folder card's title/Open button within Organizer itself, or any other existing path that currently relies on `selectedResourceId` pointing at a folder) — `browsingFolderId` MUST update to match. It MUST NOT update when `selectedResourceId` changes to a non-folder resource (a text/image/audio resource); that keeps Organizer's grid pinned to the folder the writer was already browsing. [US-2]

8. SR-8: The card grid MUST visibly indicate the currently globally-selected resource, if it is among the currently-displayed children, as selected/highlighted, using the codebase's established selected-row convention (resolved, OQ-5): `border-left: 2px solid var(--color-gw-red-border)` plus `background-color: var(--color-gw-chrome2)`, exactly as `.resource-tree-item--selected` already defines it in `frontend/styles/getwrite-utilities.css` (lines 810-813) and as `SmartFolders.tsx` already reuses verbatim — applied to `OrganizerCard`'s outer `Card` wrapper (currently `className="h-48 border"`; `Card` already forwards an extra `className`, so no new `Card` variant is needed) when `resource.id === selectedResourceId`. This red-border usage is consistent with this codebase's rule that red is reserved for position/canonical-state indicators, not actions or alerts — a selection indicator is exactly such a position indicator, not an exception. [US-2]

## Areas changed

- [docs/areas/organizer.md](../../../docs/areas/organizer.md): the type icon, the title click, the selected card and the browsed folder.

## Out of scope

- Further Organizer view enhancements beyond icons and click-to-open (per the
  owner's own framing of this as the first increment of an open-ended
  effort).
- A dedicated user story / functional requirement pairing in
  `specs/product/getwrite.md` for Organizer iconography or click-to-select
  (the feature-list entry for Feature 65 notes none exists yet).
- Touch/drag interactions on Organizer cards.

## Decisions

- OQ-1 (re-opened and re-resolved, 2026-09-30, supersedes prior resolution below): Live verification at Stage 6.5 found the original resolution wrong — see the OQ-3 correction note below for the missed evidence. Re-resolved: `OrganizerCard` MUST gain a new, distinct `onSelect` prop (separate from the existing `onOpen` prop) for the title click, because the title click and the Open-button click now need to produce different downstream behavior (title click stays in Organizer; Open button keeps switching to Edit, per the owner's explicit decision). The original "no second prop" resolution is retained below, struck through in effect by this note, rather than deleted, per this spec's convention of preserving incorrect-but-historical reasoning with a correction appended. — Impact: SR-3, SR-4, SR-6 (re-resolved; `onSelect` is now required — see SR-3).
  (Owner, 2026-09-30) Evidence:
  [the superseded answer](research/spec-evidence.md#superseded-answers)
- OQ-2 (resolved): Yes, a visible focus/hover affordance is required, and the established codebase convention is followed: the title is a native `<button type="button">` styled with the background-tint hover convention (e.g. `hover:bg-gw-chrome2 rounded transition-colors duration-150`, matching `ResourceListItem.tsx`/`EntityRosterRow.tsx`) — not underline-on-hover, which has zero precedent in `frontend/components/`. Focus-visible comes for free from the shared `:focus-visible` utility/token system (`getwrite-utilities.css`/`getwrite-theme.css`'s `--color-gw-focus-ring`) once a native `<button>` is used, needing no new focus style; `docs/standards/accessibility.md` already requires a native interactive element over a div/span with handlers plus a visible focus indicator, independent of preference. — Impact: SR-3, SR-5 (resolved; concrete implementation now stated in SR-5).
  (Owner, 2026-09-30)
- OQ-4 (resolved from evidence): A new transient, one-shot Redux flag on `resourcesSlice.ts` (e.g. `suppressNextViewAutoSwitch: boolean`, exact naming an implementation detail) — set by a new action dispatched immediately before (same event-handler tick as) the title-click's `setSelectedResourceId` dispatch, read once by `AppShell.tsx`'s existing view-auto-switch `useEffect` (~line 338), which skips its `setView` calls when the flag is true, then immediately clears the flag so the very next ordinary selection change (sidebar tree, Data view, Entity roster, Entity relationship graph, Search, Timeline, multi-ref input, or the Organizer card's own "Open" button) behaves exactly as it does today. Ruling out alternatives: a React-ref/callback-based suppression was ruled out because `AppShell.tsx` renders `<OrganizerView />` with zero props — unlike `DataView`/`EntityRosterView`/`EntityRelationshipGraphView`, which `AppShell.tsx` renders with explicit callbacks that dispatch selection AND call `setView` themselves; `OrganizerView` is fully self-contained and dispatches selection directly, so adding ref/callback plumbing would be more invasive and inconsistent with its current architecture. Changing the effect's own `organizer` branch logic globally was ruled out because at least six other callers (`ResourceTree.tsx`, `SearchBar.tsx`, `EntityMentionsSection.tsx`, `EntitiesMentionedSection.tsx`, `TimelineView.tsx`, `MultiResourceRefInput.tsx`) all dispatch plain `setSelectedResourceId` with no accompanying `setView` call, relying entirely on this effect's `organizer → edit` branch to leave Organizer view — removing or gating it globally would silently break all of them. No existing one-shot/transient-flag precedent exists anywhere in this codebase (grepped, confirmed) — this is a new pattern, chosen by elimination as the least invasive option, not a reuse of something proven elsewhere. — Impact: SR-3, SR-4 (resolved; SR-3 now states the mechanism concretely).
  (Owner, 2026-09-30)
- OQ-5 (resolved): What exact visual treatment should indicate the selected card? Resolved by reusing the codebase's established selected-row convention — `border-left: 2px solid var(--color-gw-red-border)` plus `background-color: var(--color-gw-chrome2)`, exactly as `.resource-tree-item--selected` already defines it in `frontend/styles/getwrite-utilities.css` (lines 810-813), driven from `ResourceTree.tsx`'s `item.isSelected()` check and already reused verbatim by `SmartFolders.tsx` — the most-repeated "this row is the current selection" convention in the app (two independent existing call sites). Applied to `OrganizerCard`'s outer `Card` wrapper (`Card` already forwards an extra `className`, confirmed trivial to add, no new `Card` variant needed) when `resource.id === selectedResourceId`. Consistent with this codebase's "red is reserved for position/canonical-state indicators" rule — a selection indicator is exactly a position indicator, not an exception. — Impact: SR-8 (resolved; concrete implementation now stated in SR-8).
  (Owner, 2026-09-30)
- OQ-6 (resolved): Should `browsingFolderId`'s initial value default to `null` or to some other default (project root, first top-level folder)? Resolved to `null`, matching the one directly-analogous precedent: `resourcesSlice.ts` already initializes `selectedResourceId: null`, and no project-load code path ever pre-populates it to a project root or first top-level folder — it stays `null` until an explicit user selection. Since `browsingFolderId` mirrors that same semantics one layer down, defaulting to `null` (current "Select a folder" empty-state behavior) is the behavior-preserving choice. — Impact: SR-7 (resolved; default now stated explicitly).
  (Owner, 2026-09-30)

## Outcome

Branch `feat/organizer-card-icons-and-open`, pull request #250, merged
2026-09-30.

**Verified**, as recorded in the branch's commits and records:

- `18798aab`, after Task 18: typecheck, lint, `test:ci` (4,686 tests) and a
  production build pass.
- In the running app: a title click keeps the Organizer open. The same testing
  found the empty grid that SR-7 fixes, and a selected-card highlight that did
  not show.

**Not verified**, as no record was found:

- The full suite and build after Tasks 19 and 20, which came later.
- The corrected highlight and the empty-grid fix in the running app. Tests
  cover both.
- The title button with a real screen reader.

Two changes made during the build differ from the text above. The highlight of
SR-8 is applied by inline style as well as the class, because the class alone
was outranked by the card's own styles (Task 19). The title's hover of SR-5
changes the text colour instead of the background, at the owner's request
(Task 20).
