# Notes on the open product questions

What the product spec recorded about each question still open when it was onboarded on 2026-12-22, in its own words. The questions still open are in [planning/questions.md](../../planning/questions.md); the answered ones are in [product.decisions.md](../product.decisions.md), and some notes here predate those answers.

## OQ-1

**Owner:** Product owner / business.

**Evidence:** Verified: no `LICENSE` file exists in the repository. The
root `package.json` declares `"license": "ISC"`, but this is `npm init`
scaffolding rather than a deliberate licensing decision — the other three
workspace packages (`frontend`, `electron`, `cli`) declare no `license`
field at all, which is inconsistent with a real, intentional choice having
been made.

The concept listed the same question as open: What is the licensing and distribution posture — open source, paid, freemium? Verified: no `LICENSE` file exists anywhere in the repository, and the root `package.json`'s `"license": "ISC"` is `npm init` scaffolding rather than a decision (the other three workspace packages declare no license at all).

## OQ-3

**Owner:** Product owner / feature-breakdown rung.

**Evidence:** `specs/features/entity-layer.md:193-194` and
`specs/features/entity-roster.md:135-136` each deferred the graph as a
single undifferentiated capability; OQ-2's resolution is the first point at
which the two halves' different costs and lifecycles become visible, and
the feature-list rung is where a product spec's requirements are split into
independently shippable features.

## OQ-149

**Note, 2026-11-08:** the Pixel 7 Pro run (`specs/features/sources-module-seam/experiments.md`, "Wave 2 Android 100 MB baseline") did not reproduce the baseline at 50 MiB and 100 MiB: both crash the app; 25 MiB works. See FR-141 to FR-145 and OQ-171 to OQ-174.

**Owner:** Engineering lead.

(Raised 2026-11-06 for FR-93 to FR-111.)

## OQ-150

Marked (partly resolved) in the product spec.

**Resolution:** Partly resolved from code reading (2026-11-07): `ResourceTypeSchema` is `z.enum(["text","image","audio"])` (`schemas.ts:424`), and at least 22 files (models and UI) branch on type. The full list is to be established in the feature by adding `source` to the enum and fixing typecheck errors, plus a grep for `type === "text"` branches. Applied in FR-102.

**Owner:** Engineering lead.

(Raised 2026-11-06 for FR-93 to FR-111.)

## OQ-170

**Owner:** Product owner.

(Raised 2026-11-07 for FR-129, from OQ-169.)

## OQ-246

**Partial resolution (2026-11-14, Owner decision, Gate 1):** the constraint is recorded in FR-225: the engine must be pure JavaScript, or otherwise run without Node-only APIs, in the Next.js server, the Electron bundle and the Android static export, offline. Still open: the engine pick. Engine choice and licence compatibility (the engine's licence and the CC BY-SA styles and locales) are decided by a feasibility check before the feature spec names an engine. npm lists citeproc-js as "CPAL-1.0 OR AGPL" and @citation-js/plugin-csl as MIT but built on citeproc-js; neither is verified against upstream LICENSE files. Owner decision at Gate 1 (2026-11-14) on the feasibility-check candidate pool: (A) citeproc-js, the reference CSL engine, pure JavaScript; npm lists "CPAL-1.0 OR AGPL"; the AGPL option is incompatible with GetWrite's own licence FSL-1.1-ALv2 (`LICENSE.md`), so only CPAL-1.0 is a candidate and needs a legal read (file-level copyleft plus an attribution clause). (B) Hayagriva (Typst's Rust CSL engine, MIT/Apache-2.0) compiled to WebAssembly: no maintained npm package, needs a WASM build and JS bindings; fidelity on note styles unknown. (C) citeproc-rs is dropped (work-in-progress, last release 2021). (D) A hand-written formatter is kept only as a fallback; it would reverse the CSL decision. CSL styles and locales are CC BY-SA 3.0 (keep author metadata; share-alike on modified styles); a legal read is needed for a source-available product. All licence facts are as listed on npm and project docs, not checked against upstream LICENSE files. OQ-246 stays open. FR-226 stays blocked on this. Change (2026-11-14, Owner decision, after Feature 116 Task 2): citeproc-js is DROPPED as a shipping candidate (the owner reads its licence as AGPL per its `package.json`, "CPAL-1.0 OR AGPL-1.0"), so candidate (A) above no longer ships; Hayagriva (B) is the only engine candidate and (D) stays a fallback only if B is not accepted. citeproc-js is kept only as the test-only reference processor for the fidelity comparison (installed by the owner in the session scratchpad, never added to GetWrite, never distributed). OQ-246 is still open until the Feature 116 Task 9 decision (accept B or not, and the licences of B, the style and the locale).

**Owner:** Product owner.

(Raised 2026-11-14 for FR-210 to FR-231. Added while speccing, from the concept's Technical Considerations and Licensing caveat.)

## OQ-266

Open. A split of a Source's body leaves the attachment list and the files in the Source's own folder with no stated owner among the two halves; a merge leaves two attachment lists and two sets of files for one target. Whether the attachments follow the first half, the second, a choice in the carry-over dialog, or move in a merge to the target's list, and how a file name clash is handled, is not decided.
Deferred by design (Owner, Gate 2, 2026-11-16): decided in Feature 129's run; no requirement before FR-265 may assume an answer.

**Owner:** Product owner.

(Raised 2026-11-16 for FR-265. Added while breaking down, from the code and docs.)

## OQ-267

Open. A text excerpt is an annotation marked in the Source body, and a Citation in another resource targets it by `sourceId` and `excerptId`. FR-242 keeps with the original a note whose passage spans the split point, and carries a note wholly in one half only when the writer chooses. Whether the same rules hold for an excerpt, and whether a citation's `target` keeps resolving when the excerpt moves to another Source, is not decided.
Deferred by design (Owner, Gate 2, 2026-11-16): decided in Feature 129's run; no requirement before FR-265 may assume an answer.

**Owner:** Product owner.

(Raised 2026-11-16 for FR-265. Added while breaking down, from the code and docs.)

## OQ-268

Open. An attachment excerpt targets an attachment by `attachmentId` and a locator, and is not tied to a place in the body. It follows the attachment under OQ-266, but whether its `target` is rewritten, whether a citation to it is rewritten, and what is shown when it no longer resolves, is not decided. The citation fields of the Source (`citationFields`) and a Source's entity declaration also need a stated rule, and are for the same decision.
Deferred by design (Owner, Gate 2, 2026-11-16): decided in Feature 129's run; no requirement before FR-265 may assume an answer.

**Owner:** Product owner.

(Raised 2026-11-16 for FR-265. Added while breaking down, from the code and docs.)
