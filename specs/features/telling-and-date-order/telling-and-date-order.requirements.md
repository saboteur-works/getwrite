# Telling and date order: requirements

**Index entry:** [telling-and-date-order](../../../planning/index.md#telling-and-date-order)
**Pitch:** [telling-and-date-order.pitch.md](telling-and-date-order.pitch.md)

## User stories

- US-59: As a writer whose work does not tell events in order, I want to see the order as written beside the chronological order so that I can find where the telling jumps back or ahead.
  Source: pitch, Problem and value; Who it is for
- US-60: As a writer building a chronology, I want to see which documents have no date I can rely on so that none drops out of my view unnoticed.
  Source: pitch, Problem and value; owner, 2026-11-04 and 2026-12-27
- US-61: As a writer planning or researching, I want to lay out the Organizer's cards as written or by a date so that I can work with my material in either order without moving it.
  Source: pitch, Key capabilities; owner, 2026-11-04 and 2026-12-27

## Functional requirements

In this file, "a document" is any item of a project that is not a folder,
merged-away documents (FR-240) and Inbox items included.
"Undated", for a given date field, covers a document with no value in that
field and one whose value is not understood (FR-273).

1. FR-283: GetWrite MUST call the two orders "As written" and "Chronological order" wherever it names them. "As written" is the resource tree's order, depth-first, with folders opened in place and, where a folder and a document tie, the folder first. "Chronological order" is the order of a date field's values under FR-282, with equal positions following "As written", across folders. FR-282's ordering of equal dates within each folder's row applies to the existing Timeline chart only, not to the comparison.
   Source: pitch, Core idea; owner, Gate 3, 2026-12-27 (OQ-283); owner, 2026-11-04 (ties); owner, Gate 4, 2026-12-28 (rows); in FR-282 it supersedes only the row rule as it would apply to the comparison; the rest of FR-282 stands
2. FR-284: The Timeline MUST show every document that is undated by Event Date in a visible group named "No date", and MUST NOT leave one out. A date that is not understood MUST show its stored text, marked as not understood. The Timeline MUST still say how many dates are not understood, as in FR-277. The Timeline's point-of-view filter MUST NOT apply to the "No date" group.
   Source: pitch, Key capabilities; owner, 2026-11-04; owner, Gate 3, 2026-12-27 (OQ-285); owner, Gate 4, 2026-12-28 (OQ-292, OQ-293, OQ-296); in FR-277 it supersedes only the leaving out of items whose date is not understood; the rest of FR-277 stands, and its count is shown although those items are now listed
3. FR-285: The Timeline MUST offer a comparison of the two orders as two lists, "As written" on the left and "Chronological order" on the right, that covers every document in its scope, Sources, images and audio included, and joins each dated document's two places with a line. It MUST use Event Date only.
   Source: pitch, Core idea and Key capabilities; owner, 2026-11-04 and 2026-12-27; owner, Gate 3, 2026-12-27 (OQ-284)
4. FR-286: The comparison MUST cover the whole project by default, and the writer MUST be able to narrow it to one folder, its subfolders included, and to return to the whole project. The Timeline's point-of-view filter MUST NOT apply to the comparison.
   Source: pitch, Key capabilities; owner, 2026-12-27; owner, Gate 4, 2026-12-28 (OQ-293)
5. FR-287: In the comparison, an undated document MUST keep its place in "As written" and MUST appear in a "No date" group on the chronological side, never at a position in the chronological order. A date that is not understood MUST show its stored text, marked as not understood.
   Source: pitch, Core idea and Key capabilities; owner, 2026-11-04; owner, Gate 3, 2026-12-27 (OQ-285)
6. FR-288: A jump is a step, as written, from one dated document to the next dated document that is not the next one in the comparison's chronological order; undated documents are skipped, and adjacent documents with equal dates are never a jump. The comparison MUST point out every jump, labelled "back" or "ahead", so that the writer does not have to trace lines to find it, and not by colour alone. It MUST NOT present a jump as an error or a warning.
   Source: pitch, Key capabilities and What it is not; owner, 2026-12-27 (failure: does not point at the jumps); owner, Gate 4, 2026-12-28 (OQ-289)
7. FR-289: The comparison MUST stay readable with a full book's documents, verified with 500 documents in scope: document names MUST be readable without shrinking the whole comparison to fit, the writer MUST be able to get from either place of a document to its other place when that one is off screen, and no document in scope MUST be left out, however many there are.
   Source: pitch, Key capabilities; owner, 2026-12-27 (failure: unreadable at real size); owner, Gate 4, 2026-12-28 (OQ-291)
8. FR-290: The comparison MUST also be available as a table giving, for each document in scope, its place as written, its name, its place in chronological order or "No date", its date as FR-271 says, and the gap from the previous document as written. Between two dates both given to the day, the gap MUST be one count of whole calendar days (12 March to 14 March is "2 days later"). Otherwise it MUST be given as the shortest to the longest the two dates allow (1847 to 12 March 1848 is "2 to 14 months later"), or as one value where only one is possible ("45 minutes later"). Where the date goes back, the size MUST be given the same way, with "earlier" ("2 to 14 months earlier"). Where the two periods overlap, two equal days included, the gap MUST read "same period", also where the step is a jump. It MUST be marked "about" where either date is approximate. A dated document that follows an undated one MUST have its gap measured from the last dated document before it, which MUST be named. The table MUST point out the same jumps as FR-288 and MUST hold all the information the lines give.
   Source: pitch, Key capabilities; owner, 2026-11-04; owner, Gate 3, 2026-12-27 (OQ-286); owner, Gate 4, 2026-12-28 (OQ-290)
9. FR-291: On a phone-width screen the comparison MUST be shown as the table only.
   Source: pitch, Core idea; owner, Gate 3, 2026-12-27 (OQ-286)
10. FR-292: The comparison, its narrowing and, in the Organizer, the choice of order MUST be operable by keyboard alone and exposed to assistive technology, to the working target of WCAG 2.1 AA.
    Source: pitch, Key capabilities (accessible table); `docs/standards/accessibility.md`
11. FR-293: Opening, narrowing or changing the order of the comparison or the Organizer MUST NOT move a document or change any stored date.
    Source: pitch, What it is not
12. FR-294: The Organizer MUST let the writer order its cards "As written", or in "Chronological order" by Event Date or by any other date field the metadata sidebar offers for the cards, and MUST show which date field is in use. It MUST offer Event Date only while the Timeline fields are on (FR-9). The folders-first order of one folder's direct children MUST remain the default, MUST be called "Folders first", MUST be offered only for the "This folder" source, and MUST be a choice separate from "As written", which interleaves folder and document cards as the tree does. A saved arrangement (FR-183) MUST be shown as unavailable, and MUST NOT be rewritten, while its date field is deleted or changed to another type, or, for Event Date, while the Timeline fields are off; it MUST be usable again when the field is changed back or the fields are turned on. An open grid ordered by Event Date when the Timeline fields are turned off MUST return to its default order: "Folders first" for the "This folder" source, "As written" for any other.
    Source: pitch, Key capabilities; owner, 2026-12-27; owner, Gate 3, 2026-12-27 (OQ-283); owner, Gate 4, 2026-12-28 (OQ-288; Event Date; saved arrangements); supersedes in FR-176 only that Columns offers one "order", and in FR-178 only that a date field cannot be chosen in order to sort cards; the rest of both stands, and a date field still gives no row or column per value
13. FR-295: With the Organizer in chronological order, dated document cards MUST be ordered as FR-283 says for the chosen field, within each cell where rows are a field. Document cards undated in that field MUST be shown in a visible "No date" column, never placed among the dated ones, and never hidden except by the writer's filters (FR-180) or by the grid's card limit, which reports what it does not show (FR-188). A date that is not understood MUST show its stored text, marked as not understood. Folder cards MUST be in a group of their own, in tree order, not in "No date". On a phone-width screen (FR-186) undated documents and folders MUST still be identified as such.
    Source: pitch, Key capabilities; owner, 2026-11-04; owner, Gate 3, 2026-12-27 (OQ-285); owner, Gate 4, 2026-12-28 (OQ-294; filters and card limit; order within a cell); in FR-179 it supersedes only that order within a cell follows tree order, when chronological order is chosen; the rest of FR-179 stands
14. FR-296: In chronological order, a drag along the order, into or out of the "No date" column included, MUST move no document and write nothing, and the grid MUST say why. A drag that sets a field MUST still work as FR-181 says: where Rows is a field, dragging a card to another row MUST set that field, and MUST move no document and write no date.
    Source: pitch, What it is not; owner, Gate 3, 2026-12-27 (OQ-287); owner, Gate 4, 2026-12-28 (OQ-295); in FR-182 it supersedes only reorder by drag as it would apply to chronological order; the rest of FR-182 stands

## Decisions

- OQ-283, which sequence is "As written": the resource tree's, depth-first,
  each folder's children by `orderIndex`, folders opened in place. Where a
  folder and a document tie, the folder goes first. Evidence: the owner's
  decision of 2026-11-04 that story order is tree order, and the owner's
  confirmation at Gate 3. Read: `organizerSource.ts`, `compileSelection.ts`,
  `buildResourceTree.ts`. Run on made-up folders, not in the app: with no tie
  the tree walk, the Organizer's flattened source, the Timeline and compile
  agreed; on a tie compile alone put the document first (D-58). Shapes FR-283.
  (Gate 3, 2026-12-27)
- OQ-283, the Organizer's default view of one folder's direct children: it keeps
  its folders-first order, under a name of its own that is not yet chosen, and
  "As written", which interleaves folder and document cards as the tree does, is
  a separate choice. Evidence: the owner's answer at Gate 3. Keeping folders
  first under the name "As written" would give one name two meanings, and
  changing the default would contradict FR-176. Shapes FR-294. (Gate 3, 2026-12-27)
- OQ-284, which items the comparison includes: every item that is not a folder
  (text, image, audio, Source). Evidence: the owner's answer at Gate 3, choosing
  this over text documents only, and over leaving out undated items that are not
  text. Accepted cost: research files can crowd a whole-project view, and
  narrowing to a folder reduces it. Shapes FR-285. (Gate 3, 2026-12-27)
- OQ-285, an item whose date is not understood: it goes in the "No date" group,
  showing its stored text marked as not understood. Evidence: the owner's answer
  at Gate 3, against the named failure of misleading about missing dates; FR-273
  gives such a date no position. Shapes FR-284, FR-287 and FR-295.
  (Gate 3, 2026-12-27)
- OQ-286, the comparison at phone width: the table only, so the table itself
  points out the jumps. Evidence: the owner's answer at Gate 3, choosing this
  over offering the lines there too. Shapes FR-290 and FR-291.
  (Gate 3, 2026-12-27)
- OQ-287, dragging in chronological order: a drag along the order does nothing,
  and the grid says why. Drags to another row or column that set a field are
  unaffected. Evidence: the owner's answer at Gate 3; a drag that wrote a date
  would contradict FR-271, and one that moved a document would contradict the
  pitch. Shapes FR-296. (Gate 3, 2026-12-27)
- OQ-288, the name of the Organizer's default order: "Folders first", offered
  only where folder cards appear, the "This folder" source. Evidence: the
  owner's answer at Gate 4, choosing this over keeping "Order" and over
  "Default order". Shapes FR-294. (Gate 4, 2026-12-28)
- OQ-289, what counts as a jump: every step where the next dated document as
  written is not the next in time, labelled "back" or "ahead". Undated documents
  are skipped, adjacent equal dates never count, and broader dates order as
  FR-282 says, so "3 May 1894" then "1894" counts as back. Evidence: the owner's
  answer at Gate 4, after a run on made-up sequences comparing this with marking
  backward steps only, changed ranks, and the fewest documents out of sequence.
  Accepted cost: a braided book is marked at every step. Shapes FR-288.
  (Gate 4, 2026-12-28)
- OQ-290, the gap between vague dates: the shortest to longest the two dates
  allow (1847 to 12 March 1848, "2 to 14 months later"; c. 1850 to the 1880s,
  "about 29 to 40 years later"; 21:30 to 22:15 on one day, "45 minutes later").
  Evidence: the owner's answer at Gate 4, choosing this over gaps between exact
  times only and over an "about" figure in the coarser unit. The owner then
  confirmed the wording: "earlier" with the size where the date goes back,
  "about" where either date is approximate, and "same period" where the periods
  overlap, two equal days included, even beside a jump ("3 May 1894" then "1894"
  is a jump back whose gap is "same period"). Shapes FR-290.
  (Gate 4, 2026-12-28)
- The gap between two dates both given to the day is one count of whole calendar
  days (12 March to 14 March, "2 days later"). Evidence: the owner's answer at
  Gate 4, rejecting the range read literally, "1 to 3 days later". The range
  stays for coarser dates. Shapes FR-290. (Gate 4, 2026-12-28)
- OQ-290, the gap after an undated document: measured from the last dated
  document, which is named. Evidence: the owner's answer at Gate 4, choosing
  this over leaving it blank. Shapes FR-290. (Gate 4, 2026-12-28)
- OQ-291, how large a book: readability is verified with 500 documents in scope,
  and none is ever left out. Evidence: the owner's answer at Gate 4, choosing
  this over no figure and over a cap. Shapes FR-285 and FR-289.
  (Gate 4, 2026-12-28)
- OQ-292, merged-away documents and Inbox items: both are included. Evidence:
  the owner's answer at Gate 4, as the tree, the Timeline and the Organizer
  treat them today. Accepted cost: merged-away text appears twice and can add
  jumps. Shapes FR-284 and FR-285. (Gate 4, 2026-12-28)
- OQ-293, what narrowing covers: the folder and its subfolders; the
  point-of-view filter does not apply to the comparison or the "No date" group.
  Evidence: the owner's answer at Gate 4. FR-14 and FR-177 already take a
  folder with its subfolders. Shapes FR-284 and FR-286. (Gate 4, 2026-12-28)
- OQ-294, folder cards in chronological order: a group of their own, not "No
  date". Evidence: the owner's answer at Gate 4; a folder cannot hold Event
  Date, so "No date" would mislead. Shapes FR-295. (Gate 4, 2026-12-28)
- OQ-295, dragging to another row in chronological order: it sets the row's
  field and moves no document. Evidence: the owner's answer at Gate 4. The "As
  written" order is unchanged by this. Shapes FR-296. (Gate 4, 2026-12-28)
- OQ-296, the Timeline's "N dates not understood" line: it stays. Evidence: the
  owner's answer at Gate 4, choosing this over removing it or moving the count
  to the group's heading. Shapes FR-284. (Gate 4, 2026-12-28)
- Chronological order, when chosen, replaces tree order within a grid cell.
  Evidence: the owner's confirmation at Gate 4; FR-179 requires tree order
  there. Shapes FR-295. (Gate 4, 2026-12-28)
- Undated cards may still be hidden by the writer's filters or the grid's
  reported 500-card limit. Evidence: the owner's confirmation at Gate 4; FR-180,
  FR-188. Shapes FR-295. (Gate 4, 2026-12-28)
- FR-282's ordering of equal dates within each folder's row applies to the
  existing Timeline chart only. Evidence: the owner's confirmation at Gate 4;
  the comparison has no folder rows. Shapes FR-283. (Gate 4, 2026-12-28)
- The Organizer offers Event Date only while the Timeline fields are on.
  Evidence: the owner's confirmation at Gate 4; FR-9 hides the field otherwise.
  Shapes FR-294. (Gate 4, 2026-12-28)
- A saved arrangement that uses a deleted date field is shown as unavailable.
  Evidence: the owner's confirmation at Gate 4; FR-183 does this for a missing
  source or axis field. Shapes FR-294. (Gate 4, 2026-12-28)
- A saved arrangement whose date field was changed to another type is shown as
  unavailable, the same as a deleted one. Nothing is rewritten, so changing the
  field back restores it. Evidence: the owner's answer at Gate 4. Shapes FR-294.
  (Gate 4, 2026-12-28)
- When the Timeline fields are turned off, saved arrangements ordered by Event
  Date are shown as unavailable until the fields are turned on again, and an
  open grid in that order returns to its default order: "Folders first" for
  "This folder", "As written" for any other source, where "Folders first" is not
  offered. Evidence: the owner's answer at Gate 4. Shapes FR-294.
  (Gate 4, 2026-12-28)
