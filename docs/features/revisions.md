# Revisions (developer reference)

This document covers the GetWrite revision system: on-disk layout, version numbering, the canonical invariant, pruning, the `preserve` flag, and soft-delete (trash). For the writer-facing guide to revisions in the app, see [docs/user/handbook/protect-and-finish/revisions.md](../user/handbook/protect-and-finish/revisions.md).

---

## On-Disk Layout

Each revision is stored in its own directory under the project root:

```
<projectRoot>/revisions/<resourceId>/v-<versionNumber>/
├── content.bin       — serialized content payload (UTF-8 text or TipTap JSON)
└── metadata.json     — revision metadata object (see fields below)
```

Writes are atomic: content and metadata are first written to a temporary directory (`revisions/<resourceId>/.tmp-<uuid>/`) and then atomically renamed into the final `v-<N>` directory. Partial writes are never exposed.

---

## Version Numbering

- Version numbers are sequential integers starting at `1`.
- The highest version number is the most recently created revision.
- When saving a new revision, the next version number is: `max(existing versionNumbers) + 1`, or `1` if no revisions exist yet.
- Version numbers are never reused after a revision is deleted.

---

## Revision Metadata Fields

Each `metadata.json` contains a `Revision` object:

| Field           | Type       | Description                                                                                                                    |
| --------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `id`            | UUID       | Stable revision UUID (not the same as versionNumber)                                                                           |
| `resourceId`    | UUID       | Resource this revision belongs to                                                                                              |
| `versionNumber` | number     | Sequential version number                                                                                                      |
| `createdAt`     | ISO string | When the revision was created                                                                                                  |
| `savedAt`       | ISO string | When the metadata was last written (updated on canonical set)                                                                  |
| `author`        | string?    | Optional author identifier                                                                                                     |
| `filePath`      | string     | Absolute path to `content.bin`                                                                                                 |
| `isCanonical`   | boolean    | Whether this is the currently canonical revision                                                                               |
| `metadata`      | object?    | Arbitrary key/value bag; `metadata.preserve = true` protects it from pruning and deletion; `metadata.name` is the display name |

---

## The `isCanonical` Invariant

**Exactly one revision per resource is canonical at any time.**

- When a text resource is created, the initial revision (v-1) is written with `isCanonical: true`. This covers a blank create, creation from a template (`templates create`), and a copy or duplicate (the app's Copy/Duplicate actions and `templates duplicate`); all four go through `resource-initial-revision.ts`. A copy or duplicate gets one new `v-1` holding the copy's own document; the source's revisions are not copied. Image and audio resources get no revision. A text resource that has content but no revision (for example a copy made before this was added) is given its `v-1` when the project is opened (`loadProjectCore` calls `repairMissingInitialRevisions`; a locked project rethrows, any other repair failure is logged and the project still opens), or by `getwrite-cli repair-revisions`; see [cli.md](cli.md#templates-duplicate).
- When `setCanonicalRevision(projectRoot, resourceId, versionNumber)` is called, it rewrites every `metadata.json` under `revisions/<resourceId>/`: the target version is set to `isCanonical: true`, all others to `isCanonical: false`. Before that, it removes `annotation` marks that have no body in the sidecar from the target revision's stored document (`annotation-mark-strip.ts`; Feature 101). It never writes the sidecar, so a note whose mark is gone is listed as detached. See [annotations.md](./annotations.md).
- The Redux layer enforces this invariant client-side via `revision-canonical-guards.ts`, which provides `applyCanonicalRevision` (marks one entry canonical, clears all others) and `isStaleCanonicalUpdate` (guards against out-of-order updates).

### Autosave timing

`components/WorkArea/useCanonicalAutosave.ts` writes the canonical revision 2500 ms after the last edit (lodash `debounce`). The debounced saver is rebuilt when the selected resource or revision changes and on unmount; its cleanup calls `flush()`, so a save still waiting is sent with the closure it was queued under (the resource it was typed into), and a `beforeunload` listener also calls `flush()` without `preventDefault` (Electron has no `will-prevent-unload` handler, so a cancelling handler would block the window close silently). A flushed save that finishes after the selection changed does not touch the new selection's status or `failedSaveDoc`; if it fails it raises a toast instead, because retry would otherwise write the old document into the new resource. Before this, the cleanup called `cancel()`, and text typed 300 ms before a switch or reload never reached disk (measured, note_f13a655b). `updateRevisionInPlace` (`revision-core.ts`) holds a per-resource lock (`locks.ts`, key `revision-content:<projectRoot>:<resourceId>`) for the whole save, and writes `content.bin` with `atomicWriteFile`; its sidecar update (`updatedAt`, `wordCount`) is a `mutateSidecar` call, so a metadata edit landing during the save is kept. Without them, two saves at once interleaved their writes and left `content.bin` as the start of one document followed by the tail of the other (note_5f0521e0; reproduced in `tests/unit/revision-concurrent-saves.test.ts`). The lock is per process: a single desktop or web server is covered, several hosted server instances are not. Markdown source mode (`TipTapEditor.tsx`, 400 ms debounce) cannot flush its pending commit through `onChange` on a swap, because by then `onChange` belongs to the new resource (and would load the old text into the editor). Each source edit therefore records the save of the resource it was typed into (`components/Editor/pendingSourceCommit.ts`, fed by `EditView`'s `onFlushPendingSource` = `useCanonicalAutosave`'s `saveNow`); on a swap or unmount the pending Markdown is converted and saved straight to that resource. `listRevisions` rethrows a locked-access error from a revision's sealed `metadata.json` instead of skipping it, so a save into a locked project answers 401 rather than "Revision <id> not found." (404).

The `revision-transport-service.ts` resolves revision operations through the transport seam (HTTP on web/desktop, in-process on native; ADR-021) and feeds normalized `RevisionEntry` objects to the Redux slice via `revision-normalization.ts`.

---

## The `preserve` Flag

Setting `metadata.preserve = true` on a revision marks it as protected (the UI calls this "Protected"). Protection has three effects:

- The pruning system never selects a protected revision for deletion.
- A protected non-canonical revision does not count toward `maxRevisions` (see Pruning), so storage per resource is unbounded if revisions keep being protected.
- `deleteRevision` refuses to delete it (FR-10, below).

Use it to protect milestone revisions (e.g., submitted drafts, chapter completions). `metadata.name` is the convention for a revision's display name (set when saving an explicit revision; `resolveRevisionDisplayName` falls back to `Revision v<N>`); setting or clearing `preserve` merges into existing `metadata` and leaves `name` and other keys untouched.

### `setRevisionPreserve(projectRoot, resourceId, revisionId, preserve)`

In `revision-core.ts`. Sets `metadata.preserve = true`, or deletes the `preserve` key when `preserve` is `false`, merging into the existing metadata and rewriting that revision's `metadata.json`. Works on canonical and non-canonical revisions, never changes `isCanonical`, and returns the updated `Revision`. Throws `Revision <id> not found.` for an unknown id.

### Delete refusal (FR-10)

`deleteRevision` throws `PROTECTED_REVISION_DELETE_MESSAGE` ("Protected revisions cannot be deleted. Unprotect it first.") when the target is protected. The DELETE route maps it to HTTP 400, and the UI shows it in the error toast.

### Transport and state

- `PATCH /api/resource/revision/[resource-id]` has a third mode, body `{ projectId, revisionId, preserve: boolean }`, which calls `setRevisionPreserve`. Sending both `content` and `preserve` returns 400, as does a non-boolean `preserve`. There is deliberately no generic `metadata` merge, so clients cannot write arbitrary keys such as `name`.
- The `RevisionTransport` method is `setPreserve`; the exported wrapper in `revision-transport-service.ts` is `persistRevisionPreserve(context, revisionId, preserve)`. The native backend calls `setRevisionPreserve` directly.
- The Redux thunk is `setRevisionPreserveForSelectedResource`; `RevisionEntry` carries `isProtected`, derived from `metadata.preserve`.

---

## Split snapshot (Feature 120)

Spec: [specs/features/split-at-cursor.md](../../specs/features/split-at-cursor.md) (FR-4). Records: `specs/features/split-at-cursor/experiments/task-20.md`, `task-21.md`, `task-29.md`, `task-30.md`. Writer-facing guide: [docs/user/handbook/write/split-at-cursor.md](../user/handbook/write/split-at-cursor.md).

A split of a document (`split-core.ts`, `applySplit`) first saves its full stored text as a revision, then truncates it. That revision is the Split snapshot.

- Created with `createRevision(projectRoot, resourceId, { content, isCanonical: false, metadata: { name: "Before split YYYY-MM-DD", preserve: true, splitSnapshot: true } })`. The text is the stored canonical text read inside the operation, not text from the client. The date is the UTC date. So the snapshot is non-canonical and preserved (protected from pruning and from `deleteRevision`), and `metadata.splitSnapshot` marks it. Measured (task-20): after a split the original has every revision it had plus this one, exactly one canonical revision, and no revision with `automaticSnapshot`.
- `createRevision` takes no lock, and two callers can pick one version number; the second to rename fails with `ENOTEMPTY`, and no trial left a repeated number or lost a revision (`experiments/task-2.md`, 200 trials per pair). The split therefore holds the `revision-content:<root>:<id>` lock across the snapshot and the truncation (one `acquireLock` call, asserted in task-20). The truncation is `writeCanonicalContentWithoutLog` (`revision-core.ts`, a sibling of `updateRevisionInPlace`): it writes the canonical content, syncs `content.txt`, `content.tiptap.json`, and writes `wordCount` and `updatedAt`, and it takes no automatic snapshot and appends no writing-log entry (task-16). Its `{ lockHeld: true }` option skips taking the lock for a caller that already holds it (`acquireLock` is not reentrant).
- The lineage record of the new document names the snapshot's revision id and number (`meta/lineage.json`, see [below](#lineage-record-latest-operation-and-merged-mark)).
- Deleting the snapshot is refused like any protected revision (`PROTECTED_REVISION_DELETE_MESSAGE`; measured in task-20 and task-21). Only a split that is being rolled back deletes it: compensation calls `setRevisionPreserve(false)` and then `deleteRevision`, and finds it as the revision not in the earlier id set with `metadata.splitSnapshot === true` (task-21).
- The new document gets one new initial canonical revision `v-1`; none of the original's revisions are copied (task-20). `v-1` is the revision's folder name; revision ids are UUIDs, and the split checks them with `isResourceId` (`4a138565`).
- Known limit (owner decision, task-28): the lock key is built from the project root and needs an absolute path (`revisionContentLockKey`, `split-preview-core.ts`). A relative root, which only a hand-set `GETWRITE_PROJECTS_DIR` or `GETWRITE_DATA_ROOT` can produce, throws `SplitLockKeyError`: `POST /api/project/split` answers with a typed `failed` body (`failedStep: "lock-original"`, `remainingState: "original-restored"`, `cause: "SplitLockKeyError"`), and the undo route answers `{ outcome: "could-not-be-checked", cause: "project-root-not-absolute" }`. Every shipped setup sets an absolute root. Set both variables to absolute paths if you set them by hand.

Undo split (`split-undo-core.ts`, `undoLatestSplit`) does not use `setCanonicalRevision`. It overwrites the original's canonical content from the snapshot's stored text with `writeCanonicalContentWithoutLog`, so `content.txt` and `wordCount` follow it (task-29). Before that it saves the current text of each live affected document as its own non-canonical revision, `metadata: { name: "Before undo split YYYY-MM-DD", preserve: true, splitUndoSave: true }`, so edits made since the split stay reachable. The split-off document goes to Trash through `deleteResourceCore`, which moves its revisions to `.trash/revisions/<id>`; if it is already in Trash, no revision is saved for it and its trashed revisions are left as stored. Undo does not delete the snapshot or change its `preserve` flag, and the lineage entry is not cleared (task-29). A rolled-back Undo clears `preserve` on the revisions it made and deletes them, in that order (task-30).

Not measured: revision pruning during Undo (if saving Undo's revision pruned an older unprotected revision, the rollback does not bring it back; task-30); several server instances (the lock is per process).

---

## Merge snapshot (Feature 121)

Spec: [specs/features/merge-documents.md](../../specs/features/merge-documents.md) (FR-4, FR-21, FR-22). Records: `specs/features/merge-documents/experiments/task-25.md`, `task-26.md`, `task-38.md`, `task-39.md`. Writer-facing guide: [docs/user/handbook/write/merge-documents.md](../user/handbook/write/merge-documents.md).

A merge of documents (`merge-core.ts`, `applyMerge`) saves, for the target and for every absorbed document, its full stored text as a revision before anything else is written. That revision is the Merge snapshot.

- Created with `createRevision` as a non-canonical revision with `metadata: { name: "Before merge <date>", preserve: true, mergeSnapshot: true }`. The text is the stored canonical text read inside the operation, under the document's `revision-content` lock, not text from the client (task-25). So each snapshot is preserved (protected from pruning and from `deleteRevision`) and `metadata.mergeSnapshot` marks it. The target's snapshot is taken first, then the absorbed documents' in append order (task-25).
- Every revision an absorbed document had is kept, plus its snapshot, and each document keeps exactly one canonical revision; no revision of an absorbed document is deleted or copied (task-25). The revision id is the id `createRevision` returns, compared as an opaque string (task-25; spec FR-4 read).
- The merge takes the `revision-content:<root>:<id>` lock of the target and of every absorbed document, each once, in ascending order of document id, whichever document is the target (task-25). Text is written only with `writeCanonicalContentWithoutLog` and `{ lockHeld: true }`, so a merge appends no writing-log entry and leaves no "Auto-backup" revision besides the snapshots (task-25).
- Each absorbed document's merged mark holds the id of the target's snapshot (task-25), and that is the revision Undo merge reads to restore the target. See [below](#lineage-record-latest-operation-and-merged-mark).
- A merge that fails is compensated in reverse. Compensation clears each snapshot's `preserve` flag and then deletes it, because `deleteRevision` refuses a preserved revision; if that deletion cannot be done, the result is `snapshot-revisions-kept` with the snapshots left in place (task-26).

Undo merge (`split-undo-core.ts`, `undoLatestMerge`, reached through `undoLatestOperation` or the Undo route) does not use `setCanonicalRevision`. Before it changes any text it saves the current text of the target and of each absorbed document that is still live as its own non-canonical revision, named "Before undo merge <date>" with `preserve: true` and `mergeUndoSave: true` (read from `saveCurrentMergeText` in `split-undo-core.ts`; the revisions are asserted preserved and non-canonical in task-38). So an edit made to the target or to an absorbed document after the merge is in a preserved revision of the document it was made in (task-38, one test per case). It then overwrites the target's canonical content from its snapshot with `writeCanonicalContentWithoutLog`, and puts each absorbed document's text back from its snapshot only where it differs (task-38). The snapshots are not deleted by Undo (read from `undoLatestMerge`, which has no delete). An absorbed document that is in Trash or purged is skipped, never purged by Undo (task-38). A failed Undo is compensated in reverse: the revisions Undo made are deleted after clearing their `preserve` flag, except for a document whose text could not be put back, whose revision is kept (task-39).

Not measured: revision pruning during a merge or an Undo merge; several server instances (the locks are per process; the claim holds under one writer instance per tenant, a comment in `merge-core.ts` per task-25); an encrypted project through a merge or Undo.

---

## Lineage record, latest operation and merged mark

Moved from the `CLAUDE.md` glossary in its own words. Short definitions are in the [glossary](../glossary.md).

- **Lineage record** — Where a split-off document came from: an entry in `meta/lineage.json`, keyed by the new document's id, naming the source document, the Split snapshot's revision id and number, the operation (`split`) and the date (`split-records-core.ts`, `SplitLineageRecord`). A `meta/` file through the storage adapter, not a sidecar key and not in `project.json`: no client sidecar update can write or clear it, and Trash, restore, prune and purge left it byte-identical, so the entry of a purged document stays (`experiments/task-3.md`, `task-15.md`). Undo does not clear it. Nothing displays it yet; `resolveSplitLineageState` names one of five states and only Undo uses it. A merge writes no entry here (read: `merge-core.ts` names no lineage file); a merged document's origin is its Merged mark, a sidecar key, and the latest-operation record, and `resolveMergedMarkState` (`split-lineage-resolver.ts`, same four probes) names the mark's state for the tree label, the notice and Undo merge (`specs/features/merge-documents/experiments/task-21.md`, `task-36.md`, `task-38.md`). See `docs/features/revisions.md`.
- **Latest operation** — The one persisted record `meta/latest-operation.json` (`LatestOperationRecord`): kind `split` or `merge`, the affected document ids (for a merge, the target first, then the absorbed documents in append order), the snapshot revision ids and numbers, the new document's id (a split only; a merge record has none) and the date, with no time window. Written last in a split or a merge through the storage adapter, replaced by each later split or merge in the project, and cleared by Undo so Undo runs once; it survives a reload. Undo split reads it from disk, first saves the current text of each affected document as its own preserved revision, overwrites the original from the snapshot with the no-log write, moves carried notes back, sends the split-off document to Trash (never purges it) and removes its compile exclusion. Undo merge (`undoLatestMerge`, reached through the same `split/undo` route, which reads the record and picks the branch) first saves the current text of the target and of each live absorbed document as its own preserved revision, overwrites the target from its snapshot with the no-log write, puts each absorbed text back where it differs, moves the chosen notes back, clears every mark and the record; an absorbed document in Trash or purged is left alone, never purged. Offered in the palette and the editor menu while it holds a split ("Undo split") or a merge ("Undo merge") (`split/latest`, `split/undo` routes). See `docs/features/revisions.md`, `docs/features/writing-log.md` (a split, a merge and their Undo add no entry), `specs/features/split-at-cursor/experiments/task-29.md`, `specs/features/merge-documents/experiments/task-38.md`.
- **Merged mark** — The sidecar key `mergedMark` on an absorbed document: `{ targetDocumentId, targetSnapshotRevisionId, date }`, the date a full ISO 8601 instant, written by a merge through `mutateSidecar` and read through the one `isMergedDocument` predicate (`merge-mark-core.ts`, `split-eligibility.ts`). Not writable or clearable by a client sidecar update; kept through Trash, restore and prune; dropped by copy and duplicate; removed only by Undo merge and by the rollback of a failed merge or of a failed Undo (`experiments/task-22.md`, `task-26.md`, `task-39.md`, `task-47.md`). While it is present the document is left out of compile in every format (read-time, no override, nothing written to `compileDefaults`), no longer counts toward the project goal or the Goal filter, and its words are left out of the project word totals; for the daily goal, entries dated before the mark's date still count; export and search still include it (`experiments/task-28.md` to `task-31.md`, wording kept by the owner in `task-37.md`). The tree shows "Merged into" and the target's name, or a stated state when the target cannot be named, and an open merged document shows a notice line and stays editable (`task-36.md`). Distinct from Lineage record (a split) and Latest operation. A merged document cannot be split, merged into or absorbed again while marked. See `docs/features/word-count-goals.md`, `docs/features/compile-export-defaults.md`, `docs/features/writing-log.md`, `docs/user/handbook/write/merge-documents.md`.

---

## Pruning

Pruning removes old revisions to enforce a `maxRevisions` cap.

**When it runs.** Only from the `getwrite prune` CLI command, via `pruneExecutor.ts` (its `--max` value, default 50, is passed straight through; `project.json` is not read). The other non-test caller of `pruneRevisions`, `createRevision` in `revision-manager.ts`, has no importer outside tests, and the app's own `createRevision` (`revision-core.ts`) does not prune. No code reads `config.maxRevisions` or `config.autoPrune` to drive pruning. This describes the code as measured, not observed at runtime.

### Selection rules (`selectPruneCandidates`)

Given all revisions for a resource:

1. Compute the count compared with the cap: all revisions minus protected non-canonical revisions. A protected canonical revision still counts.
2. If that count is at most `maxRevisions`, return nothing.
3. Exclude canonical revisions (`isCanonical: true`) and protected revisions (`metadata.preserve` truthy) from the candidates
4. Sort remaining by ascending `versionNumber` (oldest first)
5. Return the oldest `count - maxRevisions` entries

Worked example: `maxRevisions` 3, 6 revisions, 2 of them protected, canonical unprotected. The count is 6 - 2 = 4, so there is 1 prune candidate: the oldest unprotected non-canonical revision.

### `pruneRevisions(projectRoot, resourceId, maxRevisions, options)`

- Calls `selectPruneCandidates` to identify deletion candidates
- Deletes each candidate's `revisions/<resourceId>/v-<N>/` directory
- If `options.autoPrune === false` and the required number of revisions cannot be removed (because canonical or protected revisions leave fewer eligible candidates than the count over the cap requires), the function aborts and returns `[]` without deleting anything
- Default `maxRevisions` in the project config is `50`

### CLI pruning

The `getwrite prune` command runs pruning across all resources in a project:

```sh
getwrite prune [projectRoot] [--max <number>]
```

See [docs/features/cli.md](./cli.md) for full CLI reference.

### `pruneExecutor.ts`

The `runCli` function in `pruneExecutor.ts` orchestrates CLI-driven pruning. It:

1. Reads all resource IDs from `resources/`
2. Calls `pruneRevisions` for each with the `--max` value (default 50)
3. Reports pruned counts to stdout

---

## API Routes

| Method | Path                                   | Description                                               |
| ------ | -------------------------------------- | --------------------------------------------------------- |
| GET    | `/api/resource/revision/[resource-id]` | Fetch revision metadata + content                         |
| POST   | `/api/resource/revision/[resource-id]` | Save a new revision                                       |
| PATCH  | `/api/resource/revision/[resource-id]` | Set canonical, update content, or set/clear `preserve`    |
| DELETE | `/api/resource/revision/[resource-id]` | Delete a revision by UUID (400 if canonical or protected) |

See [docs/api/openapi.yaml](../api/openapi.yaml) for full request/response schemas.

---

## Soft-Delete (Trash)

GetWrite implements **soft-delete** for resources and folders via `trash.ts`. When a resource is deleted, `softDeleteResource` moves its files to a `.trash/` directory inside the project root rather than permanently deleting them; `softDeleteFolder` does the same for a folder and its entire descendant subtree. A project-wide **Trash** tab in the app (`TrashView.tsx`) lists everything currently trashed and drives restore/purge.

### `.trash/` layout

`.trash/` is split into `resources/`, `meta/`, `revisions/`, and `folders/` subtrees. Each moved resource file is prefixed with the resource ID, and the sidecar keeps its canonical name:

```
<projectRoot>/.trash/
├── resources/
│   ├── <resourceId>-content.txt
│   └── <resourceId>-content.tiptap.json
├── revisions/
│   └── <resourceId>/v-<N>/...
├── folders/
│   └── <folder directory, unchanged from `folders/`>
└── meta/
    ├── resource-<resourceId>.meta.json
    ├── refs-<resourceId>.json
    └── folder-<folderId>.json
```

A resource's revision directory under `<projectRoot>/revisions/<resourceId>/` is moved into `.trash/revisions/<resourceId>/` alongside its content and sidecar. `softDeleteResource` also removes the resource from the inverted index, backlinks, and mention index immediately, rather than deferring that to purge.

`refs-<resourceId>.json` (validated by `TrashRefRecordSchema` in `schemas.ts`) records every inbound `resource-ref` sidecar field that `nullifyResourceRefs` cleared to `{ id: null, name }` when the resource was deleted, so restore can re-link them. `folder-<folderId>.json` (`TrashFolderManifestSchema`) records a deleted folder's own descriptor plus every descendant folder/resource id with its original `parentId`/`orderIndex`, so restore can rebuild the subtree.

### Recovery

`trash.ts` exports `restoreResource(projectRoot, resourceId)` and `restoreFolder(projectRoot, folderId)`, which move content/sidecar/revisions (and, for a folder, the whole recorded subtree) back out of `.trash/`. A resource whose original parent folder no longer exists is restored to the project root instead; a name collision with an existing sibling is resolved by appending `" (restored)"`, then `" (restored 2)"`, etc. Restoring a resource re-indexes it (inverted index, backlinks, mentions) and re-links any reference still in its cleared `{ id: null, name }` state; a reference repointed elsewhere since the delete is left alone. A resource trashed before this ref-record/manifest tracking existed is tolerated (no ref record, or a folder manifest with no descendants) rather than treated as an error.

`purgeResource`/`purgeFolder` permanently delete a trashed item via a fixed, ordered, idempotent five-step sweep (index/backlinks/mentions removal, authored entity-relationship edges, trashed revisions, trashed sidecar + ref record, then trashed content files last) — see `PurgeSweepError`/`PurgeStepName` for how a mid-sweep failure is reported; since every step is idempotent, a retried purge simply re-runs the sweep from the top.

Both restore and purge are reachable from the app's **Trash** tab, individually or as a batch (including an "Empty trash" action that purges everything). The native Android transport (`native-trash-backend.ts`) is an in-process implementation over the shared `trash-core.ts` (the same core the HTTP routes call), not a stub.

### Folder sidecars and attachments in Trash (Feature 102)

- **Folder sidecar.** `softDeleteFolder` moves `meta/folder-<folderId>.meta.json` to `.trash/meta/folder-<folderId>.meta.json` under the sidecar's file lock, and `restoreFolder` moves it back; a folder with no sidecar gets none created. The sidecar carries the folder's notes, field values and subtype, so they come back with the folder, nested subfolders included (tested). `purgeFolder`, and so purge and empty Trash, delete the sidecar (trashed or live) of the target and of every manifest descendant before the manifest is removed; an absent one is a no-op. Observed before the feature (FR-2 (b)): a `folder.json` key `FolderSchema` does not declare did not survive a Trash and restore round trip; the sidecar does not depend on `folder.json` keys. Whether such a key now survives was not re-measured for this page. A second low-level `purgeFolder` on a folder no longer in Trash may still throw "No trashed folder found" (Owner decision, 2026-11-07); purge through `purgeOneCore` returns `ok: false` for it.
- **Source.** A Source trashes and restores like a resource, and its whole `resources/<id>/` directory, attachments included, moves with it; restored attachment bytes are identical (tested on a real directory and an encrypted project). Purging a Source leaves no attachment file and no sidecar behind.
- **Attachment entries.** Removing or replacing an attachment moves the file to `.trash/attachments/<entryId>/<storedName>` and writes a record `.trash/meta/attachment-<entryId>.json` (the Source id and the list entry); the Trash id is the entry id. The Trash tab lists it as "Attachment of <Source name>" (a Source that is itself in Trash uses its trashed name; a purged one reads "Attachment of a deleted Source"). No revision is created. Restore appends the attachment to the end of the Source's list; a display-name clash gets the `" (restored)"` suffix. Restore is refused (HTTP 409, entry kept) when the Source is in Trash or purged, and when the Source already holds 500 attachments. A leftover record whose entry is already back in the Source's list, with its file present, is discarded and reported as restored; if the entry is listed but its file is missing, restore is refused (`AttachmentFileMissingError`, "its file is missing") and the record is kept. Purge and empty Trash handle the kind (`discardTrashAttachment`, `trash-core.ts`).
- **Unreadable records.** `listTrashedAttachments` no longer skips a record it cannot read (not JSON, not the record shape, or any non-locked read error): the listing's `unreadable` array carries it as `{ id, kind: "unreadable", label: "Unreadable Trash item", deletedAt }` (`TrashedUnreadableEntry`; a file name that is not a UUID is not listed). The Trash tab shows it; it can be selected and permanently deleted, and purge uses the entry id only, never a path from the record. Restore is refused with "This Trash item is unreadable and cannot be restored. Delete it permanently to remove it." The native `purge({ all: true })` includes attachment and unreadable entries.
- **Locked projects (Owner decisions, 2026-11-07).** The HTTP Trash `list` also maps 401 and 409 to the locked errors. `restoreOneCore`, `purgeOneCore` and `purgeBatchCore` rethrow the locked error (`ProjectLockedError`, HTTP 401; `MissingProjectKeyError`, 409) for any entry, attachment entries and Sources included, instead of returning `{ ok: false }`. Purging an attachment entry in a locked encrypted project is refused and the files and record are kept; before this decision it returned `ok: true` and deleted without the key (observed). The native Trash backend rejects the same way, and the HTTP Trash transport turns a 401 or 409 back into the same errors (`lib/api/locked-response.ts`, `lib/api/trash.ts`). The Trash tab recognises the rejection (`isLockedAccessError`) and opens the Start page's passphrase prompt (`UnlockModal`, in `TrashView.tsx`). After unlocking, a locked listing reloads the list; a locked restore or purge asks the writer to repeat it. If the writer declines the prompt on a locked listing, the tab shows "This project is locked, so Trash cannot be listed." with an **Unlock** button (not shown when unlocking is limited). On a paired device with unlocking limited, the tab shows the unlock-at-desktop message. Not measured: a real encrypted project through the HTTP routes end to end, the Trash tab in a running app, a restore or purge interrupted midway.
- Files: `trash.ts` (`moveAttachmentToTrash`, `readTrashAttachmentRecord`, `moveTrashedAttachmentFile`, `returnAttachmentFileToTrash`, `discardTrashAttachment`, `TrashedAttachmentEntry`), `source-attachments-core.ts` (`restoreTrashedAttachment`), `trash-core.ts`. See [sources.md](sources.md) and [folder-metadata.md](folder-metadata.md).

---

## Source Files

| File                                                         | Role                                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `frontend/src/lib/models/revision.ts`                        | Core revision filesystem utilities                                            |
| `frontend/src/lib/models/pruneExecutor.ts`                   | CLI-orchestrated pruning across all project resources                         |
| `frontend/src/lib/models/trash.ts`                           | Soft-delete, restore, and purge implementation (resources and folders)        |
| `frontend/src/lib/api/trash.ts`                              | Client transport for the Trash tab (`createTransport`, web/desktop only)      |
| `frontend/components/WorkArea/Views/TrashView/TrashView.tsx` | The project-wide Trash tab UI                                                 |
| `frontend/src/store/revisionsSlice.ts`                       | Redux state for revision UI                                                   |
| `frontend/src/store/revision-canonical-guards.ts`            | Client-side canonical invariant enforcement                                   |
| `frontend/src/store/revision-normalization.ts`               | Normalizes raw revision data into `RevisionEntry` shape                       |
| `frontend/src/store/revision-transport-service.ts`           | Transport layer for revision operations (HTTP web/desktop, in-process native) |
| `frontend/app/api/resource/revision/[resource-id]/route.ts`  | Next.js route handler                                                         |

## Implementation record (moved from CLAUDE.md)

Trash glossary entry, moved verbatim when CLAUDE.md was condensed.

**Trash** (Feature 26) — Per-project soft-delete area at `projects/<projectId>/.trash/`, with `resources/`, `meta/`, `revisions/`, and `folders/` subtrees, surfaced by a project-wide Trash tab (`TrashView.tsx`) alongside Edit/Data/Timeline/Entities/Graph. `softDeleteResource` moves a resource's content, sidecar, and revisions there, preserving ids, and removes it from the inverted index/backlinks/mention index immediately (not deferred to purge); before that, any other resource's sidecar field referencing it is nullified to `{ id: null, name }`, with the cleared fields recorded in a ref record (`.trash/meta/refs-<id>.json`) for restore to re-link later. `softDeleteFolder` cascades the same sequence over a folder's entire descendant subtree, recording it in a manifest (`.trash/meta/folder-<id>.json`) before moving anything, so restore can rebuild the tree. Descendant folder directories are moved deepest first: moving a parent first carried its children with it and the later move of a child's recorded path failed with ENOENT, so a nested folder delete failed partway (cause established by reversing the order; `specs/features/hidden-and-lost-work/experiments.md`, Part 2). A retry after a partial failure keeps the earlier manifest's entries and skips resources already moved. A folder with nested subfolders now trashes and restores as one unit (Feature 89). Restoring a resource or folder falls back to the project root when its original parent no longer exists, resolves a name collision with a `" (restored)"`/`" (restored 2)"`/... suffix, re-indexes the restored resource, and re-links any reference still in its cleared state — one changed since deletion, or an item trashed before this tracking existed at all (legacy tolerance), is left alone and reported rather than guessed at. Permanently purging a resource or folder runs a fixed, ordered, idempotent sweep (index/backlinks/mentions, authored entity-relationship edges, revisions, sidecar + ref record, then content files last) so a failure partway through can be safely retried from the top; the Trash tab supports batch restore/purge, including an "Empty trash" action. Model layer: `trash.ts`, plus a transport-agnostic core (`trash-core.ts`) shared by the HTTP routes and the native (Capacitor/Android) transport, which is now a real in-process implementation rather than a rejecting stub, verified on a physical device across all six paths (2026-09-22; see Feature 49's notes in `specs/product/getwrite.features.md`).
