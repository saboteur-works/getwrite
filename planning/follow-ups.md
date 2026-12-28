### FU-13: Give the Timeline and queries a developer page, and move the rest into `docs/areas/`

- Feature: flexible-dates
- What: Add `docs/areas/` pages covering the Timeline and queries, which have no developer page today, and move the remaining `docs/features/` pages into area pages; the Organizer's is done (`docs/areas/organizer.md`). The pages flexible-dates changed and that are still to move are `docs/features/data/metadata.md` and `docs/features/word-count-goals.md`. Update the links to each page that moves.
- Why deferred: Owner, Gate 6: this feature moves no existing file, so that its diff stays about dates. It updates the existing pages where they are.
- Raised: 2026-12-25

### FU-15: Do not call an item with a stored end a "Point event"

- Feature: flexible-dates
- What: The tooltip's Duration row says "Point event" for an exact date that has a stored end and no Duration, although a bar is drawn (`getTooltipDuration` in `frontend/components/Timeline/utils.ts`).
- Why deferred: Found at close-out; SR-19 bars the words only for a vague date.
- Raised: 2026-12-26

### FU-16: Say why a worked-out end past the year 9999 is missing

- Feature: flexible-dates
- What: A Duration that reaches past the year 9999 gives no worked-out end (`out-of-range` in `frontend/src/lib/models/flexible-date-span.ts`).
- Why deferred: Found at close-out; a stored date cannot hold a later year.
- Raised: 2026-12-26

### FU-17: Label long Timeline gaps in units above weeks

- Feature: flexible-dates
- What: The largest unit of a gap label is weeks, however long the gap (`formatDuration` in `frontend/components/Timeline/utils.ts`).
- Why deferred: Found at close-out; the spec sets when a gap label shows, not its unit.
- Raised: 2026-12-26

### FU-18: Refuse a bad date value in the goal filter route

- Feature: flexible-dates
- What: `PUT /api/project/goal-filter` accepts a date condition whose value is empty or not understood; only the settings screen refuses it. The filtered total then reads as unavailable, with a message.
- Why deferred: Found at close-out; the spec asks the box not to save such a value and the evaluation to fail, and names no route check.
- Raised: 2026-12-26

### FU-19: Say in the advanced mode banner that chips can't show the query

- Feature: metadata-query
- What: The banner reads "Query uses advanced nesting — chip editing is disabled" for every query kept in advanced mode, including one with no nesting, such as a condition on a deleted field or a date condition chips can't show. Proposed wording: "Chips can't show this whole query — chip editing is disabled". Change it in `frontend/components/QueryBuilder/QueryBuilder.tsx` and where `docs/user/handbook/story/metadata-queries.md` quotes it.
- Why deferred: Owner, 2026-12-26: noted for later while fixing D-52.
- Raised: 2026-12-26

### FU-20: Show the date a card is ordered by in chronological order

- Feature: telling-and-date-order
- What: In chronological order, an Organizer card's header still shows the resource's last-updated date (`updatedAt`, or `createdAt` where there is none), not the value of the date field the cards are ordered by, such as Event Date. Seen in the app, and read in `frontend/components/WorkArea/Views/OrganizerView/OrganizerCard.tsx`; an understood value of the ordering field is not passed to the card. The card shows the same header date on `main` at `1fcc557c`, which has no chronological order.
- Why deferred: Found at close-out; the spec asks for the ordering field to be named on screen and names no date on the card.
- Raised: 2026-12-28
