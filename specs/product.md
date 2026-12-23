# Product Spec: GetWrite

**Milestone scope:** All milestones — Shipped / In Progress / Next / Later
**Status:** Draft
**Onboarded:** 2026-12-22, fixed as it stands (Existing apps)
**Source concept:** GetWrite (reconstructed concept, backfilled 2026-08-24)
**Decisions:** [product.decisions.md](product.decisions.md)

> **Reconstructed spec.** This document backfills the `saboteur-ship` ladder
> onto an existing codebase. Requirements under "Shipped Requirements" are a
> record of what the product already does, derived from the codebase, the
> Feb 2026 product-intent document (this file's own predecessor content — it
> was moved from `docs/app-spec.md` to this path on 2026-08-24 and rewritten
> in place, so its content lives in this path's git history rather than at
> the old, now-nonexistent path), `specs/product/getwrite.features.md`, and
> `docs/roadmap.md` — not a record of decisions made at build time. Later
> milestones reflect owner-supplied direction from a 2026-08-24 ideation
> interview.

## Overview

GetWrite is a local-first, filesystem-backed writing workspace for long-form,
structured projects — novels, serials, scripts. Writers working in this shape
are served badly by note-taking tools (which handle fragments but not a
manuscript's shape) and by dedicated structured-writing tools (which trap the
work in proprietary containers and offer no queryable layer over the writing
itself). GetWrite's value is that a long-form project can be structured,
annotated, and interrogated — via a typed, queryable metadata layer — while
remaining a plain directory of files the writer owns outright, with no
database and, on desktop, no server and no account.

The product is released and versioned: the current release is **2.1.0**
(tag `getwrite-v2.1.0`, released 2026-08-18, per
`.release-please-manifest.json` and `CHANGELOG.md`). This release-version
axis is separate from the milestone buckets below (Shipped / In Progress /
Next / Later), which track product maturity, not release numbers — the two
are not to be conflated. The desktop product is live and in use, not a
speculative or pre-1.0 effort; the Later-milestone items in this spec are
planned expansions of an already-shipped product, not the product's first
version.

## Goals

- A writer can scaffold a structured, multi-resource project from a
  declarative project type and see it as real folders and files on disk.
- A writer can author in a rich-text surface that autosaves into a single,
  always-present canonical revision, with prior revisions retained and
  diffable.
- A writer can attach typed metadata to any resource — an always-on Status
  field, five further built-in fields switched on per project, and any field
  they define themselves, including reference fields scoped to a folder of
  their choosing — and query across all of it.
- A writer can search full text across a project, filter by metadata, and
  follow backlinks between resources.
- A writer can compile a selected subtree into a single manuscript file
  (PDF, DOCX, or text) with predictable, rule-based ordering.
- The product achieves real desktop adoption by writers currently using
  Scrivener or plain-file/Obsidian-style workflows, not merely a working demo.

## Non-goals

- **Not a note-taking or PKM system.** GetWrite assumes a manuscript, not a
  graph of atomic notes.
- **Not a real-time collaborative editor.** Two people never edit the same
  project: collaboration and shared-project multi-user access are permanent
  non-goals, not a future maybe. Multi-device access for a single writer
  (the same writer reaching the same projects from more than one device) is
  a different, planned capability — see FR-30 and FR-32 — and is not
  collaboration.
- **Not a layout or typesetting tool.** Compile produces a manuscript, not a
  designed book interior.
- **Not a publishing or distribution platform.** The product's surface ends
  at export.
- **Not an AI writing assistant.** No generation or rewriting features are
  in scope at any milestone in this spec.
- **Resource subtype (FR-57 to FR-62) is deliberately narrow.** It is not
  location- or folder-based scoping, not multi-valued (one subtype per
  resource), not backed by a catch-all or "general" subtype, and not a merge
  with the entity declaration (`entityKind`, FR-35). The first slice also
  has no rename operation, cannot restrict built-in fields, does not have
  the import pipelines assign subtypes, and ships no subtype list in any
  built-in project type (see Out of Scope (Deferred)). Owner decisions,
  2026-10-08 (ideation; Gate 1). Subtype is selectable in the query builder,
  smart folders and the goal filter since 2026-11-01 (see OQ-62).
- Hosted multi-tenant access and Android are addressed only as later
  milestones (see Functional Requirements); this spec does not treat them as
  shipped even though technical foundations exist. They are pursued on a
  fixed calendar horizon in parallel with desktop work, not gated on desktop
  adoption metrics.
- **Shared-project multi-user access is out of scope.** Resolved: hosted
  GetWrite is sync for one writer across devices, never collaboration
  between two people on one project (see FR-32 for the multi-device sync
  conflict model this implies).
- **Home-network serving (FR-66 to FR-68) is for one writer on their own
  devices.** It is not a household feature for separate people, not
  collaboration, and not a hosted service: it needs no account, Postgres or
  SMTP. Its first version has no headless, Docker or NAS delivery and no TLS
  (see Out of Scope (Deferred)). It precedes hosted multi-device sync
  (FR-30) as the first shipped multi-device path; FR-30 stays planned and is
  not replaced (resolved: OQ-67). Owner decisions, 2026-10-09. What a
  paired device may do beyond editing is five writer-controlled limitations
  in the desktop app, all on by default, not a fixed rule (resolved: OQ-76
  to OQ-85; Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs')).

## Users

**Scrivener-frustrated novelists**
Writers who want Scrivener-grade project structure, corkboard, and compile
without a proprietary `.scriv` container or its aging interface.
**Key need:** Structured, multi-scene project management without format lock-in.
**Success looks like:** They can rebuild their existing workflow's structure
and compile step in GetWrite and stop needing Scrivener day to day.

**Plain-file-ownership writers**
Writers from Obsidian/markdown workflows who insist on inspectable,
scriptable, backup-friendly files but have outgrown a flat note graph.
**Key need:** Chapters, scenes, ordering, and compile on top of files they
still fully own.
**Success looks like:** They can open the project folder in any other tool
and lose nothing if GetWrite disappears, while getting compile and structure
a note vault can't offer.

**Working writers on deadline** (secondary)
Writers for whom compile and revision history are daily instruments, not
reassurance.
**Success looks like:** Compile output is clean enough to send to an agent
or publisher without manual cleanup, and revision history reliably recovers
lost work.

**Maintainer of a repository that publishes GetWrite's online documentation** (secondary)
The person who owns another repository that reads GetWrite's user-facing
documentation content and generates online documentation from it (named in
the owner's 2026-10-14 request; which repositories exist is not stated here).
**Key need:** Content they can consume from the GetWrite repository without
reverse-engineering it.
**Success looks like:** They can publish the handbook and keep it current
with the app without hand-rewriting it (see OQ-90).

## User Stories

**Scrivener-frustrated novelists**

- US-1: As a novelist, I want to scaffold a new project from a declarative
  project type so that I get a working folder structure immediately. [Shipped]
- US-2: As a novelist, I want to compile a selected subtree of my project
  into a single manuscript file so that I can produce a deliverable draft. [Shipped]
- US-3: As a novelist, I want to link my scenes to the contents of a folder
  I choose, so that I can track who and what appears where — whether that
  folder holds characters, locations, factions, or anything else my project
  needs. [Shipped]
- US-4: As a novelist migrating from Scrivener, I want to import my existing
  Scrivener project into GetWrite so that I don't have to manually re-create
  its structure. [In Progress]
- US-17: As a novelist, I want to see how my declared entities relate to one
  another — not just where each one individually appears — so that I can
  spot connections a flat per-entity roster or a single entity's mention list
  doesn't surface. [Next]
- US-18: As a novelist migrating from Word, I want to import my existing
  Word/DOCX project into GetWrite so that I don't have to manually re-create
  its structure. [Later]

**Plain-file-ownership writers**

- US-5: As a plain-file writer, I want to have every resource stored as an
  inspectable file with a sidecar metadata file so that I can read or script
  my project outside GetWrite. [Shipped]
- US-6: As a plain-file writer, I want to move a resource without breaking
  its metadata associations so that reorganizing costs nothing. [Shipped]
- US-7: As a plain-file writer, I want to search full text with metadata
  filters and follow backlinks so that I can navigate a project too large to
  hold in memory. [Shipped]
- US-8: As a plain-file writer, I want to install a signed desktop build
  so that I can trust and use the app day to day. [In Progress]
- US-23: As a plain-file writer, I want to filter Organizer's card grid by
  Status, by word count, and by the resource-reference fields my project
  defines so that I can narrow a folder's cards to what matters without
  leaving the view. [Shipped]

**Working writers on deadline**

- US-9: As a writer on deadline, I want to autosave into a single canonical
  revision while retaining history so that I never lose work and can always
  see what changed. [Shipped]
- US-10: As a writer on deadline, I want to view a diff between revisions so
  that I can evaluate an edit before keeping it. [Shipped]
- US-11: As a writer on deadline, I want to browse and restore soft-deleted
  resources so that an accidental delete is recoverable without a filesystem
  detour. [Next]
- US-12: As a writer on deadline, I want to reach the same project from
  another device so that a project isn't bound to one machine. [Later]
- US-13: As a writer on deadline, I want to save and reuse resource
  templates so that I can create new resources with consistent structure
  without rebuilding it each time. [Shipped]
- US-14: As a writer on deadline, I want to define metadata fields beyond
  the built-in schema so that I can track attributes specific to my
  project. [Shipped]
- US-15: As a writer on deadline, I want to create, open, rename, delete,
  and package projects from a start page so that I can manage my whole
  project lifecycle without leaving the app. [Shipped]
- US-16: As a writer on deadline, I want to encrypt my project at rest on
  desktop or Android so that my files remain private if my device is lost
  or accessed by someone else. [Shipped]
- US-19: As a writer on deadline, I want to see, per status, how many
  resources and how many words I have so that I can tell how much of the
  project is still at each stage of completion. [Next]
- US-20: As a writer on deadline, I want to set a word-count goal for my
  project from inside the app, and a goal for an individual resource, so
  that I can track progress without editing `project.json` by hand. [Next]
- US-21: As a writer on deadline, I want to keep a per-project, per-day record
  of the words I added, deleted and netted, and a daily goal to compare it
  against, so that I can see whether I wrote today. Words from an imported
  Word (.docx) or Scrivener import count toward the log as additions,
  tagged as an import so they can be separated from the daily goal. [Next]
- US-22: As a writer on deadline, I want to see cheap prose diagnostics for each
  resource (dialogue ratio, average sentence length, most-repeated words)
  and, on request, the exact repeated phrases and where they occur, with no
  AI service involved, so that I can find overused wording while revising.
  [Next]
- US-24: As a novelist who works across multiple projects (a series, or
  several unrelated manuscripts), I want to maintain one noise-word list
  that applies everywhere I write, on whichever device or build I'm using,
  so that I don't have to re-add the same invented terms project by
  project, while still being able to turn off a specific global word for
  the one project where it isn't noise. [Shipped]
- US-25: As a writer on deadline, I want to label a resource with a subtype
  of my own naming (for example "Scene", "Profile" or "Outline") so that the
  project can tell what kind of thing each resource is without relying on
  where it sits in the tree. [Shipped]
- US-26: As a writer on deadline, I want to limit a custom metadata field to
  particular subtypes so that a field that only makes sense for scenes does
  not clutter resources that exist for outlining or character profiles,
  while every field I have already defined keeps working as it does today.
  [Shipped]
- US-27: As a writer on deadline who writes on the GetWrite desktop app, I
  want to open my projects from my own other devices on my home network,
  without creating an account or using a hosted service, so that I can read
  and write from the couch or a tablet while my files stay on my own
  machine. [Later]
- US-28: As a writer on deadline, I want to read GetWrite's online documentation
  as a user handbook that is accurate to what the app does today, including
  its warnings and gotchas, so that I can learn the app and avoid losing
  work or being surprised by a limit. [Later]
- US-30: As a writer on deadline whose project is locked or whose files
  cannot be read, I want to be told so, instead of being shown an empty
  project or folder tree, so that I do not mistake locked or unreadable work
  for lost work. [Next] (Owner decision, Gate 3, 2026-10-18; Feature 89,
  part 5.)
- US-31: As a writer on deadline who changes more than one project setting
  in quick succession, or whose editor settings save at the moment another
  setting is saved, I want to have every one of those changes kept and my
  project still open afterwards, so that I do not find a setting I
  changed has silently reverted or that the project no longer loads.
  [Next] (Added 2026-10-23; FR-76.) Revised (Owner decision, Gate 5,
  2026-10-23): the same holds for a resource's metadata, for example a
  metadata edit made while that resource autosaves, or while a metadata
  field is removed: the edit and the autosave's changes are both kept and
  the resource still opens.
  Narrowed (Owner decision, Gate 5 re-gate, 2026-10-23; feature OQ-9
  option a): for metadata, two metadata saves read and write the file in
  order; values a client sends are stored as sent, so a save carrying an
  older copy of a value stores that value (a recorded follow-up, not
  promised here).
- US-32: As a writer on deadline who edits a resource's metadata, project
  settings or entity details in the app, or whose resource is saved,
  indexed or deleted while I do, I want to be sure that a save never puts
  back an older value I or the app had already replaced, and that two
  things the app does at the same time never drop each other's change, so
  that I do not find a
  tag, status, setting, mention or backlink silently reverted or missing.
  [Next] (Added 2026-10-24; FR-77. Owner-chosen scope, 2026-10-24. Scope
  decided Gate 1, 2026-10-24: OQ-115 to OQ-119; covers two devices, newest
  write per key wins.)
- US-33: As a writer on deadline, I want to use a spell checker that is part
  of GetWrite and that I can turn on and off, tell to ignore a word it
  flagged, and teach my own words, so that a real misspelling is marked
  the same way on the web, on desktop and on Android, and a name or term I
  use on purpose is not flagged again and again. [Next] (Added 2026-10-25;
  FR-78. Owner-chosen scope, 2026-10-25. Scope decided Gate 1, 2026-10-25:
  OQ-120 to OQ-129.) Source: the owner's request of
  2026-10-25 ("the last thing I want to add before release"); the concept
  (`specs/concept.md`) has no spell-checker entry and is not edited.
- US-34: As a writer on deadline, I want to choose which of my documents
  count toward the project's word-count goal and daily goal, so that notes,
  research and drafts I set aside do not inflate my progress. [Next]
  (Added 2026-11-01; FR-79. Owner-chosen scope, 2026-11-01. Resolved:
  OQ-130, OQ-131.)
- US-35: As a writer on deadline, I want to give a document a status only
  when I choose one, and to set up my project's own statuses, so that
  what I see on a document matches what my filters and counts find. [Next]
  (Added 2026-11-02; FR-80. Owner-chosen scope, 2026-11-02.)
- US-36: As a writer compiling or exporting, I want to have the compile and
  export dialogs start from defaults saved for my project, such as what is
  included and what is left out, and to change them for one run, so
  that I do not repeat the same choices each time and can still make an
  exception when I need one. [Next] (Added 2026-11-04; FR-81, FR-82. Owner
  direction, 2026-11-04: this is the home for what is left out of compile.)
- US-37: As a writer, I want to attach a note to a passage of my text,
  a note to myself that sits beside the passage and stays with it as I edit,
  so that I can record a reminder, a question or a piece of evidence against
  the exact words it concerns. [Next] (Added 2026-11-04; FR-83 to FR-90.
  Owner decisions, 2026-11-04. These are notes to self, not comments for
  collaborators.)
- US-38: As a writer who works on an Android phone or tablet, I want to
  compile a PDF in the Android app and get the same fonts as on desktop, so
  that PDF output is not limited to the web and desktop versions. [Next]
  (Added 2026-11-04; FR-91, FR-92.)
- US-39: As a writer who organises research or a long work into folders (a
  case, an episode, a chapter, a collection of variants), I want to give a folder
  its own notes and my own fields, and to give a folder a
  kind, so that what I know about a whole group sits on the group and I can
  find and filter folders by it. [Next] (Added 2026-11-06; FR-93 to FR-101.
  Owner decisions, 2026-11-04, note_13fb5223; carried with US-40 as one
  feature of two parts, Owner, Gate 0, 2026-11-06.)
- US-40: As a writer gathering evidence for nonfiction, true crime or folklore,
  I want to keep a source (an interview, an archive item, a newspaper piece) as its
  own kind of item that holds my write-up and the images and audio that belong
  to it, without losing an attachment I remove by mistake, so that one
  source stays together and its evidence is recoverable. [Next] (Added
  2026-11-06; FR-102 to FR-111. Owner decisions, 2026-11-04, note_31c82491.
  This is the core part only; the Sources interface, excerpts, citations and
  the module seam are a later run, see FR-110.)
- US-41: As a writer gathering evidence for nonfiction, true crime or folklore,
  I want to open a place in the app that lists my Sources and shows each
  Source's attachments, so that I work with my sources directly and not by hunting
  through the resource tree and the metadata sidebar. [Next] (Added 2026-11-07;
  FR-112 to FR-116, FR-136 to FR-139. Owner batching, 2026-11-04, note_31c82491, row C: the
  Sources module UI. Feature 102 built Sources core with no interface, FR-110.)
- US-42: As a writer working from a Source, I want to mark an excerpt of it and
  record where it sits (a page, a timestamp, or another locator), so that I can
  find the passage again and say exactly where it came from. [Next] (Added
  2026-11-07; FR-117 to FR-119. Owner batching, 2026-11-04, note_31c82491, row
  C. An excerpt is an annotation inside the Source body, OQ-156, resolved.)
- US-43: As a writer, I want to select a passage in my text and tie it to a
  Source, or to one of its excerpts, so that the passage shows what it rests on.
  [Next] (Added 2026-11-07; FR-120 to FR-124, FR-140. Owner batching, 2026-11-04,
  note_31c82491, row C. Built on annotations, FR-83 to FR-90. Compile output of
  citations and a bibliography are a later run, row G.)
- US-45: As a writer, I want to choose Source in the Type filter of a query, so
  that I can find my Sources and build a smart folder of them. [Next] (Added
  2026-11-07; FR-133. Owner decision, 2026-11-07: this fix ships in Run C.)
- US-46: As a writer using GetWrite on Android, I want to add, replace and
  restore a large attachment or audio or image file without the app crashing,
  and to be told plainly when a file cannot be added, so that I never lose my
  place or my project to a file that is too big for the device. [Next] (Added
  2026-11-08; FR-141 to FR-145. Owner request, POS task_46ea6fe1. Measured, Pixel
  7 Pro, `specs/features/sources-module-seam/experiments.md`: 50 MiB and 100 MiB
  adds crash the app, 25 MiB works.)
- US-47: As a writer using GetWrite on Android, I want to open an image resource
  and see it, and open an audio resource and play it, so that the media I keep in
  my project is usable on my phone and not only on the desktop, and to be told
  plainly when a file cannot be shown. [Next] (Added 2026-11-08; FR-146 to
  FR-150. Owner request, POS task_fed2906c. Measured, Pixel 7 Pro: opening an
  image resource shows "Unable to load image." and an audio resource shows
  "Unable to load audio.")
- US-48: As a writer, I want to capture a thought, a link or a photo in a few
  seconds into an Inbox in my project, without opening the project or deciding
  where it belongs, and to file it later, so that a fragment is not lost while I
  am doing something else and does not clutter my manuscript before I have
  sorted it. [Next] (Added 2026-11-09; FR-151 to FR-162. Owner decisions,
  2026-11-04, note_a0e40319; Run D of note_31c82491's batching, which depends on
  the saved defaults of FR-81 and FR-82. Read 2026-11-09, not run: no capture
  path exists today; see FR-151.)
- US-49: As a writer gathering evidence for nonfiction, true crime or folklore, I
  want to mark a statement in my text as a claim, tie it to the sources that
  support it, and record whether I have verified it, and to see all my claims
  and their status in one place, so that I know which statements in my
  manuscript are backed by evidence and which are not before I publish. [Next]
  (Added 2026-11-10; FR-163 to FR-175. Owner direction, 2026-11-04, note_31c82491,
  build-order item 10, "Claim ledger" (runway item 12, note_a6991b90): "claims
  tied to sources, verification status", a Module, "claims anchored by
  annotations, linked to sources, with a verification status". It depends on
  Annotations (Feature 101) and Sources (Features 102 and 103), both shipped.
  The shape questions, OQ-188 to OQ-201, were resolved by the owner at Gate 1,
  2026-11-10. Citation formatting at compile (runway 11) and folklore variants
  (runway 14) are not this: see Out of Scope.)
- US-50: As a writer planning a manuscript or a body of research, I want to lay
  my documents out in a grid in the Organizer, with rows from one field (a
  plotline, a suspect, a case strand) and columns from another field or from
  document order, to move a card to another row or column to change that field,
  and to save the arrangement under a name, so that I can see how my documents
  relate along the dimension I care about and switch between those views without
  re-picking them each time. [Next] (Added 2026-11-11; FR-176 to FR-189. Owner
  decisions, 2026-11-04, note_57b557f0 "Decided", and build-order item 7 of
  note_31c82491, "Grid layout in the Organizer" (runway item 6, note_a6991b90);
  it builds on folder metadata (build-order item 6, Feature 102), which is
  shipped. Read 2026-11-11, not run: the Organizer today is a flat, wrapping set
  of cards for the direct children of the selected folder, with filters
  (Feature 24, FR-26) and drag reorder (Feature 66, FR-21); there is no row or
  column grouping. The shape questions, OQ-202 to OQ-217, were resolved by the owner at Gate 1, 2026-11-11. Derived
  entity-mention rows and creating a document from an empty cell are deferred
  by the owner; see Out of Scope. Story order against in-world order is a later
  feature, not this one.)

- US-51: As a writer researching a legend or folktale, I want to keep the
  different tellings of one story together as variants, each with who told it,
  when and where, to tag each variant with motifs and tale types from lists I
  keep myself, and to read two or more variants side by side, so that I can see
  what changed between tellings and which elements recur across stories without
  switching between documents or copying them into a spreadsheet. [Next]
  (Added 2026-11-12; FR-190 to FR-209. Owner decisions, 2026-11-12, ideation,
  `specs/features/folklore-variants/folklore-variants.pitch.md`: a narrative is a folder with the
  subtype Narrative (the ideation answer said "Tale"; the owner renamed it at
  Gate 1, 2026-11-12) and its variants are Sources inside it; motifs and tale
  types attach to the whole variant; the lists are the writer's own, a code and a
  name per entry, with no bundled index in the first version; side-by-side
  comparison comes first. Owner direction, 2026-11-04, note_31c82491, build-order
  item 11 and runway items 14 and 15, note_a6991b90, a Module built on Sources
  (Features 102 and 103, shipped) and folder metadata (Feature 102). The grid
  (Feature 109) is the day-to-day way to find across narratives. Read 2026-11-12,
  not run: no comparison view, motif list or tale-type list exists today. The
  shape questions, OQ-218 to OQ-237, were resolved by the owner at Gate 1,
  2026-11-12. Spread over place and time (runway 16) is its own feature: see Out
  of Scope.)
- US-52: As a true-crime or nonfiction writer comparing accounts of one event
  from different witnesses or reports, I want to read two or more of those
  accounts side by side, each with who gave it, when and where, so that I can see
  where the accounts agree and differ without switching between documents.
  [Next] (Added 2026-11-12. Secondary audience of
  `specs/features/folklore-variants/folklore-variants.pitch.md`: the same shape of problem
  without motifs. It reuses the comparison of US-51 and adds no requirement of
  its own beyond FR-198; whether it needs its own naming is OQ-235.)
- US-53: As a nonfiction, true-crime or local-history writer who cites books,
  archives, newspapers, interviews and web pages, I want to enter each Source's
  bibliographic details once, choose a citation style when I compile, and get
  my cited passages as footnotes or in-text references with a bibliography of
  the Sources I cited, so that a manuscript leaves GetWrite in the style my
  editor or publisher expects without my rebuilding every note by hand in a word
  processor. [Next] (Added 2026-11-14; FR-210 to FR-231. Concept
  `specs/features/citations-at-compile/citations-at-compile.pitch.md`; runway 11 and build-order item 12,
  note_31c82491 and note_a6991b90, Run G. Owner answers, 2026-11-14,
  ideation: citations only, the podcast and script formats are a separate run; a
  small bundled set of CSL styles; fixed citation fields defined by the module on
  a Source. Citations stay as Feature 103 made them, an annotation `target`.
  Read 2026-11-14, not run: no citation field, style or footnote rendering exists
  today. Milestones from the concept: MVP is the fields, one style per run, PDF
  and DOCX, and the pre-compile warnings; v1 is the full bundled set, a
  project default style, Markdown, plain text and Android, and bibliography
  options; v2 is deferred, see Out of Scope. The shape questions, OQ-238 to
  OQ-250, were answered by the owner at Gate 1, 2026-11-14, except the engine
  pick of OQ-246, which stays open.)
- US-54: As a student, academic or folklore writer who must hand in APA, MLA or
  Chicago, I want to see before I compile which of my citations cannot be
  rendered, and to keep a project's preferred style that compile starts from, so
  that I do not discover gaps in the output or re-pick the style on every draft.
  [Next] (Added 2026-11-14. Secondary audience of
  `specs/features/citations-at-compile/citations-at-compile.pitch.md`. FR-218, FR-219 and FR-224. v1 for
  the project default style, MVP for the warnings.)

**Maintainer of a repository that publishes GetWrite's online documentation**

- US-29: As a maintainer of a repository that generates GetWrite's online user
  documentation, I want to take the handbook content from the GetWrite
  repository and publish it without rewriting it by hand, so that the online
  documentation and the app do not drift apart. [Later]

**Maintainer adding a first-party module to GetWrite**

- US-44: As a maintainer adding a first-party module to GetWrite, I want to
  register what a module adds to the app in one internal place, built with
  the Sources module as its first user, so that a later module does not have to
  edit each large component by hand and the registry's shape comes from a real
  consumer. [Next] (Added 2026-11-07; FR-125 to FR-132, FR-134, FR-135. Owner batching,
  2026-11-04, note_31c82491, row C and Phase 2; ADR-016's condition. First-party
  modules only, no third-party plugins.)

**Writer reshaping documents that have outgrown their first shape**

- US-55: As a novelist or long-form writer whose chapter has grown to hold
  several scenes, or whose imported file arrived as one long block, I want to
  split a document at my cursor into two, with the new one recording which
  document and revision it came from, so that I can reshape my manuscript
  without copying and pasting and without losing the link between the text and
  its past. [Next] (Added 2026-11-16; FR-232 to FR-236, FR-241 to FR-265. Concept
  `specs/features/split-at-cursor/split-at-cursor.pitch.md`. Owner answers, 2026-11-16, ideation: split and merge matter equally;
  split gives shared lineage, so nothing is copied and the new document records
  its source document and revision; the carry-over dialog asks each time.
  Read 2026-11-16, not run: no split or merge exists today; the only way to
  reshape is copy and paste, which leaves revisions, notes and citations behind.
  Milestones from the concept: MVP is split at the cursor, merge, the carry-over
  dialog and updated derived data; v1 is the lineage view, split at every
  heading and Android and paired-device support; v2 is unmerge and split at a
  selection. The shape questions, OQ-251 to OQ-265, were answered by the owner at Gate 1, 2026-11-16.)
- US-56: As a writer who has drafted three captures or fragments that turned
  out to be one idea, I want to merge two or more documents into one, keep the
  others in the tree marked as merged until I remove them, and choose what
  carries over, so that I can fold text together without anything silently
  disappearing and without my notes, citations and claims coming loose. [Next]
  (Added 2026-11-16; FR-237 to FR-265. Concept `specs/features/split-at-cursor/split-at-cursor.pitch.md`. Owner answers, 2026-11-16,
  ideation: a merged-away document is kept in the tree, marked as merged, until
  the writer removes it; the carry-over dialog asks each time. Secondary
  audiences of the concept: nonfiction and research writers whose passages carry
  citations, claims and notes, and writers bringing work in through import or the
  Inbox.)

## Functional Requirements

### Shipped Requirements

- FR-1: The product MUST persist all projects, resources, and metadata as
  files/directories on the local filesystem, with no database. [US-5]
- FR-2: Users MUST be able to create a project from a declarative project
  type that defines the initial folder layout and starter resources. [US-1]
- FR-3: Resource identity MUST be independent of file path; moving a
  resource MUST NOT break its metadata associations. [US-6]
- FR-4: The editor MUST autosave text edits, debounced, into the resource's
  canonical revision without creating a new revision on every save. [US-9]
- FR-5: Every resource MUST have exactly one canonical revision at all
  times, and a resource MUST NOT be left without at least one revision. [US-9]
- FR-6: The current canonical revision MUST NOT be deletable; other
  revisions MAY be deleted, subject to the max-revisions-per-resource
  pruning configuration. [US-9]
- FR-7: Users MUST be able to view a word-based diff between the current
  canonical revision and any other retained revision of a text resource. [US-10]
- FR-8: A multi-reference metadata field MUST be scopeable to a folder by
  folder **id**, never by folder name, chosen per field in the schema manager
  from every folder in the project plus an "Any folder" option, optionally
  including descendants. Single-reference fields are unscoped and draw on all
  resources. No folder name carries application semantics. A project type MAY
  additionally record an `isMetadataSource` flag and a `metadataInputType`
  against a folder. This is a **superseded** mechanism: until the
  schema-driven sidebar rewrite (`cc04767`, 2026-05-17) the sidebar selected
  folders by that flag and generated a reference row per folder, choosing the
  control from `metadataInputType`. The rewrite replaced folder-driven
  rendering with the per-field `refFolder` model above. The authoring control
  and the persistence remain; no consumer does. It therefore confers no
  privilege today.
  Deleting a resource that is referenced elsewhere MUST NOT remove the
  reference entry; it MUST nullify the reference (retaining `{id: null, name}`
  in place) rather than delete the entry, including within multi-reference
  arrays. [US-3]
- FR-9: Text resources MUST support the built-in metadata schema. Exactly one
  field is unconditional: Status, a locked, project-scoped select whose
  options come from the project type and are user-editable and reorderable.
  Five further built-in fields — Synopsis, Notes, Point of View (a single
  resource reference that also accepts free text, preserved as a name with a
  null id when no resource is linked or when a linked resource is later
  deleted), and the Timeline group's Story Date, Duration and Story End Date
  (stored with no ordering validation between start and end) — are each
  governed by a per-project feature toggle and are **hidden unless that
  toggle is on**; an absent flag reads as disabled. Toggling a field off hides
  its control without discarding stored values. Reference fields for entities
  such as characters, locations, or items are NOT built-ins — they are
  user-defined schema fields (FR-20), optionally folder-scoped (FR-8). [US-3]
- FR-10: Users MUST be able to save a metadata query and have it appear in
  the resource tree as a smart folder. Every condition the query builder
  offers MUST return the resources its label says, and MUST NOT be offered
  if it cannot be evaluated. In particular: "includes all of" a set of values
  on a multi-value field returns only resources holding every listed value,
  and "includes any of" returns resources holding at least one; "is on" a
  date returns resources whose date falls on that calendar day; "in the last"
  an amount of time returns resources whose date falls within that span
  ending at the time of evaluation (resolved: OQ-92): a saved "in the last"
  condition stores the amount and unit (for example 1 day) and the span is
  computed each time the query or smart folder is evaluated, and a saved
  condition reopened in the builder MUST show the condition the writer chose
  (a saved "in the last" reopens as "in the last", not "is after"); the value
  box of a condition on Tags offers the project's tags, not resources; and the
  value list of a condition on Status offers the same statuses the sidebar's
  Status control offers for that project, so the two share one notion of the
  project's statuses (resolved: OQ-93; amended 2026-11-02, see FR-80: a
  project offers only the statuses it defines, there is no built-in fallback
  list, and a resource has a status only when one is chosen). A smart folder already saved with
  "includes all of" is not migrated or rewritten: the evaluation reads the
  existing saved shape (`and` with a single `in` child carrying several
  values) as "every listed value", so existing folders return the corrected
  result on next evaluation with no notice, and reopening one shows "includes
  all of" (resolved: OQ-94). Observed in the handbook verification run (web
  build, 2026-10, defects D-16, D-17, D-19, D-20,
  `specs/features/user-handbook/verification.md`): "includes all of" returned
  the same resources as "includes any of" (D-16); "in the last" and "is on"
  date conditions returned no resource for resources created or edited
  minutes earlier (D-17); the Tags value box searched resources, and typing
  an existing tag's name offered nothing (D-19); and the Status chip's value
  list was empty in a project with no statuses configured while the sidebar
  offered the built-in list (D-20). The causes were read in code, not run or
  tested, and are not stated here. [US-7]
- FR-11: Users MUST be able to search full text across all resources in a
  project and filter results by folder, Status, and Tags. [US-7]
- FR-12: The product MUST maintain a backlinks index between resources that
  reference one another. [US-7]
- FR-13: The work area MUST provide six views — Edit, Organizer, Data,
  Diff, Timeline, and the entity roster (FR-38) — each rendering the
  selected resource, folder, or project-wide data per its type
  (text/image/audio/mixed) or scope. Timeline is gated behind a per-project
  `timelineView` feature flag and is disabled unless that flag is on;
  enabling it force-enables the timeline date fields, an invariant enforced
  at the feature-config write seam so the view can never be on without the
  data it reads. [US-9][US-10][US-7]
- FR-14: Compile MUST produce a single PDF, DOCX, Markdown, or text manuscript from a
  user-selected subtree of the resource tree, walking it depth-first with
  siblings ordered by their resource-tree position (plain resource-tree
  order, as arranged by the user); compile MUST NOT emit metadata and MUST
  NOT mutate revisions or project state. [US-2]
- FR-15: The product MUST ship as an account-free desktop application
  (Electron) that runs against the local filesystem with no server
  dependency. The desktop's own settings file (`workspace.json`, which
  holds the workspace-folder override, the sharing setting and the global
  noise-word list) MUST be written so that an interrupted write cannot
  leave it partly written (owner decision 2026-10-18, Feature 88:
  temp-file-and-rename write); a damaged file continues to read as empty,
  unchanged. [US-5]
- FR-16: The product MUST support dark and light mode with a per-project
  color-mode preference. [US-5]
- FR-17: Users MUST be able to add image and audio resources through the UI
  via a type selector and file input in the create-resource flow, plus
  editor drag-and-drop; both feed a dedicated media viewer. [US-3]
- FR-18: The product MUST support project-scoped tags that can be created,
  edited (name and colour, including clearing the colour), assigned to and
  removed from resources, and deleted, with management UI in the sidebar
  and a tag manager modal. An edited tag keeps its id, so its resource
  assignments are kept. Creating or editing a tag refuses a blank name or
  another tag's name (trimmed, ignoring capitals). [US-7]
- FR-19: Users MUST be able to save, create from, duplicate, and list
  resource templates via the CLI, producing reusable scaffolds for new
  resources; this capability is CLI-and-model-only — there is no UI and no
  HTTP route. A separate, richer template CLI (export/import to `.zip`,
  scaffold, validate, preview, version, changeset) exists in the source tree
  but is not wired into the shipped `getwrite-cli` binary and is reachable
  only from tests; it MUST NOT be treated as a shipped capability. Note,
  2026-10-08: template creation was measured on this date to write resources
  the project loaders reject (a flat content file and a four-key sidecar,
  after which the project fails to load and to list); FR-63 addresses it and
  adds `save-from-resource` to the shipped commands; the fix has shipped and
  merged to `main` (merged 2026-10-08). Correction, 2026-10-08: the statement above that the richer
  template CLI is not wired into the shipped binary no longer holds for one
  command: `templates save-from-resource` is now a registered command in the
  shipped `getwrite-cli` (merged to `main` 2026-10-08); the other helper subcommands remain
  unbundled and reachable only from tests. This requirement's history is
  otherwise unchanged. [US-13]
- FR-20: Users MUST be able to define and manage custom metadata field
  definitions per project through a schema manager UI, beyond the built-in
  fields: add, edit, and delete field definitions; rename a field's label;
  rename a field's key with a migration preview; change a field's type with
  migration; reorder fields; and choose between deprecating and clearing a
  field as distinct removal semantics, with a preview of select-option
  removal before it is applied. Only the built-in `status` field is
  locked: it cannot be renamed, retyped, reordered, or removed, though its
  options are project-supplied and user-editable. Every other built-in field
  is unlocked at load time and is editable exactly like a user-defined field —
  `locked` protects a field definition, not its option list. Added
  2026-10-18 (Feature 89): a field that has been deprecated MUST NOT be
  shown in the resource sidebar, as the deprecate choice tells the writer;
  its stored values MUST remain on the resource and MUST reappear if the
  field is restored. Observed (POS note_230d6135, read in `MetadataSidebar.tsx`, which
  filters on feature flags and subtype only; not run): a deprecated field
  is still shown. [US-14]
- FR-21: Users MUST be able to reorder resources and folders via
  drag-and-drop, with order persisted to disk, and MUST have context-menu
  actions to create, rename, copy/duplicate (a single behavior offered
  under both labels), delete, convert to smart folder, and export tree
  nodes. Note, 2026-10-08: a duplicate of a text resource made through the
  running app was measured on this date to have no revision directory, and
  edits typed into it were not saved and were lost on page reload, with no
  error shown (the Duplicate action was measured; the menu's "Copy" action was
  not). FR-64 addresses it, and the fix has shipped and merged
  to `main` (merged 2026-10-08). This requirement's history is otherwise unchanged. [US-6]
- FR-22: The editor MUST provide TipTap-based WYSIWYG rich-text editing with
  a config-driven toolbar, heading/body styling, tables, and paste
  normalization. [US-9]
- FR-23: Users MUST be able to create, open, rename, delete, and package
  projects from a start page; package compiles selected project resources
  to PDF, DOCX, Markdown, or text — it is not a project-level zip export.
  Added 2026-10-18 (Feature 89): one project whose `project.json` is
  damaged or has a wrong-typed field MUST NOT hide the writer's other
  projects from the start page; the remaining projects MUST be listed and
  openable. Owner decision 2026-10-18 (OQ-96, option a): every project
  whose `project.json` exists but cannot be used (a wrong-typed field, a
  file that does not parse, or a manifest missing `id` or `createdAt`)
  MUST appear on the start page as a card that cannot be opened, with a
  reason, following the locked-project card pattern; the card MAY say the
  project's files are still on disk and unchanged, and when no readable
  name exists it MUST show the project's folder id. No repair action is
  required. A folder with no `project.json` at all is not a project for
  this purpose: it is not listed. Measured (D-38,
  `specs/features/user-handbook/verification.md`): one `project.json`
  with a wrong-typed field hid every project. Read, not run (triage):
  `listProjectsCore` (`frontend/src/lib/models/project-crud-core.ts`
  ~142-168) silently skips an unusable project with only a `console.warn`,
  contrary to `docs/standards/failure-visibility.md` section 1. Where
  validation happens is a design point for the feature spec. Read, not
  run: the client rejects the whole list when any entry fails validation
  (`frontend/src/lib/api/projects.ts`), pinned by
  `frontend/tests/unit/projects-api-validation.test.ts` ("REJECTS a
  malformed array entry"), which this requirement would change. The
  locked-encrypted project case was already fixed (commit 96b4bff7).
  [US-15]
- FR-24: The product MUST render a lightweight hover preview — the
  referenced resource's stored name plus the first 8 characters of its id,
  or "Deleted" if the reference is broken — when a resource reference is
  selected in the QueryBuilder value picker. This preview does not load the
  referenced resource's content and shows no excerpt or thumbnail, and
  resource-ref fields in the Metadata Sidebar have no hover preview at all.
  [US-7]
- FR-25: The product MUST support per-project, opt-in end-to-end encryption
  on desktop and native Android: a workspace keyring with an unlock/lock
  session lifecycle, sealed (AES-256-GCM, Argon2id-derived) file bodies for
  project content, crash-safe and resumable conversion between plaintext
  and encrypted storage in both directions, and a plaintext export escape
  hatch. This capability is scoped to desktop and native Android only; the
  hosted deployment excludes it behind a fail-closed, server-side gate (see
  Constraints). [US-16]
- FR-35: Users MUST be able to declare a resource as an entity and give it
  one or more alternate names, after which every prose mention of that
  entity's name or alternate names anywhere else in the project MUST be
  attributed to it automatically, without a manual link. Detection MUST be
  deterministic and MUST run fully offline, consistent with the
  local-first architecture and the native Android build. The product MUST
  let a writer see, per resource, which entities it mentions, and, per
  entity, every resource that mentions it, so that appearance lists and
  per-entity mention indexes are computed rather than hand-maintained; it
  MUST also let a saved query or smart folder filter resources by entity
  mention. The product MUST NOT infer an entity the writer never declared,
  and MUST NOT perform pronoun or coreference resolution. Added
  2026-10-18 (Feature 89): a resource's entity declaration (`entityKind`)
  MUST persist across later edits to the same resource, including editing
  a custom metadata field after declaring it. Measured at request-payload
  level only (`frontend/tests/page-stale-sidecar-save.test.tsx`, with the
  save mocked): after setting `entityKind` and then editing a custom
  field, the second sidecar save's payload omitted `entityKind` while the
  client state held both. Whether a missing or stale value is then stored
  was never measured; that harm is a hypothesis (POS note note_fa1c425b).
  Left unfixed by Feature 87 by decision at the time. [US-3]
- FR-36: Users MUST be able to toggle a working mode that visually marks every
  declared entity's name and aliases inline in the editor, so that the
  entities present in a passage are apparent at a glance without opening a
  sidebar panel or running a search. The highlight MUST be view-layer only
  and MUST NOT alter persisted resource content in any way. The toggle state
  MUST persist per project. Detection MUST run fully offline and
  deterministically, consistent with the local-first architecture and the
  native Android build. The feature MUST reuse the entity declarations (name
  and aliases) already established by FR-35 and MUST NOT introduce any new
  mechanism for declaring an entity. [US-3]
- FR-37: Users MUST be able to select a declared entity and compile every
  resource associated with it into a single, ordered document, so that they
  can read that entity's whole thread as one continuous pass — a
  consistency-check read-through — rather than following mention links one
  at a time. The resource set MUST be the same merged set
  `mentions-core.ts`'s `getEntityMentionedIn` already builds for the
  entity's own "mentioned in" view — both detected prose mentions (the
  `mentions` query intrinsic, FR-35) and explicit `linkedFrom` backlinks —
  so the compiled pass is never narrower than the association list the user
  sees when they invoke it. Ordering MUST be resource-tree position,
  depth-first with siblings ordered by `orderIndex`, filtered to only the
  resources in that merged set — the same rule FR-14 uses for subtree
  compile, applied here as new work rather than inherited: `compile-core.ts`
  performs no ordering of its own, and FR-14's depth-first ordering is
  produced upstream by `compileSelection.ts`'s `getDescendantLeafIds`. If a
  project is not organized in story order, the compiled output will not be
  in story order either; this is an accepted consequence, consistent with
  FR-14's subtree compile having the same property. Entity-scoped compile
  MUST remain export-only and MUST NOT mutate revisions, entity
  declarations, or the mention index, consistent with the existing compile
  constraint. [US-2][US-3]
- FR-38: The product MUST provide a project-level entity roster listing
  every declared entity — reusing the alias table `entity-alias-table.ts`'s
  `buildEntityAliasTable` already builds (name, `entityKind`, aliases) — so
  that a writer can see their project's declared entities as a set rather
  than one resource's sidebar at a time, and identify at a glance an entity
  that was declared and never mentioned anywhere. Per-entity counts — both prose occurrences and the number of resources they span, since either alone misleads —
  MUST be derived from the existing mention index (`mention-index.ts`,
  surfaced through `mentions-core.ts`'s merged mentioned-in set — the same
  set FR-37 compiles) rather than newly computed or separately persisted.
  The roster MUST also surface, per entity, the ambiguous-alias and
  common-word warnings that `entity-alias-table.ts`'s `claimedBy` map and
  `entity-alias-warnings.ts`'s `getAliasWarning` already compute but which
  the entity-highlighting feature (FR-36) deliberately confines to the
  inline highlight itself — the roster is the summary surface for exactly
  that information. The roster is a new, sixth top-level work-area view
  (FR-13), alongside Edit, Organizer, Data, Diff, and Timeline, rather than
  a sidebar panel, modal, or dedicated route — it presents project-wide,
  cross-resource data, which is what Organizer and Data already do, and
  that placement is the most discoverable. The roster is read-only:
  activating a roster row MUST navigate to that entity's resource and open
  the existing `EntitySection` alias editor already used to edit entity
  declarations, reusing the existing `updateSidecar` write path unchanged.
  The roster rides the existing per-project `entities` feature flag (FR-35)
  and MUST NOT introduce a flag of its own. The roster MUST remain fully
  offline and deterministic, consistent with the local-first architecture
  and the native Android build; it MUST NOT introduce any new
  entity-declaration mechanism (it reuses FR-35's sidecar `entityKind` and
  `aliases` unchanged) — including no inline editing path for entity
  declarations from within the roster itself — MUST NOT discover or infer
  an entity the writer never declared, and MUST NOT perform
  pronoun/coreference resolution or any model-backed inference. [US-3]
- FR-42: The product SHOULD offer a CLI command that imports an existing
  Scrivener 3, Mac-authored `.scriv` project into a new GetWrite project.
  Shipped: merged to main 2026-09-12 as `f12745de` ("Merge branch
  'feat/scrivener-cli-importer'"). The command is
  `getwrite-cli project import-scrivener <scrivPath> [projectRoot] [-n
<name>]`; its entry point is
  `frontend/src/lib/models/scrivener/import-scrivener-project.ts`
  (`importScrivenerProject`). Its feature spec,
  `specs/features/scrivener-cli-importer.md`, is the authoritative record of
  the shipped scope. Owner decision (2026-09-11): Scrivener import was
  committed as current work — Scrivener is the closest analogue to
  GetWrite's own structure and is the first import source — reversing the
  concept's earlier "planned but not near-term" posture for Scrivener
  specifically. The CLI command was the first deliverable (resolved:
  OQ-14); a writer-facing UI import flow is a separate follow-up
  requirement (FR-43). Import is one-shot: each run creates a fresh
  GetWrite project, with no notion of re-importing into or merging with an
  existing one (resolved: OQ-12; repeatable import is a separate, deferred
  requirement — FR-44). The imported content is the project's binder —
  Draft, user-created top-level folders beside Draft (e.g. Templates,
  Archive, Scraps), and text documents (and their folders) within Research —
  plus each document's text, synopsis and notes, status, keywords, and
  custom metadata fields, mapped onto GetWrite's metadata layer (resolved:
  OQ-13). Scrivener `Other`-typed top-level items are skipped and reported,
  same as any other unconvertible content. Owner decision (widened
  2026-09-11 at the Feature 31 feature-spec gate): this scope was widened
  from an earlier "Draft binder's folder structure" framing to also cover
  user-created top-level binder folders beside Draft and text documents
  within Research; only non-text Research content (media: images, PDFs, web
  archives) remains deferred. Carrying over Scrivener snapshots as GetWrite
  revisions, Research-folder media, and the project's Trash is out of scope
  for this requirement (see Out of Scope (Deferred)).
  When the importer encounters content it cannot convert, it MUST skip that
  item, continue importing the rest of the project, and produce a report a
  writer can read after the import listing what was skipped and why
  (resolved: OQ-15). This requirement supports only Scrivener 3 projects
  authored on Mac; Scrivener 2 projects and Windows-authored projects are an
  explicit, documented gap, not rejected outright (resolved: OQ-16; see Out
  of Scope (Deferred)). [US-4]
- FR-43: The product SHOULD offer a writer-facing UI flow for importing an
  existing Scrivener project (FR-42), so that Scrivener import is not
  limited to CLI users. This is the follow-up half of the CLI-first
  sequencing decided for FR-42 (owner decision, 2026-09-11). Shipped: merged
  to main 2026-09-13 as `e2768ed4` ("Merge pull request #198 from
  saboteur-works/feat/scrivener-ui-import"). Its feature spec,
  `specs/features/scrivener-ui-import.md`, is the authoritative record of
  the shipped scope. The Electron main process (`electron/src/main.ts`)
  registers IPC channels `getwrite:scrivener-choose-source` (a native OS
  directory picker returning an opaque selection handle and display name via
  `electron/src/scrivener-import/selection-handles.ts` — the source path
  itself never crosses into the renderer, consistent with the "no
  client-supplied path" rule this requirement's In Progress entry set out)
  and `getwrite:scrivener-start-import` (one import in flight at a time,
  `electron/src/scrivener-import/import-guard.ts`). The import runs in a
  separate forked utility process, `electron/worker/scrivener-import-worker.ts`,
  which drives the existing `importScrivenerProject` conversion (FR-42)
  unchanged. The UI is `frontend/components/Start/ImportScrivenerDialog.tsx`,
  opened from an "Import" button on `StartPage.tsx` that renders only when a
  desktop bridge is present — i.e. only in the Electron shell. Scope
  otherwise matches FR-42 — same one-shot behavior, same imported content,
  same skip-and-report handling of unconvertible content, same Scrivener
  3/Mac-only support. Scoped to the Electron desktop build only; hosted web
  and native Android UI import remain deferred (resolved: OQ-18; see Out of
  Scope (Deferred)). [US-4]
- FR-33: The product SHOULD offer an importer for existing Word/DOCX
  projects, converting them into a GetWrite project structure. Split
  2026-09-11 (owner decision) from the Scrivener half of this requirement —
  see FR-42, which has since shipped (2026-09-12). Owner decision
  (2026-09-13): FR-33 moved from Later Requirements into In Progress
  Requirements, carried forward through the pipeline as Feature 45. Shipped:
  merged to main 2026-09-13 as `15d77139` ("Merge pull request #199 from
  saboteur-works/feat/docx-importer"). Its feature spec,
  `specs/features/docx-importer.md`, is the authoritative record of the
  shipped scope. The importer auto-detects and supports both a single
  `.docx` file and a folder of `.docx` files as its source (resolved:
  OQ-19). A single `.docx` is split into multiple GetWrite resources at
  Heading 1 by default, with the split level configurable to another
  heading level or to no split at all; a document with no headings at the
  chosen level imports as a single resource, and the import report says so
  (resolved: OQ-19). A folder of `.docx` files imports one resource per
  file, with the folder's subdirectory structure mirrored as GetWrite
  folders (resolved: OQ-19). Imported content includes text,
  heading/paragraph structure, and bold/italic — matching FR-42's fidelity
  bar — plus footnotes and basic document properties (title, author);
  comments, tracked changes, and images/embedded media are deferred
  (resolved: OQ-20; see Out of Scope (Deferred)). The importer ships a CLI
  command and an Electron desktop UI together in this first delivery, not
  CLI-first as FR-42/FR-43 sequenced (resolved: OQ-21). The desktop UI
  follows FR-43's pattern: a native OS picker running in the Electron main
  process, with the source path never crossing into the renderer or
  reaching a Next API route (`docs/standards/security.md` §2, "Never Trust a
  Client-Supplied Path") (resolved: OQ-21). Hosted web and native Android
  DOCX import are deferred (resolved: OQ-21; see Out of Scope (Deferred)).
  When the importer encounters content it cannot convert, it skips that
  item, continues importing the rest of the project, and produces a
  DOCX-specific import report a writer can read after the import, whose
  sections reflect DOCX content rather than reusing Scrivener's
  eight-section report as-is (resolved: OQ-22). Import is one-shot: each run
  creates a fresh GetWrite project and refuses a non-empty destination,
  mirroring FR-42/FR-43's resolved OQ-12; repeatable DOCX import is out of
  scope (resolved: OQ-23; see Out of Scope (Deferred)). The writer chooses
  the destination project's project type at import time — a CLI flag and a
  UI choice — from the existing project types, with a default (resolved:
  OQ-23). The desktop import MUST recognize the same project types the
  CLI import and the app's own project creation recognize, however and
  from whichever directory the desktop app was launched. Added 2026-10-18
  (Feature 88): measured in the Electron development app, desktop Word
  import answered "That project type isn't recognized."; the worker is
  forked with no environment or working directory and the project-types
  lookup falls back to working-directory-relative paths (a dependence on
  the working directory measured in development; whether a packaged build
  is affected is a hypothesis, not established, see OQ-95). Owner decision
  2026-10-18 (OQ-95): the import MUST work in both the development app and
  a packaged build, so the fix applies to both and does not wait on a
  packaged-build check. [US-18]
- FR-28: Users MUST be able to browse, restore, and permanently purge
  soft-deleted resources through a dedicated Trash UI (the soft-delete,
  restore, and purge model existed in part beforehand; FR-28 extended it).
  Owner decision (2026-09-14): FR-28 moved from Next Requirements into In
  Progress Requirements, carried forward through the pipeline as Feature 26.
  Shipped: merged to main 2026-09-14 as `2f180cd5` ("Merge pull request #200
  from saboteur-works/feat/trash-ui"). Its feature spec,
  `specs/features/trash-ui.md`, is the authoritative record of the shipped
  scope. Owner decisions (2026-09-14, OQ-24 through OQ-30) fixed its scope:
  the Trash view is scoped to the currently open project only, with no
  workspace-wide aggregation (resolved: OQ-24). The UI supports
  multi-select restore, multi-select permanent delete, and "Empty trash";
  there is no automatic retention or auto-purge (resolved: OQ-25). Deleting
  a folder cascade-soft-deletes the folder and everything beneath it into
  Trash as a restorable/purgeable unit, rather than orphaning its contents
  as before (resolved: OQ-26). Restore never blocks: a missing original
  parent folder falls back to the project root, a name collision at the
  destination gets a suffix, and the UI tells the writer when an item was
  relocated or renamed (resolved: OQ-27). Permanent delete requires
  explicit confirmation (one confirmation for a whole batch on Empty Trash
  or multi-select delete) and removes the trashed resource's files, its
  sidecar, all its revisions, and its entries in the inverted index,
  backlinks, the mention index, and any authored relationship edges naming
  it as source or target, including when the resource was an entity
  (resolved: OQ-28). FR-28 ships on hosted web and Electron desktop, which
  share the Next API routes; native Android transport parity is deferred,
  not rejected (resolved: OQ-29). Restore re-links references: the product
  records exactly which other sidecars' `ResourceRef` fields a deletion
  nullified, and restoring the resource points every still-nullified
  recorded reference back at it, leaving and reporting to the writer any
  reference that changed in the meantime (resolved: OQ-30). A set of
  follow-up refinements identified after the merge is tracked separately in
  `specs/features/trash-ui/follow-up-work.md` and addressed by
  `specs/features/trash-ui-followups.md`. Added 2026-10-18 (Feature 89):
  deleting a folder that contains nested folders MUST succeed and MUST
  move the folder and every descendant, at any depth, into Trash as one
  restorable unit; it MUST NOT fail partway or leave part of the subtree
  outside Trash. Measured earlier (POS note note_f818d108): deleting a
  folder with nested child folders returned 404; not re-run on `main`.
  Hypothesis, not established: parents are moved before their children,
  so a child's original path no longer exists (read, `trash.ts`); existing
  tests use flat folder layouts. [US-11]
- FR-54: The product MUST check an entity's `name`, not only its
  `aliases`, against a noise-prone-word heuristic, flagging — never
  filtering, hiding, or otherwise suppressing — a detected mention whose
  matching term is also an ordinary word. Status: Shipped. This replaces
  the former alias-only scoping and the former ~20-word hardcoded
  common-word list with a bundled, static, top-N (~2,000-3,000 word)
  English frequency list committed as repo data, mirroring
  `inverted-index.ts`'s `STOP_WORDS` precedent rather than an npm
  dictionary dependency. For a given term, the check MUST evaluate the
  union of the bundled list, the active project's own custom noise-word
  list, and a cross-project "global" custom noise-word list, minus any
  global-list word that project has explicitly excluded. The global list
  MUST be available with functional parity (not data or sync parity)
  across all three runtimes — web/hosted, Electron desktop, and native
  Android — each persisting it independently with no merge, sync, or
  conflict-resolution mechanism between them, so a word added on one
  device or build MUST NOT be expected to appear on another. Adding a
  word to the global list MUST work in the Electron development app as
  well as the packaged app (owner decision 2026-10-18, Feature 88: the
  development app uses its own user-data directory; measured before the
  fix, adding a global noise word failed in the development desktop app). This
  requirement MUST NOT change detection (`entity-detection.ts`), the
  mention index, or any mention count/list surface — every detected
  mention remains visible exactly as before; only the noise observation is
  new or extended. [US-3][US-24]
- FR-55: A writer MUST be able to dismiss the noise observation (FR-54)
  for one specific term on one specific entity, after which that exact
  term (compared case-insensitively, normalized) MUST NOT resurface the
  observation for that entity, in any surface, unless the term's text
  later changes. Status: Shipped. Dismissal is scoped per-entity-per-term:
  the same term dismissed on one entity MUST still surface its observation
  on a different entity that also uses it. Dismissal state MUST persist to
  the entity's own sidecar through the existing `updateSidecar` write
  path, with no new transport mechanism. Observation copy, wherever the
  noise observation appears (the alias/name editor and the project-level
  entity roster), MUST use non-imperative, neutral-aside phrasing that
  states a fact about the term rather than instructing the writer, and
  MUST NOT use the reserved position/canonical-state color token or any
  other alert-styled treatment. [US-3]
- FR-56: The product MUST provide two dedicated settings surfaces for the
  noise-word lists FR-54 introduces, neither folded into an existing,
  unrelated settings tab: a new Project Settings tab for a project's own
  custom noise-word list and its per-project exclusions of specific global
  words, and a new, standalone, top-level "App Settings" surface —
  independent of any single project — for the cross-project global
  noise-word list. Status: Shipped. The App Settings surface MUST be
  reachable regardless of login state, including for a writer on the
  local/desktop build with no hosted account at all, since hosted auth is
  opt-in and not active for most users; its naming and copy MUST NOT imply
  a user account exists. [US-24]
- FR-57: A writer MUST be able to assign a resource at most one **subtype**
  — a single, free-form, writer-defined label (for example "Scene",
  "Profile", "Outline"), not drawn from a fixed product-defined set and not
  multi-valued — and to change or clear it. A resource with no subtype is
  the default state. A resource's subtype MUST persist with the resource's
  other metadata, so that moving the resource (FR-3) does not change it.
  Subtype applies to every resource kind that has a metadata sidebar today
  (text, image and audio), not text only. The writer chooses a resource's
  subtype from the project's subtype list (FR-61). Status: Shipped.
  This is new scope; no existing requirement covers it. Owner decisions
  (ideation, 2026-10-08): scoping is by subtype and not by folder location;
  a resource has at most one subtype; a writer who needs a straddling case
  defines a subtype for it. Resolved (OQ-61): Owner decision, Gate 1, 2026-10-08; the evidence came from
  code (all three resource kinds' sidecar schemas share the base that
  carries the entity fields, and the sidebar renders schema groups for all
  three) and the owner confirmed. The sidecar identifier is not fixed here
  (`resourceSubtype` was the working name in ideation; the feature spec
  fixed it as `resourceSubtype`, Owner decision, Gate 3, 2026-10-08). Constraint, not a
  design: whatever identifier is chosen MUST NOT be able to collide with a
  custom field's key, because queries flatten custom-field values over
  top-level sidecar keys. [US-25]
- FR-58: A custom metadata field definition MAY be restricted to one or more
  subtypes, chosen where the field is defined (the schema manager, FR-20).
  A field with no restriction MUST be presented on every resource it is
  presented on today, exactly as before. A restricted field's control MUST
  be presented only on a resource whose subtype is one of the field's
  subtypes. A resource with no subtype MUST be presented only unrestricted
  fields; there is no catch-all subtype, and an unset subtype never matches
  a restricted field. Adding this capability MUST NOT change what any
  existing project shows and MUST NOT require migrating any existing field
  or resource. Only custom fields can be restricted; built-in
  (default-schema) fields MUST NOT be restrictable in this work. The
  existing folder-scoped group mechanism (a metadata group's optional
  folder id) is left exactly as it is: it and subtype restriction are
  independent, and both MUST pass for a field to be presented. Fields
  hidden by subtype scope MUST remain fully queryable, unchanged. Subtype
  itself MUST be selectable as a field in the query builder, and so in smart
  folders, Data view queries and the goal filter (FR-79); a stored label is
  compared as the project's list spells it. Added 2026-11-01, reversing the
  first slice's exclusion (OQ-62). The Organizer card body, Organizer filters and the Timeline
  MUST be unchanged. Status: Shipped. Owner decisions (ideation,
  2026-10-08): the restriction is optional per field; unrestricted is the
  default; no general bucket exists. Resolved (OQ-62, OQ-63, OQ-64, OQ-66):
  Owner decision, Gate 1, 2026-10-08. Evidence from code, which the owner confirmed: the query evaluator
  reads the sidecar and never consults sidebar visibility; nothing in the
  product (no UI, importer, project type or project on disk) creates a
  group with a folder id set, only tests and stories do, and the mechanism
  is not retired by this work; the Timeline reads only built-in keys and no
  custom fields, and Organizer cards and filters read stored values
  directly. The field-definition identifier is not fixed here (`appliesTo`
  was the working name in ideation; the feature spec fixed it as
  `appliesTo`, Owner decision, Gate 3, 2026-10-08). [US-26]
- FR-59: A resource's subtype MUST be independent of both its folder and its
  entity declaration. Moving a resource between folders MUST NOT change its
  subtype or which fields are presented for it. Declaring or un-declaring a
  resource as an entity (FR-35) MUST NOT set, change or clear its subtype,
  and setting a subtype MUST NOT declare it an entity. Status: Shipped.
  Owner decisions (ideation, 2026-10-08): location-based scoping was
  considered and rejected as fragile — moving a resource would silently
  change its fields, a resource can be in only one folder, and it would
  couple metadata visibility to layout; subtype and `entityKind` are
  separate and neither implies the other. [US-25][US-26]
- FR-60: When a resource's subtype is changed or cleared, values already
  stored in fields that are no longer in scope MUST be kept and their
  controls hidden; they MUST reappear if the subtype is set back, and
  nothing is cleared. Removing a subtype from the project's list (FR-61) is
  allowed while it is still in use, with no block and no cascade: resources
  and field restrictions that reference the removed label keep it and keep
  matching each other, because matching is by the label itself and not by
  membership in the list. There is no rename operation in the first slice;
  renaming means remove plus add, and existing resources and restrictions
  keep the old label until the writer changes them. Status: Shipped.
  Resolved (OQ-59, OQ-60): Owner decision, Gate 1, 2026-10-08. Known and accepted consequence: a stored
  value hidden by subtype scope may still appear where stored values are
  read directly (Organizer cards and filters, queries). This follows the
  precedent in FR-9 that hiding a field does not discard its stored values
  and matches the existing relationship-types behaviour, where removal
  neither checks for use nor cascades (verified in code by triage). [US-26]
- FR-61: A project MUST have its own list of known subtypes, kept on the
  project config and managed the same way as the existing relationship-types
  list: the writer can add, remove and reorder entries, and duplicates are
  rejected. The list is edited in a new section of the existing "Metadata"
  Project Settings tab, alongside the schema manager — not in the Entities
  tab (subtype is independent of entities), not gated on the `entities`
  flag, and with no new tab (superseded at Gate 3, 2026-10-08: Gate 1 had
  decided on a new, dedicated "Subtypes" tab; see OQ-57). The list is what the resource's subtype control
  (FR-57) and the field-restriction control (FR-58) choose from. A project
  type MAY seed a new project's initial subtype list, the same way it may
  seed statuses and relationship types, and this ships in the first slice;
  no built-in project type ships a subtype list as part of this work, so
  new projects created from the built-in types start with an empty list.
  Status: Shipped. Resolved (OQ-57, OQ-58): Owner decision, Gate 1, 2026-10-08; the tab location was changed by Owner decision, Gate 3, 2026-10-08. Evidence from code,
  which the owner confirmed: `statuses` and `relationshipTypes` are
  optional string arrays on the project config schema, optionally seeded
  from a project type by the project creator. Which built-in project types
  should later ship lists is a deferred content decision (see Out of Scope
  (Deferred)). [US-25][US-26]

- FR-62: A resource created from a resource template, and a duplicate or
  copy of a resource, MUST carry the source's subtype (a resource created
  from a "Scene" template is a Scene; a duplicate keeps its original's
  subtype). A resource created blank MUST have no subtype. The import
  pipelines (Scrivener, DOCX and plain text) MUST NOT assign a subtype.
  Amended 2026-10-08 (Gate 3): the Gate 1 sentence that it was not verified
  whether templates and duplicate carry the entity declaration is replaced
  by what is now known. Copy and duplicate spread the whole source sidecar
  and so carry `entityKind`, `aliases`, `wordCountGoal` and
  `dismissedNoiseTerms` (established by reading the code; no test asserts
  it). Templates carry none of those four and are not required to (Gate 3,
  default accepted). That a resource created from a template can be opened
  at all is FR-63, which this requirement depends on for its template half.
  That a copy or duplicate of a text resource can be edited at all is FR-64
  (added 2026-10-08, Gate 3). Status: Shipped. Resolved (OQ-65): Owner decision, Gate 1, 2026-10-08;
  amended by the Gate 3 additions recorded under OQ-65. [US-25]
- FR-63: A resource created from a resource template MUST be a normal
  resource the app can open: it MUST be written the way the app's own
  create path writes a resource (a per-resource content folder, a complete
  valid sidecar, and for a text resource an initial canonical revision), and
  it MUST carry the template's own metadata and subtype. Measured
  2026-10-08: today it is not; template creation writes a flat content file
  and a four-key sidecar, after which the project loader and the resource
  lister both throw for the whole project. A writer MUST also be able to
  save a template from an existing resource through the shipped
  `getwrite-cli`, capturing the resource's type, text body, own metadata and
  subtype and nothing else from its sidecar. A subtype the template or the
  source resource holds in an invalid form MUST be rejected with an error
  naming it, not dropped. Status: Shipped. Resolved (OQ-65 addition):
  Owner decision, Gate 3, 2026-10-08. [US-13][US-25]
- FR-64: A copy or duplicate of a text resource MUST be editable like any
  other resource: it MUST have an initial canonical revision, so that an
  edit made to it is autosaved and survives a reload. That revision is
  written by the same code that gives a new, template-created or imported
  text resource its first revision, so that the ways of making a text
  resource cannot drift apart; the source's other revisions are not copied,
  and an image or audio copy is unchanged (it has no revision, as no media
  resource does). Measured 2026-10-08 in the running app (`next dev` with a
  disposable projects directory, the browser driven by Playwright, files
  checked on disk): after Duplicate on a text resource, edits typed into the
  copy were in neither content file after about 25 seconds, the copy had no
  revision directory, and after a page reload and reopening the copy the
  edits were gone, with no error or unsaved-changes prompt. A model-level
  check the same day found the same missing revision after a copy and after
  a duplicate. The cause of the lost edits was not established by an
  experiment. Copies and duplicates made before this requirement is met are
  not repaired by it (decided: not repaired; a repair command is deferred to
  a follow-up feature, see Out of Scope (Deferred); Owner decision, Gate 3,
  2026-10-08). Addition, 2026-10-08, after merge: the repair command is now
  provided by FR-65. Status: Shipped.
  Resolved (OQ-65 addition): Owner decision, Gate 3, 2026-10-08.
  [US-6][US-9]
- FR-65: A writer MUST be able to repair, with one `getwrite-cli` command
  (`repair-revisions [projectRoot] [--dry-run]`) that has a dry-run option,
  every text resource in a project that has content but no revision, by
  giving it an initial canonical revision holding its own document. The
  repair MUST NOT write over an existing revision, MUST leave content files,
  sidecars and project config untouched, MUST report what it repaired and
  what it could not (a text resource with no content files is reported, not
  repaired), and MUST refuse an encrypted project. Investigated 2026-10-08:
  the repo's own `projects/` store held 11 such resources, all in one
  project and all created on that project's first day, 2026-05-13, on which
  12 text resources had a revision (the first named by hand) and 11 did not;
  every text resource created from 2026-05-14 onward has one, named "Initial
  Draft" and created at the same instant as the resource. The cutover lines
  up with commit `93fcab45` (2026-05-13), which made creation write a
  revision (the pre-May code was not re-run). So there are two known
  sources, both closed: resources created before that commit, and copies
  and duplicates made before FR-64. By reading call sites (not by running
  each), every current path that creates a text resource writes a first
  revision; whether anything can delete a resource's last revision was not
  checked. Healing such a resource automatically when it is opened or edited
  in the app is deliberately not part of this requirement (owner decision,
  2026-10-08): a writer who does not run the command is not helped, and the
  installed desktop app gains nothing from it. Status: Shipped.
  Verified by tests (model and CLI, the latter through the
  registered command) and a dry run of the model function against the repo's
  affected project, which reported exactly the 11 and skipped none. Run by
  the owner the same day against the affected project in their own workspace:
  it reported 11 repaired; each then had one canonical revision equal to its
  document with its content files and sidecar untouched, and a rescan of that
  workspace found no text resource without a revision. An edit then typed
  into one repaired resource in the running app was written to its content
  files and its canonical revision within seconds. Resolved (OQ-65
  addition): Owner decision, 2026-10-08, made as a direct change outside the
  pipeline. [US-6][US-9]

### In Progress Requirements

- FR-26: Organizer view MUST support filtering cards by Status, by word
  count, and by the resource-reference fields a project defines (the
  characters and locations folders the fiction templates provide being the
  common case); no card filtering of any kind exists today. Organizer's only
  in-view control is a show/hide-bodies toggle — though what a card body
  renders (nothing, a text excerpt of configurable length, or any metadata
  field) is a separate per-project setting that already ships. [US-23]
- FR-27: Desktop builds MUST be signed and installable without an OS
  security warning on macOS and Windows. [US-8]

### Next Requirements

- FR-39: The product SHOULD provide a project-level entity relationship
  graph — a view presenting declared entities as nodes and their
  relationships to one another as edges — so that a writer can see how
  entities connect, a question neither the entity roster (FR-38, a flat
  per-entity list) nor entity-scoped compile (FR-37, one entity's own thread)
  answers. The graph MUST be read-only and MUST introduce no new
  entity-declaration mechanism: it reuses FR-35's sidecar `entityKind` and
  `aliases` unchanged. It rides the existing per-project `entities` feature
  flag and MUST NOT introduce a flag of its own. Consistent with FR-35
  through FR-38, the graph MUST NOT discover or infer an entity the writer
  never declared and MUST NOT perform pronoun/coreference resolution or any
  model-backed inference. Amended 2026-10-01 (owner planning decision, not
  yet broken into tasks): the graph is shifting toward being
  relationship-driven. Explicit, writer-authored typed relationship edges
  (e.g. "ally of", "parent of" — authored, persisted data requiring a new
  schema) become the graph's primary edge source, rather than one of two
  co-equal required sources as originally resolved at OQ-2 below (OQ-2's
  original resolution is reopened by this amendment, not overwritten — see
  OQ-50). The owner is explicitly open to additional connection types
  beyond today's authored relationships and derived co-occurrence, and
  raised three candidates without deciding among them (recorded, not
  decided, at OQ-50): backlinks between two declared entities' resources
  (`backlinks.json` already tracks explicit resource-to-resource links,
  distinct from detected mentions, and is an authored-adjacent signal
  co-occurrence can't see); proximity-weighted mentions (the mention index
  already stores each mention's character offset, and two entities
  mentioned close together in the same resource is a stronger signal than
  mentions far apart — a distinction today's whole-resource-granularity
  co-occurrence can't make); and shared-tag or shared-metadata-field edges,
  a weaker-tie type possibly opt-in only. Resolved 2026-10-01 (OQ-50): the
  set of active connection types MUST be governed by one per-project
  customizable list including authored relationships, co-occurrence,
  backlinks, proximity-weighted mentions, and shared-tag/metadata edges as
  peers, with authored relationships and co-occurrence on by default and
  the remaining three off by default. Whichever edge types are active at a
  given moment MUST remain visually
  distinguishable from one another wherever more than one appears,
  continuing the existing rule that a detected/derived signal (found, never
  authored) and an authored assertion (asserted, never detected;
  `mentions-core.ts`'s merge-only-for-display discipline) are never
  conflated. This is a large, multi-part requirement — see Open Questions
  for whether it should split into more than one feature before task
  breakdown. [US-17]
- FR-40: A writer MUST be able to reposition a node on the entity
  relationship graph (FR-39) by dragging it. Amended 2026-10-01 (owner
  planning decision): a position a writer has moved MUST be able to persist
  across reloads, reversing this requirement's original ephemeral-only
  constraint — a dragged node's position was previously required NOT to be
  persisted anywhere (resolved: OQ-5 below; that resolution is reopened by
  this amendment, not overwritten — see OQ-51 — and the parallel resolution
  in `specs/features/entity-relationship-graph.md`'s own OQ-2, "node
  positions are ephemeral," is reopened the same way, though that feature
  spec is not itself edited by this amendment). This amendment depends on
  FR-39's edge-sourcing amendment above — the owner flagged this dependency
  explicitly in planning: switching the connection model would likely
  affect position persistence. A persisted position MUST be keyed by
  entity, independent of which edges happen to be visible at a given
  moment. Resolved 2026-10-01 (OQ-51): a persisted position MUST be pinned
  by default — exempt from any future layout recompute — but MUST be
  invalidated (silently reset to a freshly computed position) specifically
  when the project's active connection-type list (per FR-39's customizable
  edge types, OQ-50) has changed since that position was last saved. A
  persisted position for an entity that is later deleted or un-declared
  (FR-41) MUST be dropped silently, with no new confirmation step added to
  FR-41's existing removal dialog. Dragging does not weaken FR-39's read-only guarantee — it
  mutates only node-position state, never entity data, co-occurrence
  values, or authored relationship edges, none of which a drag reads or
  writes. A drag repositions only the dragged node: no live force
  simulation runs during or after a drag, and neighbouring nodes do not
  respond, so dragging a node stretches its edges rather than letting the
  layout relax around the new position (resolved: OQ-4). Dragging has no
  keyboard-operable equivalent at this ship (resolved: OQ-6). [US-17]
- FR-41: A writer MUST be able to remove a resource's entity declaration in
  one action — un-declaring it as an entity, clearing both `entityKind` and
  its `aliases` — while the resource itself (content, revisions, tags, and
  all other metadata) remains untouched; this is not resource deletion. This
  is a materially different action from the only path that exists today:
  clearing the "Entity Kind" field in `EntitySection.tsx`, whose
  `withEntityKind` sets `entityKind: undefined` and whose own doc comment
  records that it deliberately leaves `aliases` dormant on the resource
  until `entityKind` is set again. That field-clearing path remains
  unchanged and distinct — a lighter-weight action that keeps aliases
  dormant, as documented today — while this action is the complete one
  (resolved: OQ-9). Because the alias editor renders only while `isEntity`
  (`EntitySection.tsx:144`), that existing path leaves aliases with no UI to
  remove once `entityKind` is cleared — a gap this requirement closes.
  Removing the declaration MUST result in the persisted sidecar no longer
  carrying `entityKind` or `aliases`, on every runtime this product ships
  (web, desktop, and native), so that `sidecar.ts`'s `enqueueEntityRescan`,
  `indexer-queue.ts`'s removal of that entity's `MentionRecord`s from
  `meta/index/mentions.json`, and `entity-alias-table.ts`'s exclusion of
  resources without an `entityKind` all see the field genuinely absent and
  mention data and the alias table are actually cleaned up, not merely
  requested to be. This premise was measured false on the web/desktop
  runtime as it stood at Stage 6.5 (2026-09-10): the sidecar POST returned
  200 but `entityKind` remained on disk, because the client
  (`frontend/src/lib/api/resources.ts`) sends
  `JSON.stringify({ projectId, updatedResource })`, which drops any key
  whose value is `undefined`, before it ever reaches
  `updateSidecarCore`'s `{ ...existing, ...updatedResource }` merge — so an
  omitted key silently keeps its old persisted value instead of being
  cleared. The existing field-clearing path (`withEntityKind`, clearing
  only `entityKind`) has the identical on-disk defect and is corrected
  alongside this requirement, as the owner-approved exception to "unchanged
  as it is today": its documented intent — clearing only `entityKind` and
  leaving `aliases` dormant — does not change, but its clear now reaches
  disk. The action MUST offer, as an explicit choice at the point of
  removal, whether to also delete every authored relationship edge (FR-39's
  authored half, persisted by `entity-relationships.ts`) in which the
  entity being un-declared is source or target. This is a deliberate,
  scoped exception to the product's existing rule that deleting an entity
  leaves its authored edges untouched, mirroring `backlinks.json` and
  `mentions.json` (see the CLAUDE.md glossary's "Entity relationship" entry
  and FR-39) — stated here plainly because this requirement carves out an
  exception to it rather than reaffirming it. The choice MUST default to
  keeping the edges, matching that product-wide default, and MUST NOT be
  shown at all when the entity has zero authored edges, since it would be
  inert (resolved: OQ-7). The action MUST require confirmation via the
  existing `ConfirmDialog` component before acting — the same precedent
  used for project deletion (`ManageProjectMenu.tsx`) rather than the
  immediate, unconfirmed single-edge removal `EntityRelationshipsSection.tsx`
  otherwise uses — because this action's blast radius is broader. There is
  no undo: edges deleted via the "delete" choice are not recoverable, and no
  trash-like holding area is introduced for `meta/relationships.json`,
  consistent with edges never being trashed anywhere in the product
  (resolved: OQ-8). If the writer chooses not to delete the edges,
  `EntityRelationshipsSection.tsx` continues to render an "Unknown entity"
  placeholder for each one left dangling, exactly as it already does for
  any other dangling edge. The action MUST live only in the entity's own
  sidebar view; the roster (FR-38) remains read-only and gains no mutating
  action of its own kind (resolved: OQ-10). This requirement interacts with
  FR-35 (entity declaration — the mechanism this action reverses), the
  authored-relationship capability of FR-39 (whose edges the explicit
  choice may delete), and FR-38 (the roster, whose listing drops the entity
  once this action completes). It rides the existing per-project `entities`
  feature flag (FR-35) and MUST NOT introduce a flag of its own. [US-3]
- FR-29: Search MUST become able to find matches across all retained
  revisions of a resource, not only its canonical revision (today only the
  canonical revision is indexed and searched — see Constraints); when a
  user opens the diff view from such a result, the diff MUST consistently
  select the most recent matching revision. [US-7]
- FR-45: A writer MUST be able to protect and unprotect an existing revision
  so that automatic pruning never deletes it. Status: Not started. Revisions
  are already named at save time (`metadata.name`); that is unchanged. As
  measured 2026-09-25: `docs/user/revisions.md` tells writers they can mark a
  revision as preserved and `docs/features/revisions.md` documents the
  `metadata.preserve` flag; pruning already honours `metadata.preserve`
  (`selectPruneCandidates`, `frontend/src/lib/models/revision.ts`); no UI or
  client code sets it — `RevisionControl.tsx` has no such control and
  `PATCH /api/resource/revision/[resource-id]` accepts only
  `{projectId, revisionId, content?}` and ignores `metadata` — so the
  documented behaviour is not reachable by a writer today. This requirement
  interacts with FR-6 (pruning under the max-revisions-per-resource
  configuration) and FR-5 (the canonical revision). Decided 2026-09-25: the
  automatic pre-deletion snapshot (created at
  `frontend/src/lib/models/revision-core.ts:312` with no preserve flag) is
  NOT protected by default and stays an ordinary, prunable revision, as today
  (OQ-38, resolved); and protected revisions are EXCLUDED from the
  per-resource max-revisions count, so the cap applies only to unprotected
  revisions (OQ-39, resolved). The second decision changes how FR-6's cap is
  counted: today `selectPruneCandidates`
  (`frontend/src/lib/models/revision.ts:56-80`) counts every revision,
  protected and canonical included, toward the cap, so this is a change to
  pruning behaviour and not only a new UI control. Known downside: total
  revision storage per resource is unbounded, since protected revisions never
  count against the cap and are never pruned. The canonical revision STILL
  COUNTS toward the cap (OQ-40, resolved): for a resource with no protected
  revisions, counting is unchanged from today and the canonical revision
  takes one slot; only protected revisions are newly excluded from the
  count. A protected revision that is also the canonical revision still
  counts (the canonical rule wins over the protected-exclusion rule), so the
  count compared with the cap is all revisions minus the protected
  non-canonical revisions. [US-9]

- FR-46: The product MUST show, for a project, the number of resources and
  the total words at each status, both figures together, derived from data
  that already exists. Status: Not started. Sequencing: follows the FR-48 pass (OQ-42, resolved). As measured 2026-09-26 (read-only
  greps on main at 24ade246, before Feature 59 landed) and corrected
  2026-09-26 after the lead re-measured on main at 35c9af9c (read-only
  greps; not exhaustive): the earlier text conflated two status
  representations. (a) `userMetadata.status`, a single string, is written
  by the sidebar StatusSelector (`MetadataSidebar.tsx:336`) and by the
  Scrivener import (`metadata-mapper.ts:161`), is read by search
  (`execute-search.ts:251`), and is declared as the locked select field
  (`default-metadata-schema.ts:16`) with a per-project option list in
  `config.statuses` (`project.ts:15`). (b) `resource.statuses`, a string
  array documented "Status tags (project-scoped values)" (`types.ts:261`),
  is loaded from the sidecar (`query-evaluate-core.ts:72`) and exposed as
  the multiselect query intrinsic `statuses` (`query-intrinsics.ts:116-120`);
  no UI code writing it was found, unconfirmed. Which of the two the
  roll-up counts is not decided here (feature-spec decision). Word count:
  `wordCount` is stored on the resource sidecar (`schemas.ts:388`) and
  refreshed on canonical autosave (`revision-core.ts` around 473-490,
  skipped for legacy plain-text revisions); `DataView.tsx:18-20`
  `getWordCount` reads `userMetadata.wordCount ?? wordCount ?? 0` (a
  missing count becomes 0), and aggregates word count per folder (at
  line 132) with no per-status grouping; no roll-up or per-status grouping code
  was found anywhere. No status roll-up view was found. The roll-up MUST persist nothing new. The weighting of
  the roll-up is decided: both resource count and words per status (OQ-41,
  resolved). [US-19]
- FR-47: A writer MUST be able to set, change and clear a project's word-count
  goal from inside the app, and MUST be able to set, change and clear an
  optional goal on an individual resource. Status: Not started. Sequencing: follows the FR-48 pass (OQ-42, resolved). As measured
  2026-09-26: `wordCountGoal` already exists on `ProjectConfig`
  (`types.ts:95`, `schemas.ts:237,615`) and is read in `DataView.tsx:92`,
  rendered by `WordCountProgressBar` when greater than 0; nothing in
  `app/api`, `src/lib/api`, or the components outside project-type editing
  writes it for an existing project, so it is settable today only via a
  project-type spec or by editing `project.json`; no in-app control was
  found. No per-resource goal field was found in the sidecar schema. The
  per-resource goal MUST be a new optional sidecar field validated in
  `schemas.ts`. Goal progress MUST NOT be indicated in red. Amended
  2026-11-01: the project goal's progress may be limited to the documents
  chosen under FR-79; the per-resource goal is not affected. [US-20]
- FR-48: The product MUST keep a daily writing log recording, per project per
  day, words added, words deleted and net words (added minus deleted), and
  MUST let a writer set a daily goal and compare the day's figures against
  it. Status: Not started. Sequencing: ships first of FR-46 to FR-49 (OQ-42,
  resolved 2026-09-26, option (a): daily log plus daily goal). Decided by the
  owner 2026-09-26: the daily log is
  in scope, and its unit is additions, deletions and net. As measured
  2026-09-26: no record of when words were written exists; sidecars carry
  `createdAt`/`updatedAt` only, so a daily count cannot be derived from
  stored data, and history before the log ships cannot be backfilled. The
  log MUST be a new append-only store validated in `schemas.ts`, MUST stay
  local (see the Observability constraint), and MUST be handled per the
  encrypted-project constraint below. How additions and deletions are
  computed at save is settled in part: the pre-overwrite canonical content
  is available at the save point (OQ-43, resolved), and a word added and
  then deleted between two saves is not captured: additions are words added
  since the previous save by before/after comparison, and additions,
  deletions and net are all logged (OQ-47, resolved). Decided by the
  owner 2026-09-26: imported text counts toward the daily log. Interpreted
  as Word (.docx) import; Scrivener import is also covered (OQ-48,
  resolved).
  Words from an import MUST be logged as additions. Imports do not go
  through `updateRevisionInPlace`, so which import paths are covered and
  how an import into a newly created project is attributed are decided
  (OQ-48, resolved): docx and Scrivener imports are logged as one additions
  entry on the import day under the new project's id, carrying a `source`
  field that marks it as an import so the daily-goal comparison can exclude
  or separate it; the log schema therefore has a `source` field. Plain-text
  file import does not exist today (`resource/upload` accepts image and
  audio only) and is a later addition (see Out of Scope (Deferred)).
  Additions mean words added since the previous save (OQ-47, resolved).
  Granularity of the save-path log is one before/after entry per
  debounced save of a canonical revision. Amended 2026-09-26 (feature spec OQ-23): a save
  whose comparison gives zero words added and zero deleted appends no entry. When the previous content cannot
  be read, that save's log entry MUST be skipped and a visible failure
  signal surfaced per `docs/standards/failure-visibility.md` (OQ-49,
  resolved). `snapshotBeforeDestructiveWrite` returns null for both an
  unreadable and a non-destructive case, so this requirement needs its own
  read or a distinguishable result. The log MUST be persisted through the
  storage adapter and fail closed when locked (OQ-46, resolved). Amended
  2026-11-01: where this requirement compares the day's figures against the
  daily goal, FR-79 lets a writer limit which documents count toward it; the
  filter is applied when the figure is read, and a log entry gains an
  optional document ID. With no filter set, nothing here changes. [US-21]
- FR-49: The product MUST compute prose diagnostics with no AI or network
  dependency. Status: Not started. Sequencing: follows the FR-48 pass (OQ-42,
  resolved). Decided by the owner 2026-09-26:
  diagnostics are in scope, with cheap scalar metrics per resource (dialogue
  ratio, average sentence length, top repeated words) persisted through the
  existing indexer, and located detail (exact repeated phrases and their
  positions) computed on demand and not persisted. As measured 2026-09-26: no
  prose-diagnostic code exists (a grep for readability, passive, adverb,
  repetition and streak returned only unrelated hits). Diagnostic flags MUST
  be presented as observations, not errors, and MUST NOT use red. Persisted
  metrics MUST be validated in `schemas.ts`. Each scalar metric MUST be benchmarked at 1k, 10k and 100k
  words before the design is committed; this is a required pre-implementation
  measurement (OQ-44, resolved). Measured (Feature 63, integrated benchmark
  run, median of 7 runs, elapsed ms; throwaway-stand-in-implementation
  costs, not a guarantee about Feature 62's real algorithms): per-metric
  individual cost — dialogueRatio 1k = 0.004 ms / 10k = 0.034 ms / 100k =
  0.232 ms; averageSentenceLength 1k = 0.044 ms / 10k = 0.445 ms / 100k =
  3.741 ms; topRepeatedWords 1k = 0.110 ms / 10k = 0.929 ms / 100k = 8.025
  ms. Combined cost (all three run together, measured directly, not
  summed): 1k = 0.128 ms / 10k = 1.256 ms / 100k = 12.892 ms. Indexing today
  is fire-and-forget and out of the save's response path (`revision-manager.ts`'s
  `void enqueueIndex(...)`, `sidecar.ts`'s `setImmediate`-scheduled indexing),
  but `processQueue` runs tasks strictly sequentially, so a new synchronous
  cost inside `runTask` would not block the save's HTTP/native response but
  would extend that resource's own background task and delay resources
  queued behind it. Recommendation, stated conditionally: if Feature 62
  keeps the three metrics computed together in one indexer task, the
  combined-cost number at each size is what matters for the sync-vs-async
  call; if a later design splits them, each metric's own individual cost
  becomes the relevant number instead. Since even the worst-measured
  combined cost — 12.892 ms at 100k words — is small relative to typical
  background-queue work and human-imperceptible even if it did block,
  computing synchronously in the indexer at save time appears safe at the
  measured sizes; no fixed pass/fail threshold is set by this measurement.
  Persisted
  metrics MUST carry a `heuristicVersion` and be rebuilt lazily on mismatch
  (OQ-45, resolved). The diagnostics index MUST be persisted through the
  storage adapter and fail closed when locked, using `isLockedAccessError`
  per the mention-index precedent, with no silent skip (OQ-46, resolved).
  [US-22]
- FR-50: Every client transport added for FR-46 to FR-49 MUST be resolved
  through `createTransport` (ADR-021), with a native backend and a
  web-stub, and MUST validate its HTTP response body per the
  transport-boundary constraint. Status: Not started. [US-19][US-20][US-21][US-22]
- FR-51: A writer MUST be able to select a particular entity node on the
  entity relationship graph (FR-39) as a focal point, and MUST be able to
  easily change which node holds that role. Status: Not started. This is new
  scope — no existing requirement covers it; it was decided alongside the
  FR-39 and FR-40 amendments above as one grouped feature (relationship-
  driven graph connections, position persistence, and focal-point
  selection) in the owner's planning conversation preceding this amendment
  (2026-10-01). Resolved 2026-10-01 (OQ-52): focal-point selection MUST center/pan
  the camera on the selected node and MUST visually emphasize its
  neighborhood within a configurable number of relationship-hops, dimming
  or hiding nodes outside that radius — the richer ego-graph reading, not a
  camera-only action. The exact default hop count and whether/how it is
  adjustable by the writer is left to the feature spec, not decided at this
  level; so is how a hop-filter-hidden node's persisted-but-not-drawn
  position/edges count (or don't) toward another visible node's hop
  distance. This requirement rides the existing `entities` feature flag and
  MUST NOT introduce a flag of its own, consistent with FR-39/FR-40. [US-17]
- FR-52: On the entity relationship graph (FR-39), a node MUST be visually
  distinguished by its declared entity's `entityKind` using both color and
  shape together, not either alone. Status: Not started. This is new scope,
  decided alongside the FR-39/FR-40/FR-51 grouped feature in the owner's
  planning conversation but deliberately deferred out of that round rather
  than built with it. Today every node on the graph renders identically
  regardless of `entityKind` (`EntityGraphCanvas.tsx`) — the field is
  captured (FR-35) and shown in the roster (FR-38) and an entity's own
  sidebar, but plays no visual role on the graph itself. Because
  `entityKind` is an open, per-project, writer-defined vocabulary rather
  than a fixed enum (FR-35), the product cannot ship one fixed finite
  color/shape palette; a per-project mapping from each kind in use to a
  color and a shape MUST be writer-customizable, with a persisted default
  treatment applied to any declared kind that has no assigned mapping yet.
  Using color as one of the two encoding dimensions MUST NOT become the
  graph's only way of conveying kind — this repeats, for node kind, the
  same colour-only concern FR-39 already disallows for its edge types per
  `docs/standards/accessibility.md`'s general discipline, and this
  requirement MUST be implemented consistently with that constraint rather
  than resolving it here. This requirement rides the existing per-project
  `entities` feature flag and MUST NOT introduce a flag of its own,
  consistent with FR-39/FR-40/FR-51. Resolved 2026-10-01 (OQ-53): the per-kind color/shape mapping MUST be customizable through a new dedicated modal, structurally modeled on the existing tag-management modal, listing each kind in use with a color swatch and shape picker, opened from the graph view. Resolved 2026-10-01 (OQ-54): an entity whose kind has no assigned mapping yet MUST render with a deterministic, hash-assigned shape (ensuring every unmapped kind is immediately distinct from every other) paired with a neutral default color, mirroring this product's existing tag-color convention. Resolved 2026-10-01 (OQ-55): the encoding's legibility MUST be supported by both a static legend within the customization modal and a canvas node tooltip mirroring the existing edge-tooltip mechanism, in addition to the entity's kind being disclosed as text in the synchronized accessible list. [US-17]
- FR-53: The entity relationship graph's (FR-39) own existing rendered
  chrome — node style, edge style, canvas background, the settings panel
  and reset-view button (`EntityGraphSettingsPanel.tsx` and its neighbouring
  controls), and the tooltip overlay — SHOULD be brought into closer
  alignment with this product's existing brand and typography system:
  IBM Plex Sans/Mono/Serif, the `--color-gw-*` brand token system, the
  reserved-red constraint (red is reserved for position/canonical-state
  indicators, never decoration), and dark/light mode support (CLAUDE.md's
  "Styling" section). Status: Not started. This is new scope, decided
  alongside the FR-39/FR-40/FR-51 grouped feature in the owner's planning
  conversation but deliberately deferred out of that round, in the owner's
  own words: the graph "looks and feels clunky" as it stands. This
  requirement is deliberately scoped narrowly to bringing the graph's own
  already-existing rendered elements into token-compliance and visual
  consistency with the rest of the product — it is not a license to redesign
  the graph's interaction model, add new chrome, or change what information
  it presents, and it does not assert a general "look nicer" claim with no
  concrete scope. It does not specify a finished visual direction; that
  belongs at the feature-spec rung. This requirement rides the existing
  per-project `entities` feature flag and MUST NOT introduce a flag of its
  own, consistent with FR-39/FR-40/FR-51. Resolved 2026-10-01 (OQ-56): "done" for this pass is qualitative owner sign-off against a built implementation, not a predefined checklist — the feature spec and task breakdown for this requirement MUST include an explicit owner review/sign-off step rather than treating completion as self-certifiable against fixed criteria. [US-17]

- FR-81: The compile dialog and the export dialog MUST each start from
  defaults saved per project, covering at least which resources are included
  and which are left out. The writer MUST be able to change any default in
  the dialog for a single run without changing the saved default. [US-36]
  (Added 2026-11-04. Owner direction: exclusion is set where the action
  happens, in these dialogs, not on a per-type settings screen. Where the
  defaults are stored, and whether a project type can seed them: resolved,
  OQ-132. Saved defaults live in `project.json` `config`, one new optional key
  per dialog, validated by a Zod schema and written by a locked
  read-modify-write setter that touches only its own key. Exclusions are
  stored as resource ids and read at dialog open; ids of resources that no
  longer exist are dropped silently, not an error. Project types and modules do
  not seed them in this work.)
- FR-82: The writer MUST be able to change a project's saved compile and
  export defaults, and the change MUST apply to later runs of the dialogs in
  that project. A project with no saved defaults MUST compile and export
  exactly as it does today. The dialogs MUST show, for each default that is
  in effect, that it is a default and that it can be overridden, so a
  resource left out by default is never left out without the writer being able
  to see it. This requirement is generic: it names no particular kind of
  resource, and later features may rely on it to be excluded by default but
  are not part of this work. [US-36]
- FR-83: The writer MUST be able to attach an annotation to a selected
  passage of a text resource. An annotation MUST have a plain-text body
  (rich text is deferred) and MUST record the passage's text at the moment of
  creation as its saved quote. Overlapping annotations on the same text MUST
  be allowed. [US-37] (Owner decisions, 2026-11-04: an id-only `annotation`
  mark in the editor document, with the body held in the resource's sidecar.)
- FR-84: An annotation MUST stay on its passage as the writer types, deletes,
  cuts and pastes around it, and the writer MUST be able to see the
  annotation's body alongside its highlighted passage, in an annotations panel
  available at every screen width, and to edit or delete the annotation.
  Adding, editing or removing an annotation MUST NOT change the resource's
  text, word count or plain-text content. [US-37] (Resolved, OQ-135; Owner
  decision, Gate 1, 2026-11-04: at every screen width annotations are listed
  in an annotations panel or sidebar, with the annotated passage highlighted
  in the text; the detached list of FR-85 lives in the same panel. Margin notes
  beside the text are a later enhancement, see Out of Scope (Deferred).)
- FR-85: When an annotation's passage is lost, for example the text was
  deleted, the stored document was edited outside GetWrite, or an older
  revision was restored, the annotation MUST become detached and MUST NOT be
  deleted automatically. A detached annotation MUST be listed with its saved
  quote, and the writer MUST be able to re-attach it to a passage or delete it.
  [US-37]
- FR-86: When the writer restores a revision, every annotation whose passage
  is missing from the restored text MUST become detached, and any passage
  marker in the restored text whose annotation has no body MUST be removed
  without altering the text. [US-37]
- FR-87: When annotated text is pasted, whether into a different resource or
  within the same resource, the annotation MUST be copied with it, with a new
  identity and a copy of its body in the resource pasted into, so the pasted
  passage keeps its note and the two annotations are independent. A
  cut-and-paste (a move) MUST instead keep the original annotation, with the
  same identity and body, and MUST NOT copy it. [US-37] (Resolved, OQ-134;
  Owner decision, Gate 1, 2026-11-04.)
- FR-88: Full-text search MUST find text in annotation bodies. A hit in an
  annotation body MUST appear as a hit on its resource, using the existing
  result row, with the snippet taken from the annotation body and labelled as
  a note (for example "Note: ...") so it is not mistaken for prose. Clicking
  the hit MUST open the resource. [US-37] (Resolved, OQ-136; Owner decision,
  Gate 1, 2026-11-04. Jumping to the annotated passage from a hit is a later
  follow-up, see Out of Scope (Deferred).)
- FR-89: Annotations MUST NOT appear in compile or export output by default.
  Whether compile's Markdown serialization of a passage carrying an
  annotation marker leaves the text unchanged MUST be tested before this
  requirement is treated as met. [US-37] [BLOCKED: OQ-133] (OQ-133 is
  resolved from evidence by reading, not running: a mark with no
  `renderMarkdown` handler contributes empty delimiters, and the PDF, DOCX and
  text compile paths do not reference `marks`. The required test has not yet
  passed, so the requirement stays BLOCKED until it does. Test: annotated and
  unannotated documents compile byte-identically in txt, md, docx and pdf,
  covering a plain annotation, partial overlap with bold, overlapping
  annotations, and whitespace at the edges, and `collectMarkdownWarnings` adds
  no warning.)
- FR-90: Annotations on image and audio resources are out of scope for this
  requirement group, and the product MUST NOT offer to add one there until
  that is specified. [US-37]
- FR-91: Compiling a PDF in the Android app MUST produce a valid PDF
  containing the selected resources, with the same content as the same
  compile on desktop. Compiling a PDF on server and desktop MUST be
  unchanged. When PDF generation fails, the writer MUST be shown the real
  error message, not a generic one (the Start Page's PDF compile path
  currently replaces it with "Could not generate PDF"). [US-38] (Measured,
  note_875f2e5b: on Android PDF compile fails because `renderToBuffer` is a
  Node-only API and the native static export resolves react-pdf's browser
  build, where it throws; observed on-device within about 1.1 to 3.4 seconds.
  The Start Page's catch discarding the error is also measured. Android DOCX
  compile works on-device, measured. Tracked as POS `task_0511db99`.)
- FR-92: On the Android app with the network off, an exported PDF MUST embed
  the bundled IBM Plex fonts (IBM Plex Serif and IBM Plex Sans), checked on a
  device by inspecting the PDF's embedded fonts. [US-38] (Bundled fonts were
  measured embedded on server and desktop with no network after Feature 91;
  on Android this has never been run, note_f25a54b0. Checking it is blocked
  until FR-91 works and `pnpm build:native` passes. The verification is
  recorded, not a merge gate; if it cannot be run it is listed as not
  verified: Gate 2 decision F101-1, 2026-11-04.)
- FR-93: A folder's metadata MUST be stored in a folder sidecar,
  `meta/folder-<id>.meta.json`, read and written through the same sidecar
  layer as resource sidecars, including its per-file lock and merge-on-write.
  The folder's structural descriptor (`folder.json`) MUST stay structural
  (identity, parent, order) and MUST NOT hold the metadata. By reading the code
  (not run), no existing `folder.json` writer takes the per-file lock
  (`folder-utils.ts` rename, `resource-persistence.ts:125-135`,
  `project-creator.ts`; reorder in `resource-crud-core.ts:953-992` holds only
  `withMetaLock`); keeping metadata in the sidecar avoids that. A test settles
  it. [US-39] (Added 2026-11-06. Owner decision 1, 2026-11-04, note_13fb5223.
  Resolved, OQ-140 (a); Owner confirmation, 2026-11-07.)
- FR-94: Trashing a folder and restoring it MUST carry its sidecar: after a
  trash and restore round trip, the folder's notes and field values MUST be
  identical to before. Deleting or purging a folder permanently MUST NOT leave
  its sidecar behind. Trash MUST be extended to move and restore folder sidecars. By reading the code
  (not run), an undeclared `folder.json` key is lost on restore: `FolderSchema`
  strips it and restore (`trash.ts:1150-1153`) rewrites from the stripped copy
  (`trash.ts:437`, `:588`); the sidecar avoids that. [US-39] (Added 2026-11-06.
  Owner decision 1, 2026-11-04. Resolved, OQ-140 (b); Owner confirmation,
  2026-11-07. The round trip is a required test.)
- FR-95: A folder sidecar MUST hold `notes` (plain text, no formatting, as
  annotations do) and the folder's custom field values, and MUST have no
  document body. Only the keys on a client-writable allowlist MUST be writable
  by a client, as for resource sidecars. Folder notes MUST live in the folder
  sidecar's `userMetadata.notes`, the same place the Notes field uses for
  resources everywhere; the top-level `notes` of `ResourceBase` MUST NOT be used
  for folders. [US-39] (Added 2026-11-06. Owner decision 4, 2026-11-04.
  Resolved, OQ-139; Owner confirmation, 2026-11-07.)
- FR-96: Selecting a folder in the metadata sidebar MUST show its notes and the
  fields that apply to it, and the writer MUST be able to edit them, in place
  of the placeholder shown today. [US-39] (Added 2026-11-06. Owner decision
  and proposal, note_13fb5223; the placeholder is a reading of the code, not
  run.)
- FR-97: The fields offered on a folder MUST be: custom fields marked for
  folders; custom fields with no subtype restriction; and, among built-in
  fields, notes only. No other built-in field MUST be offered on a folder by
  this work. A custom field MUST be marked for folders by a new optional
  boolean on the field definition, next to `appliesTo` (for example
  `appliesToFolders`), and MUST NOT be marked by a reserved `appliesTo` value,
  because `appliesTo` holds writer subtype labels compared through
  `normalizeSubtypeLabel`. Built-in fields beyond notes on folders are deferred
  with no commitment (Out of Scope (Deferred)). [US-39] (Added 2026-11-06. Owner
  decision 2, 2026-11-04. Resolved, OQ-138 and OQ-143; Owner decisions,
  2026-11-07.)
- FR-98: A folder MUST be able to carry a subtype from the project's subtype
  list, and a custom field's subtype scoping (`appliesTo`) MUST apply to
  folders as it does to resources, so a field can be limited to a kind of
  folder. No built-in folder subtype MUST be shipped until the owner has
  reviewed it. No built-in folder subtype ships in this feature: folder subtypes
  are writer-defined per project. A reviewed built-in set MAY be added later,
  seeded and fully editable, only after the owner has reviewed the names.
  [US-39] (Added 2026-11-06. Owner decision 3, 2026-11-04: folders can have
  subtypes (for example Case, Episode, Chapter, Variant collection, given as
  examples, not as a list). Resolved, OQ-137; Owner decision, 2026-11-07.)
- FR-99: A document MUST NOT inherit its folder's fields or notes: a folder's
  metadata describes the folder only, and changing a folder's metadata MUST NOT
  change any document's metadata, search hits or counts. [US-39] (Added
  2026-11-06. Owner decision 5, 2026-11-04.)
- FR-100: Queries, smart folders, the Organizer and the Data view MUST be able
  to show folders and to filter them by their fields. A project with no folder
  metadata MUST show the same results in each as before. The query evaluator
  MUST gain a folder source, because by reading the code (not run) a
  `type = folder` query matches nothing today: the evaluator's id set comes from
  `listResourceIds` (`backlinks.ts:89-99`), which reads only `resources/`. A test
  settles it. [US-39] (Added 2026-11-06. Owner decision 6, 2026-11-04. Resolved,
  OQ-140 (c); Owner confirmation, 2026-11-07.)
- FR-101: A folder with no sidecar MUST behave as a folder with empty notes and
  no field values, in every existing project, with no migration step and no
  change to its `folder.json`. [US-39] (Added 2026-11-06.)
- FR-102: The product MUST have a `source` resource type alongside text, image
  and audio. The writer MUST be able to create a Source, open it, rename it,
  move it, and delete it, and every place that handles resources by type MUST
  handle a Source without error. The full list of places is to be established
  in the feature by adding `source` to `ResourceTypeSchema`
  (`z.enum(["text","image","audio"])`, `schemas.ts:424`), fixing the typecheck
  errors, and grepping for `type === "text"` branches; by reading the code, at
  least 22 files (models and UI) branch on type. [US-40] (Added 2026-11-06. Owner
  decision, 2026-11-04, reaffirmed, note_31c82491: Source is a new resource type;
  built-in subtypes were declined as its vehicle. Partly resolved, OQ-150, from
  code reading; the survey is a feature task.)
- FR-103: A Source MUST carry its own sidecar, `meta/resource-<id>.meta.json`,
  read and written through the sidecar layer like other resources. A Source's
  subtype slot MUST stay available to the writer, so a writer can subtype their
  Sources and scope custom fields to those subtypes. [US-40] (Added
  2026-11-06. Owner decision, 2026-11-04. The subtype slot is a stated
  consequence in the note, not an owner-marked decision; the sidecar is.)
- FR-104: A Source MUST NOT be treated as an entity: it MUST NOT be found by
  matching names in prose and MUST NOT appear in the entity roster or the entity
  graph through entity machinery. This feature MUST NOT link a Source to an entity;
  that is deferred beyond Run C (FR-139). [US-40] (Added 2026-11-06.
  Owner decision, 2026-11-04. Resolved, OQ-151; Owner decision, 2026-11-07.
  Deferral moved from Run C to later, OQ-162, 2026-11-07. Superseded in part, 2026-11-07: a Source with `entityKind` is an entity, see
  FR-136.)
- FR-105: A Source's content MUST be freeform, as for other resources, and the
  structured part of a Source MUST be the metadata its sidecar carries. A
  Source's body MUST be one rich-text body plus an ordered list of attachments
  (image and audio only, FR-106). [US-40] (Added 2026-11-06. Owner decision,
  2026-11-04. Resolved, OQ-147; Owner decision, 2026-11-07.)
- FR-106: A Source MUST accept image and audio attachments, and MUST refuse any
  other media kind, including video, with an error that names the reason.
  [US-40] (Added 2026-11-06. Owner decision, 2026-11-04: launch with image and
  audio attachments only; video later. A Source holding several attachments is
  within scope. Attachments MUST be stored inside the Source's own
  `resources/<id>/` directory, listed in its sidecar, and MUST NOT be separate
  tree items. Resolved, OQ-148; Owner decision, 2026-11-07.)
- FR-107: Revisions of a Source MUST cover its body only. Adding, replacing or
  removing an attachment MUST NOT create a revision, and an attachment's bytes
  MUST NOT be copied into any revision directory. [US-40] (Added 2026-11-06.
  Owner decision, 2026-11-04.)
- FR-108: When the writer removes or replaces an attachment, the previous file
  MUST be moved to the project Trash and the writer MUST be able to restore it
  to the Source from there. [US-40] (Added 2026-11-06. Owner decision,
  2026-11-04.)
- FR-109: What a Source is left out of MUST be the writer's choice and MUST NOT
  be hard-coded: no compile, export, goal or analysis path MUST exclude a
  Source by a rule built into the product that the writer cannot change. Where
  the product offers a default, it MUST be overridable by the writer, and the
  compile and export dialogs MUST use the saved defaults of FR-81 and FR-82.
  New projects MUST start with Sources excluded from compile by default only;
  export includes them; both MUST be overridable in the dialogs. The product has no
  default goal filter, and none MUST be added to exclude Sources. The goal filter
  remains writer-set; whether Sources count toward the project and daily word
  goals is governed by FR-137. In this
  feature Sources MUST be treated like text documents by spell check, prose
  diagnostics and mention detection, as applicable to their body; a per-Source or
  project switch is deferred. Implementation question for the feature spec (not a
  product question): saved defaults store `excludedResourceIds`, so whether
  "Sources excluded by default" is a type-based rule or ids seeded when a Source
  is created is not decided here; nor is what applies to existing projects.
  [US-40] (Added 2026-11-06. Owner decision, 2026-11-04: writer's choice, not
  hard-coded. Resolved, OQ-144, OQ-145, OQ-146; Owner decisions, 2026-11-07.
  Edited 2026-11-07, Gate 1 evidence resolution A: the sentence "No default goal
  filter MUST exclude Sources; the goal filter remains writer-set" was replaced
  by the two sentences above, to match the built behaviour recorded in
  `docs/features/sources.md` and FR-137. The owner confirmed that behaviour.)
- FR-110: This feature MUST NOT include the Sources interface (a Sources view
  or panel), excerpts, citations or bibliography, claim handling, or the
  contribution seam for modules. A Source created by this feature MUST be
  usable through the generic resource tree and sidecar, which is the boundary
  a later run builds on. [US-40] (Added 2026-11-06. Owner batching, 2026-11-04,
  note_31c82491: the Sources module and the seam are run C.)
- FR-111: A Source's attachments SHOULD behave as image and audio resources do
  under encryption, and trashing or restoring a Source SHOULD carry the
  whole directory including its attachments. Each MUST be covered by a test
  before the requirement is treated as met, including the Android media baseline
  (about 10 MB/s, 100 MB cap accepted). [US-40] (Added 2026-11-06. Expected to
  behave as for image and audio; not checked, note_31c82491. OQ-149 stays open
  as an engineering verification item, verified by tests in the feature.
  Note, 2026-11-08: the Pixel 7 Pro run did not reproduce this baseline at 50 MiB
  and 100 MiB (both crash the app); see FR-141 to FR-145 and OQ-171 to OQ-174.)
- FR-112: The product SHOULD provide a Sources interface, a project-scope Work
  Area view, that lists every Source in the open project with its name, its
  subtype and its number of attachments, so the writer can find and open a Source
  without using the resource tree. [US-41] (Added 2026-11-07. Owner batching,
  2026-11-04, note_31c82491, row C: "Sources UI". Resolved, OQ-165; Owner
  decision, 2026-11-07: a project-scope Work Area view, not a panel. The columns
  named here are the fields the Source sidecar already carries, FR-103 and
  FR-106; they are not an owner-specified layout.)
- FR-113: From the Sources interface the writer MUST be able to open a Source
  in the editor, and SHOULD be able to create a Source and rename it. Doing so
  MUST behave as the same action through the resource tree does, including the
  seeding of the new Source out of compile (FR-109). [US-41] (Added 2026-11-07.
  Scope item 1: "so the writer works with Sources other than through the
  generic tree and sidebar".)
- FR-114: The Sources interface MUST include an attachments section in which
  the writer can add, remove, replace and reorder the attachments of a Source,
  under the rules already built: image and audio only (FR-106), no revision for
  an attachment change (FR-107), a removed or replaced file goes to the project
  Trash and can be restored (FR-108). The section MUST read the same list as the
  sidebar's Attachments section and MUST show a change made in either place in
  the other without reselecting the Source. Whether the sidebar section stays or
  moves into the Sources interface is a placement choice for the feature spec.
  [US-41] (Added 2026-11-07. Scope item 1. Feature 102's only attachments UI is
  the sidebar section `SourceAttachmentsSection.tsx`, `docs/features/sources.md`;
  it has no preview or playback. The survey (note_5778291d, section 13, Shape A)
  lists moving it to a slot; that is a reading of a candidate shape, not a
  decision.)
- FR-115: The writer MUST be able to see an image attachment and play an audio
  attachment from the Sources interface. Android's measured media baseline (about
  10 MB/s, 100 MB cap accepted) applies and MUST be checked for Source
  attachments by a test before this requirement is treated as met (FR-111,
  OQ-149). [US-41] (Note, 2026-11-08: the Pixel 7 Pro run did not reproduce the
  baseline at 50 MiB and 100 MiB; see FR-141 to FR-145 and OQ-171 to OQ-174.)
  (Added 2026-11-07. Resolved, OQ-166; Owner decision,
  2026-11-07: both image preview and audio playback are in Run C, since excerpts
  of image and audio attachments by locator, FR-118, stay in Run C.)
- FR-116: Every control this run adds MUST work on every platform on which
  Sources core already runs (hosted web, desktop, Android and a paired device),
  through the existing transports, and MUST be operable by keyboard with
  semantic roles and labels, to the WCAG 2.1 AA target of
  `docs/standards/accessibility.md`. A control that cannot work on a platform
  MUST say so instead of failing silently (`docs/standards/failure-visibility.md`).
  [US-41] (Added 2026-11-07. Derived from the repository standards and
  FR-111; not a separate owner decision. The paired-device limits apply as FR-132
  states (Resolved, OQ-161; Owner decision, 2026-11-07).)
- FR-117: The writer MUST be able to mark an excerpt of a Source and give it a
  locator that says where it sits. An excerpt MUST be an annotation inside the
  Source body (FR-83 to FR-90) and MUST keep its Source, its locator and the
  excerpted text where the Source has text to mark. A locator MUST have an
  optional type (page, timestamp, paragraph or line) and a free-text value, and a
  timestamp MUST NOT be validated against the attachment. This run MUST NOT add a
  Trash kind or an index for excerpts. [US-42] (Added 2026-11-07. Scope item 2:
  "Excerpts with locators (page, timestamp, etc.) from a Source". Resolved,
  OQ-156, OQ-167; Owner decisions, 2026-11-07. The rough plan, note_31c82491,
  recommended the annotation form.)
- FR-118: For an image or audio attachment, which has no text to mark, the
  writer MUST be able to record an excerpt by its locator alone, using the locator
  of FR-117. The record that holds it MUST NOT add a Trash kind or an index for
  excerpts. [US-42] (Added 2026-11-07. note_31c82491: "For image/audio Sources
  with no text to mark, the locator on the citation carries the place." This does
  not lift FR-90: annotations on image and audio resources stay out of scope.
  Resolved, OQ-156, OQ-167; Owner decisions, 2026-11-07. How a locator-only
  excerpt is held when there is no passage in the Source body is not stated by
  those decisions; it is a feature-spec question, and the target of FR-120
  carries `attachmentId` and `locator`.)
- FR-119: When the text an excerpt marks is changed or removed so that the
  excerpt no longer finds its passage, the excerpt MUST NOT be deleted and MUST
  be shown as not found with its saved text, as FR-85 does for an annotation, so
  the writer can re-attach or delete it. FR-85 applies to an excerpt directly,
  because an excerpt is an annotation. [US-42] (Added 2026-11-07. note_31c82491
  names the risk: "editing a Source can make an excerpt's anchor stale, the same
  problem mention offsets have". The requirement follows
  `docs/standards/failure-visibility.md`. Resolved, OQ-156; Owner decision,
  2026-11-07.)
- FR-120: The writer MUST be able to select a passage of a text resource and tie
  it to a Source, and MAY tie it to one of that Source's excerpts, one of its
  attachments, and a locator. The tie MUST be made through annotations
  (FR-83 to FR-90). The core annotation record MUST gain an optional `target`,
  `{ sourceId, attachmentId?, excerptId?, locator? }`, with the locator of
  FR-117; the annotation write check and `AnnotationSchema` MUST accept and keep
  it, and an annotation without a `target` MUST remain valid and unchanged.
  [US-43] (Added 2026-11-07. Scope item 3. Measured 2026-11-07: an annotation
  held `id`, `body` and `quote` only (`NEW_ANNOTATION_KEYS`,
  `annotation-validation.ts`), and the write check refused other keys. Resolved,
  OQ-155; Owner decision, 2026-11-07: a core optional `target`, not a
  module-namespaced field.)
- FR-121: A citation MUST behave as an annotation does: it stays on its passage
  as the writer edits (FR-84), becomes detached and is listed when its passage
  is lost (FR-85, FR-86), is copied with new identity on paste and kept on a
  move (FR-87), and is shown in the annotations panel with the name of its
  Source. [US-43] (Added 2026-11-07. Scope item 3, "through annotations". The
  panel placement is a reading of survey section 13, Shape A, "a citation
  sub-panel in AnnotationsPanel"; it is not decided. Resolved, OQ-155; Owner
  decision, 2026-11-07.)
- FR-122: A citation, an annotation with a `target` (FR-120), MAY have an empty
  body. An annotation without a `target` MUST keep the current limit of 1 to 5000
  characters for its body, and a body of a citation MUST NOT exceed 5000
  characters. [US-43] (Added 2026-11-07. Survey section 15 question 4: a citation
  that only points at a Source may have nothing to say. The 1 to 5000 limit is
  `ANNOTATION_LIMITS`, measured in code. Resolved, OQ-155; Owner decision,
  2026-11-07: an empty body is allowed only when `target` is present. The upper
  limit for a citation body is carried over from the existing limit; the owner did
  not state it separately.)
- FR-123: A citation whose Source, attachment or excerpt has been moved to
  Trash, purged or removed MUST be shown as pointing at something missing: the
  citation MUST keep the Source's name as it was when the citation was made, and
  MUST show the Source as removed when it is gone. It MUST NOT be hidden, shown
  as pointing at nothing, or deleted automatically. [US-43] (Added 2026-11-07.
  Derived from `docs/standards/failure-visibility.md`, not an owner statement.
  Resolved, OQ-168; Owner decision, 2026-11-07. Where the kept name is stored,
  for example as a field of the `target` of FR-120, is a feature-spec question.
  No index of where a Source is cited is built in Run C; it is deferred.)
- FR-124: Citations MUST NOT appear in compile or export output by default, as
  FR-89 requires for annotations, and this run MUST NOT produce a bibliography
  or footnotes. [US-43] (Added 2026-11-07. Owner batching, 2026-11-04,
  note_31c82491: "Citations / bibliography at compile" is row G, a later run.
  FR-89's byte-identical compile test stays the way to check this and is still
  pending, OQ-133.)
- FR-125: The product MUST have one internal registry through which a
  first-party module declares what it adds to the app. The registry MUST be
  populated at build time from code in this repository. It MUST NOT load module
  code at runtime and MUST NOT accept third-party modules. [US-44] (Added
  2026-11-07. Owner batching, 2026-11-04, row C, "contribution registry"; the
  plugin line, first-party modules only, ~/saboteur/notes/plugin-line-core-building-blocks-vs-first-party-modules.md.
  Survey section 0, a measurement: no runtime registry exists today; every
  candidate surveyed is registered by hand-written static code.)
- FR-126: The Sources module MUST be the registry's first consumer, and the
  registry's extension points MUST be those the Sources module needs in this
  run, not a speculative set. The Sources interface (FR-112), the attachments
  section (FR-114) and the citation controls (FR-120) MUST be placed through the
  registry as thin slots (survey Shape A). The one other shared mechanism in this
  run is a single shared rebuild list for the derived indexes, used by the three
  importers and by `reindex` (survey Shape C, for the derived-index rebuild
  only). Sidecar-key lifecycle and text-bodied predicate refactors MUST NOT be
  part of this run. The Sources module MUST use per-feature routes; no generic
  module storage channel is built, FR-131. [US-44] (Added 2026-11-07.
  note_31c82491, Phase 2: "built alongside the first module, not ahead of it ...
  ADR-016's condition". Resolved, OQ-160, OQ-154; Owner decisions, 2026-11-07,
  recommended options.)
- FR-127: The registry, including the shared rebuild list of FR-126, MUST NOT
  make code reachable from the CLI or the Electron import workers import React or
  JSX, and MUST NOT put Node-only code in the client bundle. The Electron worker
  typecheck (`pnpm --filter getwrite-electron typecheck`), its worker build and
  the CLI build MUST pass with it. [US-44] (Added 2026-11-07. Survey section 0,
  measured: `electron/tsconfig.worker.json` has no `resolveJsonModule` and no
  `jsx`, and commit `5894375f` was made for a model import chain that pulled JSON
  into it. That a single registry would break one graph or the other is the
  survey's inference, section 13, not run.)
- FR-128: A module MUST be switchable on and off per project, by a flag in a new
  `config.modules`. The schema for `config.modules` MUST keep module ids it does
  not know, so a flag written by a newer build survives a write by an older build.
  The existing `config.features` flags MUST be unchanged. While a module is off,
  its interface MUST NOT be offered, its data MUST be kept untouched, and its
  background work (indexing) MUST be stopped. Turning the module back on MUST be
  caught up by a reindex path. Each of these MUST be covered by a test before the
  requirement is treated as met: an unknown module id surviving a write that goes
  through the schema (and, as not yet run, an older build's write), the data
  untouched while off, background work stopped while off, and the catch-up after
  turning on. [US-44] (Added 2026-11-07. Survey sections 0 and 1, measured:
  enablement is read only in the client UI through Redux selectors, and `entities`
  keeps indexing while off (`indexer-queue.ts` `runTask` has no flag check); that
  existing behaviour is not changed by this requirement, FR-130. Resolved,
  OQ-152, OQ-153; Owner decisions, 2026-11-07, recommended options: data kept and
  background work stopped; a new `config.modules`.)
- FR-129: The first cut of the registry MUST NOT: load code at runtime; let a
  module add a resource type; add a Trash kind or purge step beyond a hook; move
  the eight existing views (apart from the single generality check of FR-130),
  seven flags or four compile formats into the registry; let a project type
  switch modules on; extract the `@gw/core` package; add an importer contribution
  kind; or add a permission model for modules. Whether the first cut may switch
  editor schema extensions per project is not decided, OQ-170, and this run MUST
  NOT need it unless OQ-170 is settled first. [US-44] (Added 2026-11-07. Survey
  section 14: these are the survey's judgements, each with a stated fact behind
  it. Resolved, OQ-169; Owner decision, 2026-11-07: the owner confirms the
  exclusions except item 3, per-project switching of editor schema extensions,
  which stays open as OQ-170. No runtime loading and no third-party code is the
  owner's plugin line, FR-125.)
- FR-130: Adding the registry MUST NOT change the behaviour of any existing view,
  flag, compile format or setting. This run MUST include a spike that moves
  `TrashView` behind a registry slot in a worktree and counts the AppShell lines
  changed, and its result MUST be reported to the owner at the task-list gate. If
  the cost is small, Trash MUST be converted as the generality check. No other
  existing view MUST be converted. [US-44] (Added 2026-11-07. Survey section 14
  item 5 suggests Trash, "ungated and project-wide", and section 16 proposes the
  spike. Resolved, OQ-164; Owner decision, 2026-11-07, recommended option (c).
  The owner did not state what counts as a small cost; the line count is reported
  so the owner can judge it at the gate. Not run.)
- FR-131: This run MUST NOT build a generic module storage channel (survey
  Shape B). The Sources module MUST use per-feature routes, which keep the
  per-route security validation, paired-device limit checks, `withStorageContext`,
  encryption and locking behaviour that the existing per-feature routes have, and
  each of these MUST be covered by a test for the routes this run adds. [US-44]
  (Added 2026-11-07. Resolved, OQ-154; Owner decision, 2026-11-07, recommended
  option (b): deferred, see Out of Scope. The trigger before any second module is
  a spike: one route over `mutateSidecar`, then `test:sharing-smoke` and the
  encryption tests. Survey section 13, Shape B, and section 16. Not run.)
- FR-132: A module action that deletes or overwrites data MUST be checked
  against the paired-device limits, `docs/features/home-network-sharing.md`, and
  a refusal MUST be HTTP 403 `{ error, limit }` as for the five existing
  switches. This run MUST NOT add a sixth switch. This run MUST include a check
  that every Sources action that permanently deletes data falls under the
  existing permanent-deletion switch, and that removing or replacing an attachment
  goes to Trash (FR-108); the actions to cover include deleting a citation and
  deleting an excerpt. If the check finds an action that no existing switch
  covers, the finding MUST be returned to the owner and not decided in the feature.
  The check MUST be completed before this requirement is treated as met. [US-44]
  (Added 2026-11-07. Survey section 11: the five switches are a fixed set.
  Resolved, OQ-161; Owner decision, 2026-11-07, recommended option (a), subject
  to the check above. Not yet run.)
- FR-133: The `type` intrinsic of the query model MUST offer "source" among its
  value options, so that a writer can choose Source in the Type filter and build
  a smart folder of Sources from it. The options already offered ("text",
  "image", "audio", "folder") MUST be unchanged, and a saved query that already
  works MUST return the same results. [US-45] (Added 2026-11-07. Owner
  decision, 2026-11-07: this fix ships in Run C. Measured in code:
  `query-intrinsics.ts` has `options: ["text", "image", "audio", "folder"]`.
  Whether the omission was intended was not established; the owner has decided
  the behaviour. Test: a project with a Source and a text document, a query
  `type = source` returns the Source only; the picker lists Source.)
- FR-134: When a module seeds custom fields or subtypes into a project, they MUST
  be the writer's afterwards, editable and deletable, as `config.subtypes` seeds
  are today. This run MUST NOT add a resource-type scope for custom fields
  (`appliesToTypes`). A custom field of the citation kind MUST be able to apply
  to Sources through `appliesTo` with a Source subtype where needed. [US-44]
  (Added 2026-11-07. Survey sections 8 and 15, questions 6 and 7. Measured by code
  reading: `MetadataField` has `appliesTo` (subtype labels) and
  `appliesToFolders`, no resource-type scope and no owner marker. Resolved,
  OQ-157, OQ-158; Owner decisions, 2026-11-07, recommended options; a type scope
  is revisited if a second type needs it.)
- FR-135: This run MUST NOT ship a project-type key that names modules. Before
  any such key is added, whether an older build may refuse a newer saved type file
  or the schema must become tolerant MUST be decided by the owner. [US-44] (Added
  2026-11-07. Survey section 2, a reading of the schema: `ProjectTypeSchema` is
  `.strict()`, so an unknown key is refused with "This project type has a setting
  GetWrite does not recognise". Not run against an older build. Resolved, OQ-159;
  Owner decision, 2026-11-07, recommended option (c).)
- FR-136: A Source whose sidecar carries `entityKind` MUST be an entity, with
  its name and aliases matched in prose, in the entity roster and in the entity
  graph, as any entity. A Source without `entityKind` MUST NOT be matched in
  prose. The writer MUST be able to declare a Source an entity from the sidebar
  Entity section. [US-41] (Added 2026-11-07. Owner decision, 2026-11-07, Feature
  102, built: `docs/features/sources.md`, "Entities". This supersedes the
  first sentence of FR-104, which says a Source is not an entity and is not
  found by matching names in prose. FR-104's deferral of
  linking a Source to an entity still stands, now beyond Run C, FR-139. The decision of
  2026-11-04 in note_31c82491 that "a Source is separate from an entity" is
  superseded.)
- FR-137: Sources MUST NOT count toward the project word goal or the daily word
  goal unless the goal filter selects them, and the Data view's "Total words"
  figure MUST continue to count them. The per-resource word-count goal MUST
  stay unavailable for a Source. This run's interface MUST NOT change that.
  [US-41] (Added 2026-11-07. Owner decision, 2026-11-07, built:
  `docs/features/sources.md`, "Compile, export, goals". This refined FR-109's
  earlier sentence "No default goal filter MUST exclude Sources", replaced
  2026-11-07 (see FR-109): the product has no default
  goal filter, and Sources are left out of the goals by the code path, not by
  a filter; the owner confirmed the behaviour.)
- FR-138: The Sources interface MUST NOT offer to create a template from a
  Source or a Source from a template. Templates stay text-only. [US-41] (Added
  2026-11-07. Settled: `docs/features/sources.md` states the refusal is built;
  owner, 2026-11-04.)
- FR-139: This run MUST NOT link a Source to an entity (for example an informant
  or a place). Linking is deferred, see Out of Scope. [US-41] (Added 2026-11-07.
  FR-104 deferred it to the Sources module, OQ-151. Resolved, OQ-162; Owner
  decision, 2026-11-07, recommended option (a): later, not Run C. A Source with
  `entityKind` is still an entity, FR-136.)
- FR-140: The `reindex` command MUST rebuild annotation search as part of the
  shared index rebuild of FR-126, so that after `reindex` annotation bodies are
  findable by full-text search as they are after a save. The wording of
  `docs/features/indexing.md` ("`reindex` keeps them", line 192) MUST be corrected
  to match what `reindex` does. This MUST be verified before the requirement is
  treated as met: run `reindex` on a project with annotations, with
  `meta/index/annotations.json` present, stale, and deleted, and compare the file
  and the search results before and after. [US-43] (Added 2026-11-07. Measured
  2026-11-07 by code reading, not run: `cli/src/commands/reindex.ts` never calls
  `indexAnnotationBodies`, which `indexer-queue.ts:282` calls on save, and
  computes no diagnostics. Resolved, OQ-163; Owner decision, 2026-11-07,
  recommended option (a): in this run.)
- FR-141: On Android, adding an attachment to a Source, replacing an attachment,
  creating an audio or image resource, and restoring an attachment or a media
  resource from Trash MUST NOT crash the app for any file size up to the cap the
  product states for Android (FR-143). The fix MUST be at the single shared write
  funnel, `capacitorFsAdapter.writeFile`, so every one of these paths takes it.
  This MUST be verified on a physical device,
  or an equivalent recorded run through the real Capacitor bridge, at the largest
  size the Android cap accepts and at one size above it, with the build, device
  and size recorded in the feature's experiments file as a measurement, once per
  path. Importers are out of scope. [US-46]
  (Added 2026-11-08. Measured, Pixel 7 Pro, Android 17, WebView 156, build
  `01c9c879`: a 104,857,600-byte (100 MiB, `MAX_MEDIA_FILE_BYTES`) attachment, a
  100 MiB audio resource and a 50 MiB attachment each crash the app with
  `java.lang.OutOfMemoryError` on the main thread in `MessageHandler.postMessage`
  (failed allocations 139,810,152 and 72,877,440 bytes, about 4/3 of the file
  size); a 25 MiB attachment is added in 2,911 ms. Cause not established; one
  hypothesis is a single base64 string in one bridge message, settled by logging
  the `Filesystem.writeFile` payload length at 25 MiB and trying a chunked write at
  100 MiB. Scope of write paths: all media writes, OQ-172 (Resolved, Owner
  decision, 2026-11-08, option (b)). Replace and Trash restore on a device were not
  measured. Trash restore was not traced to a call site and may be a move or
  rename that passes no bytes (triage, medium confidence, unverified); no Android
  import path was found. The write funnel today base64-encodes the whole file into
  one `Filesystem.writeFile` call. The chunked-write experiment (`writeFile` then
  `appendFile` in pieces, via the existing wrapper) is run at 100 MiB on the Pixel
  first, OQ-171.
  Note, 2026-11-08: Trash restore is a rename and does not pass through the
  write funnel; see `specs/features/android-large-media-writes.md`, OQ-7.)
- FR-142: On Android, a write of an attachment or media file that cannot complete
  MUST fail visibly, with a message the writer can read, and MUST leave no
  partial state: no attachment file, no sidecar entry and no resource directory
  from the failed write. [US-46] (Added 2026-11-08. The no-partial-state
  behaviour is observed today after a crash: after relaunch there was no
  attachment file and the sidecar had `attachments: []`; keep it. A refusal
  before the write starts, for a size the device cannot take, is allowed if the
  message says so.)
- FR-143: The cap the product states for Android MUST be one a device run
  verified. The product, its documentation and its user-facing messages MUST NOT
  state a cap or a throughput for Android that no device run measured. The cap is
  set to the largest size a device run verifies, which may be 100 MB, after a
  chunked-write experiment (`writeFile` then `appendFile` in pieces, via the
  existing wrapper) at 100 MiB on the Pixel (OQ-171, Resolved, Owner decision,
  2026-11-08, option (c)). The throughput figure is scoped to measured sizes
  (OQ-174). [US-46] (Added 2026-11-08. The largest working size between 25 MiB and
  50 MiB was not measured. The earlier figure, about 10 MB/s with a 100 MB cap
  accepted, is recorded in FR-111, FR-115 and OQ-149. Resolved, OQ-174; Owner
  decision, 2026-11-08, option (b): the figure holds only for the measured sizes,
  about 9 to 11 MB/s write up to 8 MiB and 25 MiB at about 8.6 MiB/s from the
  2026-11-08 run; the 100 MB cap claim is withdrawn, since 100 MB was a decision,
  not a measurement. FR-143 is unblocked.)
- FR-144: Reading a large attachment or media file back on Android (preview,
  playback, compile, export) MUST NOT crash the app: preview and playback are checked on a device up to the
  Android cap; compile and export at large sizes are not verified and MUST be
  listed as such (OQ-173, Resolved, Owner decision, 2026-11-08, option (c)). [US-46]
  (Added 2026-11-08. Reading was measured
  only at 25 MiB: audio preview ready about 3.0 s after the click, duration and
  playback correct. Reading above 25 MiB was not measured. FR-144 is unblocked.)
- FR-145: The Android change MUST NOT alter behaviour on desktop, hosted web or a
  paired device: the 100 MB cap (`MAX_MEDIA_FILE_BYTES`), the upload and
  attachment routes, and their success and refusal results MUST stay as they are
  today on those platforms, which a test MUST pin. [US-46] (Added 2026-11-08.
  Owner request, POS task_46ea6fe1.)
- FR-146: On Android, opening an image resource MUST display the image, and
  opening an audio resource MUST play the audio, for a file up to the size FR-147
  states. This MUST be verified on a physical Pixel 7 Pro, or an equivalent
  recorded run through the real Capacitor bridge, once for an image resource and
  once for an audio resource, with the build, device and file size recorded in
  the feature's experiments file as a measurement. Only image and audio resources
  are in scope (OQ-178, resolved). The file MUST be supplied by reading it in
  process and handing the viewer a blob URL, through a resource-level variant of
  Feature 103's byte read (OQ-175, resolved). [US-47] (Added 2026-11-08. Owner request, POS task_fed2906c.
  Measured, Pixel 7 Pro: opening an image resource shows "Unable to load image."
  and an audio resource shows "Unable to load audio.", first in the Feature 103
  run (`specs/features/sources-module-seam/experiments.md`, "Wave 2 Android image
  display") and again in the Feature 104 runs, 2026-11-08, for 30 MiB and 100 MiB
  image and audio resources. Read in code, not run on device:
  `frontend/components/WorkArea/Media/MediaView.tsx` (about line 28) builds
  `/api/resource/<id>/file?projectId=...` for `ImageViewer.tsx` and
  `AudioPlayer.tsx`; the native build is a static export with no `/api` routes
  (ADR-021). In the Feature 103 record the WebView answered that URL with the
  app's HTML. Source attachments preview and play correctly on Android through
  Feature 103's byte-read path, which reads the file in process and hands the
  viewer a blob URL (`frontend/src/lib/api/source-attachment-bytes.ts`,
  `frontend/src/lib/models/source-attachment-bytes-core.ts`). Whether the
  resource viewers take that path is resolved: they do, through a resource-level
  variant (OQ-175).)
- FR-147: The size up to which the Android viewers are stated to work MUST be one
  a device run verified, and the product, its documentation and its messages
  MUST NOT state a larger one. Reading back was verified on Android at 30 MiB
  (audio playback and image preview of attachments) and fails above about 35 MiB
  with an allocation error. [US-47] (Added 2026-11-08. The Android media cap is 30
  MB (31,457,280 bytes), temporary (Feature 104). Reading the 30 MiB resource
  viewers back is not yet measured; it is part of FR-146's device run.)
- FR-148: On Android, an image or audio resource larger than 30 MiB (31,457,280
  bytes, equal to `maxMediaFileBytes()` on native) MUST be refused before its
  file is read, with a plain message that it is too large to show on this device
  and its size; no load MUST be attempted. This includes resources created before
  Feature 104, which can be up to 100 MB (OQ-176, resolved). A read failure for a
  resource at or under that size MUST NOT crash the app, MUST NOT leave a blank
  area or an indefinite loading state, and MUST show a message the writer can
  read that says the file cannot be shown. [US-47] (Added 2026-11-08. A resource created before Feature 104 can be
  up to 100 MB on disk, the old cap, so a viewer can meet a file larger than the
  current Android cap. Reading above about 35 MiB failed with an allocation error
  for attachments; whether that failure crashes the app or is caught in the
  resource viewers was not measured.)
- FR-149: The Android change MUST NOT alter behaviour on desktop, hosted web or a
  paired device: the viewers MUST keep loading the file through
  `/api/resource/<id>/file` there, and its success and refusal results MUST stay
  as they are today, which a test MUST pin. [US-47] (Added 2026-11-08. Desktop
  and hosted web use that route today and work.)
- FR-150: On Android, editor-embedded images MUST show, through the same
  in-process read as FR-146, in these paths: rendering an image in a document
  (`GetWriteImage.ts`, `resolveGetWriteImageSrc`), insert by drop
  (`MediaDropExtension.ts`), and the image picker and its thumbnails
  (`ImagePickerSubmenu.tsx`). Each path MUST have its own device check. The blob
  URLs these paths and the viewers create MUST have their lifetime managed: each
  is revoked when it is no longer shown. Compile and export of images on Android
  MUST be listed in the feature's documentation as not verified, and MUST NOT be
  claimed to work on Android unless a device run showed it. [US-47] (Added
  2026-11-08. Scope fixed by OQ-177, resolved. Triage found no Organizer card
  thumbnail that loads the file URL.)
- FR-151: Each project MUST be able to have an Inbox: an ordinary folder
  identified by an id held in the project's config (for example
  `config.inboxFolderId`), not by its name and not by the deprecated `special`
  folder flag, created the first time something is captured into the project. An
  item in the Inbox MUST be an ordinary resource of an existing type (text, image
  or audio); capture MUST NOT add a resource type. The `special` flag MUST NOT be
  given any meaning. [US-48] (Added 2026-11-09. Owner decisions, 2026-11-04,
  note_a0e40319, items 1 and 2: per-project Inbox, identified by a config id,
  created on first capture. Read 2026-11-09, not run: a grep of `electron/src`,
  `android/`, `frontend/src` and `frontend/components` found no capture command,
  global shortcut or Android share-intent handling, and the Android manifest has
  only the launcher intent filter
  (`android/android/app/src/main/AndroidManifest.xml`); `special` is accepted and
  propagated but "assigns no special semantics"
  (`frontend/src/lib/models/types.ts:342`). Constraints already say no folder
  carries application semantics or is protected from rename, delete or move, so
  the id is the only thing that makes a folder the Inbox; what happens when it
  is deleted or trashed is open, OQ-179, FR-162.)
- FR-152: The product MUST provide a Capture box that the writer opens with the
  in-app keyboard shortcut Cmd/Ctrl+Shift+K and from a "Capture..." entry in
  the resource command palette (Cmd/Ctrl+K): the writer types text, presses
  Enter, and is back where they were, with the text saved as a text resource in
  the chosen project's Inbox. The box MUST ask which project, defaulting to the
  one last captured into, and MUST work without that project being open. "Last
  used" MUST be remembered per origin in `localStorage`, like the spelling
  switch, not in `project.json`. If the last-used project is gone, the box MUST
  default to the most recently opened project; with no projects, capture MUST be
  unavailable and MUST say a project is needed. It MUST be available on
  desktop, hosted web and a paired device. On hosted web the Capture box is the
  only capture entry: there is no web share target (OQ-186, resolved). [US-48] (Added
  2026-11-09. Owner decision, 2026-11-04, note_a0e40319, items 1 and 3. Shortcut
  and palette entry: Owner decision, Gate 2, 2026-11-09 (F106-2). Where
  "last used" is remembered, and its behaviour when that project is gone or
  locked, are for the feature spec. A project listing for a project that is
  locked: OQ-180, resolved, FR-160. A writer with no project: OQ-187, resolved.)
- FR-153: A captured item MUST carry the time it was captured, the shared link
  when the capture came with one, in a field the writer can see on the resource,
  and a title taken from the first line of the captured text. A link-only share
  MUST become a text resource whose body is the link, titled from the first line
  (the link), with the link also in the field. The product MUST NOT fetch a page
  title or any other content from the network as a default or required part of
  capture (`docs/standards/security.md` section 8); that could only be a later
  opt-in. [US-48] (Added
  2026-11-09. From the note's "What a captured item carries", a proposal not
  listed among the owner's decided items; written as a requirement because it
  has no open question of its own. A link-only share: OQ-185, resolved, below.)
- FR-154: On Android, the product MUST provide a capture button, and MUST be
  offered by the Android share sheet as a target for text, links and images. A
  shared image MUST become an image resource and shared text a text resource, in
  the Inbox of a project the writer chooses, with the project defaulting as in
  FR-152. The share target MUST accept text, links and images only; nothing else
  is offered by the share sheet. Several items in one share MUST each become
  their own resource, and an image over the media cap MUST be refused
  individually with the FR-148 message without stopping the others. [US-48] (Added 2026-11-09. Owner decision, 2026-11-04, note_a0e40319,
  item 3. Accepted shared types: OQ-184, resolved. Capture on hosted web
  through a browser share target: OQ-186, resolved, none.)
- FR-155: The Android capture button and share target MUST be verified on a
  physical Pixel 7 Pro, or an equivalent recorded run through the real Capacitor
  bridge, once for shared text and once for a shared image, with the build,
  device and file size recorded in the feature's experiments file as a
  measurement, and MUST NOT be claimed to work otherwise. A shared image larger
  than the Android media cap MUST be refused with the plain message FR-148
  requires and MUST NOT crash the app or lose the writer's other captures.
  Capture on Android MUST use the in-process data layer, not an `/api` route
  (ADR-021: the native build is a static export). [US-48] (Added 2026-11-09. The
  Android media cap is 30 MiB, 31,457,280 bytes (FR-141, FR-148); a shared image
  is a write of a media file under FR-142. The manifest declares `launchMode`
  `singleTask`; whether the app receives a share while already running is not
  measured and is part of the device run.)
- FR-156: Words typed into the Capture box (FR-152) and the Android capture
  button MUST be recorded in the writing log as written words, as additions on
  the capture day. Text shared in from another app (FR-154) MUST be logged as an
  import, with the `source` field FR-48 defines, so it stays on its separate
  line and never counts toward the daily goal. The typed-capture log record
  stands, but those words MUST NOT count toward the project total goal or the
  daily goal by default, because Inbox items are excluded from both (FR-159)
  unless the goal filter selects them. A capture MUST NOT write an entry for a
  project other than the one it was captured into, and a failure to write the
  entry MUST be visible, never silent (`docs/standards/failure-visibility.md`).
  [US-48] (Added 2026-11-09. Owner decision, 2026-11-04, note_a0e40319, item 4;
  reconciled with FR-159 by OQ-182, resolved, Gate 1, 2026-11-09. Read
  2026-11-09, not run: `appendWritingLogEntry` is called from the save path
  (`revision-core.ts`) and from the docx, Scrivener and plain-text importers
  only, not from resource creation, so typed capture needs a log call the
  creation path does not make today. Images carry no words.)
- FR-157: The Inbox MUST be left out of compile by default, through the saved
  defaults of FR-81 and FR-82: every resource in the Inbox, including one
  captured after the default was first applied, MUST start unticked in the
  compile dialog, shown as a default that can be overridden (FR-82), and a
  resource filed out of the Inbox (FR-158) MUST then follow the dialog's
  defaults for its new place. Export MUST include the Inbox (only compile
  leaves it out by default), and both the compile and export defaults MUST be
  overridable per run. [US-48]
  (Added 2026-11-09. Owner decision, 2026-11-04, note_a0e40319, item 5, "runway
  25"; export scope resolved from evidence, confirmed by owner at Gate 1,
  2026-11-09, OQ-183. Saved defaults store resource ids only
  (`saved-defaults-core.ts`), so a capture's id is added to `compileDefaults` at
  capture time, as Sources do (`seedSourceCompileExclusion`); whether a
  filed-out item loses its saved exclusion is a feature-spec mechanism, not a
  product question.)
- FR-158: The writer MUST be able to move an item out of the Inbox by the
  existing tree move, and MUST be able to do the same with a "File to..." action
  that picks the destination folder without dragging. The Inbox MUST show a count
  of the items in it in the resource tree. [US-48] (Added 2026-11-09. From the
  note's proposed design; moving resources is an existing tree operation (read,
  not run). The count is a visibility aid, not a notification. Converting an item
  to a Source and combining several items into one are deferred, see Out of
  Scope.)
- FR-159: An Inbox item MUST be found by search and by smart folders, Data view
  queries and the Organizer as any other resource of its type is, with no
  special case in them. The one exception is the goals: Inbox items MUST be
  excluded by default from the project total word-count goal and the daily goal
  (FR-47), as Sources are, unless the goal filter (FR-79) selects them; this
  includes words typed into the Capture box (FR-156), which are still logged.
  Moving an item out of the Inbox (FR-158) ends the exclusion. [US-48] (Added
  2026-11-09. Owner decision, Gate 1, 2026-11-09, OQ-182, option (b). The Sources
  exclusion is a type rule (`writing-log-core.ts:206`); the query builder has an
  exact-match "Folder" intrinsic (`query-intrinsics.ts:72-81`), so a goal filter
  can select the Inbox.)
- FR-160: A capture into a locked or encrypted project MUST fail closed: it MUST
  NOT write the captured content, or any part of it, unencrypted anywhere, and it
  MUST tell the writer plainly that nothing was captured and why, never report
  success. A capture into a locked or encrypted project MUST show the
  existing unlock prompt and hold the captured content in memory only while the
  prompt is open. If unlock is declined, or unlocking is limited on a paired
  device, nothing MUST be written and the writer MUST be told. Accepted
  consequence: the held content is lost if the app is killed while the prompt is
  open. [US-48] (Added 2026-11-09. Owner decision, Gate 1, 2026-11-09, OQ-180,
  option (b). The Android share sheet case is the note's "revisit at spec time"
  item. The existing
  encrypted-project constraint and `docs/standards/failure-visibility.md` apply;
  a locked project raises the locked error today (`locked-access.ts`).)
- FR-161: Capture MUST NOT widen what a client may do. On hosted web, a capture
  MUST write only into a project of the signed-in tenant and the Capture box MUST
  list only that tenant's projects. For a paired device, the capture route MUST
  be classified and checked as every other route is (the shared limit check
  fails closed on a missing classification), and MUST NOT let a paired device do
  what its limits refuse. Capture MUST NOT have a paired-device limit switch of its
  own; it is allowed wherever creating a resource already is. [US-48] (Added
  2026-11-09. Owner decision, Gate 1, 2026-11-09, OQ-181, option (a); option (c)
  is not definable because limits are global, not per project (resolved from
  evidence). Read, not run:
  `frontend/src/lib/sharing/limits-check.ts` decides over the forwarded
  classification and exempts the desktop window; the five existing limits are
  project deletion, unlocking, locking, encryption changes and permanent
  deletion, and none is creating a resource.)
- FR-162: If the id in the project's config does not name a live folder, because
  the Inbox was deleted, trashed or purged, a capture MUST NOT fail silently,
  MUST NOT drop the captured content, and MUST NOT leave an item that is neither
  in a live folder nor reported. Three states MUST be covered. Live: capture goes
  into it. In Trash: capture MUST offer "restore it" or "make a new one".
  Purged, or the id names no folder: a new Inbox MUST be created silently and the
  config id repointed. [US-48] (Added 2026-11-09. Owner decision, Gate 1,
  2026-11-09, OQ-179, options (b) and (a). The note's first "revisit at spec
  time" item. Trash carries a folder with its contents and can
  restore it with the same id; restoring the trashed Inbox is offered before a new one is made, so the two
  do not both exist by default.)

- FR-163: The claim ledger MUST ship as a first-party module with its own module
  id and its own on/off switch in Project Settings > Modules (`config.modules`),
  declared at build time in the module manifest and registered through the
  contribution seam (FR-125 to FR-132), with no runtime loading and no
  third-party plugin. The claims module MUST be off by default: a project with
  no entry for it in `config.modules` has it off. This is a deliberate change to
  the rule that an absent entry means on (`isModuleEnabled`, OQ-13) for this
  module only, so a module needs a per-module default; Sources stays on by
  default. Existing projects therefore do not show the Claims tab until the
  writer switches the module on. Switching the module off keeps the data: claims
  stay annotations and stay visible as ordinary notes in the annotations panel.
  A project type, built-in or writer-made, set in the Project Type Manager, MUST
  be able to declare which modules a new project starts with on or off,
  including switching the claims module on; a project type change does not
  affect an existing project. [US-49] (Added 2026-11-10. Owner decision, Gate 1,
  2026-11-10, OQ-193, option (a), and OQ-201, option (c). Owner direction,
  2026-11-04, note_31c82491: a Module, built after Sources, whose seam is
  built. Read 2026-11-10: the manifest today lists one module, `sources`, with a
  view slot and an empty `indexSteps`
  (`frontend/src/lib/models/modules/manifest.ts`); `isModuleEnabled` treats an
  absent entry as on. Seeding the claim status list from a project type, option
  (b) of OQ-201, is deferred until the list is writer-editable: see Out of
  Scope.)
- FR-164: A writer MUST be able to mark a statement in a text resource as a
  claim, anchored to a passage of that resource by an annotation, so that the
  claim is found at its passage in the editor as an annotation is. A claim is
  an annotation carrying a claim marker, not a new record kind. Its note body
  (1 to 5000 characters) is the claim statement, and the annotation's saved
  quote stays the passage. A claim is always on a passage in a text resource:
  there are no claims on Source attachments, on image or audio resources, or as
  freestanding ledger entries in this cut, and a claim has no link to an entity.
  [US-49] (Added 2026-11-10. Owner decision, Gate 1, 2026-11-10, OQ-188, option
  (a); OQ-199, option (a); OQ-200, option (a). Owner direction, 2026-11-04,
  "claims anchored by annotations". Read 2026-11-10: an annotation's body is
  plain text in the sidecar, its passage is an id-only mark, and it may carry an
  optional `target` `{ sourceId, attachmentId?, excerptId?, locator?,
  sourceName? }` (`docs/features/annotations.md`); the glossary says Excerpt and
  Citation are annotations with a `target`, not new record kinds. Attachment
  claims may come later by the mark-less pattern: see Out of Scope.)
- FR-165: A writer MUST be able to link a claim to a Source, and MAY be able to
  link it to a particular excerpt of that Source or a locator in it, the way
  a Citation points. A claim MUST have at most one Source link, which fits the
  annotation's single `sourceId` in its `target`; a claim backed by two sources
  is two claims. A link carries no stance (supports, disputes, mentions).
  [US-49] (Added 2026-11-10. Owner decision, Gate 1, 2026-11-10, OQ-190, option
  (a). Owner direction, 2026-11-04, "linked to sources". Several Sources per
  claim and a stance are deferred: see Out of Scope.)
- FR-166: Every claim MUST carry a verification status that the writer can read
  and change. The statuses are a fixed list in this cut: Unverified, Verified,
  Disputed and Needs review. Every new claim starts as Unverified. The list is
  not writer-editable and is not seeded by a project type in this cut; it is
  separate from Document status (`config.statuses`). [US-49] (Added 2026-11-10.
  Owner decision, Gate 1, 2026-11-10, OQ-189, option (d). Owner direction,
  2026-11-04, "with a verification status". A writer-editable list, with
  project-type seeding, is a later feature: see Out of Scope.)
- FR-167: A claim with no Source linked MUST be allowed. "Unsourced" MUST be
  derived from the claim having no Source link; it is not a status the writer
  can set. An unsourced claim MUST be shown distinctly from a sourced one in
  every place a claim is listed, and a claim MUST NOT read as verified because
  it has no Source. [US-49] (Added 2026-11-10.
  Owner decision, Gate 1, 2026-11-10, OQ-191, option (c). The "unsourced" state
  is the case a writer most needs to see.)
- FR-168: The writer MUST be able to see every claim in the project in one place:
  a project-scope "Claims" Work Area tab beside Sources, registered as a module
  view slot and absent while the claims module is off. It MUST list, for each
  claim, its statement, its passage and resource, its status, its Source or
  "unsourced", and any detached or removed-Source state (FR-169), and MUST let
  the writer open a claim at its passage. It MUST offer filters by at least
  status and sourced or unsourced. [US-49] (Added 2026-11-10. Owner decision,
  Gate 1, 2026-11-10, OQ-192, option (a). The Sources view, the Entities roster
  and the Graph tab are the existing Work Area precedents.)
- FR-169: A claim whose passage is gone from the open document MUST be shown
  detached, with its saved quote kept and a Re-attach action, as annotations are
  today. A claim whose Source is in Trash or purged MUST be shown with a removed
  Source, with its saved Source name, and the writer MUST be able to relink it
  to another Source. In both cases the status stays as the writer set it and
  the product MUST NOT change it. A claim MUST NOT be silently dropped, hidden
  or counted as verified, and a failure to check the Source MUST read as "could
  not be checked", never as absence. Deleting only the passage text MUST NOT
  delete the claim. A claim is deleted with its passage only when the writer
  explicitly deletes both together; this includes deleting the whole document,
  which sends its annotations, claims among them, to Trash with it. A claim
  MUST NOT be silently deleted with its passage. [US-49] (Added 2026-11-10.
  Owner decision, Gate 1, 2026-11-10, OQ-196, option (a) plus the deletion rule;
  option (c) remains excluded and option (b), a status fallback, was not chosen.
  `docs/standards/failure-visibility.md` and the existing annotation
  behaviour.)
- FR-170: Claims MUST survive the operations annotations survive today (copy,
  duplicate, paste, cut-paste, revision restore, Trash and restore of a
  resource, encrypting and unlocking a project) without losing the claim's
  marker, Source link, status or status date, and a case where a claim cannot be
  carried MUST be reported, not dropped. A test MUST pin each. [US-49] (Added
  2026-11-10. Read 2026-11-10: `docs/features/annotations.md` records that
  `target` survives these operations; a claim must not be the weaker record.)
- FR-171: A claim's statement MUST be searchable like an annotation body, a hit
  reading "Note: ". Status and Source as query or smart-folder fields are not
  part of this cut. [US-49] (Added 2026-11-10. Owner decision, Gate 1,
  2026-11-10, OQ-195, option (a). An annotation body is searchable today.
  Status and Source as query fields are deferred: see Out of Scope.)
- FR-172: Nothing about claims (a mark, a footnote, a list, a status) MUST
  appear in compile or export output, as for annotations; compile and export
  output MUST be unchanged by the presence of claims. [US-49] (Added 2026-11-10.
  Owner decision, Gate 1, 2026-11-10, OQ-194, option (a). Annotations are never
  compiled or exported. A compile report of claims is deferred: see Out of
  Scope.)
- FR-173: The claim ledger MUST work on each runtime the product covers: the
  desktop app, hosted web, a paired device and Android, with parity. On hosted
  web a claim MUST be written only into a project of the signed-in tenant. For a
  paired device every claim route MUST be classified and checked as any other
  route is, and a claim write into a locked or encrypted project MUST fail
  closed with the existing locked behaviour and never write claim content
  unencrypted. No new paired-device limit switch is added; deleting a claim is
  already under `permanentDeletion`. Android and paired-device support MUST NOT
  be claimed until a recorded device run showed it. [US-49] (Added 2026-11-10.
  Owner decision, Gate 1, 2026-11-10, OQ-197, option (a). The pattern is FR-160,
  FR-161 and FR-150; precedent for no new switch is OQ-161 and OQ-181.)
- FR-174: Each claim MUST record the date its status last changed, so that the
  writer can see when a claim was last verified. No history of earlier statuses
  is kept. [US-49] (Added 2026-11-10. Owner decision, Gate 1, 2026-11-10, OQ-198,
  option (b).)
- FR-175: This feature MUST NOT include citation formatting, a bibliography or
  a compile option that renders citations (runway 11), folklore variants,
  motif or tale-type tagging, or spread over place and time (runway 14 to 16),
  a web clipper or PDF excerpt import (runway 13), or collaboration or
  assignment of a claim to another person. [US-49] (Added 2026-11-10. Owner
  batching, 2026-11-04, note_31c82491: run F pairs the claim ledger with
  folklore variants; run G holds citations at compile. Folklore variants and
  motifs are now specified separately: FR-190 to FR-209, US-51.)

- FR-176: The grid MUST be a layout of the Organizer, not a new work-area view:
  the work area keeps the views FR-13 lists, and the Organizer gains a Rows
  picker and a Columns picker. Rows MUST offer "none" or a field. Columns MUST
  offer "order" or a field. Cells MUST hold the same cards the Organizer shows
  today, with the same per-project card body setting, the same filters
  (FR-26) and the existing card behaviour of opening a document and opening a
  subfolder by its card. Today's Organizer is the arrangement rows = none,
  columns = order, scoped to the selected folder's direct children, and it MUST
  remain the default arrangement: an existing project keeps today's Organizer
  behaviour, with the pickers added. Whether the default is drawn by shared or
  separate code is an implementation choice. [US-50] (Added 2026-11-11. Owner
  decision, 2026-11-04, note_57b557f0 "Decided" items 1 and 3; OQ-207 resolved
  2026-11-11. Read 2026-11-11, not run: `OrganizerView.tsx` renders a wrapping
  set of cards for the direct children of the browsed folder.)
- FR-177: The grid MUST be able to take its cards from the selected folder and
  all its descendants, flattened in tree order, and MUST be able to take them
  from a smart folder as an alternative source. The default source MUST remain
  the selected folder's direct children, as today. The flattened descendant
  scope MUST show documents only, with no folder cards. A smart-folder source
  MUST follow the same drag rules as a folder source (FR-181, FR-182); when a
  field drag makes a card stop matching the smart folder, the card MUST leave
  the grid and a toast MUST say it left the smart folder. If the source folder
  or smart folder of an arrangement is deleted, the arrangement MUST be shown
  as unavailable (FR-183). [US-50] (Added 2026-11-11. Owner decision,
  2026-11-04, note_57b557f0 "Decided" item 2: a manuscript's scenes usually sit
  inside chapter folders. OQ-210, OQ-215 and OQ-216 resolved 2026-11-11.)
- FR-178: A writer MUST be able to choose a field as the row axis and a field as
  the column axis, and the axis MUST be able to be a select field, a multiselect
  field, the document status, the resource subtype, a resource-reference field,
  or a folder field. Text, number and date fields MUST NOT be offered as axes
  (Out of Scope (Deferred)). A folder field is usable as an axis on folder cards
  because folder metadata has shipped (FR-14 of Feature 102), and only in the
  direct-children scope, since the flattened descendant scope shows documents
  only (FR-177). A document outside a field's subtype scope MUST keep its stored
  value for that field, as in OQ-66. A stored value that is not in the field's
  list MUST be shown marked, never rewritten, and grouped in one "Other values"
  row or column. A field that has no values to group by MUST NOT make the grid
  fail. [US-50] (Added 2026-11-11. Owner decision, 2026-11-04, "Columns can be
  order or a field at launch"; the field-type list is the note's proposal,
  "select, multiselect, status, subtype, and reference fields", and the
  folder-field line, "once folder metadata ships". OQ-204, OQ-215 and OQ-217
  resolved 2026-11-11. Precedent: OQ-66, FR-80.)
- FR-179: The grid MUST show each card in the row and column cell that its field
  values name. A card with no value for an axis field MUST appear in a "None"
  row or column that is always shown, even when empty. A card with several
  values (a multiselect field) MUST appear in every matching cell, with duplicate
  appearances marked as the same document, and its order within a cell MUST
  follow tree order; no new stored order is kept. [US-50] (Added 2026-11-11.
  The note proposes a card in every matching row and a "None" row or column;
  OQ-205 and OQ-206 resolved 2026-11-11.)
- FR-180: Filters MUST apply to the grid's cards as they do today (status, word
  count, resource-reference fields, AND-combined, client-side), and a card the
  filters hide MUST NOT be shown in any cell. Filter values MUST still reset on
  folder navigation, as today, and a saved arrangement MUST NOT hold filters.
  [US-50] (Added 2026-11-11. Owner decision, 2026-11-04: cells hold "the same
  cards, card setting and filters". OQ-203 resolved 2026-11-11.)
- FR-181: A writer MUST be able to drag a card to a cell in another row or
  column, and doing so MUST set the value of that axis' field on the document,
  written through the same path the metadata sidebar uses for that field, so
  the same validation and the same refusals apply. A drag across both axes sets
  both fields. A drag MUST change only those field values: not the document's
  text, its place in the tree or its other fields. For a multiselect field, the
  drag MUST move only the value of the row or column the card was dragged from,
  and leave its other values. A drag onto the "None" row or column MUST clear
  that field's value. A drag onto a cell whose field is out of the document's
  subtype scope MUST be refused, with the reason shown. A failed write MUST be
  shown as failed and the card MUST NOT be shown in the new cell as if it had
  succeeded. A drag MUST record nothing beyond what the sidebar's field write
  records: no writing-log entry and no revision of its own. [US-50] (Added
  2026-11-11. Owner decision, 2026-11-04, "Decided" item 4. OQ-205, OQ-209 and
  OQ-217 resolved 2026-11-11. `docs/standards/failure-visibility.md`: a failure
  must not render as absence.)
- FR-182: Dragging along the "order" axis MUST reorder a card only among cards in
  the same folder, using the tree's existing reorder. A drag along "order" that
  would put a card into a different folder MUST NOT move it: moving a document
  between folders stays a tree operation, and the refusal MUST say so. Reorder
  along "order" MUST be refused when the cards in the grid span several folders
  (a flattened or smart-folder source), with the reason shown. Drag reorder MUST
  stay off while a filter is active, as Feature 66 has it today. Dragging into a
  derived axis MUST NOT be possible; the grid offers no derived axis at launch
  (FR-189), and this rule is recorded for when one does. [US-50] (Added
  2026-11-11. Owner decision, 2026-11-04, "Decided" item 4. OQ-203 and OQ-210
  resolved 2026-11-11. Read 2026-11-11, not run: `useOrganizerCardReorder.ts`
  is scoped to one parent folder and reorders the full unfiltered sibling
  order; the drag handle is disabled while a filter is active.)
- FR-183: A writer MUST be able to save the current arrangement (source, rows and
  columns, and no filters) under a name, apply a saved arrangement, rename it,
  and delete it. Saved arrangements MUST belong to the project, be shared by
  every device that opens it, and be stored in the `project.json` config. An
  arrangement whose source (folder or smart folder) or axis field no longer
  exists MUST be shown as unavailable and MUST NOT be silently rewritten or
  auto-deleted. The last-used arrangement MUST be remembered per device, not in
  `project.json`; when the remembered arrangement is missing, the grid MUST fall
  back to the default arrangement (FR-176). [US-50] (Added 2026-11-11. Owner
  decision, 2026-11-04, "Decided" item 5: "named, per project". OQ-203,
  OQ-207, OQ-211, OQ-212 and OQ-216 resolved 2026-11-11.)
- FR-184: A project type MUST be able to supply saved arrangements, through an
  optional arrangements list alongside `modules`, and a module MUST be able to
  supply saved arrangements through a hook on the contribution seam
  (FR-125 to FR-132), so that a new project of that type or with that module on
  starts with them listed. A supplied arrangement MUST be copied into the
  project at creation and then belong to the project, editable and deletable by
  the writer; a later change to the type or module MUST NOT reach an existing
  project. [US-50] (Added 2026-11-11. Owner decision, 2026-11-04, "Decided"
  item 5: "seedable by project types and modules". OQ-211 resolved 2026-11-11.
  Precedent: FR-163, where a project type declares starting modules and does
  not affect an existing project.)
- FR-185: The grid MUST be available wherever the Organizer is: on desktop, on
  hosted web, on a paired device and on Android. A drag that sets a field MUST
  be refused wherever the metadata sidebar's write for that field would be
  refused, with the reason shown, and MUST NOT be a new paired-device limit
  (the five existing limits do not include editing a field). A project that is
  locked is not open, so the grid is not shown. A claim for Android or a paired
  device MUST NOT be made until a recorded run on it shows it. [US-50] (Added
  2026-11-11. The runtimes are those the spec covers. The last sentence follows
  the pattern of FR-160. OQ-208 resolved 2026-11-11.)
- FR-186: On a narrow (phone) screen, the grid MUST be shown as grouped lists,
  one group per row value, with the columns shown as sub-groups or as a label
  on each card (the choice is left to the feature spec), and MUST NOT hide a
  card or make the Organizer unusable. [US-50] (Added 2026-11-11.
  note_57b557f0, "Revisit at spec time": "likely fall back to grouped lists".
  note_edd2e4d3: the app is already crowded on phones. OQ-202 resolved
  2026-11-11.)
- FR-187: The grid MUST be operable by keyboard alone: a keyboard user MUST be
  able to move between cells, open a card, and move a card to another cell
  without a pointer, and the grid MUST be exposed to assistive technology with
  row and column structure. It MUST meet the working target of WCAG 2.1 AA
  (`docs/standards/accessibility.md`). The form MUST be ARIA grid semantics,
  arrow-key movement between cells, and the existing `@dnd-kit` keyboard drag;
  a "Move to..." menu is not part of this feature (Out of Scope (Deferred)).
  [US-50] (Added 2026-11-11. note_57b557f0: "ARIA grid semantics with keyboard
  movement between cells". Keyboard drag in the Organizer exists today through
  `@dnd-kit`. OQ-214 resolved 2026-11-11.)
- FR-188: The grid MUST show at most a fixed number of cards, and MUST NOT
  silently omit a card past it: the cards not shown MUST be reported with a
  visible "N not shown" message. The figure MUST be set from a recorded run on
  a large project in the feature's experiments, and MUST NOT be stated before
  that run. [US-50] (Added 2026-11-11. A flattened scope can hold a whole
  manuscript; no figure exists. OQ-213 resolved 2026-11-11.
  `docs/standards/failure-visibility.md`.)
- FR-189: This feature MUST NOT include derived, read-only rows from entity
  mentions; creating a document from an empty cell with the row's and column's
  values preset; a date or in-world-order axis, a Timeline comparison mode or a
  richer date model (build-order items 8 and 9); text, number or date axes;
  per-cell stored order; a "Move to..." menu; structure packs or a beats
  overlay (runway 7); or changes to cross-folder moves, which stay in the
  tree. [US-50] (Added 2026-11-11. Owner, 2026-11-04, note_57b557f0 "Later":
  entity-mention rows and empty-cell create; build order in note_31c82491.
  Gate 1, 2026-11-11 added the text, number and date axes, per-cell stored
  order and "Move to..." menu deferrals.)

- FR-190: The folklore variants and motifs feature MUST ship as a first-party
  module with its own module id and its own on/off switch in Project Settings >
  Modules (`config.modules`), declared at build time in the module manifest and
  registered through the contribution seam (FR-125 to FR-132), with no runtime
  loading and no third-party plugin. The module MUST be off for a project with no
  `config.modules` entry for it (`defaultEnabled: false`, as for claims, FR-163),
  and on only after the writer switches it on in Project Settings > Modules or a
  project type's `modules` record declares it at creation (FR-205). It MUST NOT
  depend on the Sources module: a variant is a Source, but the module works with
  the Sources module off. Switching it off MUST keep all data: the narrative
  folders, the variants, their field values and the lists stay as they are and
  remain visible as ordinary folders, Sources and fields; only the module's own
  views, controls and index step are hidden or stopped. The module itself MUST
  seed no subtype, field or list: those come from a project type (FR-205) or
  from the writer, and are the writer's afterwards, editable and deletable
  (FR-134). [US-51] (Added 2026-11-12. Owner direction, 2026-11-04,
  note_31c82491, runway 14 and 15 are Modules. Read 2026-11-12: the manifest
  has a per-module default for claims (FR-163) and an absent entry means on for
  every other module. OQ-225 and OQ-224, Gate 1, 2026-11-12: off by default, no
  Sources dependency, nothing seeded by the module.)
- FR-191: A narrative MUST be a folder whose subtype is Narrative, and a variant
  MUST always be a Source: a text resource is not a variant. This feature MUST
  NOT add a resource type or a new record kind: a narrative uses the folder
  subtype and fields of Feature 102 and a variant uses the Source of Features 102
  and 103, with the sidecar fields they already carry. A narrative's variants
  MUST be the Sources in the folder and its subfolders, flattened in tree order
  (the scope of FR-177); a nested folder whose subtype is also Narrative MUST be
  its own narrative and MUST end the parent's scope. A variant MUST belong to one
  narrative: a writer who wants a telling in two narratives copies the Source;
  moving a variant out of the folder leaves the narrative; moving it to Trash
  removes it from the narrative and restoring it returns it. The comparison MUST
  NOT cross narratives in this version; a writer finds variants across narratives
  through smart folders or the grid (FR-202, FR-203) and cross-narrative
  comparison is later. A document MUST NOT inherit its narrative's fields
  (FR-99). [US-51] (Added 2026-11-12. Owner decision, 2026-11-12, ideation: "a
  tale is a folder whose subtype is Tale; its variants are the Sources inside
  it". The ideation answer said "Tale"; the owner renamed the subtype to
  "Narrative" at Gate 1, 2026-11-12, because "Tale" would make a writer comparing
  oral versions of a historical event think this is not the place. "Variant" is
  approved as the Source subtype name. The names are approved under FR-98.
  OQ-218, OQ-222 and OQ-237, Gate 1, 2026-11-12. How the module matches the two
  subtype labels is stated in the feature spec.)
- FR-192: Each variant MUST be able to carry the teller, the date and the place
  of its telling as fields of the variant, as text fields, offered on a variant
  and not on other documents: each is a custom field limited to the Variant
  subtype (`appliesTo`), so a variant gives up the writer's own Source subtype.
  The Narrative and Variant subtypes and these three fields MUST be seeded by a
  project type (FR-205), not by the module; a writer MUST be able to add them by
  hand in a project not made from that type. The date is a text field and MUST be
  able to hold a value the writer knows only roughly ("the 1930s", "c. 1850");
  a typed date may come later (runway 16). The writer MUST be able to rename or
  delete a seeded field as any custom field. [US-51] (Added 2026-11-12. The
  concept's core concept: "each with the teller, date and place it was
  recorded". Custom fields scoped to a Source subtype through `appliesTo` exist
  today (FR-103, FR-134). OQ-224 and OQ-227, Owner decision, Gate 1,
  2026-11-12.)
- FR-193: A writer MUST be able to see the variants of a narrative together, each
  with its teller, date, place, motifs and tale types, and to open a variant in
  the editor from that list. The list MUST be in the same project-scope Work Area
  tab as the comparison (FR-194), registered as a module view slot, with the
  narrative picked inside the tab. A variant whose fields cannot be read MUST be
  listed as unreadable, not as a variant with empty fields. [US-51] (Added
  2026-11-12. Concept key capability 1. `docs/standards/failure-visibility.md`.
  OQ-228, Gate 1, 2026-11-12.)
- FR-194: A writer MUST be able to open two or more variants of one narrative
  next to each other in the Work Area tab of FR-193, each showing its teller,
  date, place, motifs and tale types above its text, and to read across them.
  The comparison MUST be a reading view: editing a variant happens in the editor,
  and the comparison MUST NOT change any variant. Each column MUST scroll on its
  own. The most variants shown at once MUST be set from a recorded experiment on
  long texts and is not stated here. Which variants the tab remembers when the
  writer leaves and returns is left to the feature spec (lean: per device, like
  the last-used arrangement). [US-51][US-52] (Added 2026-11-12. Owner decision,
  2026-11-12, ideation: "side-by-side comparison first". Concept: two to four
  columns is a guess, not a measurement; the figure MUST NOT be stated until a
  recorded run on a long text shows it is usable. OQ-219 and OQ-228, Owner
  decision, Gate 1, 2026-11-12.)
- FR-195: The comparison MUST show each variant's current text and MUST NOT show
  a variant whose text could not be read as if it had no text: that variant MUST
  be shown as unreadable with the reason, and the other variants MUST still be
  shown. A variant whose telling is only an audio attachment MUST be shown with
  its fields, a plain "no text" line and the audio player, and MUST NOT be left
  out of the comparison silently. Opening or closing a comparison MUST NOT write
  a revision, a writing-log entry or any other stored record. [US-51][US-52]
  (Added 2026-11-12. Concept open question 6.
  `docs/standards/failure-visibility.md`: a failure must not render as absence.
  OQ-223, Gate 1, 2026-11-12. Playing audio on Android has the size limits
  recorded in Feature 104.)
- FR-196: A writer MUST be able to keep a list of motifs and a list of tale types
  for each project, each entry a code and a name (for example "ATU 510A" and
  "Cinderella", or a private "W-12" and "vanishing hitchhiker"), and to add,
  rename, reorder and remove entries. Each list MUST be a multiselect field of
  the project's metadata schema whose options are strings holding the code and the
  name with a fixed separator, the separator chosen in the feature spec; a rename
  or removal MUST go through the existing field-option migration. No cap on
  entries or length is stated until it is measured. The lists MUST be the
  writer's own: the product MUST NOT bundle or preload any published index (ATU,
  Thompson or other). A tale type or motif is not carried by a narrative folder
  (FR-197). [US-51] (Added 2026-11-12. Owner decision, 2026-11-12, ideation: "the
  writer's own code and name lists, no bundled index in the first version".
  Reason recorded: the ATU index (Uther, 2004) is under copyright and the
  copyright status of Thompson's Motif-Index has not been checked. OQ-221 and the
  storage part of OQ-226, resolved from evidence, confirmed by owner at Gate 1,
  2026-11-12; the code-and-name option string and the missing cap, Owner
  decision, Gate 1, 2026-11-12. Not checked: what the existing options migration
  does to a variant already tagged; the feature spec reads it first.)
- FR-197: A writer MUST be able to tag a variant with motifs and tale types from
  those lists. A tag MUST attach to the whole variant, not to a passage. A variant
  MUST be able to carry more than one motif and more than one tale type, both as
  the same multiselect type. Only a variant MUST carry tags: a narrative folder
  carries none, and a narrative's tale types are read from its variants. The tags
  MUST be shown on the variant and in the comparison (FR-194). A stored tag that
  is not in the current list MUST stay visible on the variant, marked as not in
  the list, and MUST NOT be rewritten (as for a status, FR-80). [US-51] (Added
  2026-11-12. Owner decision, 2026-11-12, ideation: "motifs and tale types
  attach to the whole variant". Passage-level marks are FR-208. OQ-220, Owner
  decision, and OQ-236, resolved from evidence, confirmed by owner, Gate 1,
  2026-11-12.)
- FR-198: A writer MUST be able to use the comparison (FR-194) on the Sources of a
  narrative folder with no motifs or tale types set, so that a writer comparing
  accounts of one event is not required to use motif or tale-type lists, and the
  teller, date and place fields MUST be editable so the writer can rename them
  for witnesses and reports. True crime and nonfiction MUST use this same module:
  no separate module and no alternate wording; the folklore words (narrative,
  variant, motif) stay in the interface. [US-52] (Added 2026-11-12. Secondary
  audience of the concept. OQ-235, resolved from evidence, confirmed by owner at
  Gate 1, 2026-11-12. Writers who gather a body of evidence also use the claim
  ledger, which stays separate.)
- FR-199: Every control and view this feature adds MUST work on each runtime the
  product covers: the desktop app, hosted web, a paired device and Android, with
  parity, except the phone layout of the comparison (FR-206), which is a later
  requirement. On hosted web a write MUST go only into a project of the
  signed-in tenant. For a paired device every route this feature adds MUST be
  classified and checked as any other route is, and a write into a locked or
  encrypted project MUST fail closed with the existing locked behaviour and
  never write list or tag content unencrypted. No new paired-device limit switch
  is added. Android and paired-device support MUST NOT be claimed until a
  recorded device run showed it. [US-51][US-52] (Added 2026-11-12. The pattern
  is FR-173, FR-160 and FR-185. Not run.)
- FR-200: The comparison and the list and tag controls MUST be operable by
  keyboard alone and exposed to assistive technology with a heading and a name
  for each variant, and MUST meet the working target of WCAG 2.1 AA
  (`docs/standards/accessibility.md`). A difference between variants MUST NOT be
  conveyed by colour alone. [US-51][US-52] (Added 2026-11-12. Side-by-side
  reading of several long texts is a layout problem the concept names as a risk.)
- FR-201: This feature MUST NOT include a text diff (comparison shows tellings next
  to each other and does not align them or highlight word changes), a bundled or
  preloaded published index (ATU, Thompson or other), a new resource type or
  record kind, comparison of the writer's own drafts (Alternates, runway 3),
  variants on a map or timeline (spread over place and time, runway 16), or a
  shared or public folklore database. [US-51][US-52] (Added 2026-11-12. Concept
  "What This Is Not". Owner decisions, 2026-11-12, ideation, on the index and
  on the narrative and variant shape. The pattern is FR-175.)
- FR-209: The module MUST NOT index or compile variants differently from other
  Sources in the first version: a new Source starts out of compile and out of the
  project and daily goals (FR-109), and this feature MUST NOT change that. Neither
  a narrative nor a comparison MUST be compiled or exported in the first version,
  and no output of the comparison is added. [US-51] (Added 2026-11-12. OQ-230,
  resolved from evidence, confirmed by owner at Gate 1, 2026-11-12. The module's
  own index step for its tag fields is FR-204 and is not a compile.)

- FR-210: The citations-at-compile feature MUST ship as a first-party module with
  its own module id and its own on/off switch in Project Settings > Modules
  (`config.modules`), declared at build time in the module manifest and
  registered through the contribution seam (FR-125 to FR-132), with no runtime
  loading and no third-party plugin. It MUST be off for a project with no
  `config.modules` entry for it (`defaultEnabled: false`, as for claims, FR-163),
  and on only after the writer switches it on or a project type's `modules`
  record declares it at creation. Switching it off MUST keep all data: the
  stored citation field values and the citations themselves stay as they are.
  An off module MUST hide only the compile "citations" switch and the
  citation-field editor; it MUST delete nothing, and the stored fields and
  citations stay. The module owns no index, so there is none to stop. It MUST
  NOT depend on the Sources module being on (as FR-190): compile reads the
  stored annotation targets and the Source sidecars directly, and the
  citation-field editor MUST sit outside the Sources switch (to be confirmed in
  the feature spec). [US-53] (Added 2026-11-14. Concept "Core Concept" and
  Open Questions. OQ-245 and OQ-248, resolved from evidence, confirmed by owner
  at Gate 1, 2026-11-14. Milestone: MVP.)
- FR-211: A Source MUST carry a fixed set of citation fields that the module
  defines, not writer-defined: at least reference type, authors, title,
  container (such as a book or journal), publisher, date, place, URL and accessed
  date. The writer MUST be able to enter and edit them on the Source, as on its
  other metadata. The MVP reference types MUST be book, article (journal), web
  page and interview; archival item and recording ship in v1. Each type has
  fixed fields, mapped to a CSL-JSON item type. [US-53] (Added 2026-11-14.
  Owner answer, 2026-11-14: fixed module-defined fields. OQ-238, Owner decision,
  Gate 1, 2026-11-14. Milestone: MVP for four types, v1 for the other two.)
- FR-212: Citation field values MUST be kept apart from the writer's own custom
  fields: they MUST NOT appear in, be editable through, or clash by name with
  the project's metadata schema, and a custom field the writer already made MUST
  be unaffected. Where they are stored is a feature-spec question. [US-53]
  (Added 2026-11-14. Concept "Caveats & Pitfalls", Overlap, and Technical
  Considerations. Milestone: MVP.)
- FR-213: The module MUST NOT change how a citation is made or stored: a
  citation stays an annotation whose `target` names a Source and optionally an
  excerpt, an attachment and a locator (FR-120). Citations made before the module
  existed MUST keep working and MUST be renderable once their Source's fields are
  filled in. [US-53] (Added 2026-11-14. Concept "What This Is Not" and
  Assumption caveat. Milestone: MVP.)
- FR-214: The compile dialog MUST offer a switch to render citations, shown only
  while the module is on. With the switch off, or the module off, compile MUST
  produce output byte-identical to compile without this feature, in every format
  and on every platform, as FR-89 and FR-124 require for annotations and
  citations. [US-53] (Added 2026-11-14. Concept "Core Concept" and Execution
  caveat. The byte-identical check follows the FR-89 test. Milestone: MVP.)
- FR-215: With the switch on, the writer MUST be able to choose one citation
  style from a small bundled set for the run, rendered by a Citation Style
  Language engine. The MVP set MUST contain at least one style; the v1 set MUST
  contain the full bundled set, for example Chicago notes and bibliography,
  Chicago author-date, APA and MLA. The bundled set is exactly these four
  styles, in the en-US locale only; non-English locales and styles are out of
  scope. [US-53] (Added 2026-11-14. Owner answer, 2026-11-14: a small bundled
  set. OQ-250, Owner decision, Gate 1, 2026-11-14. Milestone: MVP for one style,
  v1 for the four.)
- FR-216: With citations on, each citation in a compiled resource MUST be
  rendered as a footnote or an in-text reference, as the chosen style says, in
  PDF and DOCX output. A citation in a resource left out of compile MUST NOT be
  rendered. In a multi-resource compile, PDF and DOCX footnote placement follows
  the style and the renderer (per page); to be confirmed in the feature spec
  (OQ-249). [US-53] (Added 2026-11-14. Concept "Core Concept" and MVP.
  Milestone: MVP.)
- FR-217: With citations on, the compiled manuscript MUST end with a bibliography
  of the Sources cited in the compiled resources, formatted in the chosen style.
  A Source's own exclusion from compile (FR-109) MUST NOT stop it being cited
  or listed. [US-53] (Added 2026-11-14. OQ-243, resolved from evidence,
  confirmed by owner at Gate 1, 2026-11-14. Milestone: MVP, cited Sources
  only.)
- FR-218: Before a compile with citations on runs, the writer MUST be told which
  citations cannot be rendered in full: a citation whose Source is removed, and a
  citation whose Source lacks a detail the chosen style requires, naming the
  citation, the Source and the missing detail. The warning MUST list the gaps
  grouped by Source, each Source once, with a summary count ("N citations, M
  Sources incomplete"), and offer proceed or cancel. A guided pass over the
  Sources is a v1 candidate, not required. The writer MUST be able to see,
  while entering a Source's fields, which details the chosen style still needs.
  [US-53][US-54] (Added 2026-11-14. Concept MVP: a silent gap in a submitted
  manuscript is the failure that matters. OQ-247, Owner decision, Gate 1,
  2026-11-14. Milestone: MVP.)
- FR-219: Compile MUST warn before the run (FR-218), and if the writer proceeds
  it MUST render what an incomplete citation has with a visible marker, for
  example "[citation incomplete: <Source name>]", the same in every format. It
  MUST NOT skip the citation silently and MUST NOT refuse the compile.
  [US-53][US-54] (Added 2026-11-14. OQ-240, Owner decision, Gate 1, 2026-11-14.
  Milestone: MVP.)
- FR-220: A citation's locator MUST be rendered in the chosen style's locator
  terms. Page, paragraph and line MUST map to the CSL locator terms, the style
  and locale supplying "p.", "para." and "l."; a timestamp MUST be rendered as
  literal text (for example "at 12:30"), since CSL has no timestamp locator.
  The citation's own locator MUST win; if it has none, an excerpt citation MUST
  fall back to the excerpt's locator. [US-53] (Added 2026-11-14. OQ-241 and
  OQ-242, Owner decision, Gate 1, 2026-11-14. Milestone: MVP.)
- FR-221: In a note style, a later note to a Source already cited MUST follow the
  style's own rule for repeated citations (short form, "ibid." or other); GetWrite
  MUST add nothing of its own, and a test checks the engine's behaviour.
  [US-53] (Added 2026-11-14. OQ-244, Owner decision, Gate 1, 2026-11-14.
  Milestone: v1.)
- FR-222: The writer MUST be able to choose a bibliography of cited Sources only
  or of every Source in the project. The default MUST be cited Sources only;
  every Source is opt-in. [US-53] (Added 2026-11-14. Concept v1, bibliography
  options. OQ-243, Owner decision, Gate 1, 2026-11-14. Milestone: v1.)
- FR-223: The writer MUST be able to keep a preferred style per project, saved as
  a compile default (FR-81, FR-82), so compile starts from it and the dialog shows
  it is a default that can be overridden for one run without changing it. The
  style is both a per-project saved default and a per-run override. It MUST be
  stored as its own optional `config` key, with a locked setter that touches only
  that key, and MUST NOT be stored inside `config.compileDefaults`
  (`setSavedDefaults` rewrites that whole key). The default is per project only,
  the same on every device, with no per-device memory. [US-54] (Added
  2026-11-14. Concept v1. OQ-239, Owner decision with evidence, Gate 1,
  2026-11-14. Milestone: v1.)
- FR-224: Compile with citations on MUST also work in Markdown and plain-text
  output. Markdown MUST use `[^n]` footnotes with the definitions at the end of
  the manuscript; plain text MUST use `[n]` markers and a numbered "Notes" list
  at the end. A style that uses in-text references MUST put the citation inline.
  There MUST be one final "Bibliography" section. [US-53] (Added 2026-11-14.
  Concept v1. OQ-249, Owner decision, Gate 1, 2026-11-14. Milestone: v1.)
- FR-225: Compile with citations on MUST work on desktop, hosted web and Android,
  including the in-app PDF render path of Feature 101, and the citation engine
  MUST run in all three without a network. The engine MUST be pure JavaScript,
  or otherwise run without Node-only APIs, in the Next.js server, the Electron
  bundle and the Android static export. One format working MUST NOT be taken as
  evidence that another works. [US-53] (Added 2026-11-14. Concept Execution
  caveat and Technical Considerations. Milestone: PDF and DOCX on desktop and web
  MVP; Android and every other format v1.)
- FR-226: The bundled styles, their locales and the rendering engine MUST be used
  within their licences, with the required attribution shown to the writer where
  a licence asks for it. Which engine, and its licence terms, is
  [BLOCKED: OQ-246]: a feasibility check decides the engine, and the
  compatibility of its licence and of the CC BY-SA styles and locales, before
  the feature spec names one. [US-53] (Added 2026-11-14. Concept Licensing caveat.
  Milestone: MVP.)
- FR-227: How a citation made before the Source had any citation fields is handled
  at the first compile of an existing project MUST be visible to the writer
  through FR-218, never rendered as empty text. A project with many such
  citations MUST see the grouped-by-Source summary of FR-218. [US-54] (Added
  2026-11-14. Concept Assumption caveat. OQ-247, Owner decision, Gate 1,
  2026-11-14. Milestone: MVP.)
- FR-228: The module MUST NOT index or compile Sources or citations differently
  from today when citations are off, and MUST NOT change a Source's default
  exclusion from compile (FR-109). [US-53] (Added 2026-11-14. OQ-245, Gate 1,
  2026-11-14. Milestone: MVP.)
- FR-229: This feature MUST NOT include a reference manager (a library shared
  across projects, or sync with Zotero or similar), a podcast or script compile
  format, checking that a citation or quote is correct, citation styles beyond
  the bundled set, importing a `.csl` file, importing BibTeX, CSL-JSON or DOI
  references, or citations in the Compile Entity Resources dialog or in export.
  [US-53][US-54] (Added 2026-11-14. Concept "What This Is Not" and v2. The
  pattern is FR-175 and FR-201. Milestone: MVP and v1.)
- FR-230: This feature supersedes FR-124 and the citation part of FR-175 only for
  a compile run in which the writer has switched citations on in a project whose
  module is on; for every other run FR-124, FR-89 and FR-175's scope stand as
  written. [US-53] (Added 2026-11-14. FR-124 and FR-175 were scoped to Run C and
  Feature 106, not to this feature. Milestone: MVP.)
- FR-231: The compile dialog's citation controls MUST be keyboard operable and
  have accessible names, to the project's WCAG 2.1 AA target. [US-53] (Added
  2026-11-14. `docs/standards/accessibility.md`. Milestone: MVP.)

- FR-232: A writer MUST be able to split an open text document at the cursor into two documents: the text before the cursor stays in the original and the text after it becomes a new document placed directly after the original, in the same folder, in tree order. Which documents can be split is stated in FR-261. [US-55] (Added 2026-11-16. Concept `specs/features/split-at-cursor/split-at-cursor.pitch.md`, Core Concept and MVP. Milestone: MVP.)
- FR-233: A split with the cursor at the very start or the very end of the document, where one half would be empty, MUST be refused with a message and MUST change nothing. [US-55] (Added 2026-11-16. Derived: a split that makes an empty document is not a split. Milestone: MVP.)
- FR-234: The split action MUST be reachable from the editor's context menu, the command palette and a keyboard shortcut, and not from the tree's context menu, because the tree has no cursor. The merge action's entry points are left for Feature 121. [US-55][US-56] (Added 2026-11-16. Concept Adoption caveat: writers used to copy and paste will not find the actions otherwise. Which shortcut is a feature-spec question. Amended 2026-11-16: Owner decision, Gate 3, 2026-11-16. Milestone: MVP.)
- FR-235: The new document made by a split MUST record its lineage: the source document, the source revision, the operation and the date. No revision of the original MUST be copied; the new document MUST start with its own single initial revision as any new text document does. The revision the record names is the pre-operation snapshot revision of FR-263 (OQ-258). [US-55] (Added 2026-11-16. Owner answer, 2026-11-16: shared lineage, nothing copied. Concept Technical Considerations: a small record in the sidecar is worth exploring; where it is stored is a feature-spec question. Milestone: MVP.)
- FR-236: A split or merge MUST NOT change how canonical revisions work: after the operation every affected document MUST have exactly one canonical revision, and the original MUST keep every revision it had before the operation, plus the pre-operation snapshot revisions of FR-263. [US-55][US-56] (Added 2026-11-16. Concept "What This Is Not". Read 2026-11-16: the editor loads and autosaves into the one canonical revision (`docs/features/revisions.md`). Milestone: MVP.)
- FR-237: A writer MUST be able to select two or more text documents and merge them into the first selected document, with the text of the others appended to it in tree order. The target is the first selected document, and the dialog MUST show the writer which document is the target before the merge. Each joint between two texts is one empty paragraph. Which documents can be merged is stated in FR-261. [US-56] (Added 2026-11-16. Concept Core Concept and MVP; owner request of 2026-11-16 names the first selected document. Milestone: MVP.)
- FR-238: A document absorbed by a merge MUST NOT be deleted. It MUST stay in the tree, marked as merged into its target, until the writer removes it. The mark MUST be shown in the tree and MUST survive closing and reopening the project. The mark MUST NOT rely on colour alone and MUST NOT use the red reserved for canonical and position state. [US-56] (Added 2026-11-16. Owner answer, 2026-11-16: kept in the tree, marked as merged, until the writer removes it. Styling rule: the repo's Red-is-reserved rule. Milestone: MVP.)
- FR-239: A merge MUST record, on each absorbed document, the target document, the target revision and the date, and MUST keep every revision of every absorbed document. Removing an absorbed document MUST be the writer's own act through the existing delete, which goes to Trash. [US-56] (Added 2026-11-16. Concept Core Concept and Technical Considerations. Milestone: MVP.)
- FR-240: For a document marked as merged, each of compile, export, the project and daily word goals, the Goal filter, search and word counts MUST have one stated, testable rule, and the rule MUST be visible to the writer, so that merged-away text is not compiled or counted twice by surprise. The rule: while a document is marked as merged it MUST be excluded automatically from compile, from the project total goal, the daily word goal and the Goal filter, and from word counts; it MUST stay searchable and MUST still be exported. The product MUST state this rule to the writer where the mark is shown. [US-56] (Added 2026-11-16. Concept Execution caveat and first open question. Today a kept document still compiles, exports, counts and is searched. Milestone: MVP.)
- FR-241: Before every split and every merge a dialog MUST ask the writer what carries over, and MUST ask each time. Choices made in one operation MUST NOT change the next operation's choices: the dialog has no memory and opens with the same fixed defaults every time. Cancelling the dialog MUST change nothing. [US-55][US-56] (Added 2026-11-16. Owner answer, 2026-11-16: the dialog asks each time. Whether it remembers the last choices is OQ-255. Milestone: MVP.)
- FR-242: The dialog MUST offer the notes, citations and claims anchored to passages of the moved text. One whose passage lies wholly in one half MUST go with its exact text when chosen, keeping its body, its `target` and a claim's status and date. One whose passage spans the split point MUST stay with the first half, the original, with its mark covering only the part of the passage that remains there; it MUST NOT be duplicated or lost. One the writer does not carry MUST NOT be deleted: it stays with the document it was in and, if its passage left, is shown as detached. [US-55][US-56] (Added 2026-11-16. Concept Key Capabilities and Execution caveat. Read 2026-11-16: an annotation is a note in the sidecar plus a mark with the same id; a note with no mark in the open document is detached; a Citation and a Claim are annotations (Features 101, 103 and 108). Milestone: MVP.)
- FR-243: The dialog MUST offer the document's metadata, which means status, POV and custom fields, each as its own choice. A value not carried MUST NOT be invented: a status not carried is absent, as for "No status". In a merge, the target's own values MUST NOT change unless the writer chooses. [US-55][US-56] (Added 2026-11-16. Concept Core Concept: a scene split from a chapter usually keeps the POV, two merged captures usually do not share a status. Read 2026-11-16: the status key exists only when chosen (`docs/features/status-rollup.md`). Milestone: MVP.)
- FR-244: After a split or merge, backlinks, the mention index, the search index, the annotation-body index, word counts and prose diagnostics MUST reflect the new shape without a whole-project reindex, by running the shared derived-index rebuild for the affected documents only. Mentions MUST be recomputed, not copied. A backlink to a document that still exists MUST still resolve. If a derived-data update fails, the writer MUST be told and `reindex` MUST repair it; a failure MUST NOT show as an empty or up-to-date index. [US-55][US-56] (Added 2026-11-16. Concept MVP and Technical Considerations. `docs/standards/failure-visibility.md`. Milestone: MVP.)
- FR-245: A split or merge MUST be one operation: if any step of the text, sidecar and record steps fails, every affected document MUST be as it was before the operation and the writer MUST be told what failed; rollback covers those text, sidecar and record steps. The derived-index step follows FR-244: a failure is reported and `reindex` repairs it, and it does not roll the operation back. No document MAY be left half-changed in its text, sidecar or record. [US-55][US-56] (Added 2026-11-16. Concept Technical Considerations (one locked operation across all affected files). Amended 2026-11-16: Owner decision, Gate 3, 2026-11-16. Milestone: MVP.)
- FR-246: A writer MUST be able to undo a split or a merge without losing text: after the undo, the text of every affected document MUST equal its text before the operation, and no text MUST exist only in a document or revision the undo made unreachable. The undo is the "Undo split" / "Undo merge" action of FR-262; editor-level undo across documents is not required. [US-55][US-56] (Added 2026-11-16. Concept Key Capabilities and third open question. Milestone: MVP.)
- FR-247: A split or merge in a locked project MUST raise the locked error and write nothing, as every other write does, and the lock prompt MUST be offered as for other writes (OQ-254, locked half, resolved from evidence). Any lineage or merged-mark data MUST be written through the encrypting adapter and fail closed when no usable key is available. [US-55][US-56] (Added 2026-11-16. Read 2026-11-16: a write on a locked project raises the locked error today (`locked-access.ts`); `docs/standards/security.md`. The locked-project half of concept question 4 is restated as OQ-254 and is not answered here. Milestone: MVP.)
- FR-248: On hosted web, a split or merge MUST write only into a project of the signed-in tenant. On a paired device, the route MUST be classified and checked as every other route is (the shared limit check fails closed on a missing classification) and MUST NOT let a paired device do what the five existing limits refuse. No sixth limit switch is added (OQ-263). [US-55][US-56] (Added 2026-11-16. Read 2026-11-16: the five limits are project deletion, unlocking, locking, encryption changes and permanent deletion (`docs/features/home-network-sharing.md`). Precedent: FR-161. Milestone: MVP.)
- FR-249: The MVP MUST be available on desktop and hosted web. It is limited to those: Android and paired devices wait for v1 (FR-258). A claim for Android or a paired device MUST NOT be made until a recorded run on it shows it. [US-55][US-56] (Added 2026-11-16. Concept Feature Milestones, v1, and fourth open question. Precedent: FR-185. Milestone: MVP.)
- FR-250: Passage-anchored data belonging to a module that is switched off MUST still be offered and carried when the writer chooses it, because off keeps data. The Sources, Claims and Citations switches MUST NOT change what a split or merge can do with it. [US-55][US-56] (Added 2026-11-16. Read 2026-11-16: an off module keeps its data and stops only its indexing (`docs/features/modules.md`). Milestone: MVP.)
- FR-251: A document made by a split, and an absorbed document, MUST be ordinary documents for Trash: removing one goes to Trash, restoring brings it back with its lineage or merged mark, and nothing in a split or merge purges a document. Prune, Trash and purge MUST NOT rewrite or delete a lineage record or merged mark. A record or mark whose named revision or document is gone MUST show a distinct stated state, never blank and never the same as "none": "revision no longer kept", "document in Trash" (with a way to restore it) or "document permanently removed". [US-55][US-56] (Added 2026-11-16. Read 2026-11-16: Trash restores and purges per item (`trash-core.ts`). Concept Technical Considerations: the record survives Trash and restore. Milestone: MVP.)
- FR-252: What a split or merge adds to the writing log and to the daily word goal MUST be stated and testable: moved text MUST log nothing in the writing log for either document: the original's truncation MUST NOT log deleted words and the new document's initial text MUST NOT be logged as added, so neither affects the daily word goal. [US-55][US-56] (Added 2026-11-16. Read 2026-11-16: the writing log is append-only per UTC day and `reindex` does not clear it (`docs/features/writing-log.md`). Milestone: MVP.)
- FR-253: The new document of a split MUST inherit the source's compile exclusion (its id added to `config.compileDefaults` when the source is excluded) and the source's resource subtype. Its Inbox and goal-filter membership MUST follow from its folder and carried fields. A merge MUST NOT change any of the target's values unless the writer chooses them in the dialog (FR-243). [US-55][US-56] (Added 2026-11-16. Read 2026-11-16: an Inbox item is left out of compile by default and out of the goals unless the goal filter selects it; filing out clears the exclusion. Milestone: MVP.)
- FR-254: The split and merge actions and the carry-over dialog MUST be keyboard operable and have accessible names, to the project's WCAG 2.1 AA target. [US-55][US-56] (Added 2026-11-16. `docs/standards/accessibility.md`. Milestone: MVP.)
- FR-255: This feature MUST NOT include keeping several live versions of a scene (Alternates), reconciling edits between devices, moving text between documents by any means other than split and merge, or any change to how canonical revisions work. [US-55][US-56] (Added 2026-11-16. Concept "What This Is Not". Pattern: FR-229. Milestone: MVP and v1.)
- FR-256: A writer SHOULD see, in a document's history, its lineage as "split from X at revision N" or "merged into Y", with a way to open the named document. [US-55][US-56] (Added 2026-11-16. Concept v1 and Assumption caveat: a record nobody can see is cost without value. Milestone: v1.)
- FR-257: A writer SHOULD be able to split a document at every heading of a chosen level in one step, with one carry-over dialog for the step. [US-55] (Added 2026-11-16. Concept v1: imported files need this most. How the one dialog applies to several new documents is a feature-spec question. Milestone: v1.)
- FR-258: Split and merge SHOULD be available on Android and on a paired device, under the existing limits, because the MVP is desktop and hosted web only. [US-55][US-56] (Added 2026-11-16. Concept v1. Precedent: FR-185 and FR-161. Owner decision, 2026-11-16, Gate 1: Android and paired devices are v1. Milestone: v1.)
- FR-261: Only text documents MUST be split or merged. Image and audio resources and folders MUST be refused, because they have no text body or revision, and Sources MUST be refused in the MVP (FR-265 is the later lift). Entity documents, meaning any resource whose sidecar has `entityKind`, MUST also be refused in the MVP, as the split source, as the merge target and as an absorbed document. A document marked as merged MUST NOT be split, merged into, or absorbed again. Each refusal MUST show a message and MUST change nothing. Splitting a document that was itself split off, and merging more documents into one that was a target, MUST be allowed, so that lineage stays a tree. [US-55][US-56] (Added 2026-11-16. Owner decisions, Gate 1, 2026-11-16: OQ-260 (including entity documents), OQ-264; evidence `docs/features/revisions.md:52`. Milestone: MVP.)
- FR-262: A writer MUST be able to run "Undo split" or "Undo merge" on the latest operation. The action MUST restore every affected document's text from the pre-operation snapshot revisions of FR-263 and MUST work after the project is closed and reopened or the page is reloaded. The feature spec MUST define what "latest" means and whether there is a time window. [US-55][US-56] (Added 2026-11-16. Owner decision, Gate 1, 2026-11-16: OQ-253. Milestone: MVP.)
- FR-263: Before a split truncates the original, it MUST save a new non-canonical revision of the original's full text with `metadata.preserve` set, and the lineage MUST name that revision's number. A merge MUST do the same for the target and for each absorbed document before it changes them. [US-55][US-56] (Added 2026-11-16. Resolved from evidence, Gate 1, 2026-11-16: OQ-258; `docs/features/revisions.md:52-53, 66-72`, `revision-core.ts` `createRevision` and `setRevisionPreserve`. Milestone: MVP.)
- FR-264: Once entity documents are allowed to be split or merged (they are refused in the MVP, FR-261), a split-off document MUST carry no entity declaration (`entityKind`, aliases), and a merge MUST keep the target's declaration and MUST leave the absorbed document's declaration unchanged. [US-55][US-56] (Added 2026-11-16. Owner decision, Gate 1, 2026-11-16: OQ-262; entity documents refused in the MVP by OQ-260. Milestone: v1.)

### Later Requirements

- FR-30: The product SHOULD ship hosted, multi-device access to the same
  project data as a user-facing product. The foundations already ship —
  per-user tenant resolution, a production better-auth identity source, full
  auth UI (login/verify-email/reset-password), a pluggable object-store
  backend, route-level tenant enforcement tests, and a live-infra smoke
  harness — but no user-facing multi-device product exists yet. This is
  pursued on a fixed calendar horizon in parallel with desktop work, not
  gated on desktop adoption metrics. [US-12]
- FR-31: The product SHOULD replace the JSON inverted index with a durable
  search backend once it demonstrably bottlenecks on large projects. [US-7]
- FR-32: The product SHOULD define a conflict-resolution model for a single
  writer's offline edits made from multiple devices to the same project (a
  sync, not collaboration, conflict model), as part of the hosted
  multi-device work in FR-30. [US-12]
- FR-44: The product MAY support repeatable Scrivener import — re-running
  import against the same `.scriv` project to merge changes into, or
  refresh, an already-imported GetWrite project, rather than always
  creating a fresh one. Split 2026-09-11 (owner decision) from FR-42/FR-43,
  which are one-shot only; repeatable import needs a notion of a prior
  import's identity and a diff/merge strategy that neither of those
  requirements defines. [US-4]
- FR-34: The product SHOULD extend full-text search filtering to the saved
  query builder's predicates — its intrinsics (word count, character count,
  created/updated dates, tags, inbound and outbound links) and any
  user-defined schema field, including reference fields sourced from
  metadata-source folders — joining the two currently-separate filter
  surfaces. Full-text search has no predicate over those fields today, and
  the saved-query builder has no full-text-over-content predicate. [US-7]
- FR-66: A writer MUST be able to choose, from the desktop (Electron) app,
  to share their projects on their home network, so that their own other
  devices can open them in a browser. The choice MUST be a single on/off
  setting in the desktop app, MUST be off by default, and MUST be off again
  after a fresh install; while it is off, the desktop app MUST NOT be
  reachable from any other device. The desktop app MUST show, while sharing
  is on, that it is on and the address other devices use. This is for one
  writer on their own devices: it MUST NOT add accounts, per-person
  permissions or any shared-project editing by two people. It MUST NOT
  require hosted authentication, Postgres or SMTP. Headless, Docker and NAS
  delivery are not part of this requirement (Out of Scope (Deferred)). The
  first version's client is a browser; the native Android app as a client is
  deferred (resolved: OQ-74). The desktop app MUST state in plain words that
  other devices can reach the writer's projects only while the desktop app is
  open, awake and on the same network; the product makes no stronger
  availability promise (resolved: OQ-71). When two of the writer's devices
  save the same resource, the product's promise is that the last save wins,
  and the product MUST say so plainly to the writer (resolved: OQ-68). That
  behaviour has not been measured: a keyword search of the revision save path
  found no conflict check, and nobody has run two clients against one
  resource. A two-client save test that demonstrates last-save-wins is a
  prerequisite and MUST pass before the promise is treated as met; this
  requirement does not assert that the current code already behaves this way.
  FR-32's conflict model for hosted sync is separate and unaffected. Facts read from the code on 2026-10-09 (read, not run): the desktop app
  starts its bundled server bound to `127.0.0.1` (`electron/src/main.ts`),
  fixed when the server is started, so it is not reachable from the network
  today; and with hosted authentication inactive, the API routes' session
  check and Origin/Referer check are both skipped
  (`frontend/app/api/_tenant/with-storage-context.ts`), so nothing in the
  current account-free path would stop an unconfirmed device once the server
  were reachable. Status: First slice merged, released in 2.3.0 (Feature 75, PR #263,
  2026-10-09): the on/off setting, off by default, the bind, the address and
  sharing-on display are built; not met yet: the last-save-wins measurement and
  statement (Features 78 and 79); not fully met. Owner decisions,
  2026-10-09 (audience; delivery; relationship to FR-30, availability,
  conflict promise, client: OQ-67, OQ-71, OQ-68, OQ-74). [US-27]
- FR-67: A device other than the desktop app's own window MUST be confirmed
  by the writer before it can read or change any project data. Confirmation
  MUST use a short-lived, one-time pairing code that the desktop app
  displays in its window; once a device has been confirmed it MUST hold its
  own long-lived credential, and the writer MUST be able to see their paired
  devices in the desktop app and revoke any one of them, after which that
  device MUST be refused until it is paired again. A request from an
  unconfirmed device, or with a revoked or unknown credential, MUST be
  refused for every API route and page, not only some. An expired or
  already-used pairing code MUST NOT confirm a device. The workspace
  encryption passphrase is deliberately not used as the per-device key (the
  owner considered it and chose the pairing code). The pairing code MUST
  live about 2 to 5 minutes and MUST allow about 3 to 5 wrong attempts before
  it stops working; the exact values within those ranges are left to the
  feature spec (resolved: OQ-72). Each paired device MUST be named
  automatically from its browser/device, and the writer MUST be able to
  rename it. The desktop app's own window is always exempt from pairing
  (resolved: OQ-70). The requirement is the exemption, not a mechanism: no
  mechanism distinguishes the window from another client today, and whether
  the server exposes the peer address to routes is unverified (read, not
  run). Limits on a paired device (Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'); resolved: OQ-76 to OQ-85; superseding in part the fixed limits of
  2026-10-09, OQ-73 and OQ-75): there are five limitations, each its own
  setting that the writer switches on or off in the desktop app, covering
  only the actions a paired device can reach over the network. Working
  labels (final names are for the copy pass, OQ-83): (1) Limit project
  deletion; (2) Limit unlocking, which also governs resuming an interrupted
  conversion, since the client dispatches a resume automatically after an
  unlock (read, not run: `frontend/app/(app)/page.tsx` ~207-217); (3) Limit
  locking; (4) Limit encryption changes, which covers turning encryption on
  for a project with the existing workspace key, and exporting a plaintext
  copy; (5) Limit permanent deletion, which covers purging an item from a
  project's Trash and emptying the Trash. Every setting names the limit, and
  on means restricted. While a limitation is on, a request for that action
  from a paired device MUST be refused by the server with a plain message,
  never with the "not paired" response (which would send the device to the
  pairing screen); while it is off, the action is allowed. Every limitation
  MUST be ON by default, on a fresh install and after an upgrade, and a
  missing or unreadable settings store MUST read as every limitation on.
  Consequence, stated plainly: after upgrading, an already-paired device can
  no longer delete projects, lock, unlock, change encryption or purge until
  the writer switches that limit off at the desktop; Features 75, 76 and 77
  were first released together, in 2.3.0, so the only affected installs are
  the owner's own pre-release builds. The settings are one set for all paired devices; per-device limits
  are deferred, and if added later they MUST NOT be stored in
  `device-credentials.json`, because its schema would make an older build
  read a newer file as corrupt (read, not run). The settings MUST be changed
  only in the desktop app, never from a paired device and not in Project
  Settings (which a paired browser can reach: the Project Encryption tab
  worked in a plain browser, `specs/features/home-network-sharing/experiments.md`
  section D); they are workspace-wide and MUST take effect on the paired
  device's next request, with no restart. Enforcement is at the route,
  through one shared check that fails closed: any classification other than
  sharing-off or desktop-window is treated as a paired device subject to the
  limits, and a missing or unparseable classification is treated the same.
  The desktop window's own abilities are unchanged by the limits. Never
  switchable, always refused to a paired device: creating the workspace
  passphrase (the encryption `enable` action with a non-null passphrase,
  which creates the workspace keyring when none exists; read, not run:
  `frontend/src/lib/models/crypto/enable-encryption.ts` ~94-99,
  `keyring-session.ts` ~128-146), because it has no recovery path (ADR-022)
  and the passphrase would be chosen on the paired device and sent over the
  unencrypted connection. Changing sharing, generating pairing codes, and
  listing, renaming and revoking devices stay desktop-only, with no network
  route (read, not run), and get no switch; remote management is deferred,
  not decided against. In the paired browser a limited control MUST be shown
  disabled with the reason, not hidden. As a safety requirement, while
  unlocking is limited a paired device MUST NOT be offered the workspace
  passphrase prompt: a server refusal alone does not keep the passphrase off
  the network (read, not run: the Start page opens the unlock dialog
  automatically for a locked workspace; measured for a plain browser in
  `experiments.md` section D). A refusal MUST be visible to the writer. As
  read, not run, the current client has three behaviours that MUST NOT
  survive: a refused lock does nothing visible; a refused resume does
  nothing visible; and project deletion removes the project from the list
  and shows "Project deleted" before a generic failure
  (`frontend/components/Start/ManageProjectMenu.tsx` ~65-81; `cryptoSlice.ts`
  has no rejected case for lock or resume). The unlock setting MUST carry a
  plain warning beside it that switching the limit off means the workspace
  passphrase is typed on the paired device and sent over the unencrypted
  connection, where others on the network could record it, and that a
  recorded passphrase also unlocks the files at rest (a stolen disk or
  backup). Two prerequisites are NOT decided by this and are to be settled by
  experiment (plan task): (i) that the gate's classification reaches a route
  handler on a POST with a JSON body, in the standalone build and in
  `next dev`, including that a forged client copy is replaced (measured so
  far only for a GET, experiments section E); (ii) whether the encryption
  route validates the `projectId` it joins into a path for `enable` and
  `export` (triage found no validation by reading,
  `frontend/app/api/encryption/route.ts` ~195-204, `enable-encryption.ts`
  ~118); if a traversal value is accepted, that is a defect to fix
  regardless of this feature. The 2026-10-09 decisions that a paired device
  is "a full editor only" (OQ-73) and that it may delete a project only
  while a desktop-side opt-in is on (OQ-75) remain recorded as the earlier
  position. A paired device deletes resources and folders within a project as
  normal (a soft delete to the project's Trash), as ordinary editing, not
  governed by a project-deletion limitation (Owner decision, 2026-10-09);
  purging from the Trash is separate and is governed by limitation (5). A
  per-device pairing credential is not an account (resolved: OQ-69). Status: First slice
  merged, released in 2.3.0 (Feature 75, PR #263, 2026-10-09): pairing and the gate
  are built; the device list, rename and revoke are also delivered (Feature
  76, PR #264, 2026-10-10, merged, released in 2.3.0); not met yet: the
  capability limits and their toggles (Feature 77); not fully
  met. Owner decisions, 2026-10-09 (device confirmation;
  OQ-69 to OQ-73, OQ-75); Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs') (limits are settings;
  OQ-76 to OQ-85). [US-27]
- FR-68: When sharing is turned on, the desktop app MUST tell the writer in
  plain words that the connection is unencrypted HTTP and is meant for
  networks they trust. Encryption at rest (FR-25) is unchanged by sharing:
  a workspace unlock applies to every paired device, and a lock locks all of
  them. Whether unlock and lock can be done from a paired device is a
  writer-controlled limitation in the desktop app (Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'); resolved: OQ-77, OQ-78, OQ-80; superseding in part the 2026-10-09
  rule that unlock and lock are performed at the desktop only, accepted
  consequence of OQ-73): "Limit unlocking" and "Limit locking" are two
  separate settings, both on by default. While a limitation is on, the
  writer cannot unlock (or lock) an encrypted workspace from a paired
  device; while it is off they can, which means the workspace passphrase is
  typed on that device and sent over the unencrypted connection stated
  above, where others on the network could record it, and a recorded
  passphrase also unlocks the files at rest (a stolen disk or backup). The
  unlock setting MUST say so beside it (resolved: OQ-80), and while
  unlocking is limited a paired device MUST NOT be offered the passphrase
  prompt (FR-67). The desktop build MUST remain fully functional with sharing off, no
  network and no account. Status: First slice merged, released in 2.3.0 (Feature 75,
  PR #263, 2026-10-09): the unencrypted-HTTP statement is built; NOT yet met:
  no limitation on unlock or lock is enforced for a paired device, which
  can currently reach both (Feature 77); not fully met. Owner
  decisions, 2026-10-09 (transport; encryption). Fact read from the code,
  not run: the unlocked key set is held in a single module-level variable
  in the server process (`keyring-session.ts`), which is consistent with
  this requirement but was not exercised with two devices. [US-27]
- FR-69: The product MUST provide a user handbook for writers at
  `docs/user/handbook/` in the GetWrite repository (Owner request and Gate 0
  decision, 2026-10-14: the handbook is documentation-based and is added to
  this spec as a requirement; milestone placement was not decided at Gate 1,
  see OQ-91).
  The handbook:
  (a) MUST be structured: organised into parts a reader can navigate
  individually, with each topic findable from the handbook's own contents;
  (b) MUST be accurate to the current state of GetWrite: every factual
  statement about what the app does MUST be checkable against the running
  app or its source at a stated app version or commit, and a statement the
  app does not bear out MUST NOT appear; where the maintainers have not
  measured a behaviour, the handbook MUST NOT state it as fact;
  (c) MUST cover, for each feature it describes, the warnings, limits and
  gotchas a writer would otherwise meet by surprise (for example, behaviour
  that can lose or overwrite work, actions that cannot be undone, and
  settings that take effect only after a restart or reload);
  (d) MUST be consumable by other repositories that generate online user
  documentation from it, without hand-editing in the consuming repository;
  and
  (e) MUST NOT describe a capability the app does not have.
  Decisions (Owner decision, Gate 1, 2026-10-14; resolved: OQ-86 to OQ-91):
  (f) Relationship to existing content (OQ-86): the handbook MUST absorb
  `docs/user/*.md`: the existing pages are moved or merged into
  `docs/user/handbook/`, short stubs are left at the old paths (the README
  and `docs/user/installing.md` link to them), and the handbook is the single
  written source of user documentation. The in-app help
  (`frontend/components/help/help-content.ts`) is left alone and is a known,
  separate source, not covered by the single-source rule.
  (g) Format (OQ-87): portable defaults. Plain Markdown; one stable
  kebab-case file per topic; an index file serving as the handbook's
  contents; minimal YAML front matter (`title`, `order`, `summary`); relative
  links only; images in an `images/` folder next to the pages, linked
  relatively. Consumers read from a release tag (release-please tags
  already exist), not from `main`. These are defaults chosen without the
  consuming repositories' stated requirements, which were not asked.
  (h) Unreleased features (OQ-88, amended 2026-10-31): a statement about a
  feature that is not in the latest release tag MUST sit in a section
  labelled "Coming in the next release", and the label MUST NOT include a
  version, commit, PR or merge detail; such statements may stay in the main
  parts (feature spec `specs/features/user-handbook.md`, FR-9 and OQ-1). Each
  page that is about such a feature MUST carry the front matter marker
  `status: unreleased` so consumers can exclude it. "Released" means included in a tagged release
  (release-please); this is triage evidence of medium confidence (the
  release-please manifest and CHANGELOG contents were not read). Home-network
  sharing (Features 75 to 77 and 80) was in this category until it was
  released in 2.3.0 (2026-10-30).
  (i) Runtimes (OQ-89): the desktop app is the main path. A "Differences by
  runtime" part covers hosted web and the CLI, and a page carries a short
  "Desktop only" (or similar) label where behaviour differs. Android is
  described as not yet available, not documented.
  (j) Currency (OQ-90): any feature that changes writer-visible behaviour
  MUST update the handbook in the same PR, as part of the pipeline's
  definition of done. The verification record
  (`specs/features/user-handbook/verification.md`) MUST hold the app version
  and base commit each page was checked against, which is the evidence of
  accuracy for (b); pages MUST NOT carry a verified-against line, version
  stamp or commit reference (owner decision, 2026-10-31). A link check
  MUST be added. Where the app and the handbook disagree, the authority
  hierarchy (specs, then code, then docs) applies and the handbook is
  corrected.
  (k) Audience (OQ-91): writers, plus a CLI appendix for writer-facing CLI
  commands (the imports, `repair-revisions`, `reindex`, `doctor` and the
  like). Self-hosting stays in developer docs. Milestone placement was not
  decided at Gate 1; FR-69 stays under Later Requirements.
  Status: not started; no `docs/user/handbook/` directory exists
  (read from the repository, 2026-10-14). [US-28][US-29]

- FR-70: A writer MUST be able to save a project type they create or edit in
  the Project Type Manager, so that the saved type persists across closing
  the manager and restarting the app, appears in the new-project dialog,
  and is offered wherever the product asks the writer to choose a project
  type (the desktop import's project-type choice and the CLI included). The manager MUST NOT present editable fields without a
  way to save them, and a change that is not saved MUST be shown as unsaved
  and MUST NOT be lost without the writer being told. Saving MUST work in a
  packaged desktop build, where the built-in project types are shipped
  read-only inside the app bundle: a saved type is stored in a location the
  app can write to, and saving MUST NOT alter the built-in types. A saved
  type MUST behave like a built-in type when a project is created from it
  (FR-2). Owner direction, 2026-10-19 (Feature 81 handbook verification,
  D-1): "it makes no sense to have a form without a way to save". Facts.
  MEASURED (verification.md, D-1; web build and Electron development app,
  throwaway copy of the type files): the manager's form is editable and
  marks "Unsaved changes", no save or delete control was found, and edits
  and a new draft were gone after reopening. READ (code, this session):
  nothing in the app saves or autosaves Project Type Manager edits; the
  built-in types are JSON in `getwrite-config/templates/project-types/`,
  shipped inside the app bundle. Owner statement, 2026-10-19: there are
  zero users, so no migration or compatibility constraint applies to this
  requirement. Decisions (Owner decision, Gate 1, 2026-10-19; resolved:
  OQ-97 to OQ-100): (a) Scope (OQ-97): this requirement covers desktop and
  web. Android and hosted multi-tenant are out of scope for now; Android
  loads project types from a build-time static registry
  (`frontend/src/lib/models/project-types-static.ts:57-60`) and has no
  writable store. (b) Location (OQ-97): saved types are app-wide for the
  installation, stored in the desktop app's userData next to
  `workspace.json` (following the global-noise-words precedent), and
  survive moving the workspace. The web build MUST also be given a writable
  location (the server is given a path). (c) One list (OQ-98): the
  new-project dialog, the desktop import's project-type choice and the CLI
  MUST show the same list, produced by one resolver that merges built-in and
  saved types, and a newly saved type MUST appear without a restart. (d)
  Built-in and saved types (OQ-99): built-in types are never changed;
  editing a built-in type saves a copy as a new saved type. A saved type can
  be renamed and deleted. Existing projects are unaffected, because a
  project copies its type's settings at creation and keeps only the id. (e)
  Collisions (OQ-100): saving MUST be refused, with a visible reason, when
  the saved type would reuse the id or name of a built-in type or of another
  saved type. READ (code): today the route uses `GETWRITE_TEMPLATES_DIR` and
  the library and import worker use `GETWRITE_PROJECT_TYPES_DIR`
  (`frontend/app/api/project-types/route.ts:10-18`,
  `frontend/src/lib/projectTypes.ts:68-69`,
  `electron/src/docx-import/fork-options.ts:27-33`); the list is cached in
  memory (`projectTypes.ts:85,107,175`); project creation copies the type's
  settings and keeps only the id (`project-creator.ts:228-237`), and the
  only later reader is the Start Page label (`StartPage.tsx:1038`). [US-1]
- FR-71: A text paragraph whose leading (line spacing) the writer has not
  set MUST render at the project's body line height (the Body Text Styles
  line height, default 1.8), not at a fixed value of its own; changing the
  project's body line height MUST change the rendered leading of every
  paragraph whose leading is unset. Opening a document MUST NOT change
  leading the writer has set, and MUST NOT turn unset leading into a set
  value. The editor's line-height floor of 1.8 for the default body text
  is unchanged by this requirement. Decisions (Owner decision, Gate 1,
  2026-10-19; resolved: OQ-101 and OQ-102): (a) Floor (OQ-101): the 1.8
  floor applies to the project's body line height setting (Body Text
  Styles), which MUST enforce it; a writer's explicit paragraph leading is
  the writer's choice and MAY go below 1.8. By implication of this decision
  (not separately stated by the owner), the floor also applies to the line
  height field in the Project Type Manager's editor, since it sets the same
  body line height on projects made from the type. (b) Stored "1.5"
  (OQ-102): an already-stored paragraph leading of "1.5" is treated as unset
  on read; a writer who deliberately chose 1.5 before this change cannot be
  told apart, and this is accepted on the owner's statement that there are
  zero users. After this change, unset MUST be represented distinctly (an
  absent attribute), so new explicit choices, 1.5 included, are kept. Facts. MEASURED (verification.md,
  D-10; web build): Body Text Styles line height values 2.2 and 1 were
  stored in `project.json` and a project type's 2.4 was copied into a new
  project, but the paragraph's inline style stayed `line-height: 1.5` and
  the rendered height stayed 1.5; a new Blank project stores 1.8 and
  renders 1.5. READ (code, not measured in the running app): no floor is
  enforced anywhere today (`toolbar-command-schema.ts:348-357`,
  `frontend/src/lib/api/schemas.ts:87`,
  `ProjectTypeEditorForm.tsx:536-539`); the default/parse/render of the
  paragraph leading is in `GetWriteParagraphLeading.ts:21,31,34,37`; the
  paragraph-leading control's default "1.5" is rendered as an inline
  line-height that overrides the project's body line height
  (`--gw-body-line-height`, 1.8 by default). HYPOTHESIS (not established):
  `TipTapEditor`'s `onCreate` runs `selectAll().setParagraphLeading("1.5")`
  on every document open and so may overwrite values a writer chose; the
  experiment that settles it is to set leading on one paragraph, reopen the
  document, and read the paragraph's inline style. No cause is stated here
  for the measured behaviour. READ: `TipTapEditor.tsx:483-491` stamps 1.5 on
  every editor creation. [US-9]
- FR-72: Every font-family input for editor typography (Project Settings'
  Editor tab heading and body styles, the Project Type Manager's typography
  fields (FR-74) and the editor toolbar's font control) MUST offer a
  dropdown of fonts GetWrite can render: the fonts bundled with the app
  (FR-73) plus a list of common system fonts, and an "Other..." choice that
  lets the writer type any font name. The list MUST be shown in full whether
  or not a font is already set. GetWrite MUST NOT enumerate the fonts
  Owner decision, 2026-10-21 (POS note
  note_db7c7c58, "fix the inputs"; A1). Decisions (Owner decision, Gate 1,
  2026-10-21; resolved: OQ-104, OQ-105, OQ-106): (a) System fonts (OQ-104):
  the system-font part of the list is one cross-platform list on every
  platform: Arial, Georgia, Times New Roman, Courier New, Verdana, Trebuchet
  MS, plus the generic families serif, sans-serif and monospace; Garamond,
  Helvetica, Palatino and Tahoma are not in the list (still reachable
  through "Other..."). (b) "Other..." (OQ-105): a font named through
  "Other..." MUST be rendered with a fallback stack ("<Name>", "IBM Plex
  Serif", serif), and a fixed hint MUST be shown under the "Other..." field:
  "If this font isn't installed on this device, text shows in IBM Plex
  Serif." GetWrite does no detection of installed fonts. (c) Stored values
  (OQ-106): a stored value that matches no list entry (case-insensitive, by
  label) MUST be shown as "Other..." with the stored text filled in
  unchanged, and MUST NOT be rewritten unless the writer edits it. Facts.
  READ (code, not measured in the running app):
  `components/preferences/FontFamilyInput.tsx` is an `Input` with a
  `<datalist>`; browsers filter a datalist by the field's current value, so
  with a font already set the suggestion list shows only that value. [US-9]
- FR-73: The fonts in `FONT_OPTIONS` (`frontend/src/lib/fonts/fonts.ts`:
  Inter, Merriweather, Playfair Display, Lato, Source Serif 4, Playwrite IE,
  Fascinate Inline) and the IBM Plex families (Sans, Sans Condensed, Mono,
  Serif; the brand fonts named in `styles/saboteur-base.css`) MUST be
  shipped with the app as bundled font files under the SIL Open Font
  License, so that they render with no network access and GetWrite makes no
  request to Google Fonts or any other font host for them. A font chosen in
  Project Settings (heading or body styles) or by a project type MUST render
  in the editor without the writer also choosing it in the toolbar. Owner
  decision, 2026-10-21 (note_db7c7c58; B2 and C). Decisions (Owner
  decision, Gate 1, 2026-10-21; resolved: OQ-103, OQ-107, OQ-108, OQ-109):
  (a) Domine (OQ-103): Domine is removed as a font choice;
  `app/layout.tsx` MUST stop linking it from Google Fonts; the editor
  toolbar's fallback becomes the project's configured body font, else IBM
  Plex Serif; no Domine file is bundled; a stored "Domine" value is handled
  like any unlisted value (FR-72, OQ-106). (b) Files (OQ-107): WOFF2, Latin
  plus Latin Extended subsets, the weights already in use (`FONT_OPTIONS`
  weights; IBM Plex per STYLING.md: Sans 400/700, Sans Condensed 400/700,
  Mono 400/500, Serif 400/500/700 and 400 italic; Playwrite IE as the
  discrete weights 100/200/300/400; amended at Gate 3, 2026-10-21, feature
  spec OQ-8 and OQ-10: built-in project types and the default H3 use Plex
  Serif 500), obtained through the
  `@fontsource` (or `@fontsource-variable` where a variable font is the
  shipped form) npm packages, each with a one-line justification per
  `docs/standards/package-selection.md`. The weight select MUST offer
  exactly the weights shipped. No size budget is fixed in advance: the added
  size for the web build, the Electron bundle and the native `out/` is
  measured after the first build and recorded. (c) Targets (OQ-108): one
  mechanism for web, desktop and native (Android): fonts imported in the
  frontend (served from the app's own origin), so the Next build output
  carries them to all three targets; no Electron-only `extraResources`.
  (d) Licence notice (OQ-109): the SIL OFL licence text and per-font
  copyright notices MUST ship with the app as a file (`THIRD_PARTY_FONTS.txt`
  or equivalent alongside the fonts, and in the repo); an in-app Licences
  view in Help is a later follow-up, out of this scope. Amended at Gate 5
  (Owner decision, 2026-10-22; feature spec OQ-12 and OQ-13): (e) Playwrite
  IE is an accepted exception to the Latin plus Latin Extended rule in (b):
  the `@fontsource/playwrite-ie` 5.3.0 package ships only Latin files
  (`latin-{100,200,300,400}-normal.woff2`), so Playwrite IE ships Latin
  only; every other font ships Latin and Latin Extended. (f) The
  no-font-host rule covers the compile PDF export path too: IBM Plex Serif
  and Sans for PDF export are supplied from the bundled `@fontsource`
  packages, not from remote URLs. Facts. READ (code,
  not measured in the running app): fonts load from Google Fonts over the
  network; `app/layout.tsx` links Domine, and
  `src/lib/fonts/loadGoogleFont.ts` is called only from the editor toolbar's
  font menu (`components/Editor/MenuBar/toolbar-command-schema.ts`), never
  from Project Settings; no `@font-face`, package or stylesheet link for IBM
  Plex exists in `frontend/styles/`, `frontend/app/layout.tsx` or
  `frontend/package.json`, so the CSS that names it renders it only where it
  is installed. Domine is linked in `app/layout.tsx` and is the toolbar's
  fallback value but is not in `FONT_OPTIONS`. [US-9]
- FR-74: The Project Type Manager's project type form MUST offer, for
  heading and body styles, the same typography inputs as Project Settings'
  Editor tab (font dropdown per FR-72, numeric size, weight select, colour
  picker, and the other fields both already have such as letter spacing and
  line height), implemented as one shared component used by both, instead of
  free-text fields the writer must type correctly. The line-height floor of
  FR-71 continues to apply to the form's line height field. Owner decision,
  2026-10-21 (note_db7c7c58). [US-1]
- FR-75: In Project Settings' Editor tab, typography inputs shown in one row
  MUST have matching rendered heights (font, size, weight and colour
  controls in a row are the same height). Owner decision, 2026-10-21
  (note_db7c7c58). Facts. Reported by the owner, not measured: the heading
  Colour field box is taller than the other inputs and the Font Weight
  select is shorter. [US-9]
- FR-76: Two writes to the same project's settings file (`project.json`),
  or to the same resource sidecar (`meta/resource-<id>.meta.json`), that
  overlap in time MUST NOT lose either change and MUST NOT leave the file
  unparseable. Scope, decided at Gate 1, 2026-10-23: `project.json` only,
  which is what was measured then (OQ-110). Revised (Owner decision, Gate 5,
  2026-10-23): scope expanded to `project.json` AND each resource sidecar,
  because the sidecar race experiment reproduced lost updates (OQ-110). The
  other `meta/` files (`meta/index/*`, `backlinks.json`,
  `relationships.json` and writing-log files) are still unknown, not
  promised. The guarantee is stated for one server process: the desktop
  app and a single web server process (OQ-111); multi-instance hosted
  coordination is out of scope. Every read-modify-write of `project.json`,
  including those of writers that hold `acquireLock` (`metadata-schema.ts`,
  `project-features.ts`) and the `metadataRevision` bump in `sidecar.ts`,
  goes through one narrow `project.json` lock (the shape of
  `updateProjectJson`), and the read a write is based on happens inside
  that same lock (OQ-113, OQ-114); migrations and other saves otherwise
  run as they do now. Revised (Owner decision, Gate 5, 2026-10-23): every
  read-modify-write of a resource sidecar likewise goes through a narrow
  lock on that sidecar file, the read a write is based on happens inside
  that same lock, the same scope rules apply (one server process, no time
  limit on waiting, a write that cannot get the lock never looks saved),
  and the sidecar writers that today hold different lock families
  (`writeSidecar` under `withMetaLock`, `updateRevisionInPlace` under a
  `revision-content:` `acquireLock`, `metadata-schema.ts`'s sidecar
  migrations) are covered together. A write waits for the lock with no time limit, with
  no timeout or new failure path (OQ-112), and a write that cannot get the
  lock MUST NOT look like a saved write. Added 2026-10-23 (reliability and data-loss work, the
  same group as Feature 89's "hidden and lost work"). Facts, all measured
  on 2026-10-23 in this repository. (1) Before PR #294, two concurrent
  `updateEditorConfigCore` calls (headings and body) left `project.json`
  unparseable on the first of 20 repetitions, in two runs
  (`frontend/tests/unit/metadata-concurrent-writes.test.ts`). PR #294
  (merged) added `updateProjectJson`
  (`frontend/src/lib/models/project-json-write.ts`: read, mutate, atomic
  write under `withMetaLock(projectRoot)` from `meta-locks.ts`) for editor
  config, rename, preferences, default revision name and tags, and gave
  `atomicWriteFile` (`io.ts`) a unique temp name per write. PR #295
  (merged) made `metadata-schema.ts`, `project-features.ts` and the
  `metadataRevision` bump in `sidecar.ts` write atomically. These writers
  can no longer leave the file unparseable. (2) Still open, measured: an
  editor-style save (`updateEditorConfigCore`, under `withMetaLock`) racing
  `addField` (`metadata-schema.ts`, under `locks.ts` `acquireLock(projectRoot)`)
  lost the new field in 20 of 20 repetitions in each of 9 runs: the editor
  save read `project.json` first and wrote back its older copy. (3) Not
  measured: whether sidecar files have the same lost-update problem; a
  status change racing a canonical save was not reproduced (20 of 20
  kept, two runs; superseded by the Gate 5 measurement below). Read, not run: the two lock families (`meta-locks.ts`
  `withMetaLock`, a promise chain; `locks.ts` `acquireLock`, a queue mutex)
  are each per process, each keyed by `projectRoot`, neither reentrant, and
  do not serialize with each other. Several `metadata-schema.ts` operations
  (for example `changeFieldTypeWithMigration`, `renameFieldKey`,
  `updateFieldOptionsWithMigration`) hold `acquireLock` while rewriting
  sidecars, and `writeSidecar` takes `withMetaLock` and bumps
  `metadataRevision` in `project.json` under it; `updateFeatureConfig` in
  `project-features.ts` holds `acquireLock`; `word-count-goal-core`,
  `mention-highlight-duration-core`, `entity-graph-settings-core`,
  `setDailyWordGoalCore` (`writing-log-core`) and `project-noise-words-core`
  use `withMetaLock`. A change that makes one lock family stand in for the
  other risks deadlock; the feature spec must show the lock order cannot
  deadlock and must prove the fix with the race test that measured the loss
  (editor-config save against `addField`). Carried to the feature spec: a
  sidecar race experiment (each sidecar writer pair that uses a different
  lock family), and a check of whether any writer reads `project.json` in
  one request and writes it in a later one, before claiming coverage.
  Revised facts (Gate 5, 2026-10-23), measured on `main` with unchanged
  source (`specs/features/project-json-single-lock/experiments.md`, Task 2;
  100 repetitions per pair, each writer changing a distinct field of one
  sidecar): a metadata save (`readSidecar` then `writeSidecar`, the pattern
  of `updateSidecarCore`) racing `updateRevisionInPlace` lost a change in 41
  of 100 repetitions (23 lost the revision's `updatedAt`, 18 lost the
  metadata edit); the same save racing `clearField` (through
  `forEachUserMetadata`) lost a change in 10 of 100 (9 lost the metadata
  edit, 1 kept a value that should have been removed);
  `updateRevisionInPlace` racing `forEachUserMetadata` lost none in 100; no
  sidecar was left unparseable in 300 repetitions; no writer rejected. The
  cause is not established by experiment. Hypothesis, untested: each writer
  reads the sidecar outside any lock and writes it back through
  `writeSidecar`, whose write alone is under `withMetaLock`. The earlier
  non-reproduction (status change via `updateSidecarCore` against a
  canonical save, 20 of 20 kept, two runs) used a different construction
  and fewer repetitions. Resolved: OQ-110 to OQ-114 (OQ-110 revised at
  Gate 5). [US-31]
- FR-77: A save MUST NOT put back an older value for a key it did not
  change, and two server-side writers of the same stored data that overlap
  in time MUST NOT drop each other's change. Added 2026-10-24 (owner-chosen
  scope; the same reliability and data-loss group as FR-76). This covers two
  different defect classes, kept apart here: (A) a stale client copy: a
  request carries an older value inside its own body, so no lock can
  prevent it (the value arrives already stale); (B) two server writers
  overlapping: each loads, changes and saves a file and one overwrites the
  other's change (the class FR-76 addressed for `project.json` and
  sidecars). Relation to FR-76 / Feature 92 (PR #296): FR-76 promised that
  overlapping read-modify-writes of `project.json` and sidecars keep every
  change, and Narrowed (feature OQ-9 option a) metadata to "values a client
  sends are stored as sent", leaving a stale whole-object client save out by
  decision as a recorded follow-up. FR-77 is that follow-up for class (A)
  and, for class (B), changes OQ-110's "unknown, not promised" for two
  files only conditionally (see Class B below); the other `meta/` files
  named in OQ-110 (`relationships.json`, writing-log files, other indexes)
  stay unknown, not promised, unless a later decision adds them.
  Decided (Owner decision, Gate 1, 2026-10-24; OQ-115 to OQ-119). Class A,
  sidecars (OQ-115, OQ-116): the server accepts only an allowlist of keys a
  client may write through `updateSidecarCore` (fail-closed, per
  `docs/standards/security.md`), instead of the current denylist
  (`SERVER_DERIVED_SIDECAR_KEYS`). `updatedAt`, `name` and
  `dismissedNoiseTerms` are server-owned: a client value is ignored by
  `updateSidecarCore`, and each has a dedicated server writer (canonical
  save in `revision-core.ts`; `renameResourceSidecarCore`; the noise-term
  route). Condition carried into this requirement: before dropping them,
  check that no caller relies on `updateSidecarCore` to rename or to set
  `updatedAt` or `dismissedNoiseTerms` (not yet searched). Writer-owned,
  stored as sent: `entityKind`, `aliases`, `wordCountGoal`,
  `resourceSubtype`, `userMetadata`. Consequence, not decided away: a stale
  `userMetadata` (writer-owned, replaced wholesale by `{...existing,
  ...update}`) is not fixed by this decision; that remains a known gap.
  The owner chose the allowlist alone, without a key-by-key `userMetadata`
  merge, a client sending only changed keys, or a version check. Settings
  routes (OQ-117): `POST /api/project/features` (`features`,
  `relationshipTypes`, `subtypes`, `organizerCardBody`) is promised now.
  Editor config (`editor-config-core.ts`) and entity-graph settings
  (`entity-graph-settings-core.ts`) are carried checks: measured first, and
  brought into the promise only if a reverted or lost setting reproduces.
  Two devices (OQ-118): the promise covers two devices under home-network
  sharing (FR-66 to FR-68): per key, the newest write wins, with no
  conflict UI, consistent with Feature 79's last-save-wins for content. A
  conflict answer (a version check, OQ-115 option c) is a recorded
  follow-up, not part of this requirement. A stale whole block on the
  features route (for example relationship types) sent between devices is
  still last-write-wins for that block unless the fix makes it per item;
  the mechanism is left to the feature spec. Class B (OQ-119): the mention
  index and backlinks stay in this requirement as a conditional section:
  race-test first (like PR #300's), and fix only what reproduces.
  `relationships.json`, writing-log files and other indexes stay unknown,
  not promised. Caveat: `computeBacklinks` reads every resource before
  `persistBacklinks` takes the lock, so one locked load, change and save
  makes the write safe but does not make a whole recompute atomic. The doc
  comments in `mention-index.ts` and `backlinks.ts` claim "inside one
  `withMetaLock`", which is inaccurate (the lock is only inside
  `persist*`). Facts. (1) Measured 2026-10-23
  (Feature 92 Task 5, `specs/features/project-json-single-lock/experiments.md`,
  "OQ-9"): a client copy of a sidecar read before a canonical save, then
  sent through `updateSidecarCore` after that save completed (sequential,
  no overlap), left the stored `updatedAt` equal to the older client value
  in 100 of 100 repetitions; the save had advanced it in all 100; 0
  unparseable, 0 rejected. (2) Read, not run (note_68454d5d):
  `updateSidecarCore` (`frontend/src/lib/models/resource-crud-core.ts`)
  shallow-merges the client's whole resource object over the stored sidecar
  and drops only `SERVER_DERIVED_SIDECAR_KEYS` (`wordCount`, `file`), so
  every other key passes through as sent; `app/(app)/page.tsx`
  `updateResource` overlays only `resourceSubtype` and `wordCount` on the
  client copy. Of the other keys, only `entityKind`, `aliases` and
  `wordCountGoal` were measured, and they were kept when omitted. Feature
  92's per-file lock cannot prevent this: the stale value is inside the
  request. Not measured: which other keys a stale copy puts back, and how
  often real UI paths send a stale copy. Triage evidence accepted at Gate 1
  (read, not run; high confidence on attribution, medium on completeness):
  `wordCount` and `file` are already dropped; `orderIndex` and `folderId`
  are re-applied from the stored sidecar by `mergeSidecarUpdate` (closes
  Feature 92 follow-up F-6 for existing sidecars); `metadataRevision` is a
  `project.json` key, not a sidecar key; writer-owned keys are those listed
  above. (3) Read, not run, not measured
  (note_bd7bd1cd): `POST /api/project/features`
  (`app/api/project/features/route.ts`, `project-features.ts`) replaces
  `config.subtypes`, `config.relationshipTypes`, `features` and
  `organizerCardBody` with the client's copy; senders are
  `SubtypesSettings.tsx` and `RelationshipTypesSettings.tsx`. (4) Read, not
  run, lower confidence (note_63613105): `editor-config-core.ts` replaces
  `body` and `headings`, and `entity-graph-settings-core.ts` replaces its
  settings, as whole blocks from the client; what the UI sends (whole block
  or changed keys) has not been traced; a later read, not run, trace:
  `RelationshipTypesSettings` sends the whole list with no in-flight guard,
  `SubtypesSettings` guards with `isSaving`, `ProjectFeatureToggles` sends
  the whole features map, the editor-config modals each send only their own
  block, and the entity-graph panel loads once per mount. (5) Measured 2026-10-24 (PR #300,
  merged, commit `b2771181`): in `inverted-index.ts`, `indexResource` and
  `removeResourceFromIndex` loaded, changed and saved
  `meta/index/inverted.json` with only the save under `withMetaLock`; two
  concurrent calls lost one resource in 20 of 20 trials; PR #300 made the
  load, change and save one locked step. (6) Read, not run, NOT measured:
  the mention index (`mention-index.ts` `removeResourceFromMentionIndex`,
  and the load and persist in `indexer-queue.ts` `runTask`) and backlinks
  (`backlinks.ts` `removeResourceFromBacklinks`, and `persistBacklinks` via
  `computeBacklinks`) have the same shape as the inverted index before the
  fix; whether they lose a change is a hypothesis until a race test
  reproduces it. The cause of any loss in (3) and (4) is likewise not
  established. Resolved: OQ-115 to OQ-119. Carried to the feature spec: the
  caller search before dropping `updatedAt`, `name` and
  `dismissedNoiseTerms`; the editor-config and entity-graph measurements;
  the class-B race tests. [US-32]
- FR-78: GetWrite MUST include its own spell checker for the text a
  writer edits, and it MUST behave the same on hosted web, desktop
  (Electron) and Android (Capacitor). It MUST NOT depend on the browser's
  or Electron's built-in spell checker. A word the checker does not find in
  its dictionary MUST be marked as misspelled, and the writer MUST be able
  to (a) turn the checker on and off, (b) ignore a flagged word so that it
  is no longer flagged, and (c) add a word to a dictionary of their own.
  Two word lists exist: a project list and a user list. A word in either
  list MUST be treated as correct. The writer MUST be able to view and
  remove words in the project word list, the ignore list and the user list
  (Owner decision, Gate 2, 2026-10-25; F94-4 option d). An ignored word is kept per project, in
  its own list in the project's config, separate from the project word list
  ("Add"), and it persists. Entity names and aliases MUST count as known
  words automatically. The editor body is the only checked text. The
  on/off switch MUST be app-wide, MUST default to on for everyone (existing
  users included), and turning it on or off MUST apply immediately to every
  project that is open, without reopening it. The first version MUST offer
  suggestions ("replace with") and is English only; there is no language
  setting. On a paired device (home-network sharing), adding a word MUST
  default to the project list; adding to the user list happens from the
  desktop window. Added 2026-10-25 (owner-chosen scope; the
  owner's request of 2026-10-25, "the last thing I want to add before
  release"; the concept, `specs/concept.md`, has no spell-checker entry and
  is not edited). Decided (Owner decision, 2026-10-25): the items above;
  GetWrite ships its own minimal checker; the engine is `nspell` (MIT,
  plain JavaScript, Hunspell-style) with `dictionary-en` (licence "MIT AND
  BSD"), likely run in a Web Worker. Not decided: the engine is not final
  until a spike has measured `harper.js` (Apache-2.0, WebAssembly, has
  `importWords` and `ignoreLint`) against `nspell` on load time,
  suggestion time and download size; the spike has not been run. Package
  installs are the owner's decision: the owner runs `pnpm add`. "Ignore"
  means dismissing a word the checker flagged as misspelled so that it is no
  longer flagged. Decided (Owner decision, Gate 1, 2026-10-25; OQ-120 to
  OQ-129): the ignore list (OQ-120); English only, from `dictionary-en`, with
  no language setting (OQ-121; the UK dictionary is a separate package,
  `dictionary-en-gb`, which indicates `dictionary-en` is US English, not
  confirmed from its README); suggestions in v1, and the spike still
  measures suggestion time (OQ-122); editor body only, other text fields set
  `spellcheck="false"` explicitly so nothing relies on the native checker,
  and the Markdown source view stays `spellCheck={false}` and is not checked
  (OQ-123); switch default on (OQ-127); paired-device default is the project
  list (OQ-128). Resolved from evidence, confirmed at Gate 1: the editor
  body will always set `spellcheck="false"`, so a native underline never
  appears whether ours is on or off, and whether Android's WebView honours it is
  measured in the spike (OQ-124); the user list follows the global
  noise-word list's three stores (desktop userData via IPC, web via a
  server-side tenant-root file behind an /api route, an Android device
  file), not synced across platforms, while the project list and the ignore
  list are keys in project.json `config` written under `withMetaLock` /
  `updateProjectJson`, with a core, route and native-backend pair so they
  work on Android (OQ-125); entity names and aliases are derived at check
  time from the entity alias table the client already caches
  (`entityAliasTableSlice`) and are not copied into either list (OQ-126).
  Evidence for OQ-125: `frontend/src/lib/api/global-noise-words.ts:1-46,133-169`,
  `project-noise-words-core.ts:115-134`, `electron/CLAUDE.md:23`; export does
  not read `config` (no `config` reference in `export-core.ts`); compile, and
  whether an export bundles project.json, are not checked. Noted for the
  feature spec (not open questions): where the app-wide switch is stored
  and how it reaches open projects is a design point; the only app-wide
  preference store today is localStorage
  (`frontend/src/lib/user-preferences.ts:163-239`), which is per browser and
  origin and has no change-notification mechanism; how multi-word entity
  names are tokenised; compile and project.json bundling in export. Facts. (1) Read, not run (grep, 2026-10-24): the editor
  has no spell checker and sets no `spellcheck` attribute; the only
  `spellCheck` in the editor is `spellCheck={false}` in
  `frontend/components/Editor/MarkdownSourceView.tsx:67`. Any underline in
  the editor today therefore comes from the browser or Electron default.
  Not measured: what each platform underlines today, including Android in
  Capacitor. (2) Not measured: the engine's load time, suggestion time,
  download size and memory on a long document on any platform; no
  performance limit is promised until the spike measures load time,
  suggestion time, download size and memory, including a long document on
  each platform with Android included (OQ-129). Resolved: OQ-120 to OQ-129.
  [US-33]
- FR-79: A writer MUST be able to choose which documents count toward the
  project's writing goals, by setting conditions in the Writing Goals tab of
  Project Settings with the same query builder used for smart folders. Added
  2026-11-01 (owner-chosen scope). Decided (Owner decision, 2026-11-01): (1)
  For the daily goal the filter applies when the figure is read, not when a
  save happens; changing the filter, or a document's fields, changes today's
  figure. (2) One filter covers both the total word-count goal (FR-47) and
  the daily goal (FR-48); the per-document goal (FR-47) is not affected. (3)
  The conditions are stored in the project's config, not as a reference to a
  saved query, so deleting a smart folder cannot change a goal. (4)
  Writing-log entries from before this feature, which do not record a
  document, are left out of a filtered figure, and the existing "Today's
  count may be incomplete" message is shown. With no filter set, both goals
  MUST behave exactly as they do today. Imports stay on their separate line
  and never count toward the daily goal (FR-48). A failed filter evaluation
  MUST show the existing unavailable state for that figure and MUST NOT show
  a zero (`docs/standards/failure-visibility.md`). Because the daily goal is
  filtered when read, a writing-log entry needs a new optional document ID so
  it can be matched to a document at that time. Facts. Read, not run
  (2026-11-01): (1) writing-log entries are `{ added, deleted, net,
  timestamp, source? }` or a marker `{ skipped, timestamp }`
  (`frontend/src/lib/models/schemas.ts`), written by `logCanonicalSave` in
  `frontend/src/lib/models/revision-core.ts`, and carry no document
  identity. (2) The total goal's progress is shown in
  `frontend/components/WorkArea/DataView.tsx`. Resolved (Owner decision,
  Gate 1, 2026-11-01): OQ-130 and OQ-131. (5) A log entry whose document is
  not live (moved to Trash or purged) is left out of a filtered figure and
  is not an evaluation failure, so the figure can shrink. Restoring the
  document (same ID) brings its entries back. A copy has its own ID and is
  evaluated on its own fields; the original's entries are not attributed to
  it. The metadata of trashed documents is not read to keep the figure
  stable. A failure to list documents MUST count as a failed evaluation
  (the unavailable state), never as an empty list. Evidence, read not run:
  `listResourceIds` returns `[]` when `readdir` throws
  (`frontend/src/lib/models/backlinks.ts:96-98`). (6) While a filter is set,
  a short neutral label beside each filtered figure, and in the Writing
  Goals tab, says so, for example "Counting selected documents"; the exact
  wording is for the feature spec. (7) A filter that matches no documents
  shows a real zero with that label and a line such as "No documents match
  your goal filter", distinct from a failure. (8) Failure states follow from
  this requirement: the daily figure reuses "Today's count is unavailable";
  the total goal shows an equivalent line, because `DataView.tsx:193-195`
  has no unavailable state today. Colours are neutral (red is reserved).
  [US-34]
- FR-80: A document MUST have a status only when the writer chooses one or a
  source provides one explicitly (for example a Scrivener import). Added
  2026-11-02 (owner decision, reversing OQ-93). (a) Nothing assigns a
  default status; a document with no stored status reads as "No status"
  everywhere it is shown: the sidebar control, the Organizer card and
  filter, the query builder, smart folders, the goal filter and the status
  roll-up. (b) The statuses offered MUST be exactly the project's own list
  (`config.statuses`); a project that defines none offers none, and the
  built-in list "Draft", "In review", "Published" is no longer offered
  anywhere. The query builder's separate multi-select "Statuses" field
  (`resource.statuses`, FR-26 of Feature 86) already offers only the
  project's list and is unchanged. (c) A writer MUST be able to add, remove and reorder a project's
  statuses after creation in Project Settings; today only creation from a
  project type or a Scrivener import sets them. Editing the
  project's status list is allowed on a paired device, as editing the
  subtype list is; it is not one of the paired-device limits. (d) A stored status that is
  not in the project's list MUST stay visible on the document, marked as
  not in the current list, and MUST NOT be offered in filter lists. (e) No
  stored file is migrated or rewritten; the only writes are the writer's own
  saves of a document's status or of the project's list. Feature record:
  `specs/features/explicit-document-status.md`. [US-35]
  Gate 1, 2026-11-02: (b) and (c) clarified by owner decision; Blank and
  other project types that seed no statuses start with none (no default is
  seeded).

- FR-202: A writer MUST be able to use motif and tale type as fields in a smart
  folder or query, to find every variant with a given motif or tale type across
  narratives, by the exact tag. A match by code prefix (for example every "ATU 5")
  is new work and is later: the first version uses the existing field queries
  only. [US-51] (Added 2026-11-12. Concept v1: "Motif and tale type usable in
  smart folders". Triage finding, 2026-11-12: smart folders find exact tags
  today; the feature spec confirms this for the code-and-name option strings with
  a test. OQ-231 query part, Owner decision, Gate 1, 2026-11-12.)
- FR-203: A writer MUST be able to lay out variants in the Organizer grid with
  rows or columns by motif or tale type, over a narrative folder, a folder and its
  subfolders, or a smart folder (FR-176 to FR-178). A variant with several motifs
  or several tale types MUST appear in each matching cell (FR-179). [US-51]
  (Added 2026-11-12. Concept v1. Feature 109.)
- FR-204: A writer MUST be able to find a variant by the code or name of a motif or
  tale type through search. The module MUST add its own index step for its tag
  fields (a module `indexSteps` entry), run by the shared derived-index rebuild
  (`reindex` and the importers); switching the module off MUST stop it, and the
  tags stay stored. [US-51] (Added 2026-11-12. Concept v1: "and search". OQ-231
  search part, Owner decision, Gate 1, 2026-11-12. Read, not run: the
  shared rebuild runs enabled modules' index steps.)
- FR-205: A project type, built-in or writer-made, MUST be able to start a new
  project with the folklore module on (the `modules` record of FR-163), the
  Narrative and Variant subtypes and the teller, date and place fields seeded
  (FR-192), and the motif and tale-type lists in place but with no entries from a
  published index. A built-in project type named "Folklore collection" MUST ship
  with the module on, the Narrative and Variant subtypes, those fields, both
  lists empty, and a seeded arrangement grouped by motif (FR-184). A type change
  MUST NOT affect an existing project. [US-51] (Added 2026-11-12. Concept v1.
  The pattern is FR-163 and FR-184. Adoption risk in the concept: if setting up a
  first narrative costs more than a spreadsheet row, writers will not switch.
  OQ-234, Owner decision, Gate 1, 2026-11-12. Triage finding: the FR-135 blocker
  cited when OQ-234 was raised is stale; `modules` and `arrangements` on
  ProjectTypeSchema already ship (FR-163, Feature 109).)
- FR-206: A writer MUST be able to read a comparison on a phone-width screen: the
  variants stacked, each under its own header, with no variant hidden. Support on
  Android MUST NOT be claimed until a recorded device run showed it. [US-51][US-52]
  (Added 2026-11-12. Concept v1: side by side needs width, so the phone layout
  comes after the desktop layout. The pattern is FR-186. The Project Settings
  phone layout pass is the cautionary precedent. OQ-229, Owner decision, Gate 1,
  2026-11-12; needs a device run.)
- FR-207: A writer SHOULD be able to import a motif list or a tale-type list from a
  CSV file with a code column and a name column, so that a writer can bring an
  index they are licensed to use. The import MUST add new entries only and leave
  the rest, MUST show a preview of what will be added before anything is written,
  and a file that cannot be read in full MUST write nothing. The product MUST state
  that the writer is responsible for the licence of an index they bring. This is
  a version 2 requirement. [US-51] (Added 2026-11-12. Concept v2. OQ-232, Owner
  decision, Gate 1, 2026-11-12: options (a) and (c). The size of a list the
  import must accept is set from a measurement in the feature spec.)
- FR-208: A writer MAY be able to mark the passage of a telling where a motif
  appears. A motif mark MUST be an annotation with a motif marker, as a claim is an
  annotation with a claim marker (FR-164), reusing the anchor, detached state and
  panel. This is a version 2 requirement. [US-51] (Added 2026-11-12. Concept v2:
  "passage-level motif marks". The owner decision of 2026-11-12 is that the first
  tags attach to the whole variant, so this is separate from FR-197. OQ-233, Owner
  decision, Gate 1, 2026-11-12. Whether a passage mark also sets the variant-level
  tag was not decided; the v2 feature spec settles it.)

- FR-259: A writer MAY be able to unmerge: restore the merged-away documents and remove their text from the target, using the recorded lineage. This is a version 2 requirement. [US-56] (Added 2026-11-16. Concept v2. Milestone: v2.)
- FR-260: A writer MAY be able to split at a selection: the selected range becomes its own document and the text before and after it stays in place. This is a version 2 requirement. [US-55] (Added 2026-11-16. Concept v2. Milestone: v2.)
- FR-265: A writer MAY be able to split and merge Sources, once rules exist for their attachments and for their excerpts. Until then Sources are refused (FR-261). This is a version 2 requirement. [US-55][US-56] (Added 2026-11-16. Owner decision, Gate 2, 2026-11-16: a v2 feature for splitting and merging Sources. Read 2026-11-16: a Source has one rich-text body plus an ordered list of image and audio attachments in its sidecar `attachments` array, with files inside its own `resources/<id>/`; an excerpt is an annotation with a `target`, a text excerpt is marked in the Source body and an attachment excerpt carries a locator and no mark (`docs/features/sources.md`, `docs/features/annotations.md`). The open questions are OQ-266 to OQ-268 and must be resolved before this is broken into tasks. Milestone: v2.)

## Constraints

- Folder names carry no application semantics: any folder layout is valid,
  and no folder is protected from rename, delete, move, or reordering. A
  Workspace-folder invariant was considered earlier in the product's
  history and was deliberately removed; it is not planned to return as a
  special-named-folder mechanism.
- The single-canonical-revision invariant must hold at all times; no
  feature may leave a resource with zero or more than one canonical
  revision.
- Resource identity must remain independent of on-disk path for the life of
  the project; no feature may rely on path as identity.
- Data crossing the HTTP/transport boundary must be validated before the
  rest of the app trusts it, as Zod schemas already do at the filesystem
  persistence boundary (`frontend/src/lib/models/schemas.ts`); scope,
  failure semantics, and rollout are settled in OQ-31/32/33, and the
  measured gap and the crash it caused are recorded in
  `specs/features/trash-ui/follow-up-work.md` FU-10.
- The desktop build must remain fully functional with no network access and
  no account. Home-network serving (FR-66 to FR-68) is optional and off by
  default, so it adds no requirement to this build's default behaviour;
  its pairing gate is consistent with this wording: a per-device pairing
  credential is not an account (resolved: OQ-69).
- Home-network serving (FR-66 to FR-68) must not depend on hosted
  authentication, Postgres or SMTP, and must not change how encryption
  (FR-25) works. A device is unreachable-by-default and gets access only
  through the pairing in FR-67; the first version offers plain HTTP only,
  and its network-trust warning is part of the requirement (FR-68). The
  promise when two of the writer's devices save the same resource is "last
  save wins, and the product says so" (resolved: OQ-68); what the code does
  in that case has not been measured, and a two-client save test must
  demonstrate it before the promise is treated as met. The desktop app's own
  window is exempt from pairing (resolved: OQ-70); each limitation on a
  paired device (project deletion, unlocking, locking, encryption changes
  and permanent deletion from the Trash) is a desktop-side setting the
  writer switches on or off, all on by default (Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'); resolved: OQ-76 to OQ-85), superseding in part the
  fixed limits of 2026-10-09 (OQ-73, OQ-75). The product
  promises no availability beyond the desktop app being open, awake and on
  the same network (resolved: OQ-71).
- A CLI import path from Scrivener (`.scriv`) now exists (FR-42, shipped
  2026-09-12), and a writer-facing UI import path for the Electron desktop
  build has since shipped alongside it (FR-43, shipped 2026-09-13); a CLI
  and Electron desktop UI import path from Word/DOCX projects now exists too
  (FR-33, shipped 2026-09-13), and hosted web and native Android still have
  no UI import path of their own for either source format — both FR-43 and
  FR-33 are scoped to the Electron desktop build only (see Out of Scope
  (Deferred)).
- Compile is export-only and must never mutate revisions or project state.
- Full-text search indexes and searches only each resource's canonical
  revision today; retained revisions remain browsable and diffable but are
  not searchable until FR-29 ships.
- `frontend/src/lib/models/previews.ts` (image/audio/text preview
  generation) has zero production consumers; no requirement in this spec
  relies on it, and it must not be described as a shipped capability.
- End-to-end encryption (FR-25) is offered only on desktop and native
  Android; the hosted deployment excludes it behind a fail-closed,
  server-side gate (`crypto/encryption-availability.ts`). Offering it on
  hosted before the model layer runs client-side would be a padlock whose
  key the server holds, so the gate is deliberate rather than a gap to
  close.
- The on-disk layout uses UUID-named directories for path-independent
  identity; this is a known tension with the "open your folder and see your
  files" ownership claim and is not resolved by this spec.
- Any hosted/multi-device work must not compromise the local-first, no-account
  desktop experience that is the stated basis for adoption. Hosted and
  Android work is not gated on desktop adoption metrics: both are timeboxed
  to a fixed calendar horizon and pursued as parallel-track investment
  alongside desktop work.
- Observability: the product collects no telemetry and must continue to collect
  none — there is no analytics or crash-reporting dependency in the tree, and the
  only outbound call on the desktop path is the opt-in GitHub release check.
  Diagnostics are a local log file (`app.getPath("logs")/getwrite.log`). A hosted
  deployment may add server-side health checks and structured logs, but nothing
  that reports a local user's activity off their machine.
- Performance: no performance budget is currently measured anywhere — there are
  no latency targets, benchmarks, or performance gates in CI. The one identified
  scaling limit is the whole-file JSON inverted index, which is expected to
  bottleneck on large projects (FR-31). This constraint records the absence
  deliberately: a target nobody measures is not a commitment, and any future
  budget should arrive with the measurement that enforces it.
- Hosted GetWrite's data model must support multi-device sync for a single
  writer without supporting multi-user collaboration on a shared project;
  see FR-32.
- Access to an encrypted project's files when no usable key is available for
  it in this process — no keyring has been established, an established
  keyring has been explicitly locked, or an established, unlocked keyring
  simply holds no key for that particular project — must fail closed with a
  signal the caller can act on, in both directions — never return the
  undecrypted envelope bytes as though they were readable content, and never
  let a write land inside a sealed project as plaintext. This makes
  concrete, for this no-usable-key case specifically, the fail-closed
  default `docs/standards/security.md` already states; it is not a new
  principle. The write direction is the more serious of the two: a read with
  no usable key merely hands back unusable ciphertext bytes, while such a
  write both exposes plaintext inside a project marked encrypted and
  destroys the ciphertext it overwrites, with no way back short of
  restoring from a backup outside this system. Added 2026-10-18 (Feature
  89): a locked-access error (`ProjectLockedError`,
  `MissingProjectKeyError`) MUST NOT be swallowed on the way to an empty
  result, per `docs/standards/failure-visibility.md`. Read, not run:
  `readFolderTree` (`frontend/src/lib/models/folder-utils.ts`) has a bare
  `catch {}` that discards every error, including these (POS note
  note_36a47f66); which callers are exposed was not surveyed. [US-30]

  Measured 2026-09-17 (static reading of source, not exercised): `adapterFor`
  in `frontend/src/lib/models/crypto/workspace-adapter.ts:84` returns the
  plain inner adapter whenever `!keyring || keyring.isLocked()`, for every
  path including a sealed project's files, with no error and no signal that
  decryption was skipped — this is the read gap. Separately, on the write
  side, `mutatingAdapter` (`frontend/src/lib/models/io.ts:227-229`) calls
  `assertWritable(...)` — the mid-conversion write barrier, not a
  key-availability check — and then `currentAdapter()`, which under a
  keyring with no usable key resolves through the same pass-through above;
  no write path checks key availability at all. Four sites confirmed by
  static reading to reach a sealed project's files this way: `updateSidecarCore`
  (`frontend/src/lib/models/resource-crud-core.ts:409-430`), whose
  `readSidecar(...).catch(() => null)` at line 409 swallows the parse error
  thrown on envelope bytes and merges the update over an empty object,
  discarding every pre-existing sidecar field in the plaintext write that
  follows; `writeSidecar` (`frontend/src/lib/models/sidecar.ts:170-171`),
  whose plaintext write at line 170 commits before `bumpMetadataRevision` at
  line 171 can throw; `rescanEntityAcrossProject`
  (`frontend/src/lib/models/indexer-queue.ts:310-341`), whose read failures
  degrade silently so it persists over `meta/index/mentions.json` at line
  341; and the CLI's `reindex` command (`cli/src/commands/reindex.ts`, 150
  lines total), which contains no key-availability check anywhere in the
  file. Also measured: every non-marker file under a sealed project is an
  envelope, not only prose content — `listProjectFiles`
  (`frontend/src/lib/models/crypto/convert-project.ts:270-300`) excludes
  only the project marker and conversion marker — so an incident with no
  usable key can corrupt an index, a sidecar, or a manifest as readily as a
  resource's text.

  Measured 2026-09-17, further
  (`frontend/src/lib/models/crypto/keyring-session.ts:47-48,58-60,217-220`):
  `!keyring` is not a rare edge relative to `keyring.isLocked()` in this
  codebase. The module-level session reference
  (`let session: Keyring | null = null;`) starts `null`, is assigned only on
  unlock, and `lockSession()` discards it entirely
  (`session?.lock(); session = null;`) rather than leaving a locked
  `Keyring` object in place. `getSessionKeyring()` therefore returns `null`
  both before any unlock in a given server process and after an explicit
  lock, so the two most common no-usable-key states in this process are
  both `!keyring`, not `keyring.isLocked()` on a retained object. This is
  why the constraint above is framed around "no usable key is available,"
  which covers `!keyring`, `keyring.isLocked()` on a retained object, and an
  unlocked keyring with no key for a specific project, rather than around
  "locked," which names only one of those states — and, per this
  measurement, the least commonly reached one in this process. None of this
  establishes why the write path has no key-availability check, or why
  `lockSession` discards the reference rather than leaving a locked object
  in place; both are unverified and this spec does not assert intent behind
  either.

- Progress and diagnostics (FR-46 to FR-50) must have no AI or network
  dependency. Red is reserved for canonical and position state and must not
  be used for goal progress or diagnostic flags; heuristic flags (for example
  filter words, passive voice) are observations, not errors. Any new
  persisted data (per-resource goal, daily log, diagnostic metrics) must be
  validated in `frontend/src/lib/models/schemas.ts`. Any persisted data these
  features add to an encrypted project must go through the encrypting adapter
  and fail closed when no usable key is available, per
  `docs/standards/security.md` and the no-usable-key constraint above; the
  mention index (`indexer-queue.ts`, `reindex` CLI) is the precedent.

- Split and merge (FR-232 to FR-265; concept `specs/features/split-at-cursor/split-at-cursor.pitch.md`) change documents
  but never revision rules: each document keeps exactly one canonical revision,
  a revision is never copied between documents, and a merged-away document is
  kept until the writer removes it. Each split or merge is one operation that
  leaves no document half-changed, writes through the storage adapter, raises
  the locked error on a locked project and fails closed on an encrypted project
  with no usable key. Lineage and merged marks are new persisted data and must
  be validated in `frontend/src/lib/models/schemas.ts`. The "ask each time"
  carry-over dialog is the owner's answer of 2026-11-16 and is not to be
  replaced by a silent default.

## Out of Scope (Deferred)

- Plain-text file import as an import file type (FR-48, resolved: OQ-48).
  No such path exists today (`resource/upload` accepts image and audio
  only); it is a later addition, not built now, and would count toward the
  daily log as additions once added.
- A keyboard-operable equivalent for dragging a node on the entity
  relationship graph (FR-40, resolved: OQ-6). A keyboard-only user cannot
  reposition a node; the synchronized accessible list remains the
  unaffected read path for every node and edge.
- A roster-row equivalent of the Remove Entity action (FR-41, resolved:
  OQ-10). The action lives only in the entity's own sidebar view; the
  roster (FR-38) remains read-only.
- Carrying Scrivener snapshots across as GetWrite revisions, importing
  Research-folder media, and importing the project's Trash, as part of
  Scrivener import (FR-42/FR-43, resolved: OQ-13). Import is scoped to the
  project's binder — Draft, user-created top-level folders, and text
  documents in Research (widened 2026-09-11 at the Feature 31 feature-spec
  gate) — plus document text, synopsis/notes, status, keywords, and custom
  metadata fields; these three content types (snapshots, Research media,
  Trash) are wanted later but not decided or built now.
- Scrivener 2 project support and Windows-authored `.scriv` project support
  for Scrivener import (FR-42/FR-43, resolved: OQ-16). Only Scrivener 3,
  Mac-authored projects are supported; this is an explicit, documented gap,
  not a rejection.
- Scrivener UI import (FR-43) on hosted web and native Android (resolved:
  OQ-18). Hosted web has no existing multi-file/directory upload or zip
  mechanism to build on (`app/api/resource/upload` is single-file), and
  native Android has no directory-picking precedent; a future requirement
  would be needed for either. FR-43 is scoped to Electron desktop only;
  this deferral is not a permanent exclusion.
- Comments, tracked changes, and images/embedded media as part of
  Word/DOCX import (FR-33, resolved: OQ-20). Text, heading/paragraph
  structure, bold/italic, footnotes, and basic document properties (title,
  author) carry over; these three content types are deferred, not decided
  against.
- Word/DOCX import (FR-33, resolved: OQ-21) on hosted web and native
  Android. FR-33 ships a CLI command and an Electron desktop UI together
  in its first delivery; either other platform would need a future
  requirement of its own.
- Repeatable Word/DOCX import — re-running import to merge into or
  refresh an already-imported GetWrite project (FR-33, resolved: OQ-23).
  Import is one-shot only, mirroring FR-42/FR-43's resolved OQ-12 and
  FR-44's Scrivener-scoped precedent.
- Native Android transport parity for the Trash UI (FR-28, resolved:
  OQ-29). FR-28 ships on hosted web and Electron desktop, which share the
  Next API routes; a `createTransport` + `native-*-backend.ts` pair for
  restore/purge (per ADR-021) would be needed for native Android and is
  deferred, not rejected. As of 2026-09-16 this deferred work is underway
  (see OQ-29's update); it moves out of this list once shipped.
- [Later] Hosted multi-tenant access and cross-device sync as a shipped,
  user-facing product (foundations exist per ADR-017–ADR-022; not shipped).
- [Later] Native Android packaging, signing, and distribution as a shipped
  release channel. The in-process app itself is complete — 15 native
  transport backends collapse every client→server call in-process, a real
  Capacitor filesystem bridge, native bootstrap, and a `build:native`
  static-export pipeline, running inside a real Gradle project
  (`android/android/{build,settings}.gradle`, `app/build.gradle`) — but
  `pnpm --filter getwrite-android build` is a placeholder log statement and
  CI exercises only that placeholder, not a real packaged build.
- Multi-user real-time collaborative editing, and multiple users on a
  shared project generally — a permanent non-goal, not a future milestone
  (resolved: see Non-goals and Constraints).
- [Exploring] Mobile/tablet-optimized responsive layout as a complete
  experience (partial implementation exists).
- [Exploring] Expanded resource-template CLI command set (export/import to
  `.zip`, scaffold, `--vars`, inspect, validate, preview, version,
  changeset) — this exists in the source tree (`cli/src/templates.ts`) but
  is not wired into the shipped `getwrite-cli` binary and is reachable only
  from tests (see FR-19). Correction, 2026-10-08: `templates save-from-resource`
  is the one exception; it is now a registered command in the shipped
  `getwrite-cli` (merged to `main` 2026-10-08); the other helper subcommands remain unbundled.
- Resource subtype follow-ups (FR-57 to FR-62, resolved: OQ-58, OQ-60, OQ-62,
  OQ-63, OQ-65; Owner decision, Gate 1, 2026-10-08), deferred or excluded
  from the first slice: a rename operation for subtypes (renaming is remove
  plus add); restricting built-in (default-schema) fields by subtype; the import
  pipelines assigning a subtype; and which built-in project types should
  ship a subtype list (no built-in type ships one yet, a deferred content
  decision). These are deferred, not decided against.
- Repair of text resources that already lack an initial canonical revision
  (copies and duplicates made before FR-64 is met, and any other
  revision-less text resource), whether by healing on open, detection, or a
  repair command (FR-64, resolved: OQ-65; Owner decision, Gate 3,
  2026-10-08). FR-64 fixes copy and duplicate going forward only; a repair
  command is a follow-up feature, and the documented workaround is to
  duplicate the resource again after the fix and work in the new copy (a
  revision-less resource that is not a copy has none in this feature). A
  read-only count over the repo's own `projects/` store on 2026-10-08 found
  11 of 160 text resources with no revision directory, all in one project,
  none with "copy" in its name; how they came to lack one was not
  established. This is deferred, not decided against.
  Update, 2026-10-08: the CLI repair is no longer deferred; it is FR-65
  (shipped and merged to `main`, 2026-10-08). What remains deferred is
  healing such a resource automatically when it is opened or edited in the app, and detecting it in
  `doctor`. The cause of the 11 has since been investigated (see FR-65): they
  are text resources created on that project's first day, 2026-05-13, before
  creation wrote a revision (commit `93fcab45`), for which no revision was
  saved by hand; they are not copies. 9 of the 11 are empty and 2 have
  content. A read-only scan of the owner's `~/Documents/GetWrite` workspace
  found the same 11 in that project's copy there and none in its other three
  projects (132 text resources scanned).
- Home-network serving, deferred parts (FR-66 to FR-68; Owner decisions,
  2026-10-09). Headless, Docker and NAS delivery of the same capability
  (there is no Dockerfile or self-host guide in the repo today, read, not
  run). TLS for the home-network connection: the first version is HTTP-only
  with a plain statement to the writer that it is for trusted networks. A
  household of separate people sharing one install, and any collaboration
  between people, stay out of scope as permanent non-goals. These are
  deferred, not decided against, except collaboration, which is a permanent
  non-goal. The native Android app as a client of the desktop's shared
  projects (resolved: OQ-74; Owner decision, 2026-10-09): the first version
  is browser-only. The owner wants Android-as-client followed up as soon as
  possible after home-network serving ships; this is a stated priority, not a
  schedule or a commitment to a date. Android runs its data layer in-process,
  so pointing it at a desktop server would be a different mode.
- Annotations on image and audio resources (FR-90; Owner decision,
  2026-11-04): later.
- Rich-text annotation bodies (FR-83; Owner decision, 2026-11-04): the
  body is plain text at launch.
- (The Inbox moved into scope 2026-11-09; see US-48 and FR-151 to FR-162.)
  Sources and an Inbox folder, which are expected to be excluded from compile
  by default through FR-81 and FR-82, are separate features and not part of
  this work (Owner direction, 2026-11-04).
- Margin notes beside the text for annotations (FR-84, resolved: OQ-135; Owner
  decision, Gate 1, 2026-11-04): a later enhancement. At launch annotations are
  shown in an annotations panel at every screen width.
- Jumping to the annotated passage from an annotation-body search hit, reusing
  mention jump (FR-88, resolved: OQ-136; Owner decision, Gate 1, 2026-11-04): a
  later follow-up. At launch a hit opens the resource.
- Sources interface, excerpts, citations and bibliography, and the module
  contribution seam (FR-110; Owner batching, 2026-11-04, note_31c82491): a
  later run. Video attachments on a Source (FR-106; Owner decision,
  2026-11-04): later. Inheritance of folder fields by documents (FR-99; Owner
  decision 5, 2026-11-04): not at launch.
- Opt-in "include folder notes as a section introduction" in compile (FR-96,
  resolved: OQ-141; Owner decision, 2026-11-07): later. At launch folder notes
  are excluded from compile and export.
- Scrivener folder-metadata mapping (resolved: OQ-142; Owner decision,
  2026-11-07): later. At launch the import report states folder metadata was not
  imported.
- Built-in fields beyond notes on folders (FR-97, resolved: OQ-143; Owner
  decision, 2026-11-07): later, no commitment. A reviewed built-in set of folder
  subtypes (FR-98, resolved: OQ-137): later, after owner review of names.
- A per-Source or project switch for spell check, prose diagnostics and mention
  detection of Sources (FR-109, resolved: OQ-146; Owner decision, 2026-11-07):
  later.
- Linking a Source to an entity (FR-104, FR-139, resolved: OQ-151, OQ-162; Owner
  decisions, 2026-11-07): later, not Run C.
- A generic module storage channel, survey Shape B (FR-131, resolved: OQ-154;
  Owner decision, 2026-11-07): deferred. The trigger before any second module is
  a spike: one route over `mutateSidecar`, then `test:sharing-smoke` and the
  encryption tests.
- A citations index and a "cited in" listing of the passages that cite a Source
  (FR-123, resolved: OQ-168; Owner decision, 2026-11-07): deferred.
- A resource-type scope for custom fields, `appliesToTypes` (FR-134, resolved:
  OQ-158; Owner decision, 2026-11-07): deferred; revisit if a second type needs
  it.
- A project-type key that names modules (FR-135, resolved: OQ-159; Owner
  decision, 2026-11-07): deferred; whether an older build may refuse a newer
  saved type file, or the schema becomes tolerant, is decided before any such key
  is added.
- Sidecar-key lifecycle and text-bodied predicate refactors, survey Shape C
  beyond the derived-index rebuild (FR-126, resolved: OQ-160; Owner decision,
  2026-11-07): not in Run C.
- Citations rendered as footnotes or a bibliography in compile and export
  (FR-124; Owner batching, 2026-11-04, note_31c82491, row G): a later run. This
  run's citations are not compiled or exported.
- Claim ledger, folklore variants and motifs (note_31c82491, row F): a later
  run, built on Sources and annotations.
- Module-contributed resource types, runtime loading of module code and
  third-party plugins (FR-125, FR-129; plugin line, owner): not planned. Other
  first-cut exclusions of FR-129 are confirmed by the owner (OQ-169, 2026-11-07),
  except per-project switching of editor schema extensions, pending OQ-170.
- Annotations on image and audio resources (FR-90, FR-118): still out of scope;
  an excerpt of an attachment is recorded by locator alone.
- Video attachments, a web clipper and PDF excerpt import (note_31c82491,
  runway 13): later.
- (Moved into scope 2026-11-08; see US-47 and FR-146 to FR-150.) Image resources
  show "Unable to load image." on Android (POS task_fed2906c;
  `specs/features/sources-module-seam/experiments.md`, "Wave 2 Android image
  display"): a separate, pre-existing failure, not part of FR-141 to FR-145.
- A desktop global shortcut for capture (FR-152; Owner decision, 2026-11-04,
  note_a0e40319): later. On Windows and Linux closing the window quits the app (no
  tray), and macOS keeps running only with `keepRunningWhenWindowClosed`, which
  limits what a global shortcut can do.
- `getwrite-cli capture` (FR-152; Owner decision, 2026-11-04, note_a0e40319):
  later. Today's CLI commands are doctor, project, prune, qa, reindex,
  repair-revisions, screenshots and templates.
- A web clipper (FR-154; Owner decision, 2026-11-04, note_a0e40319, runway 13):
  later.
- Convert an Inbox item to a Source (FR-158; Owner decision, 2026-11-04,
  note_a0e40319): later. A Source is its own resource type, and a type
  conversion does not exist today.
- Combine several Inbox fragments into one (FR-158; Owner decision, 2026-11-04,
  note_a0e40319): later, after merge (runway 2).
- Citation formatting and a bibliography at compile (FR-175; note_31c82491,
  runway 11, build-order item 12): later, a compile-dialog option. Not part of the
  claim ledger.
- Folklore variants, motif and tale-type tagging, and spread over place and
  time (FR-175; note_31c82491, runway 14 to 16, build-order item 11): later. They
  are batched with the claim ledger in run F but are their own features, built
  on Sources. Variants, motif and tale-type tagging are specified in FR-190 to
  FR-209 (US-51, added 2026-11-12); spread over place and time (runway 16) is still
  later.
- Spread over place and time, variants on a map or timeline (FR-201; runway 16,
  concept `specs/features/folklore-variants/folklore-variants.pitch.md`): later, its own feature.
  It reads the teller, date and place fields of FR-192.
- A bundled or preloaded motif or tale-type index such as ATU or Thompson
  (FR-196, FR-201; Owner decision, 2026-11-12, ideation): not in the first
  version. The ATU index (Uther, 2004) is under copyright and the copyright
  status of Thompson's Motif-Index has not been checked. A writer may import a
  list they are licensed to use: FR-207.
- A text diff of variants, aligning them or highlighting word changes (FR-201;
  concept `specs/features/folklore-variants/folklore-variants.pitch.md`): not planned.
- Sharing the comparison view with the writer's own drafts, Alternates (FR-201;
  runway 3): later, not part of this feature.
- Web clipper and PDF excerpt import (FR-175; runway 13): later.
- Assigning a claim to a reviewer, comments on a claim, or claims shared
  between writers (FR-175): later. Annotations are notes to self, not
  collaboration.
- Writer-editable claim statuses, and seeding the claim status list from a project
  type (FR-166; Owner decision, Gate 1, 2026-11-10, OQ-189 and OQ-201): later.
  The first cut has the fixed list Unverified, Verified, Disputed and Needs
  review; project-type seeding waits for the editable list.
- Status and Source as query or smart-folder fields for claims (FR-171; OQ-195):
  later. Only the claim statement is searchable.
- Claims on Source attachments (FR-164; OQ-199): later, by the mark-less pattern
  attachment excerpts use.
- Several Sources per claim, and a supports, disputes or mentions stance on a link
  (FR-165; OQ-190): later. Today two sources are two claims.
- A compile report of unverified claims, or an export of the ledger (FR-172;
  OQ-194): later. Nothing about claims appears in compile or export.
- Derived, read-only rows from entity mentions, so that "where does each
  suspect appear" needs no tagging (FR-189; Owner, 2026-11-04, note_57b557f0
  "Later"): later. Read-only because mentions are detected, not authored; no
  drag into such an axis (FR-182).
- Creating a new document from an empty grid cell with that row's and column's
  values preset (FR-189; Owner, 2026-11-04, note_57b557f0 "Later"): later.
- A date or in-world-order axis, a Timeline comparison mode and a richer date
  model (FR-189; note_31c82491, build-order items 8 and 9): later.
- Structure packs and a beats overlay on the grid (FR-189; runway 7): later.
- A "Move to..." menu on each grid card, naming a row and column, as a drag-free
  path (FR-187; OQ-214, Owner decision, Gate 1, 2026-11-11): later. The first cut
  has ARIA grid semantics, arrow-key movement and the `@dnd-kit` keyboard drag.
- Number (as ranges), free-text and date axes on the grid (FR-178, FR-189;
  OQ-204, Owner decision, Gate 1, 2026-11-11): later. Bucket boundaries and
  exact-value grouping are not defined.
- A stored order per grid cell (FR-179, FR-189; OQ-206, Owner decision, Gate 1,
  2026-11-11): later. Order within a cell follows tree order.
- Importing a writer's own `.csl` style file, importing references (BibTeX,
  CSL-JSON, DOI lookup) into a Source's citation fields, and citations in the
  Compile Entity Resources dialog and in export (FR-229; concept
  `specs/features/citations-at-compile/citations-at-compile.pitch.md`, v2): later. The podcast and script
  compile formats (Run G's other half) are a separate run (Owner answer,
  2026-11-14). Citations and bibliography at compile are specified in FR-210 to
  FR-231 (US-53, US-54, added 2026-11-14).
- Unmerge, restoring the merged-away documents and removing their text from the
  target (FR-259; concept `specs/features/split-at-cursor/split-at-cursor.pitch.md`, v2): later.
- Split at a selection, so the selected range becomes its own document
  (FR-260; concept v2): later.
- Splitting and merging Sources, with rules for their attachments and excerpts
  (FR-265; Owner decision, Gate 2, 2026-11-16): later, v2.
- Keeping several live versions of a scene (Alternates, runway 3), reconciling
  edits between devices, and moving text between documents other than by split
  and merge (FR-255; concept "What This Is Not"): not planned for this feature.
  Split and merge are specified in FR-232 to FR-265 (US-55, US-56, added
  2026-11-16).
