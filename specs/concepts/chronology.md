## Concept: Chronology — flexible dates, and telling order against event order

> Written 2026-11-29 for build-order items 8 and 9 of note_31c82491 (runway item 8, note_a6991b90). Design decisions are the owner's from note_03163f7a "Decided" (2026-11-04) plus the answers given at ideation on 2026-11-29; everything else is proposal. Code facts are read, not run.

### Problem & Value

A writer whose work moves through time needs to say when each part happens, and needs to see that order next to the order the reader meets it. GetWrite can only take one kind of date today: a full calendar day, entered through the browser's date picker and stored as `YYYY-MM-DD`. Real chronology is rarely that tidy. A historian knows "1847", or "spring 1847", or "around 200 BCE". A folklorist has "long ago" and "the 1880s". A true-crime writer needs "21:30 on 3 March" and a reliable order for events on the same night. These writers either leave the field empty, invent a false day, or keep their chronology in a separate spreadsheet. Then the Timeline drops every undated document without saying so, and nothing shows where the telling departs from the chronology: the flashback, the braided timeline, the case told out of order. Nonfiction writers built around real-world chronology are the audience the current runway serves first (note_31c82491), so this gap sits under the next round of their work.

### Target Audience

- **Primary:** nonfiction writers working to a real-world chronology: history, true crime, biography, journalism, and podcast research. Their dates are often partial or approximate, and some fall before the common era.
- **Secondary:** folklore researchers, who separate when a tale is set from when a telling was recorded.
- **Secondary:** novelists and screenwriters with non-linear structure, who need to check a flashback or a braided timeline against the underlying order of events.

### Core Concept

A date in GetWrite becomes a value that states how precise it is. It can be a year, a month, a day, or a day with a time, it can be marked approximate ("circa"), and it can fall before the common era. The writer enters what they actually know and nothing more. It is offered as a field type, used by the built-in Timeline fields and available to any custom field, so a Variant can carry both a setting time and a recording time. Existing values keep working: every stored `YYYY-MM-DD` is already a valid day-precision date.

Ordering is a rule, not a guess. Every date, partial or approximate, has a defined place in a sort, and queries ("before 1900") read the same rule, so the Timeline, the Organizer and smart folders always agree on what comes first. A document with no date is never silently dropped: it appears in a visible "No date" group.

On top of the dates, GetWrite can show the two orders together: the order of the documents in the tree (the order the reader meets them) and their order by date. The Timeline gains a comparison of two linked lists with lines between each document's two positions. Straight lines mean the telling follows the chronology; crossings show the flashbacks and jumps. There is also an accessible table giving each document's place in the tree, its date and the gap from the one before it. The Organizer grid can order cards by either.

The wording must not say "fiction". The field and its views describe when something happened, real or invented. The built-in fields' "Story Date" label is a naming question for the spec (see Open Questions).

### Key Capabilities

- Writers can enter a date at the precision they know: year only, year and month, a full day, or a day with a time of day.
- Writers can mark a date as approximate ("circa") and can enter BCE years.
- Writers can add this date type to their own custom fields, not only to the built-in Timeline fields.
- Existing projects keep every stored date unchanged and readable, with no migration step for the writer.
- The Timeline places and sorts partial, approximate and BCE dates by one documented rule, and shows undated documents in a "No date" group.
- Queries, smart folders and the goal filter compare these dates by the same rule.
- Writers can compare the tree order with the date order in the Timeline, as crossing lines or as an accessible table.
- Writers can order the Organizer grid by tree order or by date, with undated cards in a visible "No date" column.

### Feature Milestones

**MVP** (item 8)
- The richer date value and its entry control (precision, circa, BCE, time of day): the core value; nothing else can be dated without it.
- Backward compatibility for every stored `YYYY-MM-DD` value: a writer's existing work must not change.
- One ordering rule, used by the Timeline sort and by queries, smart folders and the goal filter: otherwise the views disagree (owner answer: queries understand the new dates at launch).
- The date offered as a field type for custom fields: owner answer at ideation, so that, for example, a folklore Variant can carry a recording time.

**v1** (item 9)
- A "No date" group in the Timeline, replacing today's silent filter: owner decision 4, and the comparison depends on it.
- The "Story vs in-world" comparison mode in the Timeline, with crossing lines and an accessible table: the distinct value of item 9 (owner decisions 1 and 2).
- An order axis in the Organizer grid (tree order or date, ties broken by tree order, a "No date" column): owner decision 1; builds on the grid (Feature 109).

**v2** (later, by owner direction 2026-11-04)
- Relative time ("Day 3", "the night of the murder").
- Invented calendars, possibly as a module.
- A true-crime event timeline: events as dated entities compared against chapters.

### What This Is Not

- Not a calendar or scheduling tool: these dates describe the work's subject, not when the writer works.
- Not relative time or invented calendars at launch (owner, 2026-11-04).
- Not a date range type in general: start and end stay two fields (Story Date and Story End Date), as today.
- Not a change to tree order: comparing the two orders never reorders documents.
- Not a fiction-only feature: no wording that ties it to fiction.

### Competitive Landscape

Not researched for this concept; the following is from general knowledge and may be out of date.

**Aeon Timeline** — a dedicated timeline app for writers and researchers. Overlaps on event chronology and custom calendars. It lives outside the manuscript, so it has to be kept in sync by hand. Worth learning from: its handling of uncertain and ranged dates.

**Scrivener** — the long-form writing tool. Overlaps on per-document metadata. As far as known, it has no built-in timeline view. Worth learning from: keeping the telling order as the authority.

**Spreadsheets** — what most nonfiction writers use for chronology. Flexible, but disconnected from the text and with no view of telling order. Worth learning from: free-text dates; whatever GetWrite parses must forgive the ways people actually write dates.

**Plottr** — visual story planning with timelines. Overlaps on plotlines across time. Aimed at fiction, plotting before drafting. Worth learning from: a quick visual reading of structure.

The clearest difference is that dates live on the documents themselves, and the comparison of telling order against event order works on the actual manuscript, with nothing to keep in sync.

### Caveats & Pitfalls

- **Adoption:** writers with a working chronology spreadsheet may not re-enter it field by field; without a bulk path (import, or the grid) the comparison stays empty.
- **Execution:** ordering partial and approximate dates is deceptively hard. Where "1890s" sits against "3 May 1894", or "circa 1920" against "1919", has no single right answer, and every choice will look wrong to someone. The rule must be stated, shown and consistent.
- **Execution:** BCE dates and years before 100 are mishandled by JavaScript's `Date` (`Date.parse` cannot express BCE, and two-digit years are remapped). The value needs its own representation, not a `Date`.
- **Execution:** the query engine, goal filter, CSV and import paths may assume a plain date string; changing what a date can be reaches further than the Timeline. Not yet counted.
- **Assumption:** this assumes writers will choose a precision instead of typing whatever they know. In practice they may type "summer 1890" or "c. 1850s" and expect it to be understood.

### Technical Considerations

- Worth exploring: a stored value that keeps the writer's precision and circa flag next to a sortable key, so ordering never re-parses text. Old `YYYY-MM-DD` strings must read as day precision without a rewrite.
- Worth exploring: astronomical year numbering (1 BCE = year 0) internally, with BCE shown to the writer.
- Worth checking: whether a dated entity already appears on today's Timeline (note_03163f7a; not tested).

### Open Questions

- What do the built-in fields and the comparison mode say instead of "Story Date" and "in-world"? (Owner wants nothing that reads as fiction-only.)
- How do partial and approximate dates sort and draw: at the start of the period, in the middle, or as a span?
- How does a query compare against an approximate date that straddles its boundary ("before 1900" against "circa 1900")?
- Does entry accept free text ("c. 1850s") or structured controls only?
- Do CSV import and export, and the importers, carry the new value, and in what text form?
- Does time of day remain the separate `storyTime` the Timeline reads today, or become part of the value?

### Next Steps

Ready for a product spec: add the requirements to the existing GetWrite product spec with write-product-spec, then break them into features (likely one for item 8 and one for item 9).
