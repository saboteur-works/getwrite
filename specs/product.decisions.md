# Product decisions

Resolved questions moved out of the product spec, and four out of the concept, on 2026-12-22, in their own words. A tag gives the date the answer was first recorded there, from git history; an earlier decision date is stated in the text.

### Migration from Scrivener/Word

- Decision: an importer is wanted, but as a *future*
  feature, not near-term. Placed in the Later milestone above.
  - Amended 2026-09-11 (owner decision, owner-supplied): reversed for Scrivener — now committed, in-progress work (FR-42 In Progress, FR-43 Next, FR-44 Later; `specs/product/getwrite.md`). Word/DOCX stays Later, unchanged (FR-33).
- Tag: (Owner, 2026-08-24)
- Evidence: owner decision, taken during the onboarding triage; moved from the concept's Open Questions.

### Hosted/Android sequencing

- Decision: timeboxed to a fixed calendar horizon in
  parallel with desktop work, *not* gated on desktop adoption metrics.
- Tag: (Owner, 2026-08-24)
- Evidence: owner decision, taken during the onboarding triage; moved from the concept's Open Questions.

### Hosted multi-user model

- Decision: sync yes, collaboration no. One writer may reach
  their projects from multiple devices; two people never edit one project. This
  closes the multi-user question and opens a new design gap: an offline
  conflict/merge model for a single writer across devices.
- Tag: (Owner, 2026-08-24)
- Evidence: owner decision, taken during the onboarding triage; moved from the concept's Open Questions.

### Metadata annotation

- Decision: manual annotation is the settled design. Automatic
  inference/extraction stays out of scope. This is no longer treated as an open
  assumption, though it remains a risk the owner has knowingly accepted (see
  Caveats).
- Tag: (Owner, 2026-08-24)
- Evidence: owner decision, taken during the onboarding triage; moved from the concept's Open Questions.

### Should the entity relationship graph's (FR-39) edges come from derived co-occurrence, explicit writer-authored typed links, or both — and if authored links are in scope, what relationship-type schema?

- Decision: Both. FR-39 carries derived co-occurrence edges and
  explicit, writer-authored typed relationship edges together, and the two
  MUST be visually distinguishable wherever both appear on the graph. The
  relationship-type schema itself (its shape, and where it persists) is not
  decided here and remains open — see OQ-3.
  - Reopened 2026-10-01: This resolution ("both, co-equal") no longer
    reflects current product direction — FR-39 was amended to make authored
    relationship edges primary, with co-occurrence's continued role (removed,
    demoted, or kept as one of several customizable types) left undecided at
    the time this note was written. The text above is preserved as the
    historical record of what was originally resolved, not deleted or silently
    replaced. See OQ-50 (resolved).
- Tag: (Owner, 2026-09-07)
- Evidence: Co-occurrence requires no new persisted data: `MentionIndex`
  is keyed by `resourceId`, each `MentionRecord` carries `entityId` +
  `resourceId` + `offsets`, and `invertMentionIndex` already produces the
  entity-keyed view (`frontend/src/lib/models/mention-index.ts:16-28,67-79`)
  — "which entity pairs share a resource" is a pure derivation over data
  already on disk. Authored typed links do not fit `EntitySidecarFieldsSchema`
  (`frontend/src/lib/models/schemas.ts:333-336`), which is `entityKind` +
  `aliases` — one entity's own declaration, not a directed typed edge between
  two entities — so they need a new top-level persisted structure alongside
  `meta/index/mentions.json` / `meta/backlinks.json`. Neither
  `specs/features/entity-layer.md:193-194` nor
  `specs/features/entity-roster.md:135-136` scoped this in; this product spec
  is the first rung to settle it.
  - Impact: FR-39.
- Answers: OQ-2

### When a writer drags a node (FR-40), does the drag only reposition that one node, or does it drive the graph's `d3-force` simulation live so neighbouring nodes respond?

- Decision: Static reposition. Dragging moves only the dragged node;
  neighbours do not respond, and no live force simulation runs during or
  after a drag. `computeGraphLayout` keeps its existing contract — the
  simulation is stopped immediately and advanced a fixed 300 synchronous
  ticks, remaining a pure, deterministic function of its inputs. The
  accepted trade-off: because neighbours do not respond, dragging a node
  stretches its edges rather than letting the layout relax around the new
  position. The live alternative was available and costed, not dismissed —
  `d3-force@3.0.0` as installed does support it (`fx`/`fy` position pinning,
  plus `restart()`/`alphaTarget()`), and 3 of the 34 tests in
  `frontend/tests/component/EntityGraphCanvas.test.tsx` read rendered
  coordinates. Neither of those facts was weighed as better or worse than
  the static approach — no comparison of look, feel, or performance between
  the two was measured.
- Tag: (Owner, 2026-09-09)
- Evidence: `frontend/components/WorkArea/Views/EntityRelationshipGraphView/EntityGraphCanvas.tsx:249-257`
  (fixed-tick, non-live layout); `frontend/node_modules/d3-force/src/simulation.js:53-56,66-67`
  (`fx`/`fy` pinning and `restart()`/`alphaTarget()` as installed);
  `frontend/tests/component/EntityGraphCanvas.test.tsx` (3 of 34 tests read
  rendered coordinates).
  - Impact: FR-40.
- Answers: OQ-4

### Should a dragged arrangement survive a view switch or a reload?

- Decision: No — positions stay ephemeral; nothing is persisted. This
  confirms the existing answer rather than changing it: FR-40 as already
  written, and FR-13 with its resolved OQ-2 in
  `specs/features/entity-relationship-graph.md`, already say this. The
  question was raised and deliberately closed in favour of the status quo,
  so a later reader sees it was considered rather than overlooked. The
  accepted limitation stands: a manual rearrangement does not survive a
  reload or a view switch. No amendment to FR-13, the CLAUDE.md glossary, or
  the canvas's design comment is needed.
  - Reopened 2026-10-01: This resolution no longer reflects current product
    direction — FR-40 was amended to require that a dragged position be able to
    persist across reloads. The text above (including its characterization of
    `specs/features/entity-relationship-graph.md`'s own OQ-2 as settled) is
    preserved as the historical record, not deleted or silently replaced; that
    feature spec is not itself edited by this amendment. See OQ-51 (resolved).
- Tag: (Owner, 2026-09-09)
- Evidence: `specs/features/entity-relationship-graph.md:120,157-162`
  (OQ-2, resolved: positions are ephemeral).
  - Impact: FR-40.
- Answers: OQ-5

### Does dragging a node need a keyboard-operable equivalent?

- Decision: No, not at this ship — recorded explicitly as out of scope
  rather than left silent (see Out of Scope). `docs/standards/accessibility.md`
  states WCAG 2.1 AA as the working target, and drag-movement alternatives
  are WCAG 2.2 SC 2.5.7, which is absent from that standards file. The graph
  feature already rejected novel canvas keyboard affordances as its
  accessibility mechanism in favour of the synchronized accessible list (that
  feature spec's own resolved OQ-4). Consequence: a keyboard-only user cannot
  reposition a node. They retain full read access to every node and edge
  through the accessible list, which is unchanged — repositioning is the
  only thing lost, and it alters nothing about the data the graph presents.
- Tag: (Owner, 2026-09-09)
- Evidence: `docs/standards/accessibility.md` (WCAG 2.1 AA target); WCAG
  2.2 SC 2.5.7 is not referenced anywhere in this repository's standards;
  `specs/features/entity-relationship-graph.md` (OQ-4, resolved: synchronized
  accessible list as the accessibility mechanism).
  - Impact: FR-40.
- Answers: OQ-6

### When removing an entity's declaration (FR-41), what does the authored-edge-deletion choice default to, and is the choice shown at all when the entity has zero authored edges?

- Decision: The choice defaults to keeping the edges, matching the
  product-wide rule that removing an entity leaves its edges, backlinks, and
  mentions untouched. The choice is not shown at all when the entity has zero
  authored edges, since offering it would be inert.
- Tag: (Owner, 2026-09-10)
- Evidence: No UI for this action exists yet; `entity-relationships.ts`
  has no bulk-delete-by-entity operation today, only per-edge
  `createEntityRelationship`/`removeEntityRelationship`.
  - Impact: FR-41.
- Answers: OQ-7

### Is removing an entity's declaration (FR-41) reversible or confirmed before it acts, and should edges deleted this way be recoverable?

- Decision: The action requires confirmation via the existing
  `ConfirmDialog` component before acting, following the precedent of project
  deletion (`ManageProjectMenu.tsx:127`) rather than the immediate,
  unconfirmed single-edge removal `EntityRelationshipsSection.tsx:141-146`
  otherwise uses — this action's broader blast radius warrants the heavier
  precedent. There is no undo, and edges deleted via the "delete" choice are
  not recoverable: no trash-like holding area is introduced for
  `meta/relationships.json`, consistent with the existing product-wide
  absence of edge soft-deletion (edges are never trashed anywhere).
- Tag: (Owner, 2026-09-10)
- Evidence: `trash.ts` (soft-delete for resources and sidecars only, no
  equivalent for `meta/relationships.json`); `ManageProjectMenu.tsx:127`
  (confirmation precedent for a broad, destructive action);
  `EntityRelationshipsSection.tsx:141-146` (immediate, unconfirmed single-edge
  removal precedent).
  - Impact: FR-41.
- Answers: OQ-8

### Should removing an entity's declaration (FR-41) clear aliases, or leave them dormant as today's field-clearing path does — and should that existing path's dormant-alias behavior change to match?

- Decision: FR-41 clears aliases as written. The existing path —
  clearing the Entity Kind field directly in `EntitySection.tsx` — remains
  unchanged and distinct, keeping aliases dormant per its current documented
  behavior. Two entry points exist deliberately with different outcomes: the
  Remove Entity action is the complete one; field-clearing stays the lighter,
  intentionally partial one.
- Tag: (Owner, 2026-09-10)
- Evidence: `EntitySection.tsx`'s `withEntityKind` doc comment (clearing
  `entityKind` "never touches `aliases` — they stay dormant on the resource
  until `entityKind` is set again").
  - Impact: FR-41.
- Answers: OQ-9

### Where does the Remove Entity action (FR-41) live — the entity's own sidebar view, a roster row, or both?

- Decision: The sidebar only. The roster (FR-38) remains read-only;
  adding a roster-row equivalent is deferred (see Out of Scope).
- Tag: (Owner, 2026-09-10)
- Evidence: FR-38 ("The roster is read-only... MUST NOT introduce any
  new entity-declaration mechanism"); `EntitySection.tsx` (existing sidebar
  surface for entity declaration and editing).
  - Impact: FR-41.
- Answers: OQ-10

### Is "In Progress" the right milestone for Scrivener import (FR-42), or should it sit in "Next" instead?

- Decision: "In Progress" is confirmed. Owner decision (2026-09-11):
  FR-42 stays in In Progress.
- Tag: (Owner, 2026-09-11)
- Evidence: The owner decision recorded 2026-09-11 says only that
  "importing projects is now being started," which is ambiguous between this
  spec's two committed-but-not-shipped milestones. "In Progress" was chosen
  here because the spec already uses that label loosely for committed,
  near-term work regardless of how much of it is actually built (FR-26 sits
  in In Progress despite the concept recording its underlying capability as
  "not started"), which matches "being started" more closely than "Next."
  - Impact: FR-42's milestone placement, and by extension its priority
    relative to FR-26/FR-27 (the rest of In Progress) versus FR-28/FR-29/FR-39
    through FR-41 (Next).
- Answers: OQ-11

### Is Scrivener import (FR-42) a one-shot conversion, or must it be repeatable — e.g. re-run against the same `.scriv` project after the writer has made further changes in Scrivener, or resumed after a partial import?

- Decision: One-shot. Owner decision (2026-09-11): each import creates
  a fresh GetWrite project; import needs no notion of a prior import's
  identity or diffing against it. Repeatable import (re-import or merge into
  an existing project) is deferred, not dropped — it is recorded as a
  separate requirement, FR-44, in Later Requirements.
- Tag: (Owner, 2026-09-11)
- Evidence: none recorded separately from the decision.
  - Impact: FR-42, FR-43, FR-44.
- Answers: OQ-12

### Which Scrivener-project content beyond the Draft binder's folder structure and each document's text must also come across on import — the project's revision history (per-document `Snapshots/<UUID>.snapshots/*.rtf`), per-document synopses and notes, keywords/labels/status, custom metadata fields, Research-folder media, and/or the project's Trash?

- Decision: Owner decision (2026-09-11): beyond binder structure and
  document text, import MUST also bring across each document's synopsis and
  notes, status, keywords, and custom metadata fields, mapped onto
  GetWrite's metadata layer. Scrivener snapshots → GetWrite revisions,
  Research-folder media, and the project's Trash are deferred, out of FR-42's
  scope — recorded in Out of Scope (Deferred) so they stay visible.
  Refined 2026-09-11: Research text documents are imported; only Research
  media is deferred.
- Tag: (Owner, 2026-09-11)
- Evidence: A real `.scriv` project (`import-inputs/The SF Sideshow.scriv`,
  Scrivener 3.5.2, gitignored/private, examined for structure only, never for
  content) shows document bodies stored as RTF under `Files/Data/<UUID>/`,
  per-document synopsis/notes sidecar files, and per-document revision
  history under `Snapshots/<UUID>.snapshots/*.rtf` — content types beyond
  binder structure and document text that a writer may reasonably expect to
  carry over but which this spec does not decide.
  - Impact: FR-42.
- Answers: OQ-13

### Does Scrivener import (FR-42) run through the app's UI, the CLI, or both?

- Decision: CLI first. Owner decision (2026-09-11): the first
  deliverable is a CLI command (FR-42); a writer-facing UI import flow is a
  follow-up requirement, FR-43, in Next Requirements — not built alongside
  FR-42, and not shipped at launch.
- Tag: (Owner, 2026-09-11)
- Evidence: Consistent with how FR-19's template CLI already ships
  CLI-only with no UI or HTTP route.
  - Impact: FR-42, FR-43.
- Answers: OQ-14

### What must Scrivener import (FR-42) do when it encounters content it cannot convert — a document format, a compile setting, or a feature with no GetWrite equivalent?

- Decision: Owner decision (2026-09-11): skip the unconvertible item,
  continue importing the rest of the project, and produce a report the
  writer can read after the import listing what was skipped.
- Tag: (Owner, 2026-09-11)
- Evidence: none recorded separately from the decision.
  - Impact: FR-42, FR-43.
- Answers: OQ-15

### Which Scrivener format and platform variants must import (FR-42) support — Scrivener 2 projects as well as Scrivener 3, and projects authored on Windows as well as Mac?

- Decision: Owner decision (2026-09-11): support Scrivener 3,
  Mac-authored projects only. Scrivener 2 projects and Windows-authored
  projects are an explicit, documented gap — deferred, not rejected — and are
  recorded in Out of Scope (Deferred).
- Tag: (Owner, 2026-09-11)
- Evidence: This spec's one grounding example
  (`import-inputs/The SF Sideshow.scriv`) is a Scrivener 3.5.2, Mac-authored
  project; Scrivener 2 and 3 use different project formats, and a
  Windows-authored `.scriv` project has not been surveyed against this
  example.
  - Impact: FR-42, FR-43.
- Answers: OQ-16

### Now that FR-42's CLI dependency has shipped, should FR-43 (the Scrivener UI import flow) move out of Next Requirements into a different milestone, or stay in Next?

- Decision: (owner decision, 2026-09-12) FR-43 moves from Next
  Requirements into In Progress Requirements, with its start gated on OQ-18's
  resolution. OQ-18 is resolved in this same decision, so that gate is
  satisfied and FR-43 sits in In Progress now.
- Tag: (Owner, 2026-09-12)
- Evidence: FR-43's original rationale for sitting in Next rather than In
  Progress was that "the CLI command it depends on has not yet shipped"
  (owner decision, 2026-09-11, OQ-14). FR-42 merged to main 2026-09-12
  (`f12745de`), so that stated blocker no longer holds.
  - Impact: FR-43's milestone placement, and by extension its priority
    relative to the rest of Next (FR-28, FR-29, FR-39 through FR-41) versus In
    Progress (FR-26, FR-27).
- Answers: OQ-17

### Which platform(s) must the Scrivener UI import flow (FR-43) support, and how does the source `.scriv` project reach the conversion on each?

- Decision: (owner decision, 2026-09-12) Electron desktop first;
  hosted web and native Android UI import are deferred, not permanently
  excluded (see Out of Scope (Deferred)). Mechanism: a native OS directory
  picker running in the Electron main process (precedent:
  `electron/src/main.ts`'s `getwrite:choose-workspace-dir` IPC handler using
  `dialog.showOpenDialog({ properties: ["openDirectory"] })`, exposed via
  `electron/src/preload.ts`), with the picked `.scriv` path handed to the
  already-shipped `importScrivenerProject` conversion through a trusted
  main-process path — not by the renderer sending a filesystem path to a Next
  API route, since `docs/standards/security.md` §2 "Never Trust a
  Client-Supplied Path" forbids that. The exact handoff design is a
  feature-level decision, not decided here.
- Tag: (Owner, 2026-09-12)
- Evidence: The shipped CLI importer (FR-42) reads the `.scriv` source by
  filesystem path through `frontend/src/lib/models/io.ts` —
  `scrivx-parser.ts`, `binder-mapper.ts`, and `import-scrivener-project.ts`
  all import from `../io`. GetWrite ships on three platforms with different
  filesystem access models: hosted web (a server-side filesystem/object-store
  backend per request, tenant-scoped), Electron desktop (a local Next
  standalone server with direct `node:fs` access), and native Android
  (Capacitor, no `node:fs`, every client-to-server call collapsed in-process
  per ADR-021). A browser file picker yields no filesystem path for the
  hosted-web case, and a `.scriv` project is a directory bundle rather than a
  single file, which a standard file input does not hand over as a path
  either; neither case has an existing multi-file/directory upload or zip
  mechanism to build on (`app/api/resource/upload` is single-file), and
  native has no directory-picking precedent, which is why both remain
  deferred rather than resolved here.
  - Impact: FR-43.
- Answers: OQ-18

### What is a "Word/DOCX project" as an import source for FR-33 — one `.docx` split into multiple GetWrite resources, a folder of `.docx` files each becoming its own resource, or both?

- Decision: (owner decision, 2026-09-13) Both source kinds are
  supported and auto-detected: (a) a single `.docx` file, split into
  multiple GetWrite resources, and (b) a folder of `.docx` files, imported
  one resource per file with the folder's subdirectory structure mirrored as
  GetWrite folders. For case (a), the default split point is Heading 1; the
  split level is configurable to another heading level or to no split at
  all. A document with no headings at the chosen level imports as a single
  resource, and the import report records that.
- Tag: (Owner, 2026-09-13)
- Evidence: `frontend/src/lib/models/scrivener/binder-mapper.ts` maps an
  explicit Scrivener Binder tree (Draft, top-level folders, Research) onto
  GetWrite folders/resources — that structure comes for free from Scrivener's
  own project format. A `.docx` file (or a plain folder of them) carries no
  equivalent explicit multi-resource structure; Word's own outline/heading
  levels are the closest analogue, and this spec does not decide whether they
  should be read as split points.
  - Impact: This decides the entire shape of the importer. If the source is
    a single `.docx`, the importer needs a splitting rule (e.g. at Heading 1,
    at a page break, at a section break) with no obvious default — Word has no
    binder-like structure the way a `.scriv` project does, so there is no
    Scrivener-equivalent document boundary to carry over. If the source is a
    folder of separate `.docx` files, the importer instead needs a decision
    about whether the folder's own directory structure becomes GetWrite folders
    (mirroring how FR-42 carries over Scrivener's binder folders) or every file
    lands flat. Left undecided, a feature spec would have to invent this
    boundary itself.
  - Owner: Product owner.
- Answers: OQ-19

### For FR-33, which content within a Word/DOCX source carries over, and which is deferred — headings/structure, bold/italic and other character/paragraph formatting, comments, tracked changes, footnotes, images/embedded media, and document properties (author, title, custom fields)?

- Decision: (owner decision, 2026-09-13) Text, heading/paragraph
  structure, and bold/italic carry over — matching FR-42's fidelity bar —
  plus footnotes and basic document properties (title, author). Comments,
  tracked changes, and images/embedded media are deferred. Where footnotes
  and document properties land in GetWrite's data model is a feature-spec
  decision, not decided here.
- Tag: (Owner, 2026-09-13)
- Evidence: `frontend/src/lib/models/scrivener/rtf-to-tiptap.ts` is
  narrowly scoped to the RTF control words FR-42's own source material
  actually used (bold/italic, `\line`/`\par`, `\'XX` hex escapes, `\field`
  flattening) rather than full RTF fidelity — the same document-by-document
  scoping choice would need to be made for `.docx`'s OOXML markup, and no
  survey of a real `.docx` project's markup (comments, tracked changes,
  footnotes, embedded media) has been done the way
  `import-inputs/The SF Sideshow.scriv` grounded FR-42/OQ-13.
  - Impact: FR-42's own content scope (OQ-13) took a real owner decision to
    pin down piece by piece (text, synopsis/notes, status, keywords, custom
    metadata in; snapshots, Research media, Trash out). FR-33 has had no
    equivalent pass. Word/DOCX-specific content types with no Scrivener
    analogue — tracked changes, comments, footnotes — aren't even covered by
    that precedent and need their own call.
  - Owner: Product owner.
- Answers: OQ-20

### What delivery surface(s) does FR-33 ship on — CLI first (as FR-42 did, per resolved OQ-14), desktop UI, or both from the start — and on which platforms (Electron desktop, hosted web, native Android)?

- Decision: (owner decision, 2026-09-13) CLI and Electron desktop UI
  ship together in FR-33's first delivery, not CLI-first as FR-42/FR-43
  sequenced. The desktop UI follows FR-43's pattern: a native picker running
  in the Electron main process, with the source path never crossing into
  the renderer or reaching a Next API route (`docs/standards/security.md`
  §2). Hosted web and native Android DOCX import are deferred.
- Tag: (Owner, 2026-09-13)
- Evidence: `docs/standards/security.md` §2; FR-42's resolved OQ-14
  (CLI-first sequencing) and FR-43's resolved OQ-18 (Electron-desktop-only UI,
  native-picker mechanism) are the only precedent this product has for
  sequencing and platform scope on an importer; neither commits FR-33 to the
  same path.
  - Impact: Determines sequencing (a single deliverable vs. a CLI-then-UI
    split mirroring FR-42/FR-43) and which platforms need a source-selection
    mechanism at all. If a desktop UI is in scope, the same constraint FR-43 had
    to design around applies: a renderer MUST NOT send a filesystem path to a
    Next API route (`docs/standards/security.md` §2, "Never Trust a
    Client-Supplied Path") — FR-43 resolved this via a native OS picker running
    in the Electron main process handing the path to the conversion through a
    trusted main-process path, never through the renderer or an API route
    (resolved OQ-18). Whether that same mechanism, a different one, or none (CLI
    only) applies to FR-33 is not decided.
  - Owner: Product owner.
- Answers: OQ-21

### Does FR-33 reuse Scrivener import's skip-and-report model — a post-import report file listing unconvertible content — for content it cannot carry over?

- Decision: (owner decision, 2026-09-13) Same skip, continue, and
  report principle as FR-42/FR-43 (resolved: OQ-15), but with a
  DOCX-specific report whose sections reflect DOCX content — it does not
  reuse Scrivener's eight-section list as-is. Whether the report-writing
  code is shared with `import-report.ts` is a feature-spec decision.
- Tag: (Owner, 2026-09-13)
- Evidence: `frontend/src/lib/models/scrivener/import-report.ts`
  (`buildImportReport`/`writeImportReport`, fixed eight-section report written
  to `<projectRoot>/scrivener-import-report.txt`) is the only precedent in
  this codebase for a post-import report; nothing commits FR-33 to reusing its
  shape, its file-naming convention, or its section list.
  - Impact: FR-42/FR-43 (resolved OQ-15) commit to skip, continue, and
    report rather than abort on unconvertible content, and
    `frontend/src/lib/models/scrivener/import-report.ts` is a working
    implementation of that pattern. Reusing or diverging from it changes what a
    Word/DOCX-import feature spec needs to design from scratch versus adapt.
  - Owner: Product owner.
- Answers: OQ-22

### Does FR-33 create only a fresh GetWrite project (one-shot, no merge/re-import — mirroring FR-42's resolved OQ-12), and which project type does the new project use?

- Decision: (owner decision, 2026-09-13) One-shot only, mirroring
  FR-42/FR-43's resolved OQ-12: each import creates a fresh GetWrite project
  and refuses a non-empty destination; repeatable DOCX import is out of
  scope. The writer picks the destination project's project type at import
  time — a CLI flag and a UI choice — from the existing project types, with
  a default. Which type is the default is a feature-spec decision.
- Tag: (Owner, 2026-09-13)
- Evidence: `frontend/src/lib/models/scrivener/import-scrivener-project.ts`
  refuses a non-empty pre-existing `projectRoot` and always creates a fresh
  project (one-shot); `getwrite-config/templates/project-types/*.json` is the
  existing project-type mechanism FR-33 would need to select from, or extend,
  for a Word/DOCX-sourced project.
  - Impact: FR-42 resolved this for Scrivener (one-shot; repeatable import
    deferred to FR-44) but nothing in this spec states the same for Word/DOCX.
    Separately, `getwrite-cli project create` and `import-scrivener-project.ts`
    both need to know which project-type spec (`getwrite-config/templates/
    project-types/`) shapes the destination project's config, statuses, and
    metadata schema — Scrivener import builds this from the source project's
    own Binder/metadata; a `.docx` source has no equivalent self-describing
    project-type signal.
  - Owner: Product owner.
- Answers: OQ-23

### Is the Trash UI (FR-28) scoped to the currently open project, or does it browse deleted resources across every project workspace-wide, and where does it live in the app?

- Decision: (owner decision, 2026-09-14) Trash is per project. A Trash
  view lives inside an open project and shows only that project's `.trash/`.
  There is no workspace-wide aggregation. Exactly where it appears in the
  project UI is a feature-spec decision.
- Tag: (Owner, 2026-09-14)
- Evidence: `frontend/src/lib/models/trash.ts`'s `trashPaths(projectRoot)`
  computes `.trash/resources` and `.trash/meta` relative to one project root
  only; no code anywhere aggregates trash state across more than one project.
  - Impact: `trash.ts`'s `trashPaths` is keyed by a single `projectRoot`; a
    per-project surface is a straightforward list view reachable from within an
    open project (e.g. alongside the resource tree or Start-page project
    actions), while a workspace-wide surface would need a new cross-project
    registry that reads every project's `.trash/` directory and nothing like
    that exists today. This decides the surface's information architecture
    before a feature spec can lay it out.
  - Owner: Product owner.
- Answers: OQ-24

### Does the Trash UI (FR-28) offer bulk actions — "empty trash"/ purge-all, multi-select restore or purge — and is there any automatic retention window or auto-purge?

- Decision: (owner decision, 2026-09-14) Bulk actions are in:
  multi-select restore, multi-select permanent delete, and "Empty trash".
  There is no automatic retention or auto-purge; nothing in Trash is ever
  deleted without an explicit writer action.
- Tag: (Owner, 2026-09-14)
- Evidence: `frontend/src/lib/models/trash.ts`'s `purgeResource` takes one
  `resourceId` at a time; no `purgeAll`/`emptyTrash` function exists.
  `pruneExecutor.ts` (the one existing automatic-deletion mechanism in the
  product) prunes old non-canonical _revisions_, not trashed resources — there
  is no analogous auto-purge job for `.trash/` anywhere in the codebase.
  - Impact: Today's model layer has no bulk primitive at all: a writer
    recovering from an accidental multi-resource delete, or wanting to clear
    trash entirely, would need one action per resource unless a feature spec
    adds a bulk operation. Whether trashed items expire on their own also
    determines whether "permanently purge" in FR-28's own wording is the only
    way anything ever leaves trash.
  - Owner: Product owner.
- Answers: OQ-25

### What does the product promise when a writer deletes a folder — are its contents cascade-soft-deleted into Trash along with it, or does today's gap (folders aren't soft-deleted at all) stay as-is until a separate requirement addresses it?

- Decision: (owner decision, 2026-09-14) Fix folder deletion inside
  FR-28. Deleting a folder MUST soft-delete the folder and everything
  beneath it (nested folders and resources) into the project's Trash instead
  of orphaning the contents. Trash MUST represent a deleted folder with its
  contents so it can be restored as a unit, and it MUST be possible to
  restore or permanently delete that folder together with its contents.
  Whether individual items inside a trashed folder can be restored on their
  own is a feature-spec decision.
- Tag: (Owner, 2026-09-14)
- Evidence: The only client-side delete function,
  `frontend/src/lib/api/resources.ts`'s `deleteResource`, and the only
  delete route, `frontend/app/api/resource/[resource-id]/delete/route.ts`, are
  both resource-shaped — the route reads a sidecar for the given id and calls
  `softDeleteResource`, which moves a sidecar from `meta/` and files under
  `resources/` whose name contains the id. Folders live in a separate
  `folders/`-tree structure that `trash.ts` never touches, so invoking the
  existing "delete" context-menu action (`ResourceContextMenu.tsx`,
  `AppShell.tsx`'s `handleResourceAction`) on a folder id finds no matching
  sidecar or `resources/` entries to move and instead only removes the folder
  from Redux/on-disk folder-tree state — its contained resources are not
  cascade-soft-deleted, moved to `.trash/`, or reported anywhere. This is a
  real, pre-existing gap: `getwrite-cli doctor` (`cli/src/commands/doctor.ts`)
  exists specifically to detect "orphaned resources/folders" left over from
  exactly this kind of gap.
  - Impact: This determines whether FR-28's Trash UI needs to represent
    deleted folders as a first-class trash entry (with their former contents
    nested under them for restore) or whether folder deletion remains entirely
    outside this requirement's scope, leaving today's gap unaddressed.
  - Owner: Product owner.
- Answers: OQ-26

### What must the Trash UI (FR-28) do about a restore whose original parent folder no longer exists, or whose restore destination collides with an existing resource of the same name?

- Decision: (owner decision, 2026-09-14) A restore never blocks. If the
  original parent folder no longer exists, the item goes to the project root.
  If the name collides at the destination, it gets a suffix; the exact suffix
  wording is a feature-spec decision. The UI MUST tell the writer when an item
  was relocated or renamed on restore.
- Tag: (Owner, 2026-09-14)
- Evidence: `restoreResource`'s own doc comment: "If multiple resource
  filenames exist in the trash, restores the first match" — the function does
  not check whether the resource's original parent folder id still exists in
  the current folder tree, and performs no check for a same-named entry
  already occupying the restore destination before calling `rename()`.
  - Impact: Restore either needs a defined fallback (e.g. restore to
    project root, or block with a writer-facing choice) for a missing parent
    folder, and a defined collision policy (overwrite, rename, or refuse) for a
    same-name clash — neither exists today, so a feature spec would otherwise
    invent both silently.
  - Owner: Product owner.
- Answers: OQ-27

### Beyond deleting the resource's own trashed content and sidecar, what should "permanently purge" (FR-28) actually remove, and does it need a confirmation step?

- Decision: (owner decision, 2026-09-14) A permanent delete MUST
  require explicit confirmation and MUST remove everything associated with
  the resource: the trashed resource files, its sidecar, all its revisions,
  and its entries in the inverted index, backlinks, the mention index, and
  any authored relationship edges naming it (as source or target). A resource
  that was an entity is covered by the same sweep. Emptying Trash and
  multi-select delete confirm once for the whole batch. Today
  `softDeleteResource` doesn't move revisions to `.trash/`; where revisions
  live while trashed is a feature-spec decision, but the purge sweep MUST end
  with none remaining.
- Tag: (Owner, 2026-09-14)
- Evidence: `frontend/src/lib/models/trash.ts`'s `purgeResource` deletes
  only `<projectRoot>/.trash/meta/resource-<id>.meta.json` and
  `<projectRoot>/.trash/resources/<id>-*` — it never calls into
  `revision-manager.ts`, `indexer-queue.ts`, `backlinks.ts`,
  `mention-index.ts`, or `entity-relationships.ts`. Revisions under
  `revisions/<resourceId>/v-<N>/` are not moved to `.trash/` by
  `softDeleteResource` in the first place, so they remain at their original
  path, still keyed to the deleted resource's id, both before and after
  purge.
  - Impact: A writer reasonably expects "permanently purge" to mean the
    resource is gone everywhere, but today it is not: `purgeResource` only
    `rm`s the sidecar and resource files already sitting in `.trash/`. It never
    touches the resource's revision history, its entries in the inverted index,
    backlinks, or the entity mention index, or any authored relationship edges
    naming it — all of which persist on disk indefinitely, unreferenced, after
    a purge. A feature spec needs a decision on whether purge should also sweep
    these, which changes its blast radius and whether a confirmation dialog
    (as FR-41's Remove Entity action uses) is warranted.
  - Owner: Product owner.
- Answers: OQ-28

### Which platform(s) does the Trash UI (FR-28) ship on at first delivery — hosted web, Electron desktop, native Android, or all three — and what transport parity (ADR-021) does that require?

- Decision: (owner decision, 2026-09-14) FR-28 ships on hosted web and
  Electron desktop, which share the Next API routes. Native Android parity (a
  `createTransport` + `native-*-backend.ts` pair per ADR-021) is deferred,
  not rejected.
  - Update (2026-09-16): The deferred native Android parity work is now
    underway. `native-trash-backend.ts` exists today only as a stub whose
    `list`/`restore`/`purge` each reject as not supported on this platform; the
    seam around it (`native-trash-backend.web-stub.ts`, the
    `turbopack.resolveAlias` entries) is already in place. This does not
    reverse the 2026-09-14 decision — it is the deferred work being taken up,
    not a new decision.
- Tag: (Owner, 2026-09-14)
- Evidence: Across `frontend/src/lib/api/*`, `frontend/src/store/
  transport/*`, and `frontend/app/api/*`, the only trash-related code in the
  entire tree is the single delete route
  (`app/api/resource/[resource-id]/delete/route.ts`); there is no HTTP route,
  `lib/api/trash.ts`, or `native-*-backend.ts` for `restoreResource` or
  `purgeResource` — both model functions are reachable today only from tests,
  not from any client, on any platform.
  - Impact: No restore or purge transport exists on any platform today, so
    this decides real scope: a desktop-first slice needs only a local HTTP
    route (or direct model call) plus UI, while day-one parity across all three
    platforms means designing native `createTransport`/`native-*-backend.ts`
    counterparts for restore and purge alongside the UI, following the pattern
    Feature 33 and later features already established for other entity/mention
    reads.
  - Owner: Product owner.
- Answers: OQ-29

### When a resource is restored from Trash, should the product also restore other resources' `ResourceRef` fields that were nullified when it was deleted, or leave them permanently null?

- Decision: (owner decision, 2026-09-14) Restore MUST re-link
  references. At delete time the product MUST persist a record of exactly
  which other sidecars and fields `nullifyResourceRefs` cleared. On restore,
  every recorded reference that is still in its cleared `{ id: null, name }`
  state MUST be pointed back at the restored resource. A reference that has
  changed since MUST be left alone and reported to the writer. That record is
  purged with the resource. Where the record is stored is a feature-spec
  decision.
- Tag: (Owner, 2026-09-14)
- Evidence: `frontend/src/lib/models/trash.ts`'s `nullifyResourceRefs` is
  called from the delete route before `softDeleteResource`, patching every
  sidecar's `ResourceRef` values that match the deleted id to `{id: null,
  name}`; `restoreResource` contains no corresponding re-link step, and no
  record of which sidecars were patched by a given deletion is persisted
  anywhere for a later restore to consult.
  - Impact: Today, deleting a resource nullifies every other resource's
    reference to it (`{id: null, name}` retained in place) but restoring it does
    not reverse that nullification — a writer who deletes and then restores a
    resource would find it back in the tree with its own content intact, but
    every place that used to point to it still shows a broken/nulled reference.
    Whether restore should re-link those references, and how it would even find
    them (nothing records which references were nullified by which deletion),
    is undecided.
  - Owner: Product owner.
- Answers: OQ-30

### Does the transport-boundary validation invariant bind only the current HTTP transport, or every transport that crosses a serialization boundary — including a future sync transport and the hosted path?

- Decision: (owner decision, 2026-09-16) The invariant binds the current
  HTTP transport only. The hosted path is already covered because it is itself
  HTTP. A future sync transport is explicitly named as deferred and out of
  scope, not silently unbound. ADR-021's in-process native transport crosses no
  serialization boundary and is unaffected either way.
- Tag: (Owner, 2026-09-16)
- Evidence: ADR-021's `createTransport` collapse means every client→server
  call already resolves HTTP-vs-native through one seam; the native path
  returns in-process objects and crosses no serialization boundary, so it is
  unaffected either way. No sync transport exists yet to test either reading
  against.
  - Impact: Determines whether the invariant is written narrowly (HTTP
    only) or broadly (any serialization boundary). A narrow reading could leave
    a future sync transport unvalidated by default; a broad reading commits
    work not yet designed to a guarantee before its shape is known.
  - Owner: Product owner.
- Answers: OQ-31

### Under this invariant, is a validation failure always a rejection, or do the existing per-module degrade-by-design contracts in `frontend/src/lib/api/` survive unchanged?

- Decision: (owner decision, 2026-09-16) A validation failure follows the
  module's existing contract — reject where the module already rejects,
  degrade where it already degrades — but is always surfaced (logged/reported)
  so malformed data never propagates silently. This deliberately preserves the
  existing per-module UX distinctions — e.g. `lib/api/trash.ts` rejects because
  a degrade-to-empty listing would be indistinguishable from a real empty
  trash, while other modules degrade so one failed section does not take down
  a view. The always-surface half requires plumbing that does not exist today.
- Tag: (Owner, 2026-09-16)
- Evidence: Error-handling contracts already differ deliberately across
  `frontend/src/lib/api/` modules per the codebase's own documented
  conventions (see CLAUDE.md's Store/Transports notes on `lib/api/trash.ts`
  vs. its siblings).
  - Impact: `lib/api/trash.ts` rejects on any transport failure by design,
    since a degrade-to-empty listing would be indistinguishable from a real
    empty trash, while several sibling modules degrade by design instead.
    Deciding "validation failure = reject" uniformly would flatten that
    distinction; deciding it per-module leaves the invariant's failure
    semantics as fragmented as today's error handling.
  - Owner: Product owner.
- Answers: OQ-32

### Is the transport-boundary validation invariant retroactive over the 39 existing `response.json()` call sites in `frontend/src/lib/api/`, or forward-only for new code?

- Decision: (owner decision, 2026-09-16) Staged by cost. Tier 1 — call
  sites whose response shapes already have a reusable Zod schema in
  `frontend/src/lib/models/schemas.ts` — is remediated first: about 4 sites
  across 2 modules (`resources.ts` x3, `project-types.ts` x1). Tier 2 — sites
  whose shapes are API-only with no existing schema — is larger than
  originally framed: about 22 sites across 12 modules, of which only about 5
  sites (the four shapes named below) are scheduled now. The remaining
  deferred remainder was re-measured on 2026-09-17 (see Evidence) at 21
  unvalidated success-path sites across 12 modules: `resources.ts` (3),
  `entity-relationships.ts` (3), `editor-config.ts` (2), `tags.ts` (2),
  `mentions.ts` (2), `compile.ts` (2), `export.ts` (2), `encryption.ts` (1),
  `preferences.ts` (1), `entity-cooccurrence.ts` (1),
  `entity-mention-counts.ts` (1), `resource-excerpts.ts` (1). Three of these
  modules — `resources.ts`, `entity-relationships.ts`, `editor-config.ts` —
  were not named in the original 2026-09-16 deferred list above; of those,
  `resources.ts` and `entity-relationships.ts` are modules Feature 48 itself
  partially validated (it validated `resources.ts`'s create/uploadMedia/copy
  paths and left its three read paths bare, and validated
  `entity-relationships.ts`'s `list`/`listOrThrow` and left its three write
  paths bare). This remainder is tracked as a separately scheduled follow-up
  beyond the four Tier 2 shapes scheduled now. The four named Tier 2 shapes
  scheduled now are `ProjectApiEntry`, `EntityRelationshipEdge`,
  `TrashedResourceEntry`/`TrashedFolderEntry`, `EntityAliasTable`; note that
  `TrashedResourceEntry`/`TrashedFolderEntry` contributes zero unchecked call
  sites in practice, since `trash.ts` already guards all three of its call
  sites with a narrow-then-throw check. This is a deliberate staged rollout,
  so the invariant is understood as not yet fully true of the codebase while
  the deferred remainder is outstanding. One untested hypothesis for why the
  2026-09-16 deferred-list count (~17 sites/9 modules) differed from the
  2026-09-17 re-measurement (21 sites/12 modules): the original pass may have
  counted modules lacking an existing Zod schema rather than sites lacking a
  runtime check, which would miss a module like `editor-config.ts` that was
  never assigned to either tier. Re-running the original grep against the
  pre-Feature-48 tree would settle which explanation is correct.
- Tag: (Owner, 2026-09-16)
- Evidence: Measured at 2026-09-16 (pre-Feature-48): of 39
  `response.json()` calls across the 17 modules in `frontend/src/lib/api/`,
  26 return their parsed body via a bare `as` cast with no runtime check on
  the success path; 5 (`trash.ts` x3, `entity-relationships.ts` x2) already
  narrow the parsed body with `typeof`/`Array.isArray` guards and throw on a
  malformed shape before casting; 3 cast an error-body read
  (`encryption.ts:44`, `preferences.ts:63`, `resources.ts:201`); 5 read an
  error body with no cast (`projects.ts` x3, `editor-config.ts` x2).
  Re-measured at 2026-09-17, on `main` at commit 35353595, after Feature 48
  shipped: every `.json()` call site in `frontend/src/lib/api/` was
  enumerated and classified by whether its success path returns a cast body
  with no runtime check. The remaining unvalidated success-path sites total
  21 across 12 modules: `resources.ts` (3: `:291`, `:300`, `:313`),
  `entity-relationships.ts` (3: `:180`, `:198`, `:216`), `editor-config.ts`
  (2: `:59`, `:74`), `tags.ts` (2), `mentions.ts` (2), `compile.ts` (2),
  `export.ts` (2), `encryption.ts` (1: `:49`), `preferences.ts` (1),
  `entity-cooccurrence.ts` (1), `entity-mention-counts.ts` (1),
  `resource-excerpts.ts` (1). Separately, and not part of the 21, three
  error-body casts remain: `encryption.ts:44`, `resources.ts:209`, and
  `preferences.ts:63` (a dual-purpose read whose success return is counted
  in the 21 above).
  - Impact: A retroactive reading implies remediation work across 12
    existing Tier-2 modules (plus the 2 Tier-1 modules) before the invariant
    can be said to hold; a forward-only reading leaves the concrete failure
    already observed (`openProject`) unaddressed unless it is separately
    scheduled.
  - Owner: Product owner.
- Answers: OQ-33

### Does replacing the native Trash stub (OQ-29's deferred work) belong in the same unit of work as extracting the shared `*Core` module the HTTP restore/purge routes currently lack, or is the extraction a separable step done first?

- Decision: (owner decision, 2026-09-16) The `trash-core.ts` extraction
  and the native backend both live under the one feature spec, but the
  extraction is its own independently-mergeable task, landing first. This
  splits the bisect risk — a regression in the two shipped web/desktop routes
  stays separable from new native code — while keeping the two from drifting
  apart or being separately deprioritised. Supporting measurements taken
  during triage: the extraction is thin, not a refactor — in
  `app/api/project/[project-id]/trash/restore/route.ts` (129 lines), roughly
  57 lines are already transport-agnostic (`restoreOne(projectPath: string,
  id: string)` takes no `NextRequest`/`NextResponse` and does no HTTP work),
  with only ~40 lines of genuine HTTP glue (body parsing, `NextResponse`
  wrapping, `withStorageContext`); `.../purge/route.ts` has the identical
  shape; `.../trash/route.ts` (42 lines) holds roughly 5 lines of real logic.
  Existing coverage of the routes a lift would touch:
  `frontend/tests/integration/trash-routes.test.ts` (7 cases across all three
  routes) and `frontend/tests/integration/trash-legacy-layout.test.ts` (6
  cases) — structural coverage only; whether it exercises the branchier paths
  (relocated/renamed restores, the ordered purge sweep's retry path) was not
  confirmed. This decision deliberately diverges from the repo's own
  precedent: both comparable ADR-021 Phase 2 core lifts landed in the same
  commit as their native backends — `resource-crud-core.ts` in `d8570063`
  ("feat(task-3): native transport for resources + resource-excerpts"),
  alongside `native-resource-backend.ts`; and `project-crud-core.ts` in
  `61eb52bb` ("feat(task-2): native transport for projects +
  project-actions-controller"), alongside `native-project-backend.ts`. The
  owner chose to separate them here anyway, to keep a refactor of two
  shipped, working platforms bisectable from new-platform work.
- Tag: (Owner, 2026-09-16)
- Evidence: `app/api/project/[project-id]/trash/route.ts` (42 lines),
  `.../trash/restore/route.ts` (129 lines), and `.../trash/purge/route.ts`
  (129 lines) contain the per-item dispatch logic directly; no
  `trash-core.ts` exists in `frontend/src/lib/models/`.
  - Impact: The restore and purge orchestration (iterate requested ids,
    resolve each to a resource or folder, dispatch to the matching
    restore/purge function, assemble a per-item results array) lives only in
    `app/api/project/[project-id]/trash/restore/route.ts` and
    `.../trash/purge/route.ts` today, unlike every comparable native backend in
    this codebase, which shares a `*Core` module with its HTTP route. Writing
    the native backend directly against `lib/models/trash.ts` would duplicate
    that orchestration; lifting it into a shared core touches the two routes
    that already work in production on web and desktop. Bundling both changes
    into one unit of work carries regression risk for two platforms that
    currently function, in service of adding a third that does not yet work at
    all; treating them as separable steps changes sequencing and review scope
    for whoever picks up the feature spec and task list.
  - Owner: Product owner.
- Answers: OQ-34

### Should the native Trash backend, once implemented, match the "reject on any transport failure" contract `lib/api/trash.ts` already declares for its web/desktop siblings, or does native's current stub behavior (rejecting every call) set a different expectation worth preserving?

- Decision: (owner decision, 2026-09-16) The native backend adopts the
  same all-reject contract as `lib/api/trash.ts`: `list`/`restore`/`purge` let
  anything outside the per-item catch propagate as a rejected promise, while
  per-item failures continue to produce `{ ok: false, error }` entries exactly
  as the HTTP path does. This is not the obvious reasoning transferred
  unchanged — `lib/api/trash.ts`'s rejection rule is about result-shape
  ambiguity, not HTTP semantics: a caller cannot distinguish "the batch never
  ran" from "it ran and every item failed," and a degrade-to-empty listing is
  indistinguishable from a genuinely empty trash. That argument transfers to
  an in-process call unchanged. It is also the repo's established convention
  that a native backend mirrors its HTTP sibling per-method, evidenced by
  `native-entity-relationships-backend.ts`'s `listOrThrow`, which propagates
  precisely because its HTTP sibling does, while its sibling methods degrade
  because theirs do. The owner attached a condition: the feature spec (rung 4)
  MUST enumerate native's actual failure taxonomy against this contract
  before implementation — at minimum a missing project root, a Capacitor
  filesystem-bridge error, and a `PurgeSweepError` raised mid-sweep — since
  nobody has yet checked that an all-reject contract behaves sensibly for
  each. The stub's current unconditional reject is an artifact of being
  unimplemented (its own module doc says the real implementation is out of
  scope) and is not evidence of an intended contract.
- Tag: (Owner, 2026-09-16)
- Evidence: `frontend/src/store/transport/native-trash-backend.ts` (44
  lines) rejects unconditionally today, described in this document's Store
  section as "a deliberate stub," not an implementation of the eventual
  contract.
  - Impact: `lib/api/trash.ts`'s `list`/`restore`/`purge` all reject rather
    than degrade, on the reasoning that a degraded result (an empty list, a
    synthesized failure) would be indistinguishable from a real empty trash or
    a real per-item failure. A native implementation needs the same contract
    decided for it explicitly, rather than inheriting it by default from the
    stub it replaces.
  - Owner: Product owner.
- Answers: OQ-35

### Is `adapterFor`'s pass-through of the plain inner adapter when the keyring is absent or locked (`workspace-adapter.ts:84`) deliberate and load-bearing for the plaintext-conversion sweep, or an unintended gap in the fail-closed default this spec now states as a constraint? Separately, what should a failed locked read return to a caller — a typed error, a sentinel, or something else — and does each of the three call sites that currently compensate for this on their own (`loadProjectCore`, `listProjectsCore`, the CLI `doctor` command) then drop its own check, or keep it as defence in depth?

- Decision: (owner decision + measurement, 2026-09-17) Part (a),
  settled from evidence: the pass-through is **not** load-bearing. Traced
  2026-09-17: `convertProject`
  (`frontend/src/lib/models/crypto/convert-project.ts:164`) defaults to
  `getPlainStorageAdapter()` and never routes through `adapterFor`.
  `enableProjectEncryption`
  (`frontend/src/lib/models/crypto/enable-encryption.ts:94-101`) and
  `resumeInterruptedConversions` (same file, ~143) both require an unlocked
  session keyring before converting. `readTolerantly` only falls back to a
  plain read after a sealed read throws `EnvelopeFormatError`, which
  requires `adapterFor` to have already returned the encrypting adapter —
  i.e. an unlocked keyring; the locked branch at line 84 is never reached by
  this path. `project-marker.ts` and `name-index.ts` call the plain adapter
  directly by design, not via line 84. The real carve-out is not "line 84
  must pass through" but that the `!projectId` branch immediately after it
  (`workspace-adapter.ts:86-87`) must keep returning `inner` unconditionally,
  because workspace-level files — the keyring, the sealed name index,
  dot-prefixed at the tenant root — resolve there. A fix must change line
  84's behaviour only for paths that resolve to an actual project id. This
  risk does not extend to FR22 (`specs/features/end-to-end-encryption.md:146-148`,
  "interrupted conversion leaves the project openable, never
  half-readable"): that guarantee is delivered by `readTolerantly`, which as
  traced above only ever runs under an unlocked keyring, so the encryption
  spec's FR22 says nothing about readability while locked and making line 84
  fail closed cannot break it.

  Confidence limit: this was a static call-graph trace, not the live
  experiment the question originally named. Only `loadProjectCore` was
  confirmed broken by measurement; `listProjectsCore` and `doctor`
  short-circuit before reaching the adapter. Other readers — resource,
  revision, compile, export, search — were not checked and may share the
  same opaque-crash shape; a separate measurement of those readers is
  underway and its result is not yet known. Treat this as a known limit of
  the evidence, not a settled all-clear.

  Part (b), owner decision: a failed locked read throws a typed error from a
  fail-closed `adapterFor`, reusing the crypto layer's existing convention —
  `ProjectLockedError` / `MissingProjectKeyError`
  (`frontend/src/lib/models/crypto/adapter-selection.ts:50-74`), which exist
  today but are caught by no route or CLI command. The route catches it and
  returns a clean 4xx in place of `loadProjectCore`'s current HTTP 500.

  `listProjectsCore` and the CLI `doctor` keep their own existing checks as
  defence in depth rather than dropping them. Accepted trade-off: two
  mechanisms then assert the same fact and could drift apart over time; this
  was accepted deliberately, because each fails earlier and with a friendlier,
  more specific message than a generic locked-read error would give.
- Tag: (Owner, 2026-09-17)
- Evidence: Measured 2026-09-17: `adapterFor`
  (`frontend/src/lib/models/crypto/workspace-adapter.ts:84`) returns `inner`
  unconditionally when `!keyring || keyring.isLocked()`. The nearby
  `readTolerantly` function (same file, ~line 117) also falls back to a plain
  read, but only after a sealed read fails with `EnvelopeFormatError` and only
  when a conversion marker is present on disk — and that path runs under an
  unlocked keyring, since `adapterFor` already resolved the encrypting adapter
  to get there. That the two mechanisms are distinct is inference from reading
  the code, not a measurement of intent; the experiment that would settle it
  is exercising `convert-project.ts`'s read paths against a locked keyring and
  observing whether anything currently depends on the locked pass-through.
  Confirmed by measurement: `loadProjectCore`
  (`frontend/src/lib/models/project-crud-core.ts:412-416`) calls
  `loadProjectFromDisk` directly with no marker/keyring check, while
  `listProjectsCore` (same file, ~113-136) checks the marker itself and
  branches to `listEncryptedProject`; the CLI `doctor` command
  (`cli/src/commands/doctor.ts:52-68`) independently checks
  `isProjectEncrypted` before reading anything and exits 3 with an explanatory
  message, its own comment recording that reading through the plain adapter
  otherwise throws `Unexpected token 'G', "GWE ..."` on an encrypted project.
  - Impact: Every caller that reads a locked project's files today either
    gets an opaque JSON-parse crash (as `loadProjectCore` does, surfaced as an
    HTTP 500) or must carry its own ad hoc compensating check, which is what
    `doctor` and `listProjectsCore` currently do independently of each other
    and of `adapterFor`. Deciding the caller-facing failure shape also decides
    whether these three sites keep their own checks or can retire them.
  - Owner: Product owner.
- Answers: OQ-36

### Does the fix for the locked-write gap (see the locked-access constraint above) also need to cover the CLI, and does the native (Capacitor/Android) transport path share the same exposure?

- Decision: Part (a), the CLI half, was already answered by evidence
  recorded elsewhere in this document before this resolution pass: the
  locked-access constraint above (this section, evidence dated 2026-09-17)
  already found that the CLI's `reindex` command contains no
  key-availability check anywhere in its 150 lines and that the CLI binds no
  encrypting adapter at all. A fix scoped only to the encrypting-adapter
  layer the web/desktop routes go through would not reach this path. That
  finding is restated here only to close the question, not re-derived.

  Part (b), the native half, measured 2026-09-22 on `main` (HEAD `8bf48d3d`)
  by static call-graph trace, separately from Feature 57 (see
  `getwrite.features.md`), whose scope this measurement completes. Verdict:
  **encryption is unreachable on native today; the gap is theoretical, not
  exercised.**

  (1) No enable path. `enableProjectEncryption`
  (`crypto/enable-encryption.ts`) has exactly one non-test caller,
  `frontend/app/api/encryption/route.ts:162`. `frontend/scripts/build-native-static.mjs`
  strips `app/api/**` from the native app tree, and `android/capacitor.config.ts`
  serves a static export with no `server.url` — so that route does not
  exist in the native build.
  (2) No native backend. None of the `frontend/src/store/transport/native-*-backend.ts`
  files implements any encryption path. `frontend/src/lib/api/encryption.ts`
  does not use `createTransport` — its own doc comment (lines 13-15)
  states the native pair is "Task 21's job," which has not landed.
  (3) No unlock path. `unlockSession`/`lockSession` (`crypto/keyring-session.ts`)
  have the same single caller, `app/api/encryption/route.ts`. So
  `getSessionKeyring()` is permanently `null` on native.
  (4) No ingest route. Projects are created on-device; there is no sync
  (ADR-021 Phase 2); both importers are gated on the Electron desktop
  bridge (`frontend/components/Start/StartPage.tsx`). Storage is
  app-private `Directory.Data` (`native-bootstrap.ts`).
  (5) Feature 54 is inert on native. `ProjectLockedError`/`MissingProjectKeyError`
  are constructed only in `crypto/adapter-selection.ts` and
  `crypto/workspace-adapter.ts`, both inside adapters native never binds
  (`native-bootstrap.ts` binds the bare `capacitorFsAdapter`). So no
  locked-access error can be raised on native, and every Feature 54
  rethrow is inert there.
  (6) Native is not wholly unprotected, by a different mechanism:
  `project-crud-core.ts:132` reads the project marker before
  `project.json`, and that is shared core native does run. A copied-in
  encrypted project would list as a locked card with no open action;
  envelope bytes are not rendered as content on that path.

  The finding that matters more than the verdict: native safety today rests
  on an accident, not a design — this is an inference from the code
  measured below, not an observed runtime behavior (the app was not run).
  `ProjectEncryptionPanel` is mounted at
  `frontend/components/SchemaManager/SchemaManager.tsx:525` with no runtime
  gate — there is no `NEXT_PUBLIC_GETWRITE_RUNTIME` check or other native
  check anywhere near the encryption UI, `encryption-availability.ts`, or
  `lib/api/encryption.ts`. It is hidden on native only because its `fetch`
  to the absent `/api/encryption` fails, and `frontend/src/store/cryptoSlice.ts`
  has no `.rejected` case for `checkWorkspaceLock` (only `.fulfilled`,
  verified), leaving `lockStatus` at its initial `"unknown"` forever, which
  the panel treats as "render nothing." Two things would make the gap live:
  Task 21 wiring `lib/api/encryption.ts` through `createTransport` — which
  must wrap the native default context (`native-bootstrap.ts`) in the same
  change, not after it, or encryption becomes enableable on-device while the
  raw `capacitorFsAdapter` stays bound, reintroducing "encrypting a project
  made it unopenable" on the one platform with no unlock UI to recover from
  it; or anyone adding a `checkWorkspaceLock.rejected` case that sets a real
  status, which would make the panel appear immediately with an enable
  button that fetches a route that does not exist.

  Not established by this measurement: whether native's indexer or
  backlinks-watcher (`indexer-queue.ts`, `backlinks-watcher.ts`) walk into a
  marker-bearing project directory without a marker check of their own.
  Settling this needs reading those two modules' traversal paths directly;
  it is worth doing before Task 21 lands rather than now, since Task 21 is
  the change that would make any such gap live.
- Tag: (Owner, 2026-09-22)
- Evidence: Measured 2026-09-17 (static reading, not exercised): the CLI's
  `reindex` command (`cli/src/commands/reindex.ts`) contains no encryption
  check anywhere in its 150 lines. The native transport path was not
  inspected as part of this survey; whether it shares the locked-write
  exposure is unresolved.
  - Impact: The CLI binds no encrypting adapter at all — `cli/src`
    references encryption only in `doctor.ts` — so a fix implemented solely
    inside the encrypting-adapter layer the web/desktop routes go through may
    not reach `reindex` or any other CLI write path against a sealed project.
    Separately, whether the native transport's own in-process write paths
    resolve through the same `adapterFor`/`mutatingAdapter` machinery, or
    through a different route with its own exposure, was not examined by this
    survey. Scoping the fix without answering either question risks leaving one
    or both write paths unprotected after the encrypting-adapter path is fixed.
  - Owner: Product owner.
- Answers: OQ-37

### Should the automatic pre-deletion snapshot be protected by default (FR-45)?

- Decision: Resolved 2026-09-25 at the Gate 1 triage of FR-45: option
  (b), never protect. The snapshot (created at
  `frontend/src/lib/models/revision-core.ts:312` with no preserve flag) stays
  an ordinary, prunable revision. No change from today's behaviour.
- Tag: (Owner, 2026-09-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-45.
- Answers: OQ-38

### Do protected revisions (FR-45) count toward the per-resource max-revisions cap?

- Decision: Resolved 2026-09-25 at the Gate 1 triage of FR-45: option
  (b), exclude protected revisions from the count, so the cap applies only to
  unprotected revisions. Today they do count (`selectPruneCandidates`,
  `frontend/src/lib/models/revision.ts:56-80`, `total = revisions.length`
  includes preserved and canonical revisions), so this changes pruning
  behaviour. `docs/features/revisions.md:85` and the doc comment at
  `revision.ts:260-262` describe the current "protected revisions consume
  capacity" behaviour and will need updating downstream. Known downside stated
  at triage: total storage per resource is then unbounded. (The exclusion
  applies to protected non-canonical revisions only; see the Gate 4
  clarification under OQ-40.)
- Tag: (Owner, 2026-09-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-45, FR-6.
- Answers: OQ-39

### With protected revisions excluded from the per-resource max-revisions count (OQ-39), does the canonical revision still count toward the cap?

- Decision: Resolved 2026-09-25 at the Gate 1 triage of FR-45: option
  (a), the canonical revision STILL COUNTS toward the cap. For a resource with
  no protected revisions, counting is unchanged from today
  (`selectPruneCandidates`, `frontend/src/lib/models/revision.ts:56-80`);
  canonical continues to take one slot. Only protected revisions are newly
  excluded from the count.
  - Clarified at Gate 4 (2026-09-25): only protected NON-canonical revisions
    are excluded; a protected canonical revision still counts.
- Tag: (Owner, 2026-09-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-45, FR-6, FR-5.
- Answers: OQ-40

### Should the status roll-up (FR-46) show both resource count and words per status?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"): option (a), show both resource count and words per
  status. `countWords` (`src/lib/word-count.ts`) and `previews.ts:97`
  (`split(/\s+/).filter(Boolean)`) count words by different methods; whether
  they disagree on real content is not measured.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-46.
- Answers: OQ-41

### Which of the four capabilities (FR-46 to FR-49) ships first?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"): option (a), the daily log plus daily goal (FR-48)
  ships first, as the only non-backfillable data; the roll-up derived from
  existing data can wait. The other FR-46/47/49 slices remain for later passes.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-46, FR-47, FR-48, FR-49.
- Answers: OQ-42

### Is the canonical content from before an autosave overwrite available at the save point in `revision-core.ts`, so additions and deletions can be computed by comparing before and after?

- Decision: Resolved 2026-09-26 at Gate 1 by the user: yes. The
  pre-overwrite canonical content is available at the save point
  (`frontend/src/lib/models/revision-core.ts`; `snapshotBeforeDestructiveWrite`
  reads it at about lines 279-322, before `updateRevisionInPlace` overwrites at
  about line 359). Evidence is from triage and was not re-verified by the lead.
  Autosaves are included: `EditView.tsx:116` -> `useCanonicalAutosave` ->
  `patchRevisionContent` -> the PATCH route
  (`app/api/resource/revision/[resource-id]/route.ts:284`) or
  `native-resource-backend.ts:190` -> `updateRevisionInPlace`. Only
  canonical-revision edits go through this path (the hook returns early
  otherwise). Granularity is one before/after per debounced save. The
  previous-content read is best-effort (returns null on failure); the
  unreadable case is raised as OQ-49.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-48.
- Answers: OQ-43

### What is the compute cost of each scalar diagnostic metric (dialogue ratio, average sentence length, top repeated words) on the autosave/indexer path?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"): option (a), benchmark each scalar metric at
  1k/10k/100k-word resources before committing the design. Recorded as a
  required pre-implementation measurement, not a claim about cost; no
  measurement has been taken.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-49.
- Answers: OQ-44

### How are stored diagnostic metrics versioned or rebuilt when a heuristic changes, so stored values do not go stale?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"): option (a), store a `heuristicVersion` on the
  persisted metrics and rebuild lazily on mismatch.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-49.
- Answers: OQ-45

### How is the persisted diagnostics index handled on encrypted projects?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"): option (a), persist the diagnostics index and the
  daily log through the storage adapter and fail closed when locked
  (`isLockedAccessError`, following the mention-index precedent); no silent
  skip.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-49, FR-48.
- Answers: OQ-46

### How is a word added and then deleted between two autosaves counted in the daily log?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"): option (a), additions mean words added since the
  previous save (before/after comparison); typing effort within a debounce
  window is not captured. Additions, deletions and net are all logged (prior
  user decision).
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-48.
- Answers: OQ-47

### Which import paths count toward the daily log (FR-48), and how is an import into a newly created project attributed?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"). (i) docx and Scrivener imports count as additions.
  Plain-text file import does not exist today (`resource/upload` is image and
  audio only) and is a later addition to the import file types, recorded in
  Out of Scope (Deferred) and not built now; FR-48 and US-21 no longer
  imply an existing plain-text path. (ii) Import words are logged as one
  additions entry on the import day under the new project's id, tagged with an
  import `source` so the daily-goal comparison can exclude or separate them;
  this adds a `source` field to the log schema.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-48, US-21.
- Answers: OQ-48

### When the previous canonical content cannot be read at save, is the save skipped in the daily log or are all its words counted as additions?

- Decision: Resolved 2026-09-26 at Gate 1 by the user ("take your recommendations"): option (c), skip that save's log entry and surface a
  visible failure signal per `docs/standards/failure-visibility.md`.
  `snapshotBeforeDestructiveWrite` returns null for both unreadable and
  non-destructive cases, so FR-48 needs its own read or a distinguishable
  result.
- Tag: (Owner, 2026-09-26)
- Evidence: none recorded separately from the decision.
  - Impact: FR-48.
- Answers: OQ-49

### Now that FR-39 shifts the entity relationship graph toward being relationship-driven, is co-occurrence removed entirely, demoted to an optional/toggleable source, or kept as one of several customizable edge types alongside new candidates; which of the three newly suggested connection types — backlinks between declared entities' resources, proximity-weighted mentions, and shared-tag/metadata edges — (if any) ship in a first slice versus later; and what shape does the "customizable connection types" control take (per-project config, per-user, or something else)?

- Decision: All five connection types — authored relationships (the
  new primary source), derived co-occurrence (today's existing source), and
  the three previously-candidate types (backlinks between declared entities'
  resources, proximity-weighted mentions, shared-tag/metadata edges) —
  become peers in one customizable per-project list, shaped after
  `ProjectConfigSchema`'s existing `relationshipTypes: string[]` precedent
  (an array of active connection-type keys) rather than
  `ProjectFeatureFlagsSchema`'s boolean-per-capability shape — a single list
  reads as one coherent mechanism rather than mixing a list with separate
  flags. Defaults: authored relationships ON, co-occurrence ON (preserves
  today's existing behavior writers already see), the three new types OFF
  (unproven, noisier signals a writer opts into deliberately). Explicitly
  rejected: making co-occurrence a hardcoded always-on exception outside the
  customizable list — that reads as one exception a user has to learn rather
  than a single coherent feature, which the owner is explicitly not aiming
  for ("we're aiming for a polished view, not a midway point"). Also
  explicitly rejected: shipping toggle UI for any connection type with no
  derivation behind it — every listed type must have real behavior behind it
  in this same slice.
- Tag: (Owner, 2026-10-01)
- Evidence: Owner decision at Gate 1 triage, 2026-10-01, following the
  pipeline lead's recommendation; the triage round confirmed via code that
  none of the three new candidate types needs new persisted data (all are
  derivations over `backlinks.ts`, `mention-index.ts`'s stored offsets, and
  the existing tag/metadata layer) and that `relationshipTypes` is the closer
  existing shape precedent for "a customizable list of active things" than
  the boolean-flag pattern.
  - Impact: FR-39. Reopens this document's own OQ-2 above ("both,
    co-equal" — preserved as the historical record, not deleted, but no longer
    the current answer; see OQ-50 (resolved)). Also bears on OQ-3's still-open
    question of whether FR-39 should split into more than one shippable
    feature, since a customizable, five-type edge model widens what "the
    authored-typed-link half" covers.
- Answers: OQ-50

### For FR-40's now-persistable dragged node position, is a persisted position "pinned" (exempt from any future layout recompute) or simply the last-known position that a fresh layout computation may still override; and what happens to a persisted position for an entity that is later deleted or un-declared (FR-41)?

- Decision: Hybrid — a persisted position is pinned by default (exempt
  from any future layout recompute) but is invalidated (silently reset to a
  freshly computed position) specifically when the project's active
  connection-type list (OQ-50's resolution) has changed since that position
  was last saved, keeping the graph trustworthy as a writer customizes which
  connection types are active rather than letting a stale manual arrangement
  silently diverge. For an entity that is later deleted or un-declared
  (FR-41): its persisted position is silently dropped — no new confirmation
  step is added to FR-41's existing removal dialog. A layout coordinate is
  not precious authored content the way an authored relationship edge is,
  and FR-41's confirmation step stays reserved for genuinely destructive
  choices; this also matches how backlinks/mentions already get silently
  cleaned up on entity deletion elsewhere in the product.
- Tag: (Owner, 2026-10-01)
- Evidence: Owner decision at Gate 1 triage, 2026-10-01, following the
  pipeline lead's recommendation. The "last-known hint" alternative (a
  recompute can always override) was explicitly rejected as defeating the
  purpose of this FR-40 amendment, whose entire point is that a writer's
  manual arrangement survives a reload.
  - Impact: FR-40. Reopens this document's own OQ-5 above ("positions stay
    ephemeral; nothing is persisted" — preserved as the historical record, not
    deleted, but no longer the current answer; see OQ-51 (resolved)) and
    reopens `specs/features/entity-relationship-graph.md`'s own OQ-2 ("node
    positions are ephemeral... nothing is persisted") the same way — that
    feature spec is not edited by this amendment, but its resolution no longer
    holds given FR-40 as amended. Also touches FR-41 (remove entity
    declaration): FR-41 as written is silent on graph node positions, since
    none persisted anywhere at the time FR-41 shipped; this resolution settles
    that a removed entity's position is dropped silently rather than surfaced
    in FR-41's removal choice.
- Answers: OQ-51

### Is FR-51's focal-point selection a narrow camera action (center/pan the view on the selected node, no change to what is drawn) or a richer ego-graph filter (show only nodes within some number of relationship-hops of the focal node, dimming or hiding the rest)?

- Decision: The richer ego-graph reading, not camera-only. Selecting a
  node as the focal point centers/pans the camera on it (the camera action is
  implied by selection, not a separate mode a writer invokes) and visually
  emphasizes its neighborhood within a configurable number of
  relationship-hops, dimming or hiding nodes outside that radius. The owner
  chose to build this now rather than deferring it, since OQ-50 — the
  blocking dependency named in the original open question — is resolved in
  this same round. The exact default hop count and whether/how it's
  adjustable by the writer is explicitly left to the feature spec, not
  decided at the product-spec level. Flag (do not resolve) one interaction
  for the feature spec to settle: when a hop-filter hides a node, whether
  that hidden node's persisted-but-not-drawn position/edges still count
  toward another visible node's hop distance.
- Tag: (Owner, 2026-10-01)
- Evidence: Owner decision at Gate 1 triage, 2026-10-01, following the
  pipeline lead's recommendation, made explicitly because resolving OQ-50 in
  the same pass removed the sequencing blocker the original OQ-52 options
  were built around.
  - Impact: FR-51.
- Answers: OQ-52

### Where does the per-project entity-kind-to-color/shape customization UI (FR-52) live, and what does it look like?

- Decision: A new dedicated modal, structurally modeled on `TagsManagerModal.tsx` — a list of kind rows, each with a color swatch and a shape picker — opened from the graph view itself (not folded into Project Settings, not an extension of `EntityGraphSettingsPanel.tsx`'s fixed-checklist pattern, which doesn't structurally fit an open, add/remove-row vocabulary).
- Tag: (Owner, 2026-10-04)
- Evidence: Owner decision at Gate 1 triage, 2026-10-01, following the pipeline lead's framing of the three options (extend `EntityGraphSettingsPanel`, a new dedicated modal, or fold into Project Settings) — the owner chose the dedicated-modal option specifically because it's the structurally consistent match for an open vocabulary, unlike the other two.
  - Impact: FR-52.
- Answers: OQ-53

### What is the default/fallback visual treatment (FR-52) for a declared entity whose `entityKind` has no assigned color/shape mapping yet — before a writer has customized anything, or for a newly introduced kind?

- Decision: A hybrid default: a deterministic shape — hash-assigned from a small fixed shape set so every unmapped kind is immediately visually distinct from every other unmapped kind with zero writer action — paired with a neutral/default color, consistent with this codebase's existing tag-color convention (`TagSchema.color` optional, unset renders as a neutral default rather than any deterministic per-tag color assignment). The reasoning for this specific split (deterministic shape, neutral color — not the reverse): shape is the more robust, colorblind-safe differentiator, so making it the dimension that's always automatically distinct serves FR-52's own "not color alone" requirement well by default, while color stays the dimension a writer is expected to actively customize (matching the existing tag precedent where color is the thing left unset until chosen).
- Tag: (Owner, 2026-10-04)
- Evidence: Owner decision at Gate 1 triage, 2026-10-01, following the pipeline lead's recommendation of this specific hybrid split (the owner chose "hybrid" without specifying the split direction; the pipeline lead proposed this one and it was accepted).
  - Impact: FR-52.
- Answers: OQ-54

### Does FR-52's kind-to-color/shape encoding require a legend (or equivalent disclosure) for the mapping to be legible, and if so, where does it render?

- Decision: Both of the two legibility mechanisms, not either alone: (a) a static legend disclosing every kind's color+shape mapping, rendered within the same new customization modal (OQ-53's resolution) as the authoritative full reference, AND (b) node tooltips on the canvas itself, mirroring the existing edge-tooltip mechanism (`entityGraphTooltipOverlay.css`, the hover/tap pattern `EntityGraphCanvas.tsx` already uses for edges) giving an at-a-glance per-node answer without leaving the canvas. These are complementary, not redundant: the legend is the complete reference, the tooltip is the in-context lookup. This is in addition to — not instead of — the accessibility-constraint resolution already established in this same triage round: `entityKind` text added to each node's entry in the synchronized accessible list (`EntityGraphAccessibleList.tsx`), extending the precedent `edgeDescriptions.ts` already sets for edge-kind disclosure.
- Tag: (Owner, 2026-10-04)
- Evidence: Owner decision at Gate 1 triage, 2026-10-01, choosing both named options rather than picking one.
  - Impact: FR-52.
- Answers: OQ-55

### What concretely counts as "done" for FR-53's visual-consistency pass?

- Decision: Qualitative owner sign-off against a built prototype/first implementation pass — not a predefined objective checklist. This means FR-53's task breakdown should produce a working implementation first and present it for the owner's review and approval, rather than defining fixed pass/fail acceptance criteria upfront; the feature spec and task list for this work should include an explicit review/sign-off step near the end of the work, not treat "done" as self-certifiable by an implementor against a checklist.
- Tag: (Owner, 2026-10-04)
- Evidence: Owner decision at Gate 1 triage, 2026-10-01, choosing the qualitative-sign-off option over the checklist or hybrid alternatives offered.
  - Impact: FR-53.
- Answers: OQ-56

### Where does a project's set of known subtypes live, and where in the UI is it edited?

- Decision: A per-project list on the project config, managed the same way as the existing relationship-types list (add, remove, reorder; duplicates rejected). The list is what the resource's subtype control and the field-restriction control choose from. Where it is edited was decided twice. Gate 1 answer (superseded): a new, dedicated "Subtypes" Project Settings tab — not the Entities tab (subtype is independent of entities) and not the Metadata tab. Gate 3 answer (current): the list editor lives in the existing "Metadata" Project Settings tab, alongside the schema manager. There is no new tab. It still is not in the Entities tab and is not gated on the `entities` flag.
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08 (list on project config; dedicated tab). Owner decision, Gate 3, 2026-10-08 (editor in the Metadata tab, superseding the Gate 1 tab decision). Code evidence from triage, confirmed by the owner: `statuses` and `relationshipTypes` are optional string arrays on `ProjectConfigSchema` (`schemas.ts`), optionally seeded from a project type (`project-creator.ts`).
  - Impact: FR-61, FR-57, FR-58.
- Answers: OQ-57

### Can a project type seed an initial subtype list, and does that ship with the first slice or later?

- Decision: A project type MAY seed a new project's initial subtype list, the same way it may seed statuses and relationship types, and this ships in the first slice. No built-in project type ships a subtype list as part of this work; new projects from the built-in types start with an empty list. Which built-in types should later ship lists is a deferred content decision (see Out of Scope (Deferred)).
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Code evidence from triage: `project-creator.ts` copies a spec's `statuses` and `relationshipTypes` into the new project's config.
  - Impact: FR-61; project-type specs under `getwrite-config/templates/project-types/`.
- Answers: OQ-58

### What happens to a value already stored in a restricted field when the resource's subtype changes or is cleared?

- Decision: Kept but hidden. Values already stored in fields no longer in scope are kept and their controls hidden; they reappear if the subtype is set back. Nothing is cleared. Known and accepted consequence: such a stored value may still appear where stored values are read directly (Organizer cards and filters, queries).
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Code evidence from triage: `MetadataSidebar.tsx`'s `isFieldVisible` documents that hiding a field leaves the stored sidecar value untouched (the FR-9 precedent).
  - Impact: FR-60, FR-58.
- Answers: OQ-59

### What happens when a subtype is renamed or removed from the project's list while resources and field restrictions still reference it?

- Decision: There is no rename operation in the first slice. Removing a subtype from the project list is allowed while it is still in use, with no block and no cascade; resources and field restrictions that reference the removed label keep it and keep matching each other (matching is by the label itself, not by membership in the list). Renaming therefore means remove plus add, and existing resources and restrictions keep the old label until the writer changes them.
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Matches the existing relationship-types behaviour, verified in code by triage: removal there neither checks for use nor cascades.
  - Impact: FR-60, FR-61, FR-58.
- Answers: OQ-60

### Does subtype apply to all resource kinds (text, image, audio) or to text resources only?

- Decision: All resource kinds that have a metadata sidebar today (text, image, audio).
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Code evidence, confirmed by the owner: all three sidecar schemas share the base that carries the entity fields (`EntitySidecarFieldsSchema` via `ResourceBaseSchema`), and `MetadataSidebar.tsx` renders the schema-driven field groups for all three.
  - Impact: FR-57, FR-58.
- Answers: OQ-61

### Do fields hidden by subtype scope still participate in saved queries, smart folders and the Data view, and must subtype itself be queryable in the first slice?

- Decision: Fields hidden by subtype scope remain fully queryable, unchanged. Making subtype itself selectable in the query builder or smart folders is deferred and not in the first slice (see Out of Scope (Deferred)).
  - Amendment (2026-11-01): Owner decision during the review of Feature 98: subtype itself is now selectable everywhere the query builder appears (query builder, smart folders, Data view queries, goal filter). The ruling that fields hidden by subtype scope stay queryable is unchanged.
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Code evidence, confirmed by the owner: `query-evaluator.ts` reads the sidecar and never consults sidebar visibility. Constraint noted by triage: the eventual sidecar identifier for subtype must not be able to collide with a custom field's key, because queries flatten custom-field values over top-level sidecar keys.
  - Impact: FR-58, FR-57, FR-10, FR-34.
- Answers: OQ-62

### Can built-in (default-schema) fields be restricted by subtype, or only custom fields?

- Decision: Only custom fields can be restricted by subtype. Built-in (default-schema) fields cannot be restricted in this work.
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08.
  - Impact: FR-58.
- Answers: OQ-63

### How does subtype scoping coexist with the metadata schema's existing folder-scoped groups?

- Decision: The pre-existing folder-scoped group mechanism (a metadata group's optional folder id) is left exactly as it is. It and subtype restriction are independent, and both must pass for a field to show. It is not retired by this work.
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Code evidence, confirmed by the owner: nothing in the product — no UI, importer, project type, or project on disk — creates a group with a folder id set; only tests and stories do.
  - Impact: FR-58, FR-59.
- Answers: OQ-64

### How do resource templates, copy/duplicate, create-resource and the import pipelines (Scrivener, DOCX, plain text) treat subtype?

- Decision: Resource templates and duplicate/copy carry the source's subtype (a resource created from a "Scene" template is a Scene; a duplicate keeps its original's subtype). A resource created blank has no subtype. The import pipelines do not assign a subtype. Whether templates and duplicate carry the entity declaration today was not verified and is not implied by this decision.
  - Addition, 2026-10-08 (Gate 3), what is now known: By reading the code (not run): copy and duplicate spread the whole source sidecar, so they do carry `entityKind`, `aliases`, `wordCountGoal` and `dismissedNoiseTerms`; no existing test asserts any sidecar key is carried. Measured by the pipeline lead (the real model functions against a temp project, scratch test deleted): after `createResourceFromTemplate` the call returned without error, wrote a flat `resources/<name>-<id>.txt`, a sidecar of exactly `{id, name, type, createdAt}` and no `revisions/<id>/`; afterwards `loadProjectFromDisk` threw `ENOENT` on `resources/<id>/content.txt` and `getLocalResources` threw a `ZodError` (`slug` missing), each for the project as a whole. Not measured: the running app, image and audio templates, and `templates duplicate`. The shipped CLI registers only `templates save|create|duplicate|list`; `save` writes an empty text template and takes no source resource, and `save-from-resource` exists only in the unbundled `cli/src/templates.ts`.
  - Addition, 2026-10-08 (Gate 3), owner decisions: (A) Fix template creation as part of this work: a resource created from a template is a normal, app-loadable resource, written the way the app's own create path writes one, and carries the template's subtype. (B) The shipped CLI gains `templates save-from-resource <projectRoot> <resourceId> <templateId> [--name]`, and what it captures is corrected: the source's real `userMetadata`, the source's `resourceSubtype` as its own top-level template key, and nothing else from the sidecar. Defaults accepted at Gate 3 (the owner did not object): `templates list` output is unchanged; an invalid stored subtype in a template or source resource is rejected with an error naming it; no fallback read of a label from an older template's `userMetadata`; templates do not carry `entityKind`, `aliases`, `wordCountGoal` or `dismissedNoiseTerms`; project-type `defaultResources` are out of scope. A consequence of (A) and (B) taken together: templates now carry a resource's `userMetadata` onto the resources created from them.
  - Addition, 2026-10-08 (Gate 3), copy and duplicate measured, and owner decision C: Measured by the pipeline lead the same day, two ways. At model level (a temp project, the real functions, the scratch test deleted): `copyResourceCore` and `duplicateResource` each returned and persisted a sidecar that carried `resourceSubtype` and `entityKind` and the content directory, left `revisions/<newId>/` absent (0 revisions; the source had 1), and `loadProjectFromDisk` and `getLocalResources` both succeeded afterwards; `duplicateResource` also kept the source's `name` and `createdAt`. In the running app (`next dev`, a disposable projects directory, Playwright, files checked on disk): a baseline edit typed into a text resource reached `content.txt` and `content.tiptap.json` within 5 seconds (revisions: `v-1`); after Duplicate, an edit typed into the copy was in neither file after 8 and again about 25 seconds, no revision existed, and after a page reload and reopening the copy the edit was gone, with no toast, error or unsaved-changes prompt. Not measured: the menu's "Copy" action (Duplicate was used), image and audio copies, a manual "save revision" on the copy, and CLI `templates duplicate` output opened in the app. The cause is not established by experiment; triage's reading (the editor queues autosave only when editing the canonical revision, and a copy has none) is consistent with the measurement and untested. Owner decision C: fix it inside this work. A copy or duplicate of a text resource gets an initial canonical revision, written by the same code as a new resource's; the source's other revisions are not copied; image and audio copies get none. This is FR-64. Whether a duplicate should also get a fresh `createdAt` or a distinct name is not decided and is not part of this fix. Copies made before the fix are an open question in the feature spec, not decided here.
  - Addition, 2026-10-08 (Gate 3), defaults confirmed by the owner ("defaults OK") for the feature spec's eight open questions: (1) Image and audio templates are rejected, as is any template type other than text, with an error naming the type; image and audio remain supported for copy and duplicate. (2) A template's folder is honoured when it exists and rejected, naming the template and the folder id, when it does not. (3) `templates create` gains no `--folder` option or any other new option. (4) Variable substitution applies to a template's metadata string values too; the shipped command passes no variables, so shipped behaviour is the same either way. (5) A template's body is captured as plain text only; paragraph breaks survive, while marks, headings, lists and other structure are flattened, soft line breaks contribute no text and trailing blank paragraphs are dropped. (6) Resources already created by the old template path are out of scope, with a documented workaround (delete the stray sidecar and the flat content file); the repo's own `projects/` directory holds 160 sidecars, all with a `slug`, and no flat-layout resource files (triage count, 2026-10-08; only the repo's store was checked, not a writer's workspace). (7) Duplicate fidelity is closed by the measurement and owner decision C above. (8) Templates made by the old unbundled helper are left as they are and documented; they are unreachable from the shipped CLI and no template files exist under the repo's `projects/`.
  - Addition, 2026-10-08, after merge: The 11 revision-less text resources counted in the repo's own store (see Out of Scope (Deferred)) were investigated by the pipeline lead the same day. All 11 are in one project and were created on that project's first day, 2026-05-13; that day's text resources split 12 with a revision and 11 without, and every text resource created from 2026-05-14 onward (53) has one. The 12 show a first revision named by hand ("V1", "Rev 1") seconds to minutes after the resource; from the cutover on the first revision is "Initial Draft", created at the same instant. The cutover lines up with commit `93fcab45` (2026-05-13 18:47 local); the pre-May code was not re-run. So the 11 are resources created before the app wrote a revision at creation, not copies; 9 are empty and 2 have content. A read-only scan of the owner's `~/Documents/GetWrite` workspace found the same 11 in that project's copy and none in the other three projects (132 text resources scanned). By reading call sites (not by running each), every current path that creates a text resource writes a first revision; whether anything can delete a resource's last revision was not checked. Owner decision, 2026-10-08: ship a CLI repair (`getwrite-cli repair-revisions [projectRoot] [--dry-run]`) as a small direct change outside the pipeline, not healing on open, because both known sources are closed and the population cannot grow. This is FR-65. Not yet done at the time of this addition: running the repair against the owner's real project, and opening a repaired resource in the app to confirm an edit is saved. Both were done later the same day: the owner ran the command against the affected project in their own workspace (11 repaired; each with one canonical revision equal to its document, content files and sidecar untouched; a rescan found none left without a revision), and an edit typed into one repaired resource in the running app was written to its content files and canonical revision within seconds.
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Code evidence from triage: resource templates carry a `userMetadata` map (`resource-templates.ts`); nothing there is subtype-aware today.
  - Impact: FR-62, FR-63, FR-64; FR-19, FR-21 and the import requirements.
- Answers: OQ-65

### How do the Organizer card body, Organizer filters and the Timeline treat a field that is out of scope for a resource's subtype?

- Decision: Organizer card body, Organizer filters and Timeline are unchanged. Consistent with OQ-59.
- Tag: (Owner, 2026-10-08)
- Evidence: Owner decision, Gate 1, 2026-10-08. Code evidence, confirmed by the owner: the Timeline reads only built-in keys and no custom fields; Organizer's `cardBody.ts` and `organizerFilters.ts` read `resource.userMetadata[field.key]` directly, without reference to sidebar visibility.
  - Impact: FR-58; Organizer and Timeline requirements.
- Answers: OQ-66

### Does home-network serving (FR-66 to FR-68) replace, precede, or sit beside hosted multi-device sync (FR-30)?

- Decision: It precedes hosted multi-device sync as the first shipped multi-device path. FR-30 stays planned and is not replaced or dropped.
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 1).
  - Impact: FR-30, FR-66; the Non-goals bullet on home-network serving.
- Answers: OQ-67

### What does the product promise when two of the writer's devices have the same resource open (the conflict model), and how does that relate to FR-32?

- Decision: Last save wins, stated plainly to the writer. The requirement is the promise: the product says so. FR-32's conflict model for hosted sync is separate and unaffected. What the code does today when two devices save one resource has not been measured (a keyword search of the revision save path found no conflict check; nobody ran it), so this decision does not assert that the current code already behaves this way. A two-client save test that demonstrates last-save-wins is a prerequisite and must pass before the promise is treated as met.
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 2).
  - Impact: FR-66 (what "open on my other devices" may be relied on for); FR-32 (unaffected).
- Answers: OQ-68

### Is a pairing gate (FR-67) compatible with the constraint that GetWrite is "no-account, local-first" as currently worded, or does the wording need to change?

- Decision: The Constraints wording stands, with a clarifying sentence that a per-device pairing credential is not an account.
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 1).
  - Impact: Constraints (the no-network/no-account bullet), FR-67.
- Answers: OQ-69

### Is the desktop app's own window exempt from pairing?

- Decision: Yes. The desktop app's own window is always exempt from pairing. The requirement is the exemption, not a mechanism. Unknown, stated as such: no mechanism distinguishes the app's own window from another client today, and whether the server exposes the peer address to routes is unverified (read, not run).
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 1).
  - Impact: FR-67; the guarantee in the Constraints that desktop works with no account.
- Answers: OQ-70

### What does the product promise about availability, given the writer's projects are served from a desktop app that can be closed, asleep, or on another network?

- Decision: No availability promise. The app states that other devices can reach projects only while the desktop app is open, awake and on the same network.
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 1).
  - Impact: FR-66; Out of Scope (Deferred) headless delivery.
- Answers: OQ-71

### What are the pairing code's lifetime, the number of wrong attempts allowed, and how is a paired device named and shown in the device list?

- Decision: The pairing code lives about 2 to 5 minutes and allows 3 to 5 wrong attempts. The exact values within those ranges are left to the feature spec. A paired device is named automatically from its browser/device, and the writer can rename it.
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (short option).
  - Impact: FR-67 testability: the feature spec fixes the exact values.
- Answers: OQ-72

### May a paired device unlock or lock the workspace, and may it change sharing, pair or revoke other devices, or delete projects?

- Decision: A paired device gets the full editor only. It may not change sharing, pair or revoke devices, or change lock state (neither lock nor unlock). Accepted consequence: the writer cannot unlock an encrypted workspace from a paired device; unlock and lock happen at the desktop and apply to all paired devices. The owner's answer did not address deleting projects; that point was split out and is resolved in OQ-75.
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 2). An unlock applying to every paired device and a lock locking all of them was decided earlier the same day.
  Superseded in part (Owner decision, 2026-10-10): the owner started the Feature 77 run with "77. Each of these should be optional via toggle" and, asked which limits were meant, answered: "i mean the limitations (ie, toggling 'Limit Project Deletion' or similar worded section prevents paired devices from deleting projects, etc)". Each limitation on a paired device is now a setting the writer switches on or off in the desktop app; when on, the paired device is prevented from the action, when off it is allowed. The resolution above stays visible as the 2026-10-09 position: it is no longer a fixed rule that lock and unlock are desktop-only. The remaining questions were resolved at Gate 1 on 2026-10-10 (OQ-76 to OQ-85).
  - Impact: FR-67, FR-68.
- Answers: OQ-73 (resolved; project deletion resolved separately in OQ-75; fixed-limit part superseded in part 2026-10-10 by OQ-76 to OQ-85)

### Is a paired device a browser only, or may the native Android app also be a client of the desktop's shared projects?

- Decision: Browser only in the first version. The Android app as a client is deferred, and the owner wants it followed up as soon as possible after this ships (recorded in Out of Scope (Deferred); a stated priority, not a schedule).
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 1).
  - Impact: FR-66, US-27; Out of Scope (Deferred).
- Answers: OQ-74

### May a paired device delete a project?

- Decision: Yes, but only while the writer has turned on a setting in the desktop app that allows it (the owner's example label: "Allow deletion from paired devices"). The setting is an opt-in, so it is off by default. It can be changed only in the desktop app, never from a paired device (consistent with OQ-73: a paired device cannot change sharing settings). While it is off, a project-deletion request from a paired device MUST be refused. The desktop window's own ability to delete projects is unchanged.
  Scope confirmation (owner decision, 2026-10-09): asked whether the setting should also govern deleting a resource or folder from a paired device (today a soft delete to the project's Trash), the owner answered: "Project deletion only is correct, users should be able to delete resources as normal within a project." The setting governs project deletion only; a paired device deletes resources and folders within a project as ordinary editing, not governed by that setting. FR-67 states this as decided.
- Tag: (Owner, 2026-10-09)
- Evidence: Owner decision, Gate 1, 2026-10-09 (option 1, with an opt-in from the desktop side: "Allow deletion from paired devices" checkbox); scope confirmed by the owner, 2026-10-09.
  Superseded in part (Owner decision, 2026-10-10): project deletion becomes one of the limitations that are each a toggle (see OQ-73's note). The owner's newer example label, "Limit Project Deletion", names the limit, so on means restricted; the label recorded above, "Allow deletion from paired devices", named the permission, so on meant allowed. The polarity differs; settings now name the limit and on means restricted (OQ-83), and every limitation is on by default (OQ-78). The scope confirmation above (project deletion only, resources and folders unaffected) is not changed by the new decision. Evidence for the new decision: owner's words quoted under OQ-73.
  - Impact: FR-67.
- Answers: OQ-75 (resolved; superseded in part 2026-10-10 by OQ-76 to OQ-85)

### Which limitations get a toggle: only the actions a paired device can reach over the network today, or also the actions it cannot reach at all?

- Decision: Switches cover only the actions a paired device can reach over the network. Changing the sharing setting, generating pairing codes, and listing, renaming and revoking devices stay desktop-only with no network route and get no switch. Remote management is deferred, not decided against.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'). Read, not run: those actions are Electron IPC bridge calls with a sender check (`electron/src/main.ts`, `electron/src/preload.ts`) and have no HTTP route; a test in Feature 76 walks every `route.ts` to keep it so.
  - Impact: FR-67; Feature 77 scope; Out of Scope (Deferred).
- Answers: OQ-76

### What is the exact set of toggles among the reachable actions, and how are they grouped?

- Decision: Five limitations, each its own desktop-side setting (working labels; final names are for the copy pass, OQ-83): (1) Limit project deletion; (2) Limit unlocking, which includes resuming an interrupted conversion, because the client dispatches a resume automatically after an unlock (read, not run: `frontend/app/(app)/page.tsx` ~207-217); (3) Limit locking; (4) Limit encryption changes, which covers turning encryption on for a project with the existing workspace key and exporting a plaintext copy; (5) Limit permanent deletion, which covers purging an item from the Trash and emptying the Trash. Not switchable, always refused to a paired device: creating the workspace passphrase (the encryption `enable` action with a non-null passphrase, which creates the workspace keyring when none exists). Reason: it has no recovery path (ADR-022) and the passphrase would be chosen on the paired device and sent over the unencrypted connection. The 2026-10-09 decision that deleting resources and folders is ordinary editing concerned the soft delete to Trash and is unchanged.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'). Read, not run, the network actions a paired device can reach today: project deletion (`POST /api/project/delete`, `frontend/app/api/project/delete/route.ts:9-24`); through the one route `POST /api/encryption` (`frontend/app/api/encryption/route.ts:154-176`, wrapper at line 221, no per-action check in the route): `unlock`, `lock`, `enable`, `resume` and `export`; and the Trash purge and empty-Trash routes. Workspace-passphrase creation: `frontend/src/lib/models/crypto/enable-encryption.ts` ~94-99, `keyring-session.ts` ~128-146 (read, not run). Measured in Feature 75's experiments section D (`specs/features/home-network-sharing/experiments.md`): a plain browser with no desktop bridge enabled encryption on a project and unlocked the workspace, and a second client locked it by direct request; project deletion from a paired device was not exercised.
  - Impact: FR-67, FR-68.
- Answers: OQ-77

### What is each limitation's default, and what do a fresh install and an upgrade from a build without the settings get?

- Decision: Every limitation is ON (restricted) by default, on a fresh install and after an upgrade; a missing or unreadable settings store reads as every limitation on. Consequence, stated in FR-67: after upgrading, an already-paired device can no longer delete projects, lock, unlock, change encryption or purge until the writer switches that limit off at the desktop. Features 75 and 76 are merged and unreleased, so the only affected installs are the owner's own builds.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs').
  - Impact: FR-67.
- Answers: OQ-78

### Is a toggle global for all paired devices, or set per device?

- Decision: One set of settings for all paired devices (global). Per-device limits are deferred; if added later they must not go into `device-credentials.json`, because its schema would make an older build read a newer file as corrupt (read, not run).
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs').
  - Impact: FR-67; Feature 76's device list.
- Answers: OQ-79

### If unlock from a paired device can be allowed, is it acceptable that the workspace passphrase is typed on that device and sent over unencrypted HTTP, and must the setting say so?

- Decision: Unlocking from a paired device is switchable ("Limit unlocking", on by default). The setting MUST carry a plain warning beside it that switching the limit off means the workspace passphrase is typed on the paired device and sent over the unencrypted connection, where others on the network could record it, and that a recorded passphrase also unlocks the files at rest (a stolen disk or backup). Requirement: while unlocking is limited, a paired device MUST NOT be offered the passphrase prompt, because a server refusal alone does not keep the passphrase off the network.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'). Read, not run: the Start page opens the unlock dialog automatically for a locked workspace; measured for a plain browser in `specs/features/home-network-sharing/experiments.md` section D.
  - Impact: FR-68, FR-67.
- Answers: OQ-80

### Where do the settings live, who can change them, and does a change need a restart?

- Decision: The settings are changed only in the desktop app, not in Project Settings (which a paired browser can reach), are workspace-wide, and take effect on the paired device's next request with no restart.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'). Section D measured the Project Encryption tab working in a plain browser.
  - Impact: FR-67.
- Answers: OQ-81

### What does a paired device see when an action is limited, and does it learn which limits are on?

- Decision: A limited action is refused by the server with a plain message, and never with the "not paired" response (which would send the device to the pairing screen). In the paired browser a limited control is shown disabled with the reason, not hidden; the automatic unlock prompt is not shown while unlocking is limited. A refusal must be visible: three behaviours read in the current client must not survive: a refused lock doing nothing visible; a refused resume doing nothing visible; and project deletion removing the project from the list and showing "Project deleted" before a generic failure. How the paired browser learns it is a paired device and which limits are on is not decided here; no such signal exists today (a feature-list question).
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'). Stated as read, not run: `frontend/components/Start/ManageProjectMenu.tsx` ~65-81; `cryptoSlice.ts` has no rejected case for lock or resume.
  - Impact: FR-67.
- Answers: OQ-82

### What are the settings called, and which polarity?

- Decision: Every setting names the limit, and on means restricted. Final wording is for the single copy pass the owner has deferred across the sharing features; the labels in OQ-77 are working labels.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs').
  - Impact: FR-67; sharing panel copy.
- Answers: OQ-83

### How does the interim exposure note shipped in Feature 75's sharing copy, and the release hold, relate to the toggles?

- Decision: The fixed interim note ("A paired device can also lock, unlock and delete your projects.", `INTERIM_EXPOSURE_NOTE`, `frontend/components/Sharing/sharing-copy.ts:46-49`) is replaced by text that reflects the actual state of the limits. The release hold on home-network sharing is on Features 77 and 80 being merged; shipping with every limit on by default does not add a condition and does not remove one.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs').
  - Impact: FR-67, FR-68; the release hold.
- Answers: OQ-84

### How does a route tell a paired device's request from the desktop window's, so a limit applies to one and not the other?

- Decision: Enforcement is at the route, through one shared check that fails closed: anything other than the sharing-off or desktop-window classification is treated as a paired device subject to the limits, and a missing or unparseable classification is treated the same. Two experiments are prerequisites and this decision does not settle them. To be settled by experiment (plan task), result reported to the owner before dependent work: (i) that the gate's classification (the `x-getwrite-classification` header the gate sets) reaches a route handler on a POST with a JSON body, in the standalone build and in `next dev`, including that a forged client copy is replaced (measured so far only for a GET, Feature 75's experiments section E). To be settled by experiment (plan task), result reported to the owner before dependent work: (ii) whether the encryption route validates the `projectId` it joins into a path for `enable` and `export`; triage found no validation by reading (`frontend/app/api/encryption/route.ts` ~195-204, `enable-encryption.ts` ~118); if a traversal value is accepted, that is a defect to fix regardless of this feature.
- Tag: (Owner, 2026-10-10)
- Evidence: Owner decision, Gate 1, 2026-10-10 (the pipeline lead's recommendation, accepted by the owner: 'Take your recs'). Read, not run, except as stated for the GET measurement.
  - Impact: FR-67, FR-68; Feature 77 design.
- Answers: OQ-85 (resolved; two prerequisite experiments open)

### What is the relationship between the handbook and the existing user-facing content: replace, absorb, sit beside, or be the single source?

- Decision: Resolved (2026-10-14): option b. The handbook absorbs `docs/user/*.md`: the existing pages are moved or merged into `docs/user/handbook/`, short stubs are left at the old paths (the README and `docs/user/installing.md` link to them), and the handbook is the single written source of user documentation. The in-app help (`frontend/components/help/help-content.ts`) is left alone and recorded as a known, separate source.
- Tag: (Owner, 2026-10-14)
- Evidence: Owner decision, Gate 1, 2026-10-14 (answer "1b").
  Facts read, not run: `docs/user/` holds 21 markdown files (including `docs/user/editor/` and `docs/user/views/`), and the in-app help is authored in `frontend/components/help/help-content.ts` (806 lines, typed blocks rendered by `HelpPage.tsx`). The `docs/user/` pages could be left as they are, absorbed into the handbook, or removed, and the in-app help could keep its own copy or be generated from the handbook; the owner has not said which. Whether two copies of the same statement may exist is part of this question.
  - Impact: FR-69 (scope and single-source rule); risk of the pages and the help contradicting the handbook.
  - Owner: Product owner.
- Answers: OQ-86

### What do the consuming repositories need from the handbook content?

- Decision: Resolved (2026-10-14): option b, portable defaults. Plain Markdown; one stable kebab-case file per topic; an index file as the handbook's contents; minimal YAML front matter (`title`, `order`, `summary`); relative links only; images in an `images/` folder next to the pages, linked relatively. Consumers read from a release tag (release-please tags already exist), not from `main`. This is a default chosen without the consumers' actual requirements, which were not asked.
- Tag: (Owner, 2026-10-14)
- Evidence: Owner decision, Gate 1, 2026-10-14 (answer "2b").
  Not stated by the owner: stable file paths or slugs, front matter, link style (relative or absolute), how images and screenshots are carried, how the content is versioned against app releases, and which file format is used. This spec makes no file-format choice. Which repositories consume it, and whether one or several, is also unknown.
  - Impact: FR-69(d); US-29.
  - Owner: Product owner, with the maintainer(s) of the consuming repositories.
- Answers: OQ-87

### Are features that are merged but not released documented, hidden, or marked?

- Decision: Resolved (2026-10-14): option c. Merged-but-unreleased features are documented in a separate, clearly flagged "Upcoming" section, each such page carrying the machine-readable front matter marker `status: unreleased` so consumers can exclude it. "Released" means included in a tagged release (release-please); this is triage evidence, medium confidence (the manifest and CHANGELOG contents were not read). Home-network sharing (Features 75 to 77 and 80) is currently in this category.
  - Note (2026-10-31, owner decision): the "Upcoming" section is replaced by a section label, "Coming in the next release", that carries no version, commit, PR or merge detail; statements under it may stay in the main parts. See FR-69(h) and `specs/features/user-handbook.md` FR-9.
    At the time of writing this spec records home-network sharing (Features 75 to 77 and 80) as merged to `main` and not released (FR-67, FR-68 status text). The same question applies to any later unreleased feature. Options include documenting them, omitting them until release, or documenting them with a visible "not yet released" marking; how "released" is determined for a given handbook version is also open.
- Tag: (Owner, 2026-10-14)
- Evidence: Owner decision, Gate 1, 2026-10-14 (answer "3c").
  - Impact: FR-69(b), FR-69(e).
  - Owner: Product owner.
- Answers: OQ-88

### Which runtimes does the handbook cover?

- Decision: Resolved (2026-10-14): option b. Desktop is the main path; a "Differences by runtime" part covers hosted web and the CLI; pages carry a short "Desktop only" (or similar) label where behaviour differs; Android is described as not yet available rather than documented.
- Tag: (Owner, 2026-10-14)
- Evidence: Owner decision, Gate 1, 2026-10-14 (answer "4b").
  The repository ships a desktop app (Electron), a hosted web mode with optional hosted auth, an Android shell (Capacitor) and a CLI (`getwrite-cli`), per `CLAUDE.md`. Whether the handbook covers all four, only some, or treats runtime differences as a section is not decided, nor how a behaviour that differs by runtime is labelled.
  - Impact: FR-69(b), FR-69(c).
  - Owner: Product owner.
- Answers: OQ-89

### How does the handbook stay accurate as features ship, and is updating it part of every later feature's definition of done?

- Decision: Resolved (2026-10-14): option a. Any feature that changes writer-visible behaviour MUST update the handbook in the same PR, as part of the pipeline's definition of done; each page carries a "verified against version/commit X" line as the evidence of accuracy for FR-69(b); a link check is added. Where the app and the handbook disagree, the authority hierarchy (specs, then code, then docs) applies and the handbook is corrected.
  - Note (2026-10-31, owner decision): pages no longer carry the "verified against version/commit X" line. The verification record holds each page's app version and base commit, and how each statement was checked stays there, never in a page. See FR-69(j) and `specs/features/user-handbook.md` FR-10 and FR-13.
    The question as asked, not decided at the time: whether a handbook update is required for every feature that changes writer-visible behaviour, whether an automated or review-time check is expected, and who is responsible when the app and the handbook disagree. Also open: what evidence of "accurate" the owner will accept for FR-69(b) (for example a per-page verification record).
- Tag: (Owner, 2026-10-14)
- Evidence: Owner decision, Gate 1, 2026-10-14 (answer "5a").
  - Impact: FR-69(b); the pipeline's definition of done for later features.
  - Owner: Product owner.
- Answers: OQ-90

### Who is the audience, and where does the handbook sit in the milestones?

- Decision: Resolved (2026-10-14), audience part: option b. Writers, plus a CLI appendix for writer-facing CLI commands (the imports, `repair-revisions`, `reindex`, `doctor` and the like); self-hosting stays in developer docs. Milestone placement was not decided at Gate 1: the owner did not answer that part, and FR-69 stays under Later Requirements. This is not a blocker, since documentation gates no code.
- Tag: (Owner, 2026-10-14)
- Evidence: Owner decision, Gate 1, 2026-10-14 (answer "6b", audience only).
  The owner's request says "users"; this spec reads that as writers. Whether self-hosters (hosted web mode, environment configuration) and CLI users are also an audience is not decided, nor is the milestone for FR-69, which is placed under Later Requirements only because that is the last group in this document.
  - Impact: FR-69 scope and milestone; US-28, US-29.
  - Owner: Product owner.
- Answers: OQ-91 (resolved, milestone part not decided)

### Is a saved relative date ("in the last 7 days") resolved when the query is saved, or each time it is evaluated?

- Decision: Resolved (2026-10-16): option (a). A saved "in the last" condition stores the amount and unit (what the builder already saves, for example `{amount:1, unit:"days"}`; read in `ValuePicker.tsx:243-283` and `ast-chip-bridge.ts:129-130` and in `specs/features/user-handbook/logs/task5/t5-q3.txt:39-41`, not run), and the span is computed each time the query or smart folder is evaluated, ending at the time of evaluation. A saved condition reopened in the builder shows the condition the writer chose; triage read that a saved "in the last" reopens as "is after" (`ast-chip-bridge.ts:236-237`, read not run), which FR-10 now requires not to happen.
- Tag: (Owner, 2026-10-16)
- Evidence: Owner decision, Gate 1, 2026-10-16.
  - Options: (a) store the amount and unit and compute the span each time the smart folder or query is evaluated, so a folder opened days later shows the last 7 days from that day; (b) store a fixed date computed at save time, so the folder keeps showing the same window.
  - Impact: FR-10 (relative-date condition); Feature 86's D-17 part.
  - Owner: Product owner.
- Answers: OQ-92

### When a project has no statuses configured, which statuses do the sidebar and the query and filter value lists offer?

- Decision: Resolved (2026-10-16): option (a). With no statuses configured, the built-in list "Draft", "In review", "Published" (the sidebar's existing fallback, `StatusSelector.tsx:14`) is offered everywhere a status list is offered: the sidebar Status control, the query builder's Status value list and the Organizer status filter. It is not written into config; no migration. Sub-decision: a resource with no status keeps today's display (the sidebar shows the first option; the Organizer resolves it to the default status per `specs/features/organizer-card-filtering.md`). D-28 is not addressed by Feature 86 and stays as recorded. Amendment, 2026-11-02 (owner decision): reversed. A project offers only the statuses it defines; the built-in list "Draft", "In review", "Published" is no longer offered anywhere, and a document has a status only when one is chosen (no default). See FR-80 and Feature 99.
- Tag: (Owner, 2026-10-16)
- Evidence: Owner decision, Gate 1, 2026-10-16.
  - Options: (a) the built-in list the sidebar uses today ("Draft", "In review", "Published"), offered everywhere; (b) none anywhere, with the writer prompted to define statuses first; (c) the built-in list is written into the project's config at creation so there is one stored list. Observed (D-20, D-28): with `config.statuses` empty, the sidebar offers the built-in list while the query Status chip's list is empty, and the Organizer Status filter's "Draft" returned cards never given a status; causes read in code, not run.
  - Impact: FR-9 (Status options), FR-10, FR-26.
  - Owner: Product owner.
- Answers: OQ-93

### Should a smart folder already saved with "includes all of" be migrated or re-evaluated under the corrected meaning?

- Decision: Resolved (2026-10-16): option (a). Saved smart-folder definitions are not migrated or rewritten; the corrected evaluation reads the existing saved "includes all of" shape (`and` with a single `in` child carrying several values, `ast-chip-bridge.ts:146-150`) as "every listed value", so existing folders return the corrected result on next evaluation with no notice, and reopening one shows "includes all of". No one-time notice.
- Tag: (Owner, 2026-10-16)
- Evidence: Owner decision, Gate 1, 2026-10-16.
  - Options: (a) leave saved definitions untouched, so they return the corrected result on next evaluation (the saved shape was `and[in field [A,B]]`, which is indistinguishable from an intended "any of" in stored form); (b) rewrite saved definitions of that shape, which cannot tell the two intents apart; (c) tell the writer which smart folders are affected.
  - Impact: FR-10; Feature 86's D-16 part.
  - Owner: Product owner.
- Answers: OQ-94

### Does the desktop Word import fail with "That project type isn't recognized." in a packaged build, and does desktop compile (D-40) produce no file because of the app or because of the verification script?

- Decision: Resolved (2026-10-18), three decisions. (1) D-8 is fixed in both builds unconditionally: the DOCX worker fork is given `GETWRITE_PROJECT_TYPES_DIR` (the templates directory main already computes) and an explicit working directory; the packaged-build run happens afterwards as verification of the fix, not as a gate. (2) D-40 gets a manual desktop compile outside the verification script; if it shows a product defect, the size decides: a one-line change (for example deferring `revokeObjectURL`) is fixed inside Feature 88, while a main-process download handler or a decision about where compiled files go is scoped as a separate feature; if it shows a script fault, the script is fixed and it is recorded that no product change was needed. (3) Both checks are run (Word import in a packaged build, and the manual desktop compile); the packaged run must use a throwaway user-data directory and a throwaway workspace folder, never the owner's real ones, and if that cannot be arranged safely the packaged import is the owner's manual check.
- Tag: (Owner, 2026-10-18)
- Evidence: Owner decision, Gate 1, 2026-10-18. Measured: development-app failure and the working-directory-dependent lookup (`specs/features/user-handbook/verification.md`, D-8). Read, not run: the DOCX worker is forked with no env or cwd (`electron/src/main.ts:661`); `GETWRITE_PROJECT_TYPES_DIR`, the only override `frontend/src/lib/projectTypes.ts:68` reads, is set nowhere in `electron/`; its fallbacks are cwd-relative while a packaged build ships the files under `process.resourcesPath/getwrite-config` (`electron/electron-builder.yml`); the Scrivener worker does not read project types. Hypothesis (medium confidence, not established): a packaged build launched from Finder fails the same way. D-40: not resolvable from code; candidate causes, none established, are a fault in the verification script's hook, the product revoking the object URL synchronously after `click()` (`frontend/src/lib/compile/download-file.ts:32-42`, read), or interception elsewhere; the manual compile is the experiment that discriminates them.
  - Options: (a) check a packaged build: if it fails, the FR-33 sentence added 2026-10-18 stands as a defect to fix there too; if it works, the failure is development-only and the sentence still holds; (b) re-run desktop compile by hand, outside the verification script, and record whether a file is written.
  - Impact: FR-33, FR-14; Feature 88's D-8 and D-40 parts.
  - Owner: Product owner.
- Answers: OQ-95

### When one project cannot be read (a damaged or wrong-typed `project.json`), how is it shown to the writer on the start page?

- Decision: Resolved (2026-10-18), two decisions. (1) Option (a): a project whose `project.json` cannot be read is listed on the start page as a card that cannot be opened, with a reason, following the existing locked-project card pattern; it can say the project's files are still on disk and unchanged; when no readable name exists it shows the project's folder id. No repair action is required. (2) Scope, also (a): the treatment covers every project whose `project.json` exists but cannot be used (a wrong-typed field (D-38), a file that does not parse, and a manifest missing `id` or `createdAt`), which `listProjectsCore` today drops with only a `console.warn`. A folder with no `project.json` at all (POS note_3c11e2c4) is not a project for this purpose: it stays skipped and is out of scope.
- Tag: (Owner, 2026-10-18)
- Evidence: Owner decision, Gate 1, 2026-10-18. D-38 measured in `specs/features/user-handbook/verification.md`: one wrong-typed `project.json` hid every project. `specs/product/getwrite.features.md` (~line 3625) already records the related question of client-side per-entry parsing versus server-side per-project validation; where validation happens is a design point for the feature spec, not this question. `docs/standards/failure-visibility.md` says a failure must not render as absence, which bears on option (c).
  - Options: (a) list it as a card that cannot be opened, with a reason; (b) leave it out of the list and show a notice naming it; (c) leave it out silently, with a log entry only.
  - Impact: FR-23; Feature 89's D-38 part.
  - Owner: Product owner.
- Answers: OQ-96

### Where do saved project types live: per workspace, or app-wide for the writer on that machine?

- Decision: Resolved (2026-10-19): option (a). Saved project types are app-wide for the installation, stored in the desktop app's userData next to `workspace.json`, following the global-noise-words precedent; they survive moving the workspace. FR-70 is scoped to desktop and web; Android and hosted multi-tenant are out of scope for now. The web build needs a writable location too (the server is given a path).
- Tag: (Owner, 2026-10-19)
- Evidence: Owner decision, Gate 1, 2026-10-19. Read: Android loads types from a build-time static registry (`frontend/src/lib/models/project-types-static.ts:57-60`), so it has no writable store.
  - Impact: FR-70; whether a project type made in one workspace is offered in another, and what the new-project dialog, desktop import and CLI list.
  - Owner: Product owner.
- Answers: OQ-97

### Are saved project types visible to the CLI and the desktop import's project-type choice, and must all three surfaces always show the same list?

- Decision: Resolved (2026-10-19): option (a). The new-project dialog, the desktop import's project-type choice and the CLI show one list, via one resolver that merges built-in and saved types. A newly saved type appears without a restart.
- Tag: (Owner, 2026-10-19)
- Evidence: Owner decision, Gate 1, 2026-10-19. Read: the route uses `GETWRITE_TEMPLATES_DIR` and the library and import worker `GETWRITE_PROJECT_TYPES_DIR` (`frontend/app/api/project-types/route.ts:10-18`, `frontend/src/lib/projectTypes.ts:68-69`, `electron/src/docx-import/fork-options.ts:27-33`); the list is cached in memory (`projectTypes.ts:85,107,175`).
  - Impact: FR-70, FR-33, FR-2; the CLI `project create` and import commands, which resolve types from a directory today.
  - Owner: Product owner.
- Answers: OQ-98

### Can a built-in project type be edited in place, or only copied into a new saved type? Can a saved type be renamed or deleted, and what happens to projects already made from it?

- Decision: Resolved (2026-10-19): option (a). Built-in types are never changed; editing a built-in type saves a copy as a new saved type. Saved types can be renamed and deleted. Existing projects are unaffected.
- Tag: (Owner, 2026-10-19)
- Evidence: Owner decision, Gate 1, 2026-10-19. Read: a project copies its type's settings at creation and keeps only the id (`project-creator.ts:228-237`); the only later reader is the Start Page label (`StartPage.tsx:1038`).
  - Impact: FR-70; the manager's controls; the Start Page's earlier claim that types can be created and deleted (D-1, P-16).
  - Owner: Product owner.
- Answers: OQ-99

### If a saved type has the same id or name as a built-in type, which one wins, and how does the writer tell them apart in the lists?

- Decision: Resolved (2026-10-19): option (a). Saving is refused, with a visible reason, when a saved type would reuse a built-in type's id or name. By implication (not separately stated by the owner), the same refusal applies to reusing another saved type's id or name, so no two types in the merged list share an id or name and no precedence rule is needed.
- Tag: (Owner, 2026-10-19)
- Evidence: Owner decision, Gate 1, 2026-10-19.
  - Impact: FR-70, FR-2.
  - Owner: Product owner.
- Answers: OQ-100

### May a writer set paragraph leading below the 1.8 floor the repo rule sets for editor line height, and does the floor apply to the project body line height setting, the paragraph-leading control, or both?

- Decision: Resolved (2026-10-19): option (a). The 1.8 floor applies to the project's body line height setting (Body Text Styles), which must enforce it; a writer's explicit paragraph leading is the writer's choice and may go below 1.8. Implication, marked as such (not separately stated by the owner): the floor also applies to the line height field in the Project Type Manager's editor, because it sets the same body line height on projects made from the type.
- Tag: (Owner, 2026-10-19)
- Evidence: Owner decision, Gate 1, 2026-10-19. Measured: a body line height of 1 was accepted (verification.md, D-10). Read: no floor is enforced anywhere today (`toolbar-command-schema.ts:348-357`, `frontend/src/lib/api/schemas.ts:87`, `ProjectTypeEditorForm.tsx:536-539`).
  - Impact: FR-71; the measured toolbar behaviour (1.2 and 0.5 accepted, D-10).
  - Owner: Product owner.
- Answers: OQ-101

### What does an already stored paragraph leading of "1.5" mean after FR-71: a value the writer chose, or the old default to be treated as unset? Can the two be told apart?

- Decision: Resolved (2026-10-19): option (a). An already-stored paragraph leading of "1.5" is treated as unset on read, on the owner's statement that there are zero users; a writer who deliberately chose 1.5 before this change cannot be told apart, and this is accepted. After the change, unset is represented distinctly (absent attribute), so new explicit choices, including 1.5, are kept.
- Tag: (Owner, 2026-10-19)
- Evidence: Owner decision, Gate 1, 2026-10-19. Read: `GetWriteParagraphLeading.ts:21,31,34,37` default/parse/render; `TipTapEditor.tsx:483-491` stamps 1.5 on every editor creation.
  - Impact: FR-71; existing documents. The owner states there are zero users.
  - Owner: Product owner.
- Answers: OQ-102

### Is Domine kept, bundled, or removed?

- Decision: Resolved (2026-10-21, Gate 1): resolved from evidence, owner confirmed. Domine is removed as a font choice. `app/layout.tsx` stops linking it from Google Fonts; the editor toolbar's fallback becomes the project's configured body font, else IBM Plex Serif. No Domine file is bundled. A stored "Domine" value is handled like any unlisted value (OQ-106).
- Tag: (Owner, 2026-10-21)
- Evidence: Owner confirmation, Gate 1, 2026-10-21. Read: `app/layout.tsx` links Domine and the toolbar uses it as its fallback value, but it is not in `FONT_OPTIONS`.
  - Impact: FR-73; `app/layout.tsx` links Domine and the editor toolbar uses it as its fallback value, but it is not in `FONT_OPTIONS`.
  - Owner: Product owner.
- Answers: OQ-103

### Which common system fonts are in the dropdown list?

- Decision: Resolved (2026-10-21, Gate 1): option (b). The system-font part of the list is one cross-platform list on every platform: Arial, Georgia, Times New Roman, Courier New, Verdana, Trebuchet MS, plus the generic families serif, sans-serif and monospace. Garamond, Helvetica, Palatino and Tahoma are dropped from the list (still reachable through "Other...").
- Tag: (Owner, 2026-10-21)
- Evidence: Owner decision, Gate 1, 2026-10-21.
  - Impact: FR-72; the list content, and whether it differs per platform (web, desktop, Android).
  - Owner: Product owner.
- Answers: OQ-104

### What does "Other..." do with a font name that is not installed on the computer: what does the text render in, and is the writer shown a notice?

- Decision: Resolved (2026-10-21, Gate 1): option (b). A font named through "Other..." is rendered with a fallback stack ("<Name>", "IBM Plex Serif", serif), and a fixed hint is shown under the "Other..." field: "If this font isn't installed on this device, text shows in IBM Plex Serif." There is no detection of installed fonts.
- Tag: (Owner, 2026-10-21)
- Evidence: Owner decision, Gate 1, 2026-10-21.
  - Impact: FR-72; fallback behaviour and any notice in Project Settings, the Project Type Manager and the toolbar.
  - Owner: Product owner.
- Answers: OQ-105

### Is an existing stored font value that is not in the list shown as "Other..." with its text filled in?

- Decision: Resolved (2026-10-21, Gate 1): resolved from evidence, owner confirmed. A stored value that matches no list entry (case-insensitive, by label) is shown as "Other..." with the stored text filled in unchanged; it is never rewritten unless the writer edits it.
- Tag: (Owner, 2026-10-21)
- Evidence: Owner confirmation, Gate 1, 2026-10-21.
  - Impact: FR-72; existing project and project type files; round-tripping a stored value without changing it.
  - Owner: Product owner.
- Answers: OQ-106

### What font file format, weights and subsetting are used, and what added size to the app is acceptable?

- Decision: Resolved (2026-10-21, Gate 1): option (b). WOFF2, Latin plus Latin Extended subsets, the weights already in use (`FONT_OPTIONS` weights; IBM Plex per STYLING.md: Sans 400/700, Sans Condensed 400/700, Mono 400/500, Serif 400/500/700 and 400 italic; Playwrite IE as the discrete weights 100/200/300/400; amended at Gate 3, 2026-10-21, feature spec OQ-8 and OQ-10: built-in project types and the default H3 use Plex Serif 500), obtained through the `@fontsource` (or `@fontsource-variable` where a variable font is the shipped form) npm packages, each with a one-line justification per `docs/standards/package-selection.md`. The weight select offers exactly the weights shipped. No size budget is fixed in advance: the added size for the web build, the Electron bundle and the native `out/` is measured after the first build and recorded.
- Tag: (Owner, 2026-10-21)
- Evidence: Owner decision, Gate 1, 2026-10-21.
  - Impact: FR-73; installer and bundle size, load time, and which weights each family offers in the weight select.
  - Owner: Product owner.
- Answers: OQ-107

### Are the fonts bundled for web, desktop and native (Android) builds alike?

- Decision: Resolved (2026-10-21, Gate 1): resolved from evidence, owner confirmed. One mechanism for web, desktop and native (Android): fonts imported in the frontend (served from the app's own origin), so the Next build output carries them to all three targets; no Electron-only `extraResources`.
- Tag: (Owner, 2026-10-21)
- Evidence: Owner confirmation, Gate 1, 2026-10-21.
  - Impact: FR-73; the hosted web build, the Electron bundle and the Capacitor `build:native` output.
  - Owner: Product owner.
- Answers: OQ-108

### Where is the SIL Open Font License notice placed (an in-app about or licences view, a file shipped with the app, or both)?

- Decision: Resolved (2026-10-21, Gate 1): option (c). The SIL OFL licence text and per-font copyright notices ship with the app as a file (`THIRD_PARTY_FONTS.txt` or equivalent alongside the fonts, and in the repo). An in-app Licences view in Help is a later follow-up, out of this scope.
- Tag: (Owner, 2026-10-21)
- Evidence: Owner decision, Gate 1, 2026-10-21.
  - Impact: FR-73; licence compliance for redistributed font files.
  - Owner: Product owner.
- Answers: OQ-109

### Does the no-lost-update promise of FR-76 cover only `project.json`, or every metadata file (sidecars, `backlinks.json`, the indexes under `meta/index/`, `relationships.json`, writing-log files)?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-23; option a): `project.json` only, which is what is measured. FR-76 covers `project.json` only. Other files (sidecars, `meta/index/*`, `backlinks.json`, `relationships.json`, writing-log files) are named as unknown, not promised. Carried to the feature spec as a task: a sidecar race experiment (each sidecar writer pair that uses a different lock family); if it reproduces a lost update, sidecars are brought into scope then. Applied in FR-76.
  - Revised (Owner decision, Gate 5, 2026-10-23; option b): the sidecar race experiment reproduced lost updates, so sidecars are brought into scope as the Gate 1 resolution provided. FR-76 now covers `project.json` and each resource sidecar (`meta/resource-<id>.meta.json`). Measured on `main`, unchanged source, 100 repetitions per pair, each writer changing a distinct field of one sidecar: metadata save against `updateRevisionInPlace`, 41 of 100 lost a change (23 lost the revision's `updatedAt`, 18 lost the metadata edit); metadata save against `clearField` via `forEachUserMetadata`, 10 of 100 (9 lost the metadata edit, 1 kept a value that should have been removed); `updateRevisionInPlace` against `forEachUserMetadata`, 0 of 100; 0 unparseable; no writer rejected. Cause not established by experiment. The other `meta/` files (`meta/index/*`, `backlinks.json`, `relationships.json`, writing-log files) stay unknown, not promised. Applied in FR-76, US-31.
- Tag: (Owner, 2026-10-23)
- Evidence: Owner decision, Gate 1, 2026-10-23. Measured 2026-10-23: the `project.json` lost update (editor save against `addField`, 20 of 20 in each of 9 runs). Not reproduced at Gate 1: a sidecar status change against a canonical save kept both changes in 20 of 20 repetitions, two runs. Not measured: the other metadata files. Gate 5 addition: owner decision 2026-10-23; the Task 2 sidecar race measurements above (`specs/features/project-json-single-lock/experiments.md`, scripts under `specs/features/project-json-single-lock/scripts/fr15-sidecar-races.test.ts`).
  - Impact: FR-76; US-31; how wide the feature spec's tests and fix must be.
  - Owner: Product owner.
- Answers: OQ-110

### Is a hosted deployment with more than one server instance in scope for FR-76?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-23): resolved from evidence, owner confirmed; option (a). Hosted multi-instance is out of scope. FR-76 is stated for one server process (the desktop app and a single web server). Multi-instance coordination is deferred to the revisit conditions in ADR-017 (`docs/architecture/ADRs/adr-017-request-scoped-directory-per-tenant-storage.md`: each tenant pinned to one instance so in-process locks stay correct) and ADR-019 (`adr-019-object-store-backend-adapter.md`: cross-instance locking out of scope, a later decision). Applied in FR-76.
- Tag: (Owner, 2026-10-23)
- Evidence: Owner confirmation, Gate 1, 2026-10-23. Read, not run: both lock families are per process. Not measured: no race between two server processes has been run.
  - Impact: FR-76; US-31; hosted service.
  - Owner: Product owner.
- Answers: OQ-111

### What should happen to a settings write that cannot get the lock?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-23), in two parts. (1) Resolved from evidence, owner confirmed: a write that cannot get the lock must never look like a saved write (`docs/standards/failure-visibility.md`). (2) Owner decision, option (a): a write waits for the lock with no time limit; no timeout or new failure path is added. This is acceptable because of OQ-114 (c): the wait is at most one `project.json` write, not a whole migration. Applied in FR-76.
- Tag: (Owner, 2026-10-23)
- Evidence: Owner decision and owner confirmation, Gate 1, 2026-10-23. Read, not run: `withMetaLock` and `acquireLock` queue callers and have no timeout in the code read. Not measured: how long a migration holds the lock on a large project.
  - Impact: FR-76; US-31; the editor's autosave and settings screens.
  - Owner: Product owner.
- Answers: OQ-112

### Must every read that feeds a later write of `project.json` happen inside the same lock as that write?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-23): resolved from evidence, owner confirmed. Yes, for every writer of `project.json`, the read that a write is based on happens inside the same lock as that write; a read outside the lock may be used for display only. Carried to the feature spec: check whether any writer reads `project.json` in one request and writes it in a later one, before claiming coverage. Applied in FR-76.
- Tag: (Owner, 2026-10-23)
- Evidence: Owner confirmation, Gate 1, 2026-10-23. Measured 2026-10-23: the lost field came from a writer that read `project.json` first and wrote back its older copy after the other writer finished. `updateProjectJson` (PR #294) already reads and writes under one lock for its callers. Not measured: whether any writer reads `project.json` in one request and writes it in a later one.
  - Impact: FR-76; US-31.
  - Owner: Product owner.
- Answers: OQ-113

### May a quick settings save wait behind a long field migration, or must the two be allowed to run at the same time?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-23; option c): every `project.json` read-modify-write goes through one narrow `project.json` lock (the shape of the existing `updateProjectJson` in `frontend/src/lib/models/project-json-write.ts`), including writers that hold `locks.ts`'s `acquireLock` (`metadata-schema.ts`, `project-features.ts`) and `sidecar.ts`'s `metadataRevision` bump. Migrations and other saves otherwise run as they do now. The feature spec must prove it with the race test that measured the loss (editor-config save against `addField`), and must show the lock order cannot deadlock. Applied in FR-76.
- Tag: (Owner, 2026-10-23)
- Evidence: Owner decision, Gate 1, 2026-10-23. Read, not run: `changeFieldTypeWithMigration`, `renameFieldKey` and `updateFieldOptionsWithMigration` hold `acquireLock` for the whole sidecar rewrite, and `writeSidecar` takes `withMetaLock` inside it; locks are not reentrant. Not measured: migration duration on a large project, or that any deadlock occurs.
  - Impact: FR-76; US-31; metadata schema editing.
  - Owner: Product owner.
- Answers: OQ-114

### How must a save be kept from putting back an older value: the server drops more server-owned keys from what a client sends, the client sends only the keys it changed, or the server checks a version and answers a conflict when the stored value is newer?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-24; option a): the server accepts only an allowlist of keys a client may write through `updateSidecarCore` (fail-closed, per `docs/standards/security.md`), instead of the current denylist (`SERVER_DERIVED_SIDECAR_KEYS`). Option (a) alone: the lead's suggested addition of a key-by-key `userMetadata` merge was not chosen. Consequence, not decided away: a stale `userMetadata` (writer-owned, replaced wholesale by `{...existing, ...update}`) is not fixed by (a); that remains a known gap. Applied in FR-77.
- Tag: (Owner, 2026-10-24)
- Evidence: Measured: a stale client `updatedAt` sent after a canonical save was stored in 100 of 100 repetitions (Feature 92 Task 5). Read, not run: `updateSidecarCore` drops only `wordCount` and `file`. No option has been tried; the effect of each on real UI paths is not measured.
  - Options (not chosen): (a) The server drops more keys from the client's object, extending `SERVER_DERIVED_SIDECAR_KEYS` (no route contract change; a writer-owned key still comes in as sent). (b) The client sends only changed keys (changes the callers and the `updateSidecarCore` contract; a changed key can still be stale). (c) A version check with a conflict response (a route contract change; what the UI shows on a conflict, and whether the writer's edit is kept, discarded or offered for merge, is a further decision). Not mutually exclusive.
  - Impact: FR-77; US-32; `updateSidecarCore` and its callers; possibly the API route contract.
  - Owner: Product owner.
- Answers: OQ-115

### Which sidecar keys are server-owned (a client value is ignored or never trusted) and which are writer-owned (a client value is stored as sent)?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-24; option a): `updatedAt`, `name` and `dismissedNoiseTerms` become server-owned and a client value is ignored by `updateSidecarCore`; each has a dedicated server writer (canonical save in `revision-core.ts`; `renameResourceSidecarCore`; the noise-term route). Condition carried into FR-77: before dropping them, check that no caller relies on `updateSidecarCore` to rename or to set `updatedAt` or `dismissedNoiseTerms` (not yet searched). Triage evidence accepted (read, not run; high confidence on attribution, medium on completeness): `wordCount` and `file` are already dropped; `orderIndex` and `folderId` are re-applied from the stored sidecar by `mergeSidecarUpdate` (closes Feature 92 follow-up F-6 for existing sidecars); `metadataRevision` is a `project.json` key, not a sidecar key; writer-owned: `entityKind`, `aliases`, `wordCountGoal`, `resourceSubtype`, `userMetadata`. Applied in FR-77.
- Tag: (Owner, 2026-10-24)
- Evidence: Today only `wordCount` and `file` are server-derived. `updatedAt` is stored as sent (measured). Whether `metadataRevision`, revision-related keys, `orderIndex`/`folderId` (see Feature 92 follow-up F-6), `entityKind`, `aliases`, `wordCountGoal` and `userMetadata` are server-owned has not been decided; only `entityKind`, `aliases` and `wordCountGoal` were measured, and were kept when omitted.
  - Impact: FR-77; US-32; the answer to OQ-115 (a); a key classification the feature spec would need to test per key.
  - Owner: Product owner.
- Answers: OQ-116

### Are the settings routes (`POST /api/project/features`; the editor-config and entity-graph settings cores) promised in FR-77 before they are measured, or measured first and included only if a lost or reverted setting is reproduced (the "carried check" pattern Feature 92 used)?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-24; option c): the features route (`POST /api/project/features`: `features`, `relationshipTypes`, `subtypes`, `organizerCardBody`) is promised now; editor config (`editor-config-core.ts`) and entity-graph settings (`entity-graph-settings-core.ts`) are carried checks, measured first and brought into the promise only if a reverted or lost setting reproduces. Triage trace (read, not run): `RelationshipTypesSettings` sends the whole list with no in-flight guard; `SubtypesSettings` guards with `isSaving`; `ProjectFeatureToggles` sends the whole features map; editor-config modals each send only their own block; the entity-graph panel loads once per mount. Applied in FR-77.
- Tag: (Owner, 2026-10-24)
- Evidence: Not measured for `POST /api/project/features`. Not traced for editor config and entity graph settings: what the UI sends (whole block or changed keys) is unknown. Read, not run: the features route replaces four config blocks from the client's copy.
  - Impact: FR-77 facts (3) and (4); US-32; how wide the feature spec's experiments and fix must be.
  - Owner: Product owner.
- Answers: OQ-117

### Does the FR-77 promise cover two devices (home-network sharing, FR-66 to FR-68) editing the same resource's metadata or the same settings, or one app window only?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-24; option b): the promise covers two devices (home-network sharing): per key, the newest write wins, with no conflict UI, consistent with Feature 79's last-save-wins for content. A conflict answer (version check, OQ-115 option c) is a recorded follow-up, not in FR-77. A stale whole block on the features route (for example relationship types) between devices is still last-write-wins for that block unless the fix makes it per item; the mechanism is left to the feature spec. Applied in FR-77.
- Tag: (Owner, 2026-10-24)
- Evidence: A second paired device is another client with its own copy, so class (A) can arise between devices; this has not been run. Content saves between devices are a separate last-save-wins promise (Feature 79). FR-76 is stated for one server process (OQ-111), which includes the desktop server serving several devices. Whether a metadata or settings conflict between devices should keep both, keep the newest, or report a conflict is not decided.
  - Impact: FR-77; US-32; OQ-115 (a version check would be the visible case); home-network sharing.
  - Owner: Product owner.
- Answers: OQ-118

### Does the mention index and backlinks fix (class B) belong in FR-77, or in its own requirement and feature?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-24; option c): the mention index and backlinks stay in FR-77 as a class-B section, conditional: race-test first (like PR #300's), and fix only what reproduces. `relationships.json`, writing-log files and other indexes stay unknown, not promised. Caveat (read, not run): `computeBacklinks` reads every resource before `persistBacklinks` takes the lock, so one locked load, change and save makes the write safe but does not make a whole recompute atomic. The doc comments in `mention-index.ts` and `backlinks.ts` claim "inside one `withMetaLock`", which is inaccurate (the lock is only inside `persist*`). Applied in FR-77.
- Tag: (Owner, 2026-10-24)
- Evidence: Different defect class from the stale client copy: two server writers overlapping, and the fix shape is the PR #300 one (load, change and save as one locked step), not a change to what a client sends. Not measured for the mention index or backlinks: a race test like PR #300's (20 of 20 lost for the inverted index) has not been run for them. Bringing them in changes OQ-110's "unknown, not promised" for those two files.
  - Impact: FR-77 facts (5) and (6); US-32; whether the feature breakdown has one feature or two for this scope.
  - Owner: Product owner.
- Answers: OQ-119

### Where is an ignore stored, and how long does it last: per project, per user, per document or per session?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-25; option a): an Ignore is kept per project, as its own list in project config, separate from the project word list ("Add"). It persists. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; the meaning of "Ignore" against the two word lists.
  - Owner: Product owner.
- Answers: OQ-120

### Which languages are in the first version: English only, and which variant (en-US, en-GB)? Is the language set per project?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-25; option a): English only in v1, from `dictionary-en`. The UK dictionary is a separate package (`dictionary-en-gb`), which indicates `dictionary-en` is US English; that is not confirmed from its README. No language setting. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; the dictionaries bundled with the app and the download size.
  - Owner: Product owner.
- Answers: OQ-121

### Are suggestions ("replace with") in the first version, or only the underline, add to a list and ignore?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-25; option a): suggestions ("replace with") are in v1. The spike still measures suggestion time. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; the engine choice (suggestion time) and the spike.
  - Owner: Product owner.
- Answers: OQ-122

### Which text is checked: the editor body only, or also titles, metadata fields and the Markdown source view (which sets `spellCheck={false}` today)?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-25; option a): editor body only. Other text fields explicitly set `spellcheck="false"` so nothing relies on the native checker. The Markdown source view stays `spellCheck={false}` and is not checked. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; which surfaces the on/off switch affects.
  - Owner: Product owner.
- Answers: OQ-123

### Is the browser's or Electron's native spell checker turned off when ours is on, to avoid double underlines, and what is its state when ours is off?

- Decision: Resolved from evidence, confirmed at Gate 1 (2026-10-25): the editor body will always set `spellcheck="false"`, so a native underline never appears whether ours is on or off. Whether Android's WebView honours it is measured in the spike. Applied in FR-78. Wording corrected at Gate 2 (2026-10-25) from the present tense ("the editor always sets") to the design: the editor sets no `spellcheck` attribute today and Feature 95 adds it. This is a wording correction, not a decision; the resolution is unchanged.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; the "MUST NOT depend on" promise on each platform.
  - Owner: Product owner.
- Answers: OQ-124

### Where does the user list live on each platform (desktop userData, web, Android), and is the project list exported or compiled with the project?

- Decision: Resolved from evidence, confirmed at Gate 1 (2026-10-25): the user list follows the global noise-word list's three stores: desktop userData via IPC (`getDesktopBridge`), web via a server-side tenant-root file behind an /api route, and an Android device file; they are not synced across platforms. The project list (and the separate ignore list) is a key in project.json `config`, written under `withMetaLock` / `updateProjectJson`, with a core, route and native-backend pair so it works on Android. Export does not read `config` (no `config` reference in `export-core.ts`). Compile, and whether an export bundles project.json, are not checked; left to the feature spec. Evidence: `global-noise-words.ts:1-46,133-169`, `project-noise-words-core.ts:115-134`, `electron/CLAUDE.md:23`. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; storage on hosted web, desktop and native; export and compile.
  - Owner: Product owner.
- Answers: OQ-125

### Do entity names and aliases count as known words automatically?

- Decision: Resolved from evidence, confirmed at Gate 1 (2026-10-25): yes. They are derived at check time from the entity alias table the client already caches (`entityAliasTableSlice`) and are not copied into either list. How multi-word names are tokenised is a feature-spec detail. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; entities and the project list.
  - Owner: Product owner.
- Answers: OQ-126

### What is the default state of the switch, on or off, for new users and for existing users?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-25; option a): the switch defaults to on for everyone, including existing users. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; the first launch after release.
  - Owner: Product owner.
- Answers: OQ-127

### What is the default for words added on a paired device (home-network sharing): the project list or the user list?

- Decision: Resolved (Owner decision, Gate 1, 2026-10-25; option a): on a paired device, adding a word defaults to the project list. Adding to the user list happens from the desktop window. Reason, from evidence: a paired device cannot reach the desktop userData store, and its user-list writes would go to the server's web file (`frontend/src/lib/api/global-noise-words.ts:133-154`). Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; home-network sharing (FR-66 to FR-68) and where the user list lives.
  - Owner: Product owner.
- Answers: OQ-128

### What performance limits apply to long documents (check time, memory, and whether checking is done in part of the document at a time)?

- Decision: Resolved from evidence, confirmed at Gate 1 (2026-10-25): no performance limits until the spike measures load time, suggestion time, download size and memory, including a long document on each platform with Android included. Applied in FR-78.
- Tag: (Owner, 2026-10-25)
- Evidence: none recorded separately from the decision.
  - Impact: FR-78; US-33; to be set after the engine spike.
  - Owner: Product owner.
- Answers: OQ-129

### When a filtered daily figure is read, what happens to log entries whose document has since been deleted, moved to Trash, or restored, and to entries from a duplicate or copy?

- Decision: Resolved (Owner decision, Gate 1, 2026-11-01; option a): a log entry whose document is not live (trashed or purged) is left out of a filtered figure and is not an evaluation failure, so the figure can shrink. Restoring the document (same ID) brings its entries back. A copy has its own ID and is evaluated on its own fields; the original's entries are not attributed to it. Rejected: reading trashed documents' metadata to keep the figure stable. A failure to list documents MUST count as a failed evaluation, never as an empty list (evidence, read not run: `listResourceIds` returns `[]` when `readdir` throws, `frontend/src/lib/models/backlinks.ts:96-98`). Applied in FR-79.
- Tag: (Owner, 2026-11-01)
- Evidence: Not checked: how a log entry's document ID would be matched after a delete, a Trash move or restore, or a copy. Whether a missing document counts as excluded or as a failed evaluation (which must show the unavailable state, not a zero) is not decided here.
  - Impact: FR-79; US-34; the FR-79 note on FR-48. The filter is evaluated against a document's fields when the figure is read (Owner decision, 2026-11-01), so an entry whose document cannot be found has no fields to test.
  - Owner: Product owner.
- Answers: OQ-130

### What does the writer see to know a goal figure is filtered, and what does it show when the filter matches no documents?

- Decision: Resolved (Owner decision, Gate 1, 2026-11-01; option a for both parts). Cue: while a filter is set, a short neutral label beside each filtered figure and in the Writing Goals tab says so, for example "Counting selected documents"; exact wording is for the feature spec. Rejected: showing it only in the tab and details window. No match: a filter matching no documents shows a real zero with the label and a line such as "No documents match your goal filter", distinct from a failure. Rejected: a bare zero. Failure states follow from FR-79: the daily figure reuses "Today's count is unavailable"; the total goal gets an equivalent line, because `DataView.tsx:193-195` has no unavailable state today. Colours are neutral (red is reserved). Applied in FR-79.
- Tag: (Owner, 2026-11-01)
- Evidence: Not checked: whether the total goal's progress has an unavailable state today. A filter that matches nothing is a real zero and must be told apart from a failed evaluation (`docs/standards/failure-visibility.md`); how each is worded and shown is not decided here.
  - Impact: FR-79; US-34; the Writing Goals tab, the total goal's progress in `DataView.tsx`, and the daily goal display.
  - Owner: Product owner.
- Answers: OQ-131

### Where are a project's saved compile and export defaults stored, and can a project type or a module seed them?

- Decision: Resolved from evidence, owner confirmed (Gate 1, 2026-11-04): (a) Saved defaults live in `project.json` `config`, one new optional key per dialog (for example `config.compileDefaults`, `config.exportDefaults`), validated by a Zod schema and written by a locked read-modify-write setter that touches only its own key, like `setGoalFilterCore` and `setDailyWordGoalCore` (evidence: `frontend/src/lib/models/schemas.ts:313,332`, "Config setters" in `frontend/CLAUDE.md`; dialog state today is local only, `frontend/components/common/CompilePreviewModal.tsx:85-90`). Exclusions are stored as resource ids and read at dialog open; ids of resources that no longer exist are dropped silently, not an error. Not a query AST. (b) No seeding by project types or modules in this work: resource ids do not exist when a type is applied, and FR-82 names no resource kinds. A later feature may add an optional seed key the way `subtypes` was added (`project-creator.ts:233-235`). The exact stored shape is left to the feature spec. Applied in FR-81.
- Tag: (Owner, 2026-11-04)
- Evidence: none recorded separately from the decision.
  - Impact: FR-81, FR-82; US-36. A project-config location (for example a compile preset in `project.json` config) is a candidate, not a decision.
  - Owner: Product owner.
    (Raised 2026-11-04 for FR-81 to FR-92.)
- Answers: OQ-132

### How does compile's Markdown serializer treat a mark it has no extension for, such as `annotation`?

- Decision: Resolved from evidence by reading, owner confirmed (Gate 1, 2026-11-04); a test is still required. Reading `@tiptap/markdown` `MarkdownManager.ts:1486-1560` (read, not run), a mark with no `renderMarkdown` handler contributes empty delimiters, so the text is emitted unchanged. The PDF, DOCX and text compile paths (`CompileDocxDocument.ts`, `CompilePDFDocument.tsx`, `CompilePDFFallbackDocument.tsx`, `compile-text.ts`) contain no reference to `marks`. Residual risk: boundary handling when an annotation edge falls inside bold or italic, or at leading or trailing whitespace. Required test: annotated and unannotated documents compile byte-identically in txt, md, docx and pdf, covering a plain annotation, partial overlap with bold, overlapping annotations and whitespace at the edges; `collectMarkdownWarnings` adds no warning. FR-89 stays [BLOCKED] until that test passes.
- Tag: (Owner, 2026-11-04)
- Evidence: none recorded separately from the decision.
  - Impact: FR-89; US-37. Not checked; it must be tested, and the result decides whether "annotations never reach compile output" holds without extra work.
  - Owner: Engineering lead.
    (Raised 2026-11-04 for FR-81 to FR-92.)
- Answers: OQ-133

### When annotated text is copied and pasted within the same resource, two markers would share one annotation id. Does the paste create a new annotation with a copied body, or does one annotation span both passages?

- Decision: Resolved (Owner decision, Gate 1, 2026-11-04; option a): a paste always copies the annotation. Within the same resource, pasted annotated text gets a new annotation id and a copied body, the same rule as a cross-resource paste. A cut-and-paste (a move) keeps the original annotation (same id) rather than copying. Applied in FR-87.
- Tag: (Owner, 2026-11-04)
- Evidence: none recorded separately from the decision.
  - Impact: FR-87; US-37. Not yet raised with the owner.
  - Owner: Product owner.
    (Raised 2026-11-04 for FR-81 to FR-92.)
- Answers: OQ-134

### How are annotations shown on a narrow screen, where margin notes may not fit?

- Decision: Resolved (Owner decision, Gate 1, 2026-11-04; option a): at every screen width, annotations are shown in an annotations panel or sidebar list, with the annotated passage highlighted in the text; the detached list (FR-85) lives in the same panel. Margin notes beside the text are a later enhancement (Out of Scope (Deferred)). Applied in FR-84.
- Tag: (Owner, 2026-11-04)
- Evidence: none recorded separately from the decision.
  - Impact: FR-84; US-37. The phone layout is not responsive yet; a sidebar list is a candidate, not a decision.
  - Owner: Product owner.
    (Raised 2026-11-04 for FR-81 to FR-92.)
- Answers: OQ-135

### Do annotation-body search hits appear as their own result type, or as hits on the resource?

- Decision: Resolved (Owner decision, Gate 1, 2026-11-04; option a): an annotation-body search hit appears as a hit on its resource, using the existing result row, with the snippet taken from the annotation body and labelled as a note (for example "Note: ...") so it is not mistaken for prose; clicking opens the resource. Jumping to the annotated passage from a search hit (reusing mention jump) is a later follow-up (Out of Scope (Deferred)). Applied in FR-88.
- Tag: (Owner, 2026-11-04)
- Evidence: none recorded separately from the decision.
  - Impact: FR-88; US-37.
  - Owner: Product owner.
    (Raised 2026-11-04 for FR-81 to FR-92.)
- Answers: OQ-136

### Which built-in folder subtypes, if any, does GetWrite ship, and may a writer rename, hide or delete one?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): no built-in folder subtypes ship in this feature; folder subtypes are writer-defined per project. A reviewed built-in set may be added later, seeded and fully editable, only after owner review of names. Applied in FR-98.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-98; US-39. The owner reviews any built-in folder subtype before it is locked (Owner decision 3, 2026-11-04). No names are proposed here. Examples the owner gave (Case, Episode, Chapter, Variant collection) are examples, not a list.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-137

### How is a custom field "marked for folders" stored on its definition?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): a field is marked for folders by a new optional boolean on the field definition, next to `appliesTo` (for example `appliesToFolders`), not a reserved `appliesTo` value, which would collide with writer subtype labels compared via `normalizeSubtypeLabel`. Applied in FR-97.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-97; US-39. Two candidates in note_13fb5223, neither decided: a new flag next to `appliesTo`, or a reserved `appliesTo` value.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-138

### Folder notes versus `ResourceBase.notes`: does anything read or write `notes` on a folder today, and which is the single home for folder notes?

- Decision: Resolved from code reading, confirmed by the owner (2026-11-07): nothing reads or writes top-level `ResourceBase.notes` for folders (`types.ts:289-290`); the Notes field everywhere is `userMetadata.notes`. Folder notes live in the folder sidecar's `userMetadata.notes`; `Folder.notes` is not used. Applied in FR-95.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-95, FR-96; US-39. The `ResourceBase` type, which `Folder` extends, declares `notes?: string`. Whether anything uses it for folders was not checked (note_13fb5223). The requirement is that there are not two homes for folder notes.
  - Owner: Engineering lead.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-139

### What do the checks the note lists before building show: do the several `folder.json` writers lock against each other, does a key added to `folder.json` survive trash and restore, and what does the query layer do with the `"folder"` type option?

- Decision: Resolved from code reading, not run, confirmed by the owner (2026-11-07); tests settle each. (a) No `folder.json` writer takes the per-file lock (`folder-utils.ts` rename, `resource-persistence.ts:125-135`, `project-creator.ts`); reorder in `resource-crud-core.ts:953-992` holds only `withMetaLock`. (b) An undeclared `folder.json` key is lost on Trash restore: `FolderSchema` strips it, and `trash.ts:437`, `:588` and restore `:1150-1153` rewrite from the stripped copy. (c) A `type = folder` query matches nothing today, because the evaluator's id set comes from `listResourceIds` (`backlinks.ts:89-99`), which reads only `resources/`. Consequences: the folder sidecar avoids (a) and (b), but Trash must be extended to move and restore folder sidecars (FR-94); the query evaluator needs a folder source while results stay unchanged for projects without folder metadata (FR-100). Applied in FR-93, FR-94, FR-100.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-93, FR-94, FR-100; US-39. All three are readings of the code, not runs (note_13fb5223: `FolderSchema` strips undeclared keys, `trash.ts` descriptor walk, `query-intrinsics.ts`). A test would settle each. They are not stated here as facts.
  - Owner: Engineering lead.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-140

### Are folder notes excluded from compile by default, and does the compile dialog offer an option to include a folder's notes as a section introduction?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): folder notes are excluded from compile and export, with no dialog option in this feature. An opt-in "include folder notes as a section introduction" is deferred (Out of Scope (Deferred)).
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-96, FR-81, FR-82; US-39. Logged as "revisit" by the owner, not decided (note_13fb5223). Would use the saved defaults of FR-81 and FR-82.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-141

### Does the Scrivener importer keep a folder's synopsis, notes and metadata today, and should it map them to folder sidecars?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option). Facts from code reading: the Scrivener importer keeps only folder name, parent and order (`import-scrivener-project.ts:345-360`); folder synopsis, notes and metadata are dropped. Decision: no Scrivener folder-metadata mapping in this feature; the import report states that folder metadata was not imported. Mapping folder notes later is deferred.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: US-39; the importer. Scrivener folders carry synopsis, notes and metadata; what the importer keeps was not checked. Logged as "revisit", not decided.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-142

### Should built-in fields other than notes (status, synopsis) apply to folders later?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): built-in fields beyond notes on folders are later, with no commitment (deferred). Applied in FR-97.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-97. At launch notes only (Owner decision 2, 2026-11-04); later is logged, not decided.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-143

### Which of compile and export does a Source start excluded from by default, using the saved defaults of FR-81 and FR-82, and who sets that default: the product for new projects, or the writer?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): new projects start with Sources excluded from compile by default only; export includes them; both are overridable in the dialogs (saved defaults, FR-81 and FR-82). Saved defaults store `excludedResourceIds`, so the mechanism (a type-based rule, or seeding ids when a Source is created) is not decided here; it and the treatment of existing projects are implementation questions for the feature spec, not product questions. Applied in FR-109.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-109; US-40. That a Source's exclusions are the writer's choice and not hard-coded is decided (Owner, 2026-11-04); the defaults are not. Note_31c82491 gives "Sources excluded from compile by default, re-included in the dialog" as an example of the direction, not a decision.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-144

### Does a new project's default goal filter (`config.goalFilter`) exclude Sources?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): no default goal filter excludes Sources; the goal filter remains writer-set. Applied in FR-109, reworded 2026-11-07 (Gate 1 evidence resolution A): the product has no default goal filter and none is to be added to exclude Sources; whether Sources count toward the goals is governed by FR-137.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-109; US-40. Open in note_31c82491. The goal filter already decides what counts toward the project and daily goals.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-145

### Are Sources included in prose diagnostics, entity mention detection and spell check, which have no dialog to carry a default? Where does the writer's choice live?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): in this feature Sources are treated like text documents by spell check, prose diagnostics and mention detection, as applicable to their body; a per-Source or project switch is deferred. Applied in FR-109.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-109; US-40. Open in note_31c82491 ("still needs a home").
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-146

### What is a Source's body: a rich text body plus an ordered list of attachments, or something else (for example a folder of ordinary resources)?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): a Source's body is one rich-text body plus an ordered list of attachments (image and audio only). Applied in FR-105.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-105, FR-106, FR-107; US-40. The owner largely agreed on a body plus attached media; "one rich-text body plus an ordered list of attachments of any media kind" is a recommendation, not agreed (note_31c82491). The alternative of a Source as a folder of resources was considered there.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-147

### Where are a Source's attachments stored, and does each appear as its own item in the resource tree?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): attachments are stored inside the Source's own `resources/<id>/` directory, listed in its sidecar, and are not separate tree items. Applied in FR-106.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-106, FR-108; US-40. Recommended in note_31c82491 (not agreed): inside the Source's resource directory, listed in its sidecar, not shown as separate tree items.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-148

### Can a Source link to an entity (an informant, a place), and if so as a typed authored edge or a reference field?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): no Source-to-entity linking in this feature; deferred to the Sources module (Run C). Applied in FR-104. Updated 2026-11-07 by OQ-162: deferred beyond Run C, FR-139.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-104; US-40. Open in note_31c82491; FR-104 only says a Source is not an entity.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-06 for FR-93 to FR-111.)
- Answers: OQ-151

### Disabled module, existing data. When a module is switched off for a project, is its data kept untouched and its background work (indexing) stopped, kept running, or is the writer asked?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). When a module is switched off for a project, its data is kept untouched and its background work (indexing) is stopped; turning the module back on is caught up by a reindex path. That the catch-up works is not yet checked and is a required test in FR-128. Applied in FR-128.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-128, FR-126; US-44. Options from the survey (note_5778291d, section 15, question 1): (a) data kept, background work stopped; (b) data kept, background work keeps running; (c) the writer is asked at switch-off. Evidence: enablement today is read only in the client UI through Redux selectors, and `entities` keeps building the mention index on every save while off (`indexer-queue.ts:298-317`; survey sections 0 and 1, read in code).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-152

### Where do module flags live: in `config.features` alongside the existing seven, in a new `config.modules`, or declared by a project type?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (b). Module flags live in a new `config.modules`, with a schema that keeps unknown module ids so a newer flag survives an older build's write. The existing `config.features` flags are unchanged. Not yet run against an older build; a required test in FR-128. Applied in FR-128.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-128, FR-135; US-44. Also open in the plugin-line note. Evidence (survey section 1, read in code): `ProjectFeatureFlagsSchema` and `ApiProjectFeatureFlagsSchema` both strip undeclared keys, so a flag written by a newer build is dropped, not refused, by an older build's next `updateFeatureConfig` write; project types do not seed `features` (no such key in `ProjectTypeSchema` or the six built-in files); adding a flag touches at least four places. Not run against an older build.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-153

### Is a generic module storage channel (survey Shape B) built now or later?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (b). No generic module storage channel (Shape B) in Run C; Run C uses per-feature routes. Deferred: a spike (one route over `mutateSidecar`, then `test:sharing-smoke` and the encryption tests) is the trigger before any second module. Applied in FR-131 and FR-126.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-126, FR-131; US-44. Shape B is one namespaced storage channel (a sidecar sub-object, a config sub-object and a `meta/modules/<id>/` directory) with one core, one route and one native backend, against about 7 files per feature today (survey sections 0 and 13). The survey calls it the storage decision with the longest consequences and the least evidence behind it, and says it designs a storage API with one consumer; it also notes one dispatch route weakens per-route review, boundary validation and paired-device limit checks, and that under the core-vs-module test (rule 3) the channel is core either way. Section 16 proposes a spike (one route over `mutateSidecar`, run `test:sharing-smoke` and the encryption tests); not run.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-154

### Should the core annotation record gain a `target` field (`{ sourceId, attachmentId?, excerptId?, locator? }`) as a core change in Run C, or should the field be module-namespaced? May a citation have an empty body, given the current 1 to 5000 character limit?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). The core annotation record gains an optional `target` (`{ sourceId, attachmentId?, excerptId?, locator? }`) in Run C. An empty body is allowed only when `target` is present; otherwise the limit of 1 to 5000 characters stays. Applied in FR-120, FR-121 and FR-122.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-120, FR-121, FR-122; US-43. Evidence: measured in code on 2026-11-07, `NEW_ANNOTATION_KEYS = ["id","body","quote"]` (`annotation-validation.ts`), so an annotation has no field that points at a Source and the write check refuses other keys; `AnnotationSchema` is `{ id, body, quote, createdAt, updatedAt }` and strips undeclared keys; the body limit is `ANNOTATION_LIMITS`, 1 to 5000. The annotations design note proposed `target?` (annotations-anchoring-storage-behaviour.md, "`target` makes it reusable"); the survey infers citing needs a core change to the annotation record before a module can use it (survey section 10). Under the core-vs-module test (rule 3) the record's storage is core.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-155

### Is an excerpt an annotation inside a Source body, or its own record?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). An excerpt is an annotation inside the Source body; no new Trash kind or index for excerpts. Applied in FR-117, FR-118, FR-119 and FR-120. Not decided by this answer: how an excerpt of an image or audio attachment, which has no passage in the Source body, is held (FR-118); a feature-spec question.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-117, FR-118, FR-119, FR-120; US-42, US-43. This decides whether Run C needs a new Trash kind or index. The rough plan (note_31c82491) recommends an annotation inside the Source body and marks it "not yet agreed": the excerpt keeps its context and nothing is duplicated; the risk it names is a stale anchor after an edit. The survey (section 10) notes the annotation form needs no new Trash kind, and a record form would (Trash kinds are a fixed set, `trash.ts:1987-2010`, with a fixed purge step list, `trash.ts:1306-1380`; read in code). Annotations on image and audio resources are out of scope (FR-90).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-156

### When a module seeds fields or subtypes, are they the writer's afterwards (editable, deletable), or locked and owned by the module while it is on?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). Fields and subtypes a module seeds are the writer's afterwards (editable, deletable), as `config.subtypes` today. Applied in FR-134.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-134; US-44. Same question as runway 24 for built-in subtypes. Evidence (survey section 8, read in code): `MetadataField` has no owner or origin marker; `config.subtypes` seeds are the writer's afterwards today and subtype seeding is cheap; a module-owned field would need an owner key declared in both the persisted and the response schemas; project types seed once at creation, so a module switched on later gets nothing from the type (survey section 2).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-157

### Should a resource-type scope for fields (`appliesToTypes`) be core, so citation fields can target Sources without a subtype?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (b). No `appliesToTypes` in Run C; use `appliesTo` with a Source subtype where needed; revisit if a second type needs it. Applied in FR-134.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-134; US-44. Evidence (survey section 8, read in code): `MetadataField` has `appliesTo` (subtype labels) and `appliesToFolders`, and no resource-type scope; the rough plan lists a type scope as an option ("Citation fields can be scoped to those with `appliesTo`, or to the type", note_31c82491). The survey judges it a core schema change, not a seam feature.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-158

### If project types can name modules, may an older build refuse a newer saved type file, or must the schema become tolerant?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (c). Run C ships no project-type key that names modules; whether an older build may refuse a newer saved type file, or the schema becomes tolerant, is decided before any such key is added. Applied in FR-135 and FR-129.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-135, FR-129; US-44. Evidence (survey section 2, read in code, not run): `ProjectTypeSchema` is `.strict()` and an unknown key is refused; saved types are user files in `GETWRITE_SAVED_PROJECT_TYPES_DIR`; the JSON schema `project-type.schema.json` has drifted from the Zod schema and was not found enforced outside tests (survey section 16: unknown whether tests validate against it). Section 14 item 6 recommends no project-type key that switches modules on until this is decided.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-159

### Should Run C also refactor core duplication as part of the seam (survey Shape C), or keep to Sources plus thin slots (Shape A)?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (b). Shape A plus Shape C for the derived-index rebuild only: one shared rebuild list used by the three importers and `reindex`, with the Electron worker graph required to stay green. Sidecar-key lifecycle and text-bodied predicate refactors are not in Run C. Applied in FR-126, FR-127 and FR-140.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-126; US-44. The duplication named in the survey (sections 6, 9, 10; counts are grep measurements): the derived-index rebuild exists in 4 places (three importers and `reindex`); the sidecar-key lifecycle is wired by hand (`remapCopiedAnnotations` at two call sites, Source seeding after create, copy and duplicate); the text-bodied predicate is written locally at least 6 times. Shape A is the smallest change but leaves about 7 files of transport per feature and central schema declarations; Shape C is closest to ADR-016's condition, each registry justified by existing duplication, but touches the Electron worker graph; the survey says A and C are not exclusive. The survey also notes the typecheck found none of the 54 resource-type sites (zero errors after adding `"source"`).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-160

### Do module actions that delete or overwrite data need paired-device limit switches?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). No new paired-device limit switch, subject to a required check in Run C that every Sources action that permanently deletes data falls under the existing permanent-deletion switch, and that attachment removal goes to Trash. If the check finds an uncovered action, it comes back to the owner. The check has not been run. Applied in FR-132 and FR-116.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-132, FR-116; US-44. Evidence (survey section 11, read in code): the five switches (project deletion, unlocking, locking, encryption changes, permanent deletion) are a fixed set in `lib/sharing/limits-*.ts`, and a refusal is 403 `{ error, limit }`. The Sources actions this run adds that delete or overwrite data are removing or replacing an attachment (which goes to Trash, FR-108) and deleting a citation or excerpt; whether any of them falls under an existing switch was not checked.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-161

### Is linking a Source to an entity (an informant, a place) in Run C, or later?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). Source-to-entity linking is later, not Run C; FR-139 moves to deferred. Applied in FR-139 and FR-104.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-139; US-41. Deferred to Run C by OQ-151 and FR-104; note_31c82491 leaves open whether it is a typed authored edge or a reference field. Related, settled: a Source with `entityKind` is itself an entity (FR-136). The entity relationship model has typed, directed edges between entities (`entity-relationships.ts`); whether a Source that is not itself an entity could be an end of one was not checked.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-162

### Is making `reindex` rebuild annotation search in Run C's scope (it fits survey Shape C), or a separate fix?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). In Run C, `reindex` rebuilds annotation search as part of the shared index rebuild (OQ-160), and the `docs/features/indexing.md` wording is corrected to match. Evidence, by code reading and not run: `cli/src/commands/reindex.ts` never calls `indexAnnotationBodies` (which `frontend/src/lib/models/indexer-queue.ts:282` calls on save) and computes no diagnostics; `docs/features/indexing.md:192` ("`reindex` keeps them") contradicts the code. Whether `reindex` preserves or deletes a stale `annotations.json` is unmeasured. Applied in FR-140.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-140; US-43. Measured 2026-11-07: a grep of `cli/src/commands/reindex.ts` finds no annotation-body or diagnostics indexing, while `indexer-queue.ts` `runTask` indexes annotation bodies (`:282`) and computes diagnostics. Cause not investigated; whether this is an omission or a decision is not established (survey sections 6 and 16). Experiment: read `reindex.ts` in full and the Feature 101 spec for reindex scope; run `reindex` on a project with annotations and compare `meta/index/annotations.json` before and after deleting it.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-163

### Which existing view, if any, does the first cut convert into a registry slot as a generality check?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (c). Run a spike in Run C: move `TrashView` behind a registry slot in a worktree and count the AppShell lines changed; if the cost is small, Trash is converted as the generality check; the result is reported to the owner at the task-list gate. No other view is converted. Applied in FR-130.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-130; US-44. Survey section 14 item 5 suggests Trash (ungated, project-wide, no selection dependency). Unknown (survey section 16): the real cost of moving a view behind a slot, given the AppShell's shared state; the proposed spike moves `TrashView` in a worktree, counts the AppShell lines changed and runs its tests and e2e. Not run. The survey also reports AppShell reachability bugs for work-area tabs (section 4).
  - Owner: Engineering lead.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-164

### Is the Sources interface a Work Area view or a panel, and where does it sit?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (a). The Sources interface is a project-scope Work Area view. Applied in FR-112.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-112, FR-114; US-41. The inputs say "a Sources view or panel" and do not choose. The survey's Shape A lists a project-scope `sources` work-area view listing Sources and their excerpts (section 13), a candidate, not a decision.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-165

### Does the Sources interface show an image attachment and play an audio attachment?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (c). Image preview and audio playback are both in Run C, since excerpts of image and audio attachments by locator (FR-118) stay in Run C; the Android media baseline (about 10 MB/s, 100 MB cap, OQ-149) applies. Applied in FR-115.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-115; US-41. Feature 102's Attachments section has no preview or playback (`docs/features/sources.md`). Whether Run C adds it is not stated in the inputs. Android's measured media baseline (about 10 MB/s, 100 MB cap accepted) applies and was not checked for Source attachments (OQ-149). Note, 2026-11-08: that baseline did not hold at 50 MiB and 100 MiB on a Pixel 7 Pro; see OQ-149 and FR-141 to FR-145.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-166

### What kinds of locator does an excerpt or citation carry, and in what format?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (b). A locator has an optional type (page, timestamp, paragraph, line) and a free-text value; a timestamp is not validated against the attachment. Applied in FR-117, FR-118 and FR-120.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-117, FR-118, FR-120; US-42, US-43. The inputs name "page, timestamp, etc." and the target shape has one `locator?`. Not stated: whether a locator is free text or typed (page, timestamp, paragraph, line), whether a timestamp is checked against the attachment, and whether a Source can carry more than one locator.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-167

### What does a citation keep about its Source, and how does a writer see where a Source is cited?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (b). A citation keeps the Source's name at the time of citing and shows the Source as removed when it is gone; no index of where a Source is cited in Run C (deferred). Applied in FR-123.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-123, FR-121; US-43. Not in the inputs. Two parts: what a citation shows when its Source, attachment or excerpt is in Trash, purged or removed (the Source's name at the time, nothing); and whether the Sources interface lists the passages that cite a Source. The second may need an index of citations (survey section 13, Shape B and C name a derived `citations` index; a candidate, not decided).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-168

### Does the owner confirm the survey's list of what the first cut of the registry does not try to do (FR-129)?

- Decision: Resolved (Owner decision, 2026-11-07; recommended option): option (b). The owner confirms the survey section 14 exclusions except item 3 (no per-project switching of editor schema extensions), which is carried as OQ-170 until its experiment is run. Applied in FR-129.
- Tag: (Owner, 2026-11-07)
- Evidence: none recorded separately from the decision.
  - Impact: FR-129; US-44. Survey section 14 lists nine exclusions as judgements, each with its fact; none is an owner decision except the first (no runtime loading, first-party only), which is the plugin line. Items 2 (no module resource types), 3 (no per-project editor extension switching, an inference, untested: whether a document with a mark absent from the editor schema loads is an open experiment, survey section 16), 4 (no module Trash kinds) and 7 (no `@gw/core` extraction) constrain later modules.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-07 for FR-112 to FR-140.)
- Answers: OQ-169

### Is 100 MB still the Android target, or is a lower Android cap acceptable?

- Decision: Resolved (Owner decision, 2026-11-08; recommended option): option (c). Run a chunked-write experiment first: `writeFile` of the first piece then `appendFile` in pieces, through the existing wrapper (Capacitor Filesystem 8.1.2 has `appendFile`), at 100 MiB on the Pixel. Then set the Android cap to the largest size a device run verifies, which may be 100 MB. Applied in FR-141 and FR-143; FR-143 is unblocked.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) Keep 100 MB and fix the write path, so that a 100 MiB file is added on the device; consequence: the largest engineering change, the cause is not established (see FR-141), and no result is promised until a device run at 100 MiB passes. (b) Lower the Android cap to a size the device run verifies (between 25 MiB and 50 MiB is the only range with a measured working lower bound; the working maximum is unmeasured); consequence: a small change, but a writer on Android cannot attach a larger file that desktop accepts, and the limit must be shown in the interface and the documentation. (c) Both: fix the write path, then set the Android cap to the largest size the device run verifies, which may be 100 MB; consequence: the cap is whatever the evidence supports, at the cost of the fix.
  - Impact: FR-141, FR-143; US-46. `MAX_MEDIA_FILE_BYTES` (`frontend/src/lib/models/media-validation.ts`) is one value for every platform today; a lower Android cap means a platform-specific value, which FR-145 requires not to change the other platforms.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-141 to FR-145.)
- Answers: OQ-171

### Which write paths on Android are in scope for the crash fix?

- Decision: Resolved (Owner decision, 2026-11-08; recommended option): option (b). All media writes are in scope: attachment add, attachment replace, media resource create and Trash restore. The fix goes at the single shared write funnel, `capacitorFsAdapter.writeFile`, which today base64-encodes the whole file into one `Filesystem.writeFile` call (evidence: `frontend/src/lib/models/capacitorFsAdapter.ts`, `capacitor-filesystem-real.ts`, `source-attachments-core.ts:284,469`, `resource-crud-core.ts:228,281`). Each path needs its own device check. From triage (medium confidence, unverified): Trash restore was not traced to a call site and may be a move or rename that passes no bytes; no Android import path was found. Importers are out of scope. Applied in FR-141.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) Attachment add only, the path measured; consequence: smallest, leaves the audio and image resource create path, which crashes identically at 100 MiB, unfixed. (b) Add and every media write: attachment add, attachment Replace, audio and image resource create, media Replace if it exists, and Trash restore of a large item; consequence: matches FR-141, and every path needs its own device run, since Replace and restore were not measured. (c) Case (b) plus the import paths (Scrivener, DOCX) on Android if they carry media; consequence: widest; whether those importers run on Android or carry media was not checked for this spec.
  - Impact: FR-141, FR-142; US-46. The audio resource path (pre-existing) failed identically to the attachment path at 100 MiB.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-141 to FR-145.)
- Answers: OQ-172

### Is reading a large attachment or media file on Android (preview, playback, compile, export) in scope?

- Decision: Resolved (Owner decision, 2026-11-08; recommended option): option (c). Preview and playback on Android are checked on a device up to the Android cap; compile and export at large sizes are listed as not verified. Applied in FR-144; FR-144 is unblocked.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) No: only the write is fixed, and reading is unverified above 25 MiB; consequence: a file that can now be added may not open, and the product must not claim it does. (b) Yes, up to the Android cap, each of preview, playback, compile and export checked on a device; consequence: an unmeasured amount of work, since reading was measured at 25 MiB only and the reading path builds a Blob object URL in the WebView (FR-18 of `specs/features/sources-module-seam.md`). (c) Preview and playback only; compile and export deferred; consequence: the common reading path is covered and the rare one is listed as not verified.
  - Impact: FR-144; US-46.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-141 to FR-145.)
- Answers: OQ-173

### Where did "about 10 MB/s, 100 MB cap accepted" come from, and is it withdrawn?

- Decision: Resolved (Owner decision, 2026-11-08; recommended option): option (b). The throughput figure is kept, scoped to the sizes measured: about 9 to 11 MB/s write up to 8 MiB (the `native-device-harness.ts` payloads) and 25 MiB at about 8.6 MiB/s (the 2026-11-08 run). The 100 MB cap claim is withdrawn: the 100 MB figure was a decision, not a measurement. The notes already at FR-111, FR-115, OQ-149 and OQ-166 stand. Applied in FR-143.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) Withdraw it: remove the figure from FR-111, FR-115 and OQ-149 as a current claim (the dated notes stay) and state only what a device run measured; consequence: no Android throughput figure until one is measured again. (b) Keep it as a throughput figure for small files only, scoped to the sizes measured, and withdraw the cap half; consequence: the figure stays but with a stated range. (c) Keep it unchanged; consequence: contradicted by the 2026-11-08 run at 50 MiB and 100 MiB.
  - Impact: FR-111, FR-115, FR-143, OQ-149; the same figures are repeated in `specs/features/folder-metadata-sources-core.md` FR-31 (d), `specs/features/sources-module-seam.md` FR-18, `docs/features/sources.md`, `docs/features/feature-specifications/end-to-end-encryption/kdf-spike.md` and its `tasks.md`.
  - Origin, measured sizes found by reading, 2026-11-08: the harness `frontend/src/lib/models/native-device-harness.ts` (FR9, Phase 2) measures image payloads of 200 KiB, 2 MiB and 8 MiB (`IMAGE_THROUGHPUT_PAYLOADS`) and audio payloads of 512 KiB and 4 MiB (`AUDIO_THROUGHPUT_PAYLOADS`); its comment states the 8 MiB image is the upper end "without approaching `MAX_MEDIA_FILE_BYTES` (100 MiB)". The result (about 9 to 11 MB/s write, 8 to 12 MB/s read, Pixel 7 Pro, 2026-07-27, three runs) and the decision "accept the current 100MB cap, no chunking" are recorded in the owner's project memory note `project_native_android_capacitor.md` (outside the repository), where the 100 MB worst case is estimated as about 10 s, not measured. The repository cites the figure second-hand (`kdf-spike.md` line 34, end-to-end-encryption `tasks.md` line 850) and `specs/features/native-android-phase2-full-app.md` records only the Phase 0 figure (about 0.8 MB/s, a 4 MiB buffer) and the intent to accept a limit or remediate. No repository record of a measurement above 8 MiB was found. So the largest size measured was 8 MiB; the 100 MB cap was a decision on that measurement, not a measured size.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-141 to FR-145.)
- Answers: OQ-174

### Does the Android image and audio viewer reuse Feature 103's in-process byte read (blob URL), or another route?

- Decision: Resolved (owner, Gate 1, 2026-11-08): option (a). Reuse Feature 103's in-process byte read, handing the viewer a blob URL. It needs a resource-level variant, because `readAttachmentBytesCore` (`frontend/src/lib/models/source-attachment-bytes-core.ts:100-165`) serves Source attachments only; the pattern to follow is `frontend/components/Sources/useAttachmentObjectUrl.ts`. The blob path holds the whole file in WebView memory; reads passed at 30 and 35 MiB and failed at 40 MiB (`specs/features/android-large-media-writes/experiments.md`). A Capacitor file URL (`convertFileSrc`, unused in the repository) is a possible later experiment if a larger size is wanted; it is not part of this feature. Applied in FR-146 to FR-148.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) Reuse the byte read (`source-attachment-bytes.ts`, `source-attachment-bytes-core.ts`), which hands the viewer a blob URL; consequence: one reading path, already device-verified for attachments at 25 MiB and 30 MiB, but the whole file is held in WebView memory, which fails above about 35 MiB. (b) A Capacitor file URL (for example `convertFileSrc`); consequence: the file is not copied into WebView memory, but it has not been tried in this app and whether it serves audio with seeking was not checked. (c) Another route; consequence: not described in the inputs.
  - Impact: FR-146, FR-147, FR-148; US-47.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-146 to FR-150.)
- Answers: OQ-175

### What does the viewer show for a resource over the verified read size, and are resources over the current cap (created before Feature 104, up to 100 MB) in scope?

- Decision: Resolved (owner, Gate 1, 2026-11-08): option (a). On Android, a resource above 30 MiB (31,457,280 bytes, equal to `maxMediaFileBytes()` on native) is refused before reading, with a plain message that it is too large to show on this device and its size; no load is attempted. Resources created before Feature 104 (up to 100 MB) are in scope as refused-with-message. Applied in FR-148.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) A plain message that the file is too large to show on this device, with the size, and no attempt to load; consequence: no crash, but a file that might have loaded is refused. (b) Attempt the load and show a message if it fails; consequence: a file over the verified size may crash the app before the message shows, which FR-148 forbids unless a device run shows it does not. (c) Out of scope: only resources up to the current cap are handled, and larger ones are listed as not verified; consequence: smallest, and FR-148 would then not be met for them.
  - Impact: FR-147, FR-148; US-47.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-146 to FR-150.)
- Answers: OQ-176

### Which other places that load a resource file by URL are in scope on Android?

- Decision: Resolved (owner, Gate 1, 2026-11-08): option (b), corrected by triage. In scope are the two viewers (`MediaView.tsx` to `ImageViewer.tsx`, and `AudioPlayer.tsx`) plus editor-embedded images: their rendering in a document (`components/Editor/Extensions/GetWriteImage.ts`, `resolveGetWriteImageSrc` about lines 47-58, render about line 106), insert by drop (`MediaDropExtension.ts:68`), and the image picker and its thumbnails (`components/Editor/MenuBar/ImagePickerSubmenu.tsx:70, 120`). Triage found no Organizer card thumbnail that loads the file URL, so that item is removed from FR-150. Compile and export of images on Android are not verified; they are listed, not claimed. Applied in FR-150, which is unblocked.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) The two viewers only (`ImageViewer.tsx`, `AudioPlayer.tsx`); the rest listed as not verified; consequence: smallest, matches the measured failure. (b) The viewers plus editor-embedded media and Organizer card thumbnails; consequence: wider, each needs its own device check. (c) Case (b) plus compile and export of images; consequence: widest, and compile and export at large sizes are already listed as not verified (OQ-173).
  - Impact: FR-150; US-47.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-146 to FR-150.)
- Answers: OQ-177

### Are video or other media types relevant to this change?

- Decision: Resolved (owner, Gate 1, 2026-11-08): option (a). Image and audio only. Evidence: `ResourceType = "text" | "image" | "audio" | "source" | "folder"` (`frontend/src/lib/models/types.ts:242`); no video resource type exists. Applied in FR-146.
- Tag: (Owner, 2026-11-08)
- Evidence: none recorded separately from the decision.
  - Options: (a) No: only image and audio resources, the types of FR-146; consequence: smallest. (b) Yes, any other media type the viewers load by the same URL; consequence: not established that any exists. Likely (a); video attachments are already deferred.
  - Impact: FR-146; US-47.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-08 for FR-146 to FR-150.)
- Answers: OQ-178

### What happens when the project's Inbox folder is deleted, trashed or purged?

- Decision: Resolved (owner, Gate 1, 2026-11-09): options (b) and (a). If the configured Inbox folder is in Trash, capture offers to restore it or make a new one; if it was purged or the id names no folder, a new Inbox is created silently and the config id repointed. Three states covered: live, in Trash, purged or unknown. Applied in FR-162.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) Recreate a fresh Inbox on the next capture and point the config id at it; consequence: capture never fails, but a restore of the trashed Inbox from Trash then leaves two folders and the config names only the new one. (b) The next capture tells the writer the Inbox is in Trash and offers to restore it, or to make a new one; consequence: no duplicate, one more step at the moment capture is meant to be instant. (c) The id points at nothing and capture asks the writer to choose a folder, which becomes the Inbox; consequence: no silent creation, but the writer must decide during capture. (d) Protect the Inbox from delete and trash; consequence: simplest to reason about, but it reverses the constraint that no folder is protected, and that constraint states it is not planned to return.
  - Impact: FR-151, FR-162; US-48; the folder-protection constraint; Trash restore.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-151 to FR-162. From note_a0e40319, "Revisit at spec time".)
- Answers: OQ-179

### What does a capture do when the target project is locked or encrypted, in particular from the Android share sheet?

- Decision: Resolved (owner, Gate 1, 2026-11-09): option (b). Capture into a locked or encrypted project shows the existing unlock prompt and holds the captured content in memory only while it is open; if unlock is declined, or unlocking is limited on a paired device, nothing is written and the writer is told. FR-160 fail-closed stands. Accepted consequence: the content is lost if the app is killed while the prompt is open. Applied in FR-160.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) Refuse with a plain message and keep nothing; consequence: safe, but a shared item is lost and the writer must share again. (b) Show the unlock prompt first, then complete the capture, holding the shared content in memory only while the prompt is open; consequence: nothing is lost in the normal case, and the content is gone if the app is killed. (c) List only unlocked projects in the capture target; consequence: simple, but a locked project is never a target, and the writer is not told why. (d) Hold captures for locked projects in a pending store and file them on unlock; consequence: nothing is lost, but the pending store has to be encrypted, and no such store exists.
  - Impact: FR-152, FR-160; US-48; the encrypted-project constraint.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-151 to FR-162. From note_a0e40319, "Revisit at spec time".)
- Answers: OQ-180

### May a paired device capture into a project its limits restrict, and does capture need a paired-device limit switch?

- Decision: Resolved (owner, Gate 1, 2026-11-09): option (a). No new paired-device limit switch; capture is allowed wherever creating a resource already is; the route must still be classified. Option (c) is not definable because limits are global, not per project (resolved from evidence). Applied in FR-161.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) Capture needs no switch and is allowed wherever the device can already create resources; a locked project stays out of reach because the device cannot unlock it; consequence: no new setting, but a paired device writes into a project the host did not choose. (b) A sixth switch, on by default, that stops capture from paired devices; consequence: the host controls it, at the cost of one more setting for the Sharing screen. (c) Capture from a paired device is refused for any project that has a limit applied to it; consequence: not defined today, since limits are global to all paired devices and not per project.
  - Impact: FR-161; US-48; paired-device limits (Feature 77).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-151 to FR-162. From note_a0e40319, "Revisit at spec time". Limits are global, not per project, so the note's "a project the device's limits restrict" needs the owner to say which limit is meant.)
- Answers: OQ-181

### Do Inbox items count toward the project word-count goal, the daily goal and the goal filter?

- Decision: Resolved (owner, Gate 1, 2026-11-09): option (b). Inbox items are excluded from the project total goal and the daily goal by default, like Sources, unless the goal filter selects them. Typed capture still writes words to the writing log (FR-156 stands as a log record) but those words do not count toward the goals by default. Evidence: the Sources exclusion is a type rule (`writing-log-core.ts:206`); the query builder has an exact-match "Folder" intrinsic (`query-intrinsics.ts:72-81`). Applied in FR-156 and FR-159, which no longer pull against each other.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) They count like any text document until filed, with no special case; consequence: a writer's raw fragments raise the total and (typed capture) the daily figure. (b) The Inbox is left out of both goals by default, as Sources are, unless the goal filter selects it; consequence: goals track the manuscript, but a product rule must tell the goal filter about the Inbox. (c) Left to the writer through the goal filter alone; consequence: nothing new to build, but the filter has no condition for "in a folder" unless the query builder offers one, which was not checked.
  - Impact: FR-159, FR-156; US-48; FR-47, FR-79. Typed capture is logged as written words (FR-156), so with (a) it raises today's figure.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-151 to FR-162.)
- Answers: OQ-182

### Is the Inbox also left out of export by default, or only of compile?

- Decision: Resolved from evidence, confirmed by owner at Gate 1, 2026-11-09: option (a). Compile only; export includes the Inbox; both overridable. Saved defaults store resource ids only (`saved-defaults-core.ts`), so a capture's id is added to `compileDefaults` at capture time like Sources (`seedSourceCompileExclusion`); whether a filed-out item loses its saved exclusion is a feature-spec mechanism, not a product question. Applied in FR-157.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) Compile only, as the owner's item 5 says; export includes the Inbox; consequence: matches the decision as written, but an export sends raw fragments. (b) Both compile and export; consequence: nothing leaves the project by accident, and it follows FR-81's two dialogs. (c) Compile by default, with export left to the writer's saved default; consequence: same as (a) for new projects.
  - Impact: FR-157; US-48. Owner decision 5 names compile only; export was not discussed. OQ-144 chose compile only for Sources.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-157.)
- Answers: OQ-183

### Which other kinds of shared content, if any, does the Android share target accept?

- Decision: Resolved (owner, Gate 1, 2026-11-09): option (a). Text, links and images only. Several items in one share each become their own resource; an image over the 30 MiB cap is refused individually with the FR-148 message and does not stop the others. Applied in FR-154 and FR-155.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) Only text, links and images as decided; anything else is not offered by the share sheet; consequence: smallest. (b) Also audio, as an audio resource, within the media cap; consequence: matches the existing resource types, one more device check. (c) Also a PDF or other file as a Source attachment; consequence: crosses into the Sources module, which can be off. Also open: several items in one share, and an image larger than the cap (FR-155 refuses it).
  - Impact: FR-154, FR-155; US-48.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-154.)
- Answers: OQ-184

### What does a shared link become?

- Decision: Resolved (owner, Gate 1, 2026-11-09): option (a). A link-only share becomes a text resource whose body is the link, titled from the first line, with the link also in the field. Fetching a page title from the network is ruled out as a default or required path by `docs/standards/security.md` section 8 (resolved from evidence); it could only be a later opt-in. Applied in FR-153.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) A text resource whose body is the link and whose link field holds it, titled from the first line as FR-153 says; consequence: the link is visible and searchable, and the field is redundant. (b) A text resource with an empty body and the link only in the field; consequence: the field is the single place, but an empty body makes it a stub ("Needs content"). (c) As (a), with the page title fetched from the network; consequence: a better title, but a network call in a local-first app and a failure path.
  - Impact: FR-153, FR-154; US-48.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-153.)
- Answers: OQ-185

### Does hosted web get a browser share target, and what is the Capture box's scope there?

- Decision: Resolved (owner, Gate 1, 2026-11-09): option (a). Hosted web gets the in-app Capture box only; no web share target; the web clipper (already deferred) is the later path. Applied in FR-152.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) No: on hosted web only the in-app Capture box exists, as decided; consequence: nothing new. (b) A web share target for an installed web app; consequence: parity with Android, but it needs a hosted-only route and was not scoped. (c) Wait for the web clipper (runway 13); consequence: one browser-side mechanism, later.
  - Impact: FR-152, FR-154, FR-161; US-48.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-152.)
- Answers: OQ-186

### What does the Capture box do for a writer with no project, or whose last-used project is gone?

- Decision: Resolved (owner, Gate 1, 2026-11-09): options (c) and (a), the evidence part resolved from evidence. If the last-used project is gone, the Capture box defaults to the most recently opened project; with no projects, capture is unavailable and says a project is needed. "Last used" is stored per origin in `localStorage`, like the spelling switch (detail for the feature spec). Applied in FR-152.
- Tag: (Owner, 2026-11-09)
- Evidence: none recorded separately from the decision.
  - Options: (a) Disable capture and say a project is needed; consequence: simple, a first-run dead end. (b) Offer to create a project, then capture into its Inbox; consequence: no dead end, a larger first-run flow. (c) For a missing last-used project only, fall back to the most recently opened one; consequence: needs no prompt.
  - Impact: FR-152; US-48.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-09 for FR-152.)
- Answers: OQ-187

### Is a claim a new record kind, or an annotation with a claim marker or `target` like an Excerpt and a Citation? Is a claim's statement its own text or the annotation body or the passage's quote?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). A claim is an annotation carrying a claim marker; its note body (1 to 5000 characters) is the claim statement, and the annotation quote stays the passage. Not a new record kind. Applied in FR-164.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) An annotation whose `target` or marker says it is a claim; consequence: the anchor, detached state, copy and revision survival, search and the panel already exist, and the annotation `target` shape changes or grows. (b) A new record kind in its own store that points at an annotation id; consequence: a claim can carry its own fields and a status history without touching the annotation, with a second store to keep in step with Trash, revisions and encryption. (c) A claim on a Source's own annotation as well; consequence: covers a claim made inside a Source, with more cases.
  - Impact: FR-164, FR-170; US-49; every other claim requirement.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-163 to FR-175.)
- Answers: OQ-188

### What are the verification statuses, who sets them, and may the writer edit the list?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (d). A fixed status list in the first cut, made writer-editable in a later feature: Unverified (the status every new claim starts with), Verified, Disputed, Needs review. Applied in FR-166.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) A fixed list the product defines; consequence: nothing to configure and one meaning everywhere, but it may not fit true crime, folklore or oral accounts. (b) The existing per-project status list (`config.statuses`) shared with Document status; consequence: no new machinery, but the two meanings (draft state and evidence state) share a list. (c) A separate per-project claim status list, writer-edited and seedable by a project type; consequence: fits each kind of work, with a settings tab and a seed to define. (d) A fixed set at launch and writer-editable later; consequence: smallest first cut.
  - Impact: FR-166, FR-168; US-49. Also the status a new claim starts with, and what a stored status not in the list shows.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-166. From note_31c82491's open question on the claim statuses.)
- Answers: OQ-189

### Can one claim link to several Sources or excerpts, and does a link say whether the Source supports or disputes the claim?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). At most one Source link per claim, fitting the single `sourceId` in the annotation `target`; two sources are two claims. Applied in FR-165.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Exactly one Source link per claim; consequence: simplest, and a claim backed by two sources needs two claims. (b) Several links, no stance; consequence: matches how evidence is gathered, the ledger must show several Sources per row. (c) Several links, each with a stance (supports, disputes, mentions); consequence: records conflicting sources, a larger set of states to define and show.
  - Impact: FR-165, FR-168; US-49.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-165.)
- Answers: OQ-190

### Is a claim with no Source allowed, and is that its own state?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (c). A claim with no Source is allowed; "unsourced" is derived from having no Source link, is not a settable status, is shown distinctly everywhere a claim is listed, and never reads as verified. Applied in FR-167.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Allowed, and shown as "unsourced"; consequence: a writer can note a claim first and find the evidence later. (b) Not allowed: a claim needs at least one Source at creation; consequence: no unsourced claim exists, and a writer who has no Source yet must make one first. (c) Allowed, with "unsourced" derived from having no link rather than set as a status; consequence: it cannot be mis-set, and it is not a status the writer can choose.
  - Impact: FR-167, FR-166, FR-168; US-49.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-167.)
- Answers: OQ-191

### Is there a ledger view, and what does it list, filter and group by?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). A project-scope "Claims" Work Area tab beside Sources, listing every claim with statement, passage and resource, status, Source or unsourced, and detached or removed-Source state, with filters by at least status and sourced or unsourced. Applied in FR-168.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) A project-scope "Claims" Work Area tab beside Sources, listing every claim with status and Sources, filtered by status, Source and resource; consequence: the headline of the feature, a new view slot. (b) The claims listed in the existing annotations panel of one resource only; consequence: no project-wide view, so unsourced claims across the book cannot be found. (c) Both; consequence: most useful, most to build. (d) A view of claims inside the Sources view; consequence: groups claims by Source and hides claims with no Source.
  - Impact: FR-168; US-49.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-168.)
- Answers: OQ-192

### Is the claim ledger its own switchable module in `config.modules`, or part of the `sources` module?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a), with a per-module default. The claims module has its own module id and its own switch in Project Settings > Modules. Off keeps the data: claims stay annotations and stay visible as ordinary notes in the panel. From OQ-201 the claims module is off by default (a project with no entry has it off), a deliberate change to the rule that an absent entry means on (`isModuleEnabled`, OQ-13) for this module only; Sources stays on by default. Existing projects do not show the Claims tab until it is switched on. Applied in FR-163.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Its own module id with its own switch; consequence: a writer can have Sources without claims, and the claim ledger depends on `sources` being on, which the module system does not express today. (b) Part of `sources`, one switch; consequence: nothing new to switch, and a writer who wants Sources only cannot hide claims. (c) Its own module that is on only while `sources` is on; consequence: needs a dependency rule between modules. What switching it off does to stored claims is part of this question; today an off module keeps its data and stops its indexing.
  - Impact: FR-163; US-49; `config.modules`; the module registry.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-163.)
- Answers: OQ-193

### Does anything about claims appear in compile or export?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). Nothing about claims appears in compile or export output. A compile report is deferred. Applied in FR-172.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Nothing, as for annotations; consequence: no change to compile. (b) A compile-dialog option that lists unverified claims as a report or marks them in the output; consequence: a pre-publication check, and a new compile target. (c) Nothing in compile, and a separate export of the ledger itself (a table of claims, status and Sources); consequence: it reaches the writer's editor or fact-checker, and a new export kind. (d) Defer until citations at compile (runway 11) are specified; consequence: no conflict between two compile features.
  - Impact: FR-172; US-49; FR-81, FR-82.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-172.)
- Answers: OQ-194

### Are claims searchable, and can a query or smart folder select them by status or Source?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). The claim statement is searchable like an annotation body (the existing "Note: " hit). Status and Source as query fields are deferred. Applied in FR-171.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) The claim statement is searchable like an annotation body and nothing more; consequence: smallest. (b) Searchable, plus status and Source as query fields; consequence: a smart folder of unverified claims, with query model changes. (c) Not searchable at launch; consequence: the ledger view is the only way to find one.
  - Impact: FR-171, FR-168; US-49. The shared derived-index rebuild (`reindex`) is affected if claims are indexed.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-171.)
- Answers: OQ-195

### What does the writer see and do when a claim's passage or Source is removed?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a), plus a deletion rule. A claim whose passage is removed is shown detached (quote kept) with Re-attach; a claim whose Source is removed is shown with a removed Source and can be relinked; the status stays as set. Deleting only the passage text never deletes the claim. A claim is deleted with its passage only when the writer explicitly deletes both together, including deleting the whole document, which sends its annotations to Trash with it. Option (c) (claim silently deleted with its passage) remains excluded. Applied in FR-169.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) The claim is shown detached or with a removed Source, as annotations and Citations are, with Re-attach and relink available; consequence: consistent, and the status of a claim whose Source is gone is still the one the writer set. (b) As (a), and the status falls back to a "needs review" state when a Source is removed or a passage changes; consequence: a stale verification cannot stand, and the product changes the writer's data. (c) The claim is deleted with the passage; consequence: no detached claims, and a lost mark loses a verification.
  - Impact: FR-169, FR-170; US-49.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-169.)
- Answers: OQ-196

### What do paired devices and Android do with claims, and does a claim action need a paired-device limit switch?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). Parity on desktop, hosted web, paired device and Android; no new paired-device limit switch (claim delete is already under `permanentDeletion`, precedent OQ-161 and OQ-181). Android and paired-device support may not be claimed until a recorded device run. Applied in FR-173.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Full parity on all four runtimes and no new limit switch; consequence: as for Capture (OQ-181), claims are allowed wherever creating or editing an annotation is. (b) Desktop and hosted web first, and Android and paired devices stated as not supported until a device run; consequence: smaller first cut, an unequal feature. (c) Parity, with a limit switch for deleting a claim or overwriting its status; consequence: matches the limits' purpose, and adds a sixth limit. Which runtime is verified on a device (Android needs a run outside the sandbox) is part of this question.
  - Impact: FR-173; US-49; paired-device limits (Feature 77).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-173.)
- Answers: OQ-197

### Is a status change recorded with a date, or a history?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (b). Each claim records the date its status last changed; no full history. Applied in FR-174.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Nothing recorded: the current status only; consequence: simplest. (b) The date of the last change only ("verified on"); consequence: the writer can see staleness, one more field. (c) A full history of status changes with date; consequence: an audit trail, a record to keep through Trash, revisions and encryption. (d) A date and a free-text note on each change; consequence: records how it was verified, and a larger form.
  - Impact: FR-174, FR-166; US-49.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-174.)
- Answers: OQ-198

### Can a claim exist without a passage in a text resource, for example on an image or audio resource, on a Source attachment, or as a freestanding entry in the ledger?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). A claim is always on a passage in a text resource: no claims on Source attachments, image or audio resources, or freestanding entries in this cut. Attachment claims may come later via the mark-less pattern. Applied in FR-164.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) A claim always has a passage in a text resource; consequence: matches "anchored by annotations", and annotations on image and audio resources are deferred (FR-90). (b) A claim may also sit on a Source attachment by locator, as an attachment excerpt does; consequence: covers audio and image evidence, a mark-less claim by design. (c) A claim may be freestanding, typed into the ledger with no passage; consequence: a writer can list claims before drafting, with a claim that is anchored to nothing.
  - Impact: FR-164, FR-169; US-49.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-164.)
- Answers: OQ-199

### Can a claim link to an entity (a person, a place), and can an entity's page list its claims?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (a). No entity link. Applied in FR-164.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) No link to entities at launch; consequence: smallest, and a claim about a person is found by its passage's Mention. (b) A claim may name one or more entities; consequence: "all unverified claims about this person", with a typed link to define, as OQ-162 did for Sources (deferred). (c) Derive it from the entities mentioned in the claim's passage; consequence: nothing authored, with the noise-prone matches that Mentions already have.
  - Impact: FR-164, FR-168; US-49; OQ-162.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-164.)
- Answers: OQ-200

### Does a project type seed claim statuses or switch the claim ledger on, and do true crime and folklore project types exist for that?

- Decision: Resolved (2026-11-10, Owner decision, Gate 1): option (c) now, option (b) later. A project type, built-in or writer-made and set in the Project Type Manager, can declare which modules a new project starts with on or off, including switching the claims module on. Seeding the claim status list from a project type is deferred until the status list becomes writer-editable (OQ-189). Existing projects are unaffected by a type change. Applied in FR-163.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) No: the module is switched on by the writer in Project Settings > Modules; consequence: nothing to add. (b) Project types may seed the status list, as they seed `statuses`; consequence: a "True crime" or "Research" project starts with a fitting set, and the project-type format grows. (c) Project types for these audiences that switch modules on; consequence: a new project-type capability, raised in note_31c82491's open questions.
  - Impact: FR-163, FR-166; US-49; the project-type format.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-10 for FR-166. From note_31c82491.)
- Answers: OQ-201

### What does the Organizer grid do on a phone or narrow screen, where a matrix does not fit?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): at a narrow (phone) width the grid is shown as grouped lists, one group per row value, with columns as sub-groups or a per-card label (the detail is left to the feature spec); no card is hidden. Applied in FR-186.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Fall back to grouped lists, one group per row value; consequence: reads well on a phone, a second layout to build and test. (b) Scroll the grid sideways; consequence: one layout, hard to use on a phone. (c) Offer the grid only above a width and keep today's Organizer below it; consequence: smallest, a phone writer has no grid.
  - Impact: FR-186, FR-185; US-50. note_57b557f0 suggests grouped lists; note_edd2e4d3 records that the app is already crowded on phones.
  - Owner: Product owner / designer.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-202

### Does a saved arrangement remember the Organizer's filters, do filter values still reset on folder navigation in the grid, and does reorder stay off while a filter is active?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): an arrangement holds scope (source), rows and columns only, not filters. Filter values still reset on folder navigation, and drag reorder stays off while a filter is active. Applied in FR-180, FR-182 and FR-183.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) An arrangement remembers scope, rows and columns only, and filters stay as today; consequence: matches today's reset. (b) An arrangement also remembers filter values; consequence: a named lens such as "unverified, this suspect", with saved state that can go stale when a status or field is renamed. (c) A choice at save time; consequence: most flexible, one more control.
  - Impact: FR-180, FR-182, FR-183; US-50. Today filter values reset on folder navigation (Feature 24) and drag reorder is disabled while a filter is active (Feature 66).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-203

### Which field types can be a row or column axis: only select, multiselect, status, subtype, reference fields and folder fields, or also text, number (as ranges) and date?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): an axis field is a select, multiselect, status, subtype, resource-reference or folder field; text, number and date fields are not axes (deferred). A field out of a document's subtype scope keeps its stored value, as in OQ-66. Applied in FR-178.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) The listed types only at launch; consequence: every axis has a finite set of values. (b) Add number ranges and date buckets; consequence: covers word count and dates, with bucket boundaries to define. (c) Add free text, grouped by exact value; consequence: easy to build, a row per typo. Also open: how a field hidden by the resource's subtype scope behaves as an axis (OQ-59 and OQ-66 keep such values and leave the Organizer unchanged).
  - Impact: FR-178; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-204

### How does a card with no value for an axis field appear, and can a drag onto that row or column clear the field?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): the grid always shows a "None" row or column for cards with no value in the axis field; dropping a card there clears the field. Applied in FR-179 and FR-181.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) A "None" row or column that is always shown; consequence: no card disappears, an empty row on a project where every card has a value. (b) Shown only when a card is in it; consequence: tidier, the cell to drag to is missing when it is needed. (c) Cards with no value are left out; consequence: simplest, silently drops cards, which FR-188's rule forbids. Related: a drag onto the "None" cell clears the value, or is refused.
  - Impact: FR-179, FR-181; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-205

### How does a card appear when it matches several rows or columns (a multiselect value), and is order kept per cell?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): a card with several values (multiselect) appears in every matching cell, its order within a cell follows tree order, and duplicates are marked as the same document; no new stored order. Per-cell stored order is deferred. Applied in FR-179 and FR-182.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) The card is in every matching cell, with its order within a cell taken from tree order; consequence: no extra storage, a writer cannot order one cell on its own. (b) The card is in every matching cell and its order is kept per cell; consequence: a writer can arrange each cell, with new stored state. (c) The card is in one cell only (its first value); consequence: no duplicates, hides the other values. Also open: how a duplicate card is marked so the writer knows it is one document.
  - Impact: FR-179, FR-181, FR-182; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-206

### Does the default arrangement for an existing project change at all, including the look of today's Organizer?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a), with the last-used arrangement remembered per device: an existing project keeps today's Organizer behaviour as the default arrangement (rows none, columns order, direct children), with the pickers added; whether the code path is shared is an implementation choice. The last-used arrangement is remembered per device, not in `project.json`, and a missing remembered arrangement falls back to the default. Applied in FR-176 and FR-183.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Not at all: rows = none, columns = order, direct children, and the same cards, with the pickers added; consequence: no surprise for an existing writer. (b) The same arrangement, drawn by the grid's layout code; consequence: one code path, a risk of small visual change. (c) A layout chosen per project on first use; consequence: an extra step.
  - Impact: FR-176; US-50. Also whether the chosen arrangement is remembered when the writer leaves and returns (the note does not say).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-207

### Does a drag that sets a field need any rule beyond the metadata sidebar's own, for an encrypted or locked project and under the paired-device limits?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): a drag is a field edit and follows the metadata sidebar's refusals; there is no new paired-device limit; a locked project is not open, so no grid is shown. Applied in FR-185.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) None: the drag is a field edit and follows the sidebar's checks, and none of the five paired-device limits covers it; consequence: smallest. (b) The grid is read-only on a paired device; consequence: a safer paired device, a different experience from the sidebar. (c) A new paired-device limit for field edits by drag; consequence: another switch in a list that today has five.
  - Impact: FR-185, FR-181; US-50.
  - Owner: Product owner / security reviewer.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-208

### Does a drag that sets a field record anything: the writing log, a revision, or nothing?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): a drag records nothing beyond what the sidebar's field write records. Applied in FR-181.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Nothing: a field value is metadata, not prose, as with the sidebar; consequence: matches the sidebar and the writing log's words-added meaning. (b) A writing-log entry; consequence: counts an edit that adds no words, which the log does not measure. (c) A revision; consequence: a snapshot for a change to a sidecar value, which revisions do not cover today. A field value written by a drag is the sidebar's write, so any difference from it would be new.
  - Impact: FR-181; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-209

### If a smart folder is the grid's source, what are the drag rules, and what does a drag do when the card then no longer matches the saved query?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): a smart-folder source follows the same drag rules as a folder source; a card that stops matching after a field drag leaves the grid with a toast saying it left the smart folder; reorder along order is refused when the cards span several folders. Applied in FR-177, FR-181 and FR-182.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Same rules as a folder source; a card that stops matching leaves the grid after the write; consequence: consistent, the card seems to vanish. (b) A card that stops matching stays until the writer refreshes; consequence: no vanishing card, a grid that disagrees with its query. (c) Dragging is off for a smart-folder source; consequence: simplest, a smaller feature. Also: reorder along "order" with cards from several folders.
  - Impact: FR-177, FR-181, FR-182; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-210

### How are saved arrangements stored and seeded: in what project-type format and through which module hook, may a seeded arrangement be edited or deleted, and what happens to an existing project when a type or module is changed?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): a seeded arrangement, from a project type's optional arrangements list (alongside `modules`) or from a module hook, is copied into the project at creation and then belongs to the project, editable and deletable; later type or module changes do not reach existing projects. An arrangement whose field no longer exists is shown as unavailable and never silently rewritten. Applied in FR-183 and FR-184.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) A seeded arrangement is copied into the project and then belongs to it, editable and deletable; consequence: the writer owns it, a later change to the type does not reach it. (b) A seeded arrangement is read from the type or module and cannot be edited, only copied; consequence: stays current, harder to reason about. (c) Copied, with a reset to the original; consequence: both, more to build. Also open: the project-type format change, and what an arrangement does when its field no longer exists.
  - Impact: FR-183, FR-184; US-50; the project-type format; the module seam (FR-125 to FR-132).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-211

### Are saved arrangements the same for everyone and every device that opens the project, or kept per device?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): arrangements are per project, shared by every device, and stored in the `project.json` config. Applied in FR-183.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Per project, for every device and tenant user; consequence: matches "per project" in the decision, a paired device changes what the desktop sees. (b) Per device, like the spelling switch; consequence: no cross-device surprise, an arrangement does not travel. (c) Per project, with the last-used one kept per device; consequence: both, two stores.
  - Impact: FR-183; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-212

### What size bounds does the grid have: how many cards, rows and columns can it show, and how does it behave past them?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): a fixed cap on the cards shown, with a visible "N not shown" message; the figure is set from a recorded run on a large project in the feature's experiments. Applied in FR-188.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) A fixed cap with a visible "N not shown" message; consequence: predictable, a writer may hit it. (b) Windowed rendering with no cap; consequence: no cap, more to build and to test for keyboard and screen-reader use. (c) Cap the number of distinct row or column values only; consequence: bounds the layout, not the card count. No measurement exists yet, so a figure needs an experiment on a large project before it is stated.
  - Impact: FR-188; US-50.
  - Owner: Product owner / engineering.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-213

### What is the accessible form of a two-dimensional grid with drag: a grid with row and column semantics and arrow-key movement, which keyboard drag, and which equivalent to dragging?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): ARIA grid semantics, arrow-key movement between cells, and the existing `@dnd-kit` keyboard drag; a "Move to..." menu is deferred (Out of Scope). Applied in FR-187.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) ARIA grid semantics, arrow keys between cells, and the existing keyboard drag; consequence: the note's proposal, the Organizer's drag already works by keyboard. (b) A "move to..." menu on each card that names a row and column; consequence: a drag-free path (compare FR-40's open equivalent), another control. (c) Both; consequence: most complete, most to test.
  - Impact: FR-187; US-50.
  - Owner: Product owner / accessibility reviewer.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-214

### When the grid takes a folder and its descendants, do folder cards appear as cards in the flattened list, or only documents?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): the flattened descendant scope shows documents only; folder-field axes apply in the direct-children scope only. Applied in FR-177 and FR-178.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Documents only, because the descendants are being flattened; consequence: a clean sequence, folder fields are not usable as axes for folder cards in this scope. (b) Documents and folders; consequence: folder fields as axes work in the flattened scope, a mix of kinds in one sequence. (c) A choice per arrangement; consequence: flexible, another setting.
  - Impact: FR-177, FR-178; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-215

### Does a saved arrangement include its source (a folder, or a smart folder), or only the rows and columns, and what happens when that folder or smart folder is deleted?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a), with the last-used arrangement remembered per device: an arrangement includes its source (folder or smart folder); if the source is deleted, the arrangement is shown as unavailable and never auto-deleted. The last-used arrangement is remembered per device, not in `project.json`, and a missing remembered arrangement falls back to the default. Applied in FR-177 and FR-183.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) Rows and columns only, applied to whatever is selected; consequence: reusable, never dangling. (b) Also the source; consequence: a named lens that opens in the same place, which can point at a deleted folder or smart folder. (c) A choice at save time; consequence: flexible, another control.
  - Impact: FR-177, FR-183; US-50.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-216

### Can a writer change a field's value by dragging if the field is not offered for that document by the sidebar (out of its subtype scope), and what does the grid do with a stored value that is not in the field's list?

- Decision: Resolved (2026-11-11, Owner decision, Gate 1): option (a): a drag onto a field out of the document's subtype scope is refused with the reason shown; a stored value not in the field's list is shown marked, never rewritten, and grouped in one "Other values" row or column. Applied in FR-178 and FR-181.
- Tag: (Owner, 2026-11-11)
- Evidence: none recorded separately from the decision.
  - Options: (a) A cell for a document outside the field's scope refuses the drag, and a value not in the list is shown, marked, never rewritten (as with a status, FR-80); consequence: consistent with existing rules. (b) The drag sets the value anyway; consequence: a value the sidebar would hide. (c) The unknown value gets its own row or column; consequence: nothing is hidden, the layout grows.
  - Impact: FR-178, FR-181; US-50. Precedent: OQ-59, OQ-66, FR-80.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-11 for FR-176 to FR-189.)
- Answers: OQ-217

### Is a variant always a Source, or can a text resource (the writer's own transcription) also be a variant?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): a variant is always a Source; a text resource is not a variant. Applied in FR-191.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) Sources only; consequence: one clear rule and the attachments, subtype and fields a Source already has, but a writer who typed a transcription as a text resource must make a Source. (b) A Source or a text resource in a narrative folder; consequence: no conversion, with two kinds in one comparison and fields to scope to both. (c) Any document in a narrative folder; consequence: simplest to explain, and an image or audio resource has no text to compare.
  - Impact: FR-191, FR-193, FR-194; US-51. The concept assumes one telling is one Source and lists this as open.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-218

### How many variants can be compared at once, and do the columns scroll in step?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (a) for scrolling, and option (b) for the count: each comparison column scrolls on its own; the most variants shown at once is set from a recorded experiment on long texts and is not stated now. Applied in FR-194.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) Two only; consequence: easiest layout, but a narrative with many tellings needs repeated pairs. (b) Up to a fixed number, with the figure set from a recorded run on long texts; consequence: matches the concept's two to four guess once measured, a cap to explain. (c) No fixed number, with horizontal scrolling; consequence: nothing refused, a layout that may become unusable. Separately: scroll in step (by position or by paragraph), independent scroll, or a writer's switch; consequence for each is a harder test on long texts.
  - Impact: FR-194; US-51, US-52. No measurement exists; the figure MUST come from an experiment.
  - Owner: Product owner / engineering.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-219

### Is one tale type per variant enough, or can a variant have several?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (b): several tale types per variant, the same multiselect type as motifs. Applied in FR-197 and FR-203.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) One; consequence: simple to show and group, but a telling that mixes two tale types cannot be tagged fully. (b) Several; consequence: matches a combined narrative, and in the grid the variant appears in each matching cell (FR-179). (c) One, with a second list for other types; consequence: the first answer for grouping with room for more, another list to define.
  - Impact: FR-197, FR-203; US-51.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-220

### Are the motif and tale-type lists per project, or shared across projects on a device?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): the lists are per project, as field options in the project's metadata schema. Applied in FR-196.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) Per project, in the project's config; consequence: travels with the project and every device that opens it (as saved arrangements do), and a writer with several folklore projects re-enters or copies entries. (b) Per device, like the User word list; consequence: entered once, but not on a paired device or hosted tenant without extra work, and not carried in a project export or backup. (c) Per project, with a copy from another project; consequence: both, more to build. A project type's seed (FR-205) only makes sense under (a) or (c).
  - Impact: FR-196, FR-205; US-51. Also what a hosted tenant and a paired device see.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-221

### Can a variant belong to more than one narrative, given that a folder holds a document once?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): one narrative per variant; a writer copies the Source to put it in two; moving it out leaves the narrative; Trash removes it and restore returns it. Applied in FR-191.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) No: one narrative per variant, and a writer who wants it in two narratives copies the Source; consequence: matches how folders work, with duplicates to keep in step. (b) A variant may carry a link to other narratives through a reference field; consequence: one telling in several narratives, a new relation to keep and show. (c) A narrative is a smart folder as well as a folder; consequence: membership by query, which departs from the owner decision that a narrative is a folder.
  - Impact: FR-191, FR-194; US-51. Also what a narrative does when a variant is moved out or trashed.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-222

### What does comparison show for a Source whose telling is only an audio attachment, with no text?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): an audio-only variant shows its fields, a plain "no text" line and the audio player, and is never silently left out. Applied in FR-195.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) The variant's fields and tags, with a line saying it has no text and a player for the audio; consequence: nothing is hidden, and a field recording can sit beside written tellings. (b) The variant is left out of the comparison; consequence: simplest, but a variant silently missing is the kind of absence the failure-visibility standard warns about. (c) The comparison is refused while any chosen variant has no text; consequence: clear, and unhelpful for mixed material. Playing audio on Android has size limits recorded in Feature 104.
  - Impact: FR-195, FR-194; US-51. Depends on the audio read path of FR-115 and FR-146 to FR-148.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-223

### How are a folder marked as a narrative and a Source marked as a variant, which names are used, and does the owner review them?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (a), amended: the Narrative (folder) and Variant (Source) subtypes are seeded through the project type, not by a new module manifest hook; the module itself seeds nothing. The teller, date and place fields are limited to the Variant subtype, so a variant gives up the writer's own Source subtype. The names "Narrative" and "Variant" are approved by the owner under FR-98 (the ideation name "Tale" was renamed "Narrative"). Applied in FR-190, FR-191, FR-192 and FR-205.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) The module seeds the subtypes Narrative and Variant into the project's subtype list when it is first on; consequence: ready to use, but FR-98 holds that no built-in folder subtype ships until the owner has reviewed the names, and the subtype list is shared by folders and documents. (b) The writer adds the subtypes by hand, and the module recognises them by label; consequence: no seed to review, and a first narrative costs more set-up. (c) A narrative is recognised by a field or a switch on the folder, not a subtype; consequence: leaves the subtype slot free, and departs from the owner decision that a narrative has the subtype Narrative. Also open: a Source's subtype slot is the writer's (Interview, Archive, Oral account); whether a variant uses that slot or only sits in a narrative folder.
  - Impact: FR-191, FR-192, FR-205; US-51. Precedent: FR-98, FR-103, FR-134.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-224

### Is the module on or off by default, and does it need the Sources module on?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (c): off by default (`defaultEnabled: false`), switched on by a project type's `modules` record or in Project Settings > Modules; no dependency on the Sources module. Applied in FR-190.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) Off by default, like claims; consequence: a project that does not do folklore never sees it, and the writer finds it in Project Settings > Modules. (b) On by default, like Sources; consequence: easier to find, and every project gets folklore fields and controls. (c) Off by default, but on from a folklore project type; consequence: set-up from a type only, as in FR-205. Also: with Sources off, the variants' own view is hidden, so the module either needs Sources on or states what it does without it.
  - Impact: FR-190, FR-205; US-51. Precedent: OQ-193 and OQ-201.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-225

### How are the lists stored, and what happens when an entry is renamed, re-coded or removed after variants are tagged, and what are the limits on entries and on length?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (a). The storage part is resolved from evidence, confirmed by owner: the lists are the existing multiselect field type with option strings, and a rename or removal goes through the existing options migration. The remaining part is an owner decision: code and name in one option string with a fixed separator, the separator chosen in the feature spec; no cap on entries or length is stated until measured. Applied in FR-196.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) As the existing multiselect field with code-and-name options; consequence: smart folders, the grid and search may work without new query code, and a rename or removal follows the existing field rules, which are not checked here for code-and-name options. (b) A separate stored list that variants point at by id; consequence: a rename shows everywhere, with a new store to keep in step with Trash, revisions, encryption and backup. (c) The lists as a field option list with a stable id per entry; consequence: both, with a schema change. For all: a stored tag not in the list is shown, marked and never rewritten (FR-197); a code that repeats; and how many entries a list may hold, with a figure set from a run, as OQ-213 did.
  - Impact: FR-196, FR-197, FR-202; US-51. Concept technical consideration 1.
  - Owner: Engineering lead.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-226

### What are the types of the teller, date and place fields, and how is a rough date held?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (d): teller, date and place are text fields now; a typed date may come later (runway 16). Applied in FR-192.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) All three as text; consequence: holds "the 1930s" and "c. 1850", and cannot be sorted by date or grouped by place without care. (b) Teller and place as text, date as the existing date field; consequence: sortable, and a rough date is refused or approximated. (c) Teller and place as references to entities; consequence: a place or a person is one thing across variants, with entity set-up before the first variant, and an informant entity is not a Source link (FR-104, FR-136). (d) Text now and a typed date later; consequence: smallest first cut. Spread over place and time (runway 16) will read these fields, so the choice affects it.
  - Impact: FR-192, FR-193, FR-194; US-51. Also whether sorting by date is expected in the narrative list.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-227

### Where does the comparison and the list of a narrative's variants live: a Work Area tab, a view reached from the narrative folder, or the Organizer?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): the comparison and the variant list are a project-scope Work Area tab registered as a module view slot, with the narrative picked inside it. Which variants it remembers is left to the feature spec (lean: per device, like the last-used arrangement). Applied in FR-193 and FR-194.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) A project-scope Work Area tab, registered as a module view slot like Sources and Claims; consequence: one place, absent while the module is off, and the writer picks the narrative inside it. (b) An action on the narrative folder that opens the comparison; consequence: close to where the writer is, with a new entry point on the folder. (c) A layout of the Organizer; consequence: reuses the grid, and mixes a reading view into a view meant for moving cards. Also: whether the chosen variants are remembered when the writer leaves and returns, and per device or per project.
  - Impact: FR-193, FR-194; US-51, US-52. Precedent: FR-112, FR-168, OQ-202.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-228

### What is the phone form of the comparison: stacked, swiped, or something else?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (a): on a phone the variants are stacked with headers and none is hidden (version 1); it needs a device run. Applied in FR-206.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) Stacked: each variant under the last, with headers; consequence: no hidden variant, long to scroll between two tellings. (b) Swiped or tabbed, one at a time with a variant switcher; consequence: reads one text at a time, and the writer has to remember the other. (c) Pick two and switch a split between them; consequence: closest to side by side, small columns. The Android app is a supported target, and the app is already crowded on phones.
  - Impact: FR-206; US-51, US-52. Precedent: FR-186.
  - Owner: Product owner / accessibility reviewer.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-229

### Is a narrative, its variants or a comparison compiled or exported, and how?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): the comparison is not compiled or exported in the first version. Applied in FR-209.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) No: variants stay out of compile by default as every new Source does, and nothing renders a comparison; consequence: smallest, and a writer cannot print the comparison. (b) The writer can export a comparison as a document; consequence: useful for sharing research, a new output to design. (c) A narrative folder can be compiled with its variants in order; consequence: uses the existing compile and the saved defaults (FR-81, FR-82), and variants are research, not prose for readers.
  - Impact: FR-209; US-51. Related: FR-109, FR-81 and FR-82.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-230

### How does a writer find variants by motif or tale type: through the existing field queries, or through a module-added match by code, and does search match field values?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): query part, resolved from evidence and confirmed by owner: smart folders find exact tags today, a match by code prefix is new work, option (a) first (FR-202). Search part, owner decision: the module adds its own index step for its tag fields (module `indexSteps`; off stops it). Applied in FR-202 and FR-204.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) The existing queries, smart folders and search only, with fields offered as they are; consequence: nothing new to build if they handle the stored shape, and a writer cannot find all "ATU 5xx" by a prefix. (b) A match by code, or by code prefix, added by the module; consequence: fits how folklorists look things up, with new query code. (c) (a) first and (b) later; consequence: smaller first cut. Not checked: whether query and search read multiselect field values today.
  - Impact: FR-202, FR-204, FR-203; US-51. Concept technical consideration 1.
  - Owner: Engineering lead / product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-231

### How does importing a motif or tale-type list work: which files, add or replace, and whose responsibility is the licence?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): options (a) and (c): CSV with code and name columns, adding new entries only, with a preview before anything is written; a file that cannot be read in full writes nothing (version 2). Applied in FR-207.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) CSV with a code column and a name column, adding new codes and leaving the rest; consequence: the common case, with a decision on duplicates and errors. (b) CSV or JSON, replacing the list; consequence: a clean list, and loses tags' targets (OQ-226). (c) A preview showing what will be added or changed before anything is written; consequence: safer for large lists, another step. In all, the product states that the writer is responsible for the licence of an index they bring, and a file that cannot be read in full writes nothing.
  - Impact: FR-207; US-51. Also the size of a list the import must accept.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-232

### How does a passage-level motif mark relate to annotations and claims?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (a): passage-level motif marks reuse annotations with a motif marker, the claims pattern (version 2). Applied in FR-208.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) A motif mark is an annotation with a motif, as a claim is an annotation with a claim marker; consequence: reuses the anchor, detached state, panel and revision survival, and grows the annotation shape again. (b) A separate mark type in the editor; consequence: its own colour and behaviour, a new mark in the compile and copy paths. (c) A motif on an excerpt of the Source; consequence: ties to a Source passage the writer already marks, and tags only Sources, not the writer's prose. Whether a passage mark also sets the variant-level tag is open too.
  - Impact: FR-208; US-51. Precedent: OQ-188.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-233

### Does a built-in folklore project type ship, what is it called, and what does it seed?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): options (a) and (c): a built-in project type "Folklore collection" with the module on, the Narrative and Variant subtypes, the fields, empty lists, and a seeded arrangement grouped by motif. The FR-135 blocker cited in the note below is stale: `modules` and `arrangements` on ProjectTypeSchema already ship (FR-163, Feature 109). Applied in FR-205.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) A built-in "Folklore collection" type that switches the module on, seeds Narrative and Variant subtypes and the fields, and seeds the list structure empty; consequence: a first narrative costs little, and the owner reviews the names (FR-98). (b) No built-in type: the writer makes one in the Project Type Manager; consequence: nothing to review, and the adoption risk the concept names. (c) The built-in type also seeds an arrangement grouped by motif (FR-184); consequence: a useful first view, a seed to keep right. Note: seeding the module on from a type needs the project-type `modules` key of FR-163, which the earlier FR-135 left until the owner decided whether an older build may refuse a newer saved type.
  - Impact: FR-205; US-51. Precedent: OQ-201.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-234

### Do the true-crime and nonfiction accounts use this module as it is, or does it need its own names (witness, report) or its own module?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): true crime uses the same module, and the writer renames the fields. Applied in FR-198.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) The same module, with the teller, date and place fields renamed by the writer; consequence: no new work, and the folklore wording (narrative, variant, motif) stays in the interface. (b) The same module with wording that changes when the motif lists are empty or hidden; consequence: nicer for true crime, two sets of words to maintain. (c) A separate module for comparing accounts, sharing the comparison view; consequence: clean wording, a second switch and seed. Writers who gather a body of evidence also use the claim ledger, which stays separate.
  - Impact: FR-198; US-52. The concept calls this audience secondary.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-235

### Does a narrative carry its own tale type and motifs, or only its variants?

- Decision: Resolved (2026-11-12, Resolved from evidence, confirmed by owner at Gate 1): option (a): only variants carry tags; a narrative's types are read from its variants. Applied in FR-197.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) Only variants carry tags; consequence: matches the owner decision that tags attach to the variant, and a narrative's type is read from its variants. (b) A narrative folder also carries a tale type as a folder field; consequence: a narrative can be filtered and grouped, and two places can disagree. (c) A narrative carries the type and its variants inherit it as a default; consequence: less typing, and inheritance conflicts with FR-99. The concept says "a variant or a narrative can be filtered", which does not settle it.
  - Impact: FR-196, FR-197, FR-203; US-51. Precedent: FR-99.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-236

### Are subfolders of a narrative part of the narrative, and can variants of different narratives be compared?

- Decision: Resolved (2026-11-12, Owner decision, Gate 1): option (b) for scope, and a narrower form of (c) deferred: a narrative's scope is the folder and its subfolders flattened in tree order, as the grid's scope; a nested folder with the subtype Narrative is its own narrative and ends the parent's scope. Comparing across narratives is later; smart folders or the grid serve meanwhile. Applied in FR-191 and FR-194.
- Tag: (Owner, 2026-11-13)
- Evidence: none recorded separately from the decision.
  - Options: (a) Only the Sources directly in the narrative folder; consequence: simple, and a writer who groups variants by region in subfolders loses the rest. (b) The narrative folder and its subfolders, flattened in tree order, as the grid's descendant scope does (FR-177); consequence: regional grouping works, and the subfolder's own subtype is ignored. (c) Also a pick across narratives for one comparison, for example two regional versions; consequence: more useful for research, and a variant of one narrative shown beside another's under no shared narrative. The concept does not address either.
  - Impact: FR-191, FR-194; US-51.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-12 for FR-190 to FR-209. From `specs/features/folklore-variants/folklore-variants.pitch.md`.)
- Answers: OQ-237

### Which reference types, and which fields per type, ship (book, chapter, article, newspaper, web page, interview, archival item, recording)?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): MVP reference types are book, article (journal), web page and interview; archival item and recording are v1; fixed per-type fields mapped to CSL-JSON item types. Applied in FR-211.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-211; US-53. Also which types the first MVP style must support.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-238

### Is the style chosen per compile, per project, or both, and where is the project default stored?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1, with evidence): both a per-project saved default and a per-run override; stored as its own optional `config` key with a locked setter touching only that key, not inside `config.compileDefaults` (`setSavedDefaults` rewrites that whole key); per project only, no per-device memory. Applied in FR-223.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-223; US-54. Precedent: FR-81, FR-82, OQ-132.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-239

### What does compile do with a citation whose Source is removed or whose required details are missing: skip it, render what it has with a marker, or refuse the compile?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): warn before the run listing incomplete citations, with proceed or cancel; proceeding renders what the citation has with a visible marker (for example "[citation incomplete: <Source name>]"), the same in every format. Never silent, never refuse. Applied in FR-218 and FR-219.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-218, FR-219; US-53, US-54.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-240

### How does a locator type (page, timestamp, paragraph, line) map into each style's locator terms?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): page, paragraph and line map to CSL locator terms, the style and locale supplying "p.", "para." and "l."; a timestamp is rendered as literal text (for example "at 12:30"), since CSL has no timestamp locator. Applied in FR-220.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-220; US-53.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-241

### Does a citation to an excerpt cite the excerpt's locator, the citation's own, or both?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): the citation's own locator wins; if it has none, fall back to the excerpt's locator. Applied in FR-220.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-220; US-53.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-242

### Does the bibliography list cited Sources only, and are Sources excluded from compile still cited?

- Decision: Resolved (2026-11-14, first half resolved from evidence and confirmed by owner, second half Owner decision, Gate 1): the bibliography lists Sources cited by citations in compiled resources; a Source's own exclusion from compile does not stop it being cited or listed; the FR-222 default is cited Sources only, and every Source is opt-in. Applied in FR-217 and FR-222.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-217, FR-222; US-53. Related: FR-109.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-243

### How are subsequent notes to the same Source handled in note styles (short form, "ibid.")?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): follow the chosen CSL style's own subsequent-note rule and add nothing; this becomes a test of engine behaviour. Applied in FR-221.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-221; US-53.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-244

### Does turning the module off hide only the compile option and the fields, leaving stored field values in place, as Claims and Narratives do?

- Decision: Resolved (2026-11-14, from evidence, confirmed by owner, Gate 1): module off hides only the compile "citations" switch and the citation-field editor; nothing is deleted; stored fields and citations stay; the module owns no index; compile with the module off is byte-identical. Applied in FR-210, FR-214 and FR-228.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-210; US-53. Precedent: FR-163, FR-190.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. From `specs/features/citations-at-compile/citations-at-compile.pitch.md`.)
- Answers: OQ-245

### How should the first compile of an existing project be handled, when every citation made since Feature 103 points at a Source with no citation fields filled?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): the pre-run warning lists gaps grouped by Source (each Source once) with a summary count ("N citations, M Sources incomplete"); a guided pass is a v1 candidate, not required. Applied in FR-218 and FR-227.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-218, FR-227; US-54. For example, a summary count of gaps, or a guided pass over the Sources.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. Added while speccing, from the concept's Assumption caveat.)
- Answers: OQ-247

### Does the module depend on the Sources module being on, given that the citation control is a Sources-module slot and the Sources switch hides the citation control?

- Decision: Resolved (2026-11-14, from evidence, confirmed by owner, Gate 1): no dependency on the Sources module (as FR-190); compile reads stored annotation targets and Source sidecars directly. The feature spec must confirm the citation-field editor is outside the Sources switch. Applied in FR-210.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-210; US-53. Precedent: FR-190 (no dependency), the Claims module (Relink needs Sources).
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. Added while speccing.)
- Answers: OQ-248

### What form do a footnote and the bibliography take in Markdown and plain-text output, and in a style that uses in-text references, where do footnotes sit in a multi-resource compile (end of each resource, end of the manuscript)?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): Markdown uses `[^n]` footnotes with definitions at the end of the manuscript; plain text uses `[n]` markers and a numbered "Notes" list at the end; in-text styles put the citation inline; one final "Bibliography" section. PDF and DOCX footnote placement follows the style and renderer (per page), to be confirmed in the feature spec. Applied in FR-216 and FR-224.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-216, FR-217, FR-224; US-53.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. Added while speccing.)
- Answers: OQ-249

### Which styles make up the bundled set and which locales, and are non-English styles in scope?

- Decision: Resolved (2026-11-14, Owner decision, Gate 1): four styles (Chicago notes-bibliography, Chicago author-date, APA, MLA), en-US locale only; non-English out of scope; one style in MVP, the four in v1. Applied in FR-215.
- Tag: (Owner, 2026-11-14)
- Evidence: none recorded separately from the decision.
  - Impact: FR-215; US-53. The concept names Chicago notes and bibliography, Chicago author-date, APA and MLA only as examples.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-14 for FR-210 to FR-231. Added while speccing.)
- Answers: OQ-250

### Does a merged-away document stay in compile, export, goals and search, or is it excluded automatically while marked merged?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): while marked as merged, the absorbed document is excluded automatically from compile, the project total goal, the daily goal, the Goal filter and word counts; it stays searchable and is still exported; the rule is stated to the writer in the product. Applied in FR-240.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-240; FR-238; US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. From `specs/features/split-at-cursor/split-at-cursor.pitch.md`, Open Questions.)
- Answers: OQ-251

### Where does a note whose passage spans the split point go: the first half, the second half, or both?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): a note, citation or claim whose passage spans the split point stays with the first half (the original), its mark covering only the part that remains; never duplicated or lost. Applied in FR-242.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-242; US-55.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. From `specs/features/split-at-cursor/split-at-cursor.pitch.md`, Open Questions.)
- Answers: OQ-252

### Is undo an editor-level undo right after the operation, a restore from the lineage record, or both?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): an "Undo split" / "Undo merge" action for the latest operation, restoring from the pre-operation snapshot revisions (OQ-258) and working after a reload; the feature spec defines "latest" and any time window; editor-level undo across documents is not required. Applied in FR-246 and FR-262.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-246; FR-259; US-55, US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. From `specs/features/split-at-cursor/split-at-cursor.pitch.md`, Open Questions.)
- Answers: OQ-253

### Is MVP desktop and hosted web only, with Android and paired devices later? Is a split or merge refused on a locked project, as other writes are?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): a split or merge on a locked project raises the locked error and writes nothing, like every write (evidence: `docs/features/writing-log.md:15`, `lib/models/locked-access.ts` `isLockedAccessError`; confirmed by the owner at Gate 1, from evidence); the MVP is desktop and hosted web, and Android and paired devices are v1 (Owner decision, Gate 1). Applied in FR-247, FR-249 and FR-258.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-249, FR-258; FR-247 states what a locked project does for every other write today and is not an answer; US-55, US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. From `specs/features/split-at-cursor/split-at-cursor.pitch.md`, Open Questions.)
- Answers: OQ-254

### Should the carry-over dialog remember the writer's last choices as the default?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): no memory: the carry-over dialog opens with the same fixed defaults every time. Applied in FR-241.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-241; US-55, US-56. The owner's answer that the dialog asks each time stands; this asks only about its starting choices.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. From `specs/features/split-at-cursor/split-at-cursor.pitch.md`, Open Questions.)
- Answers: OQ-255

### What does the merge join with between documents: nothing, a blank line, a scene separator, or the absorbed document's title as a heading?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): a merge joins texts with one empty paragraph between them. Applied in FR-237.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-237; US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. From `specs/features/split-at-cursor/split-at-cursor.pitch.md`, Open Questions.)
- Answers: OQ-256

### Is "the first" document of a merge the first the writer selected or the first in tree order, given the concept says the text is joined in tree order to "the first" and the owner request says the first selected?

- Decision: Resolved (2026-11-16, from evidence, confirmed by the owner at Gate 1): the target is the first selected document and the others are appended after it in tree order; the feature spec must show the writer which document is the target (evidence confirmed by the owner at Gate 1; the owner's request of 2026-11-16 names the first selected document). Applied in FR-237.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-237; US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-257

### Which revision does a split's lineage name, given that the editor autosaves into the one canonical revision so its text changes after the split? Does a split save a revision of the original's full text first, and is the named revision protected?

- Decision: Resolved (2026-11-16, from evidence, confirmed by the owner at Gate 1): before truncating the original, a split saves a new non-canonical revision of the original's full text with `metadata.preserve` set, and the lineage names that revision's number; a merge does the same for the target and each absorbed document before changing them. Evidence: `docs/features/revisions.md:52-53, 66-72`; `revision-core.ts:241-265` (`createRevision`), `:668` (`setRevisionPreserve`). Applied in FR-235, FR-236 and FR-263.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-235, FR-236, FR-246; US-55. Read 2026-11-16: `docs/features/revisions.md`.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-258

### What does a lineage record or merged mark show when the document or revision it names is gone: the source revision pruned (the prune command drops the oldest non-canonical, unprotected revisions), the source or target in Trash, or purged?

- Decision: Resolved (2026-11-16, from evidence, confirmed by the owner at Gate 1): a lineage record or merged mark whose named revision or document is gone shows a distinct stated state, never blank and never the same as "none": revision no longer kept, document in Trash (with restore), document permanently removed; prune, Trash and purge never rewrite or delete the record. Evidence: `docs/standards/failure-visibility.md`; `docs/features/revisions.md:102`. Applied in FR-251.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-251, FR-256; US-55, US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-259

### Which resource types can be split or merged: text only, or also Sources (handled as text, with attachments), image and audio resources, entity documents and folders?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): text documents only. Image and audio resources and folders are refused (no text body or revision; evidence `docs/features/revisions.md:52`, the folder sidecar has no body; confirmed by the owner at Gate 1, from evidence); Sources are refused in the MVP (Owner decision, Gate 1). Entity documents (any resource whose sidecar has `entityKind`) are refused in the MVP, as split source, merge target and absorbed document, with a message (Owner decision, Gate 1, 2026-11-16). Applied in FR-261.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-232, FR-237; US-55, US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-260

### Do the words moved by a split or merge count in the writing log and the daily word goal as added in one document and deleted in the other, or as no change?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): moved text logs nothing in the writing log, for either document: the original's truncation logs no deleted words and the new document's initial text is not logged as added. Applied in FR-252.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-252; US-55, US-56. Read 2026-11-16: the log is per UTC day and append-only.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-261

### What happens to a document's entity declaration (`entityKind`, aliases) on a split or merge, so that the entity roster and mention detection do not list the same entity twice or lose it?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): a split-off document carries no entity declaration (`entityKind`, aliases); a merge keeps the target's declaration and leaves the absorbed document's unchanged. Applied in FR-264.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-242, FR-243, FR-244; US-55, US-56. Read 2026-11-16: an entity is a resource with a sidecar `entityKind`; mentions are detected, not authored.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-262

### Does a split or merge need its own paired-device limit switch, or does it fall under the five existing limits, given that a merge keeps every document and removes none?

- Decision: Resolved (2026-11-16, from evidence, confirmed by the owner at Gate 1): no new paired-device limit switch; the route is still classified (FR-248). Evidence: `docs/features/home-network-sharing.md:155-163`. Applied in FR-248.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-248; US-55, US-56. Precedent: FR-161, OQ-161.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-263

### What do split and merge do on a document already in a lineage: splitting or merging into a merged-away document, merging a document twice, or merging a target that was itself absorbed?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): a merged-away document cannot be split, merged into, or absorbed again, and this is refused with a message; splitting a split-off document and merging more into a document that was a target are allowed; lineage stays a tree. Applied in FR-261.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-237, FR-238, FR-239, FR-259; US-56.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-264

### Does the new document of a split inherit the source's compile exclusion, Inbox membership, goal-filter membership and subtype, and does a merge change the target's?

- Decision: Resolved (2026-11-16, Owner decision, Gate 1): a split's new document inherits the source's compile exclusion (its id added to `config.compileDefaults` when the source is excluded) and its subtype; Inbox and goal-filter membership follow from its folder and carried fields; a merge changes none of the target's values unless the writer chooses them in the dialog (FR-243). Applied in FR-253.
- Tag: (Owner, 2026-11-16)
- Evidence: none recorded separately from the decision.
  - Impact: FR-253; US-55. Read 2026-11-16: `docs/features/inbox.md`.
  - Owner: Product owner.
  - Provenance: (Raised 2026-11-16 for FR-232 to FR-260. Added while speccing, from the code and docs.)
- Answers: OQ-265

### The interim locked-write guard is not built

- Decision: the owner picked the fail-closed gate (`locked-access-fail-closed`) over a narrower interim guard on the destructive-write sites. The two were sized as alternatives; the gate covers the guard's sites, and no code from the guard was built.
- Tag: (Owner, 2026-09-22)
- Evidence: Feature 55 in `specs/product/getwrite.features.md` ("Superseded, closed"); the gate shipped 2026-09-22 as merge commit `8bf48d3d`.
- Closes: locked-write-interim-guard

### The spell checker engine spike is folded into the spell checker

- Decision: the engine spike is the first task of `spell-checker` (its Part 0), with a halt for the owner's engine choice. It is not built as a separate feature.
- Tag: (Gate 2, 2026-10-25)
- Evidence: Feature 94 in `specs/product/getwrite.features.md` (owner decision overriding the F94-1 default); `specs/features/spell-checker.md`, Part 0.
- Closes: spell-checker-engine-spike

### The licence is FSL-1.1-ALv2; pricing is left undecided

- Decision: GetWrite is source-available under FSL-1.1-ALv2, each release becoming Apache-2.0 after two years. Whether anything is ever paid is not decided and holds nothing up; it is raised again when there is a pricing plan.
- Tag: (Owner, 2026-12-22)
- Evidence: `LICENSE.md` and `README.md` (commit `5e9e47bb`, 2026-11-07); no requirement depends on pricing or feature gating. Earlier notes: [OQ-1](research/open-product-questions.md#oq-1).
- Answers: OQ-1

### The entity graph is three features, and links outlive an entity until it is purged

- Decision: FR-39 was delivered as `entity-cooccurrence`, `entity-relationships` and `entity-relationship-graph`. Moving an entity to Trash keeps its authored links, purging it removes them, and Remove Entity asks the writer, with keep as the default.
- Tag: (Owner, 2026-12-22)
- Evidence: `specs/features/entity-relationships.md` (FR-11, FR-16), `specs/features/remove-entity.md` (FR-7 to FR-12), and the purge step in `frontend/src/lib/models/trash.ts`. Earlier notes: [OQ-3](research/open-product-questions.md#oq-3).
- Answers: OQ-3

### Large attachments work with encryption and Trash on desktop; Android is limited to 30 MiB

- Decision: The 100 MiB limit stands for desktop and hosted, encrypted projects included. Android's earlier 100 MB baseline does not hold: its limit is 30 MiB, marked temporary. Hosted servers and paired devices were not measured at this size.
- Tag: (Owner, 2026-12-22)
- Evidence: [Measurement of 2026-12-22](research/large-encrypted-attachments.md) on the built desktop server; `specs/features/android-large-media-writes/experiments.md` for Android (one phone). Earlier notes: [OQ-149](research/open-product-questions.md#oq-149).
- Answers: OQ-149

### The places that depend on resource type were surveyed

- Decision: The survey in `folder-metadata-sources-core` is the answer: 54 places, each with a decision on whether it needs a `source` case.
- Tag: (Owner, 2026-12-22)
- Evidence: `specs/features/folder-metadata-sources-core/experiments.md`, "Part 2 FR-18 survey". Earlier notes: [OQ-150](research/open-product-questions.md#oq-150).
- Answers: OQ-150

### Modules do not switch editor extensions per project

- Decision: The first cut shipped without it and it is not pursued. This replaces the condition, set on 2026-11-07, that the question stay open until its experiment is run. A later module that needs to remove an editor extension must first test whether a document carrying a mark missing from the schema still loads; that is unknown today.
- Tag: (Owner, 2026-12-22)
- Evidence: `specs/features/sources-module-seam.md` (FR-11); `AnnotationMark` is registered unconditionally. Earlier notes: [OQ-170](research/open-product-questions.md#oq-170).
- Answers: OQ-170

### Citations use Hayagriva with the Chicago style and the en-US locale

- Decision: The engine is Hayagriva 0.10.1 compiled to WebAssembly, under Apache-2.0. The Chicago 18th edition style and the en-US locale are bundled unmodified under CC BY-SA 3.0. This is the owner's acceptance of the licences, given 2026-11-15, not a legal opinion, and it says nothing about Android, where the engine has not been run on a device.
- Tag: (Owner, 2026-12-22)
- Evidence: `specs/features/citations-at-compile/experiments/task-9.md` (licences) and `task-5.md` (where it ran). The packages compiled in were checked separately on 2026-12-22 (FU-11): [engine-package-licences.md](features/citations-at-compile/engine-package-licences.md). Earlier notes: [OQ-246](research/open-product-questions.md#oq-246).
- Answers: OQ-246

### Milestones in the feature index follow the concept and the product spec's groups

- Decision: A feature the concept names takes the concept's milestone. Any other takes its product-spec group's: `In Progress` and `Next` are `Current`, `Later` is `Later`, and requirements added to `Shipped` after the concept are `Current`. A fix or measurement that owns no requirement is `chore`. A milestone does not change because the work shipped, so home-network sharing, the handbook, writer project types and the font picker stay in `Later`.
- Tag: (Owner, 2026-12-22)
- Evidence: The owner accepted this rule when reviewing the first `planning/index.md`; the numbered list had no milestones.

### The research area is called narratives, not folklore

- Decision: The area keeps the name `narratives`. Narratives may be accounts of true events, and a name that implies they are fictional would alienate nonfiction authors.
- Tag: (Owner, 2026-12-22)
- Evidence: The owner's reason, given when a rename to `folklore` was proposed.

### The handbook has no separate section for unreleased sharing

- Decision: `user-handbook-upcoming` is dropped, because home-network sharing is released (2.3.0). Its sharing pages move into `user-handbook-feature-coverage`.
- Tag: (Owner, 2026-12-22)
- Evidence: The 2.3.0 tag contains the sharing merge `1160bf6e`.
- Closes: user-handbook-upcoming

### A drag in "Folders first" moves only the dragged card

- Decision: A drag in the Organizer's "Folders first" order moves only the dragged card, next to the card it is dropped on. Every other item keeps its place in the resource tree. This replaces OQ-299 of `telling-and-date-order` (Gate 5, 2026-12-28), which left the drag as it was.
- Tag: (Owner, 2026-12-29)
- Evidence: D-59: the drag moved folders that sat between documents to the front of the tree.

### Imported Scrivener dates are read as written

- Decision: A date stored by the Scrivener import is understood, using the date and time as written and ignoring the time zone. The import and the stored values stay as they are. This replaces the `flexible-dates` rule that both Scrivener forms are not understood (SR-3).
- Tag: (Owner, 2026-12-29)
- Evidence: D-47: the date box said imported dates were not understood, and date comparisons did not match them.
