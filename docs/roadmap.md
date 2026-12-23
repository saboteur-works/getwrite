# GetWrite Roadmap

Forward-looking product direction, organized by horizon (**Now → Next → Later → Exploring**) and grouped by capability theme within each horizon. Each entry notes its current build state and links to relevant docs.

Horizons reflect priority and readiness, not committed dates. This document covers **features** only — engineering/tech-debt work lives in [tech-debt.md](tech-debt.md), and a full classified inventory of the feature surface is in [getwrite.features.md](../specs/product/getwrite.features.md).

---

## Later — Planned

### Templates & Scaffolding

- **Template CLI expansion** — Additional template commands: `parametrize`, `create --vars` (with `--dry-run`), `inspect`, `export`, `import`, and `validate`. _Status: partial — `save`, `save-from-resource`, `create`, `duplicate`, and `list` shipped._ → [cli.md](features/cli.md)

### Platform

- **Android packaging and distribution** — Wire a real Gradle build and produce a distributable Android artifact. _Status: not started. The app itself runs in-process; `pnpm --filter getwrite-android build` is still a `console.log` placeholder and CI runs only that._

### Search & Discovery

- **Scalable search backend** — Evaluate a durable backend (SQLite FTS, Tantivy) to replace the JSON inverted index for large projects where it becomes a bottleneck. _Status: under evaluation._ → [indexing.md](features/indexing.md)

---

## Exploring — Ideas

### Platform

- **Mobile / tablet responsive layout** — Progressive sidebar reduction and a mobile-first writing surface. _Status: partial implementation exists._

### Collaboration

- **Multi-device sync for a single writer** — The same writer reaching the same projects from more than one device. _Status: hosted foundations shipped (tenancy, auth, object store, E2EE); the offline conflict/merge model is undesigned._ → [../specs/product.md](../specs/product.md)

  _Multi-user collaboration (two people editing one project) was a former entry here. As of 2026-08-24 it is a **permanent non-goal**, not a future maybe — see the product spec's Non-goals._

---

## Recently Shipped

A curated snapshot of recent highlights — not an exhaustive changelog.

- **Spell checker and My dictionary** (2.3.0) — Underlines unknown words in the editor, with replace, Ignore and Add to the project dictionary, an app-wide switch, and a personal word list that applies in every project on the device. English only; works offline. → [spell-checker.md](features/spell-checker.md)
- **Home-network sharing, gated by device pairing** (2.3.0) — Off by default. Open desktop projects from a paired device's browser over the home network; list, rename and revoke paired devices, and limit what they may do (five switches, on by default). The desktop server now listens on port 7340. Plain HTTP, desktop only. Not done: stating "last save wins" in the app, the copy review of the sharing strings, and the Android app as a client. → [home-network-sharing.md](features/home-network-sharing.md)
- **Organizer view card drag-and-drop reordering** — Drag a card by a dedicated grip handle to reorder it among its siblings in the Organizer grid, with an equivalent keyboard path and a screen-reader announcement on completion; reordering shares the same persisted order as the resource tree and is disabled whenever an Organizer filter is active. → [views/organizer.md](user/handbook/views/organizer.md)
- **Organizer view card filtering** — Filter the Organizer's card grid by status, word count (text resources only), and one control per `resource-ref`/`multi-resource-ref` metadata field the project defines (e.g. POV character); all active filters combine with AND, each has its own clear control plus a "Clear all filters" action, and the filter state resets on folder navigation. Client-side only, no new network requests. → [views/organizer.md](user/handbook/views/organizer.md)
- **Trash recovery UI** — A project-wide Trash tab to browse, restore, and permanently purge soft-deleted resources and folders, individually or in a batch (with an "Empty trash" action), including cascade delete/restore of a folder's whole subtree and automatic re-linking of references on restore. The native (Android) transport is now a real in-process implementation, not yet exercised on a physical device. → [trash.md](user/handbook/protect-and-finish/trash.md)
- **End-to-end encryption** — Per-project opt-in encryption on desktop: a workspace keyring with a lock/unlock session, sealed file bodies, crash-safe resumable conversion in both directions, and a plaintext export escape hatch. Planned for Android, where files are stored unencrypted today. Deliberately excluded from the hosted deployment by a fail-closed server-side gate. → [ADRs/adr-022-end-to-end-encryption-via-storage-adapter-decorator.md](architecture/ADRs/adr-022-end-to-end-encryption-via-storage-adapter-decorator.md)
- **Native Android app (in-process)** — The whole data layer collapses in-process on native with no HTTP round-trip, over a real Capacitor filesystem bridge. Shipped as code; packaging and distribution are not done (see Later). → [ADRs/adr-021-native-android-via-capacitor-in-process.md](architecture/ADRs/adr-021-native-android-via-capacitor-in-process.md)
- **Image and audio resources** — Add image and audio resources through the UI, with drag-and-drop into the editor, a media viewer, and ingest-time metadata.
- **Full-text search** — Cross-resource search with folder/status/tag filtering, backed by the inverted index. → [indexing.md](features/indexing.md)
- **Tags** — Project-scoped tag management plus per-resource assignment from the Metadata sidebar. → [tags.md](features/tags.md)
- **Metadata queries & smart folders** — Saved queries rendered as folder-like rows in the resource tree. → [metadata-queries.md](user/handbook/story/metadata-queries.md)
- **Compile & export** — Manuscript compilation to PDF, DOCX, and plain text with preview. → [compiling.md](user/handbook/protect-and-finish/compiling.md)
- **Timeline view** — Resources positioned chronologically by `timeframe` metadata.
- **Diff view** — Side-by-side revision comparison.
- **Config-driven editor toolbar** — Toolbar generated from typed command descriptors.
- **Revision system & soft-delete** — Versioned snapshots, pruning, canonical invariant, preserve flag, and `.trash/` soft-delete. → [revisions.md](features/revisions.md)
- **Backlinks** — Wiki-link parsing and a maintained reverse-reference index. → [indexing.md](features/indexing.md)
- **Indexer hardening** — Promise-based drain (`waitForDrain`), graceful shutdown, opt-in durable writes, and a `reindex` CLI command. → [indexing.md](features/indexing.md), [cli.md](features/cli.md)

---

## Related Docs

- **Tech debt & infrastructure** — [tech-debt.md](tech-debt.md)
- **Feature catalog (classified inventory)** — [getwrite.features.md](../specs/product/getwrite.features.md)
