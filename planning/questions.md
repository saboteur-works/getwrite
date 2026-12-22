# Open questions

## Product

### OQ-1: What is the licensing and distribution posture — open source, paid, freemium?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-1)
- Raised: Owner, 2026-08-24
- Impact: Affects positioning and any future feature gating; not addressed by any requirement in this spec.

### OQ-3: FR-39 bundles two materially different halves under one requirement — should it split into more than one shippable feature, and if the authored-typed-link half ships, what happens to an entity's authored edges when that entity is deleted?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-3)
- Raised: Owner, 2026-09-07
- Impact: The co-occurrence half is a read-only view over data that already exists (the mention index) and adds nothing new to persist. The authored-typed-link half brings a new schema, a new authoring surface, and a new edge lifecycle — including what happens to an edge that names an entity later deleted — none of which the co-occurrence half needs. Bundling both into a single FR risks either half blocking the other's delivery. Genuinely unresolved: no relationship-type schema, no authoring surface, and no edge-deletion-on-entity-deletion behavior has been decided anywhere in this spec or the two feature specs that deferred this capability.

### OQ-149: Do encryption and whole-directory Trash behave for large attachments as they do for image and audio, and does Android's measured media baseline (about 10 MB/s, 100 MB cap accepted) hold for a Source's attachments?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-149)
- Raised: Owner, 2026-11-07
- Impact: FR-111, FR-106; US-40. Expected, not checked (note_31c82491). The Android figures are from the Phase 3 gate as recorded in that note.

### OQ-150: Which places branch on resource type, and which need a `source` case?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-150)
- Raised: Owner, 2026-11-07
- Impact: FR-102; US-40. Note_31c82491 reports 22 non-test files under `frontend/src/lib`, `components/` and `app/` mentioning `"audio"` as a rough proxy (read, not surveyed in full), and `cli/` and `electron/` are not covered. `ResourceTypeSchema` and `ResourceType` are the starting points. A full survey is needed to size the work.

### OQ-170: Does the first cut of the registry need to switch editor schema extensions per project (survey section 14 item 3)?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-170)
- Raised: Owner, 2026-11-07
- Impact: FR-129; US-44. Pending an experiment, not blocking Run C unless Run C needs per-project editor-extension switching. The survey's inference is untested: build an Editor without `AnnotationMark` and `setContent` a document carrying an `annotation` mark, and do the same with `MarkdownManager.serialize`, to see whether a document with a mark absent from the editor schema loads. Split from OQ-169, where the owner confirmed the other exclusions (Owner decision, 2026-11-07).

### OQ-246: Which CSL engine runs in the Next.js server, the Electron bundle and the Android static export alike, and are its licence and the licences of the bundled styles and locales (CC BY-SA) compatible with bundling in GetWrite?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-246)
- Raised: Owner, 2026-11-14
- Impact: FR-225, FR-226; US-53. The concept notes that citeproc-js's licence terms have not been checked and that the Feature 101 PDF fix showed a Node-only library failing in the native build.

### OQ-266: Where do a Source's attachments go on a split, and on a merge, where do the absorbed Source's attachments go?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-266)
- Raised: Owner, 2026-11-16
- Impact: FR-265, FR-261; US-55, US-56. Read 2026-11-16: `docs/features/sources.md` (attachments are not tree items and have no revisions; a removed or replaced attachment goes to Trash as its own item kind).

### OQ-267: What happens to a text excerpt whose marked passage moves in a split or merge, and to a citation that targets it?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-267)
- Raised: Owner, 2026-11-16
- Impact: FR-265, FR-242; US-55, US-56. Read 2026-11-16: `docs/features/sources.md`, `docs/features/annotations.md`.

### OQ-268: What happens to an attachment excerpt, which has a locator and no mark, when its attachment's Source is split or merged?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-268)
- Raised: Owner, 2026-11-16
- Impact: FR-265; US-55, US-56. Read 2026-11-16: `docs/features/sources.md`.
