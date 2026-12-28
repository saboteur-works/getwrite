# Features

Every feature, by area. The entries up to 2026-12-22 were converted from the numbered list `specs/product/getwrite.features.md`, which keeps their history.

## project-storage

### local-first-persistence

- Status: shipped
- Milestone: Foundation
- Areas: project-storage
- Summary: A writer's projects, resources, and metadata are always plain files/directories they own, never rows in a database they can't inspect.
- Depends on: none
- Owns: US-5, FR-1

### path-independent-identity

- Status: shipped
- Milestone: Foundation
- Areas: project-storage, resource-tree
- Summary: A plain-file writer can reorganize their project tree without breaking any metadata association tied to a resource.
- Depends on: local-first-persistence
- Owns: US-6, FR-3

### saves-that-lose-data

- Status: shipped
- Milestone: chore
- Areas: project-storage, metadata, app-settings
- Summary: A writer's saved work stays what they saved: saving Body Text Styles no longer erases the Heading Styles they saved before, a Status chosen after typing does not zero the resource's word count (or the Data view's By status figures), deleting a resource clears the built-in Point of View reference other resources held to it, and the Start Page's Package view lists and compiles every resource, including those that sit outside any folder.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/saves-that-lose-data.md)

### hidden-and-lost-work

- Status: shipped
- Milestone: Current
- Areas: project-storage, start-page, trash
- Summary: A writer's work stops disappearing without a word: one project with a damaged `project.json` no longer hides every other project on the start page and is itself shown as a card that says it cannot be opened, deleting a folder with folders inside it moves the whole tree to Trash, a field the writer deprecated stops showing in the sidebar, a resource's entity declaration is not left out of a later save, and a locked or keyless project is no longer shown as an empty folder tree.
- Depends on: none
- Owns: US-30
- Documents: [spec](../specs/features/hidden-and-lost-work.md)

### project-json-single-lock

- Status: shipped
- Milestone: Current
- Areas: project-storage
- Summary: A writer on deadline who changes several project settings in quick succession, or whose editor settings save at the moment another setting (for example a new metadata field) is saved, keeps every one of those changes and still has a project that opens, instead of finding a setting silently reverted.
- Depends on: none
- Owns: US-31, FR-76
- Documents: [spec](../specs/features/project-json-single-lock.md)

### stale-saves-and-index-races

- Status: shipped
- Milestone: Current
- Areas: project-storage, search
- Summary: A writer on deadline who edits a resource's metadata, project settings or entity details, or whose resource is saved, indexed or deleted at the same moment, does not find a tag, status, setting, mention or backlink silently reverted or missing; this holds across two devices under home-network sharing, where the newest write to a key wins and there is no conflict screen.
- Depends on: none
- Owns: US-32, FR-77
- Documents: [spec](../specs/features/stale-saves-and-index-races.md)

## project-types

### project-type-scaffolding

- Status: shipped
- Milestone: Foundation
- Areas: project-types, start-page
- Summary: A novelist gets a working, structured folder layout the moment they create a project, instead of starting from an empty tree.
- Depends on: local-first-persistence
- Owns: US-1, FR-2

### writer-project-types-and-paragraph-leading

- Status: shipped
- Milestone: Later
- Areas: project-types, editor
- Summary: A writer can save a project type they create or edit in the Project Type Manager and then choose it when creating a project, importing a Word document or using the command line, and a writer's body line height setting now actually sets the line spacing of every paragraph they have not spaced themselves.
- Depends on: none
- Owns: FR-70, FR-71
- Documents: [spec](../specs/features/writer-project-types-and-paragraph-leading.md)

## revisions

### canonical-autosave

- Status: shipped
- Milestone: Foundation
- Areas: revisions, editor
- Summary: A writer on deadline never loses work and never has to think about saving — edits land in one authoritative revision automatically, and the current revision can never be deleted out from under them.
- Depends on: local-first-persistence
- Owns: US-9, FR-4, FR-5, FR-6

### revision-diff-view

- Status: shipped
- Milestone: Foundation
- Areas: revisions
- Summary: A writer on deadline can see exactly what changed before deciding whether to keep an edit.
- Depends on: canonical-autosave
- Owns: US-10, FR-7

### protect-revision

- Status: shipped
- Milestone: Current
- Areas: revisions
- Summary: A writer on deadline can mark a revision they never want lost as protected, and can undo that, so automatic pruning never deletes it — instead of the documented but unreachable "preserve" behaviour that no UI sets today.
- Depends on: canonical-autosave
- Owns: FR-45
- Documents: [spec](../specs/features/protect-revision.md)

### repair-revisionless-text-resources

- Status: shipped
- Milestone: Current
- Areas: revisions, cli
- Summary: A writer whose project holds text resources that have content but no revision (the editor cannot autosave into them, so edits are lost on reload) can repair them with one command, and can preview what it would do first. Without it the only remedy is to copy the resource's text into a new resource by hand.
- Depends on: subtype-templates-duplicates
- Owns: FR-65

## metadata

### metadata-source-folders

- Status: shipped
- Milestone: Working product
- Areas: metadata
- Summary: A novelist can point a multi-reference field at any folder — by folder id, never by name — and a deleted-but-referenced resource never silently vanishes from where it's cited.
- Depends on: project-type-scaffolding
- Owns: US-3, FR-8

### typed-resource-metadata

- Status: shipped
- Milestone: Working product
- Areas: metadata
- Summary: A novelist can attach structured, queryable facts to any resource instead of relying on prose or ad hoc tags.
- Depends on: metadata-source-folders
- Owns: FR-9

### project-tags

- Status: shipped
- Milestone: Working product
- Areas: metadata
- Summary: A plain-file writer organizes resources with lightweight, project-scoped labels, independent of the metadata schema.
- Depends on: local-first-persistence
- Owns: FR-18

### custom-metadata-schema

- Status: shipped
- Milestone: Working product
- Areas: metadata
- Summary: A writer on deadline tracks attributes specific to their project beyond the built-in metadata fields, and can safely evolve that schema as the project grows.
- Depends on: typed-resource-metadata
- Owns: US-14, FR-20

### resource-subtype

- Status: shipped
- Milestone: Current
- Areas: metadata
- Summary: A writer on deadline labels each resource with a subtype they define themselves (for example "Scene" or "Profile") and limits a custom metadata field to particular subtypes, so a field that only makes sense for scenes stops cluttering the sidebar of every other resource.
- Depends on: project-type-scaffolding, path-independent-identity, typed-resource-metadata, custom-metadata-schema, entity-layer
- Owns: US-25, US-26, FR-57, FR-58, FR-59, FR-60, FR-61
- Documents: [spec](../specs/features/resource-subtype.md)

### explicit-document-status

- Status: shipped
- Milestone: Current
- Areas: metadata
- Summary: A writer sees no status on a document until they choose one, is offered only the statuses their project defines, and can edit that list in Project Settings, so the sidebar, the Organizer and every filter agree on what a document's status is.
- Depends on: none
- Owns: US-35, FR-80
- Documents: [spec](../specs/features/explicit-document-status.md)

### flexible-dates

- Status: shipped
- Milestone: Current
- Areas: metadata, search, work-area, writing-goals
- Summary: A writer whose material has partial or uncertain dates can enter what they know (a decade, a year, a month, a day or a time, approximate or not, before the common era or not), in the Timeline fields and in fields of their own. The Timeline, queries, smart folders and the goal filter then order them by one stated rule, and dates already stored keep working unchanged. From `specs/concepts/chronology.md` (its MVP).
- Depends on: typed-resource-metadata, smart-folders
- Owns: US-57, US-58, FR-268, FR-269, FR-270, FR-271, FR-272, FR-273, FR-274, FR-276, FR-277, FR-278, FR-279, FR-280, FR-281, FR-282
- Documents: [pitch](../specs/features/flexible-dates/flexible-dates.pitch.md), [requirements](../specs/features/flexible-dates/flexible-dates.requirements.md), [spec](../specs/features/flexible-dates/flexible-dates.spec.md), [tasks](../specs/features/flexible-dates/flexible-dates.tasks.md), [AMD-2](../specs/amendments/2-timeline-equal-dates-follow-tree-order-within-a-row.md)

## search

### full-text-search

- Status: shipped
- Milestone: Working product
- Areas: search
- Summary: A plain-file writer can find anything in a project too large to hold in memory, by text and by Status/folder/Tags together.
- Depends on: typed-resource-metadata
- Owns: US-7, FR-11

### backlinks-index

- Status: shipped
- Milestone: Working product
- Areas: search
- Summary: A plain-file writer can navigate a project by following actual references between resources rather than remembering where things are.
- Depends on: local-first-persistence
- Owns: FR-12

### search-across-revisions

- Status: planned
- Milestone: Current
- Areas: search, revisions
- Summary: A plain-file writer finds a match that exists in an older revision, not only the current canonical text, and lands on the right revision when they open its diff.
- Depends on: revision-diff-view, full-text-search
- Owns: FR-29

### durable-search-backend

- Status: planned
- Milestone: Current
- Areas: search
- Summary: A plain-file writer with a very large project keeps fast search even after the JSON inverted index would otherwise bottleneck.
- Depends on: full-text-search
- Owns: FR-31

### join-search-and-query-predicates

- Status: planned
- Milestone: Later
- Areas: search
- Summary: A plain-file writer filters by full-text content and by the query builder's fields in the same search, instead of using two disconnected surfaces.
- Depends on: smart-folders, full-text-search
- Owns: FR-34

### smart-folders

- Status: shipped
- Milestone: Working product
- Areas: search, resource-tree
- Summary: A plain-file writer can save a metadata query once and reuse it as a live, always-current folder in the tree.
- Depends on: typed-resource-metadata
- Owns: FR-10

### reference-hover-preview

- Status: shipped
- Milestone: Working product
- Areas: search
- Summary: A plain-file writer selecting a resource reference in a saved query sees enough to confirm it's the right one, without navigating away.
- Depends on: smart-folders
- Owns: FR-24

### query-correctness

- Status: shipped
- Milestone: chore
- Areas: search
- Summary: A writer who builds a metadata query in the query builder gets the results the chip says it asks for: "includes all of" returns only resources holding every chosen value, date conditions ("in the last", "is on") return the resources they describe and reopen as the condition the writer chose, the Tags value box offers tags, and the Status list is the same list in the sidebar, the query builder and the Organizer filter, instead of an empty or wrong one.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/query-correctness.md)

## work-area

### work-area-views

- Status: shipped
- Milestone: Working product
- Areas: work-area
- Summary: A writer sees the resource or folder they've selected rendered the way that's useful for the task at hand, not one fixed layout.
- Depends on: canonical-autosave, revision-diff-view, full-text-search
- Owns: FR-13

### telling-and-date-order

- Status: in progress
- Milestone: Current
- Areas: work-area, organizer
- Summary: A writer whose telling does not follow the calendar can compare the order of the documents with the order of their dates in the Timeline, as crossing lines or as an accessible table, and can order the Organizer grid by either. Documents with no date appear in a visible "No date" group instead of being left out. From `specs/concepts/chronology.md` (its v1).
- Depends on: flexible-dates, work-area-views, organizer-grid
- Owns: US-59, US-60, US-61, FR-283, FR-284, FR-285, FR-286, FR-287, FR-288, FR-289, FR-290, FR-291, FR-292, FR-293, FR-294, FR-295, FR-296
- Documents: [pitch](../specs/features/telling-and-date-order/telling-and-date-order.pitch.md), [requirements](../specs/features/telling-and-date-order/telling-and-date-order.requirements.md), [spec](../specs/features/telling-and-date-order/telling-and-date-order.spec.md), [tasks](../specs/features/telling-and-date-order/telling-and-date-order.tasks.md)

## compile-and-export

### compile-manuscript

- Status: shipped
- Milestone: Working product
- Areas: compile-and-export
- Summary: A novelist produces one ordered, deliverable manuscript file from a chosen subtree without manual assembly.
- Depends on: local-first-persistence
- Owns: US-2, FR-14

### compile-defaults-annotations-native-pdf

- Status: shipped
- Milestone: Current
- Areas: compile-and-export, annotations, android
- Summary: A writer can leave resources out of a project's compile and export once, in the dialogs where the action happens, and still override that for a single run; can attach a plain-text note to a passage of a text document and find it again by search; and, on the Android app, can compile a PDF that contains the selected resources and shows the real error when it fails.
- Depends on: canonical-autosave, revision-diff-view, full-text-search, compile-manuscript, tiptap-editor
- Owns: US-36, US-37, US-38, FR-81, FR-82, FR-83, FR-84, FR-85, FR-86, FR-87, FR-88, FR-89, FR-90, FR-91, FR-92
- Documents: [spec](../specs/features/compile-defaults-annotations-native-pdf.md)

## desktop-app

### electron-desktop-app

- Status: shipped
- Milestone: Working product
- Areas: desktop-app
- Summary: A writer runs GetWrite entirely offline, with no server and no account, against their own filesystem.
- Depends on: local-first-persistence
- Owns: FR-15

### signed-desktop-builds

- Status: in progress
- Milestone: Working product
- Areas: desktop-app
- Summary: A plain-file writer installs the desktop build on macOS or Windows without an OS security warning undermining trust in the app.
- Depends on: electron-desktop-app
- Owns: US-8, FR-27

### desktop-server-port

- Status: shipped
- Milestone: chore
- Areas: desktop-app, home-network-sharing
- Summary: The desktop app's bundled server stops using port 3000, a common default that other local software also uses, and uses a port chosen for GetWrite instead, so that a writer who shares projects on the home network (`home-network-sharing`) pairs devices against an address that is not a generic default.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/desktop-server-port.md)

### desktop-defects

- Status: shipped
- Milestone: chore
- Areas: desktop-app, import
- Summary: A writer on the desktop app can import a Word document without being told its project type is not recognised, in the development app and in a packaged build, can add a global noise word in the development desktop app without a crash mid-write being able to damage the desktop settings file, and the question of whether desktop compile produces no file is answered (as a product defect or as a fault in the verification script), instead of left open.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/desktop-defects.md)

### window-close-save

- Status: shipped
- Milestone: chore
- Areas: desktop-app, revisions
- Summary: A writer who closes the desktop window or quits straight after typing keeps their last words, and is told if they could not be saved.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/window-close-save.md)

## app-settings

### color-mode-preference

- Status: shipped
- Milestone: Working product
- Areas: app-settings
- Summary: A writer sets a color mode per project that persists rather than resetting to a global default.
- Depends on: local-first-persistence
- Owns: FR-16

## media

### media-resource-creation

- Status: shipped
- Milestone: Working product
- Areas: media
- Summary: A novelist adds an image or audio resource directly from the app instead of placing files on disk out of band.
- Depends on: typed-resource-metadata
- Owns: FR-17

### android-large-media-writes

- Status: shipped
- Milestone: Current
- Areas: media, android
- Summary: A writer on the Android app can add or replace an attachment on a Source, create an audio or image resource, and restore a large item from Trash without the app crashing, is told plainly when a file cannot be added, and sees only a size limit that a device run measured.
- Depends on: folder-metadata-sources-core, sources-module-seam
- Owns: US-46, FR-141, FR-142, FR-143, FR-144, FR-145
- Documents: [spec](../specs/features/android-large-media-writes.md)

### android-media-viewer-display

- Status: shipped
- Milestone: Current
- Areas: media, android
- Summary: A writer on the Android app can open an image resource and see it, open an audio resource and play it, and see images embedded in a document, insert one by drop and pick one from the image picker, and is told plainly when a file is too large to show on the device.
- Depends on: sources-module-seam, android-large-media-writes
- Owns: US-47, FR-146, FR-147, FR-148, FR-149, FR-150
- Documents: [spec](../specs/features/android-media-viewer-display.md)

## resource-templates

### resource-templates-cli

- Status: shipped
- Milestone: Working product
- Areas: resource-templates, cli
- Summary: A writer on deadline creates new resources with consistent structure without rebuilding it each time, via the CLI.
- Depends on: local-first-persistence
- Owns: US-13, FR-19

### subtype-templates-duplicates

- Status: shipped
- Milestone: Current
- Areas: resource-templates, metadata, cli
- Summary: A writer who creates a resource from a template gets a normal resource the project can open (it does not today), and a writer who creates a resource from a "Scene" template, or copies or duplicates a Scene, gets a Scene without re-labelling it, so the fields they scoped to scenes appear immediately. A writer can also save a template from a resource they have already written, through the shipped CLI, instead of hand-editing JSON. And a writer who copies or duplicates a text resource to rework it can edit the copy and keep the edits: today they cannot (measured 2026-10-08, edits typed into a duplicate were lost on reload with no error), because a copy has no revision for the editor to save into.
- Depends on: resource-templates-cli, resource-subtype
- Owns: FR-62, FR-63, FR-64
- Documents: [spec](../specs/features/subtype-templates-duplicates.md)

## resource-tree

### tree-dnd-context-menu

- Status: shipped
- Milestone: Foundation
- Areas: resource-tree
- Summary: A plain-file writer reorders and manages resources/folders directly in the tree, with order surviving to disk.
- Depends on: path-independent-identity
- Owns: FR-21

## editor

### tiptap-editor

- Status: shipped
- Milestone: Foundation
- Areas: editor
- Summary: A writer on deadline authors in a full WYSIWYG surface with tables, heading/body styling, and clean paste behavior.
- Depends on: canonical-autosave
- Owns: FR-22

### editor-context-menu

- Status: shipped
- Milestone: Current
- Areas: editor
- Summary: A writer right-clicking inside the editor's document text gets an app-aware menu offering clipboard and formatting actions, instead of falling through to the browser's native menu, which offers neither and is visually inconsistent with the rest of the app.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/editor-context-menu.md)

### font-picker-and-typography-inputs

- Status: shipped
- Milestone: Later
- Areas: editor, project-types
- Summary: A writer choosing a font for headings, body text or the editor toolbar sees the full list of fonts GetWrite can render at all times (not only the one already set), picks a bundled font that looks the same offline and on every device, can type any other font name with a plain hint about what shows if it is not installed, and gets the same, evenly sized typography inputs in the Project Type Manager as in Project Settings.
- Depends on: writer-project-types-and-paragraph-leading
- Owns: FR-72, FR-73, FR-74, FR-75
- Documents: [spec](../specs/features/font-picker-and-typography-inputs.md)

### editor-position-memory

- Status: shipped
- Milestone: Current
- Areas: editor
- Summary: A writer who leaves a text document and comes back to it in the same session finds the cursor (or selection) and the scroll position where they left them, instead of at the first character.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/editor-position-memory.md)

## start-page

### start-page-project-management

- Status: shipped
- Milestone: Foundation
- Areas: start-page
- Summary: A writer on deadline creates, opens, renames, deletes, and compiles a package from their whole project lifecycle without leaving the app.
- Depends on: project-type-scaffolding
- Owns: US-15, FR-23

## encryption

### end-to-end-encryption

- Status: shipped
- Milestone: Working product, continued
- Areas: encryption
- Summary: A writer on desktop keeps their project private at rest — if the device is lost or accessed by someone else, the files are unreadable without unlocking the workspace.
- Depends on: local-first-persistence
- Owns: US-16, FR-266
- Documents: [spec](../specs/features/end-to-end-encryption.md), [AMD-1](../specs/amendments/1-android-encryption-is-not-built.md)

### android-encryption

- Status: planned
- Milestone: Working product, continued
- Areas: encryption, android
- Summary: A writer on Android gets the same protection as on desktop: if the phone is lost or used by someone else, their project's files are unreadable without the passphrase. Android stores files unencrypted today.
- Depends on: end-to-end-encryption
- Owns: FR-267
- Documents: [AMD-1](../specs/amendments/1-android-encryption-is-not-built.md)

### locked-access-fail-closed

- Status: shipped
- Milestone: chore
- Areas: encryption
- Summary: A writer whose workspace keyring is locked or absent never has a sealed project's real content silently swapped for ciphertext — an app crash they can retry after unlocking, or plaintext written into their encrypted project destroying the ciphertext it replaced — because every read and write that would otherwise reach a sealed project's files while locked now fails with a typed, catchable signal instead.
- Depends on: end-to-end-encryption
- Owns: none
- Documents: [spec](../specs/features/locked-access-fail-closed.md)

### locked-write-interim-guard

- Status: dropped ([decision](../specs/product.decisions.md#the-interim-locked-write-guard-is-not-built))
- Milestone: chore
- Areas: encryption
- Summary: A writer editing a sidecar field, saving after an entity is renamed, or having their project reindexed does not have that write silently replace their sealed project's ciphertext with plaintext while the broader gate in `locked-access-fail-closed` is still being designed, reviewed, or staged — this ships a narrow, fast stop on the confirmed live bleed without waiting on a change that touches every route at once.
- Depends on: end-to-end-encryption
- Owns: none

### cli-encrypted-project-write-guard

- Status: shipped
- Milestone: chore
- Areas: encryption, cli
- Summary: A writer who runs `getwrite-cli reindex` (or any other CLI write command) against a project they have encrypted does not get a plaintext inverted index written over the sealed one, the way `doctor` already protects its own read path today.
- Depends on: end-to-end-encryption
- Owns: none

### native-locked-write-measurement

- Status: shipped
- Milestone: chore
- Areas: encryption, android
- Summary: Before any fix is designed for a native (Capacitor/Android) locked-write gap, this establishes whether one exists at all — no code fix should be sized against an unmeasured exposure.
- Depends on: end-to-end-encryption
- Owns: none

## organizer

### organizer-card-filtering

- Status: shipped
- Milestone: Current
- Areas: organizer
- Summary: A plain-file writer filters the Organizer's card view by the facets that matter to them, instead of only being able to hide/show bodies.
- Depends on: work-area-views
- Owns: US-23, FR-26
- Documents: [spec](../specs/features/organizer-card-filtering/organizer-card-filtering.spec.md)

### organizer-card-icons-and-open

- Status: shipped
- Milestone: Current
- Areas: organizer
- Summary: A plain-file writer recognizes a card's resource kind (Text, Audio, Image, or Folder) at a glance instead of reading its "<type> file" text line, and opens a resource faster by clicking its name rather than locating the separate "Open" button — staying in Organizer view after the click rather than being switched to Edit view.
- Depends on: work-area-views
- Owns: none
- Documents: [spec](../specs/features/organizer-card-icons-and-open/organizer-card-icons-and-open.spec.md)

### organizer-card-drag-reorder

- Status: shipped
- Milestone: Current
- Areas: organizer
- Summary: A plain-file writer reorders cards in the Organizer view's card grid directly by dragging, instead of having no way to change card order short of leaving the view.
- Depends on: organizer-card-icons-and-open
- Owns: none
- Documents: [spec](../specs/features/organizer-card-drag-reorder/organizer-card-drag-reorder.spec.md)

### organizer-grid

- Status: shipped
- Milestone: Current
- Areas: organizer
- Summary: A writer planning a manuscript or a body of research can lay the Organizer's cards out in rows and columns by a field (for example scenes by chapter against status), drag a card to another cell to set those fields, and save the arrangement by name for the project, on desktop, hosted web, a paired device and Android.
- Depends on: organizer-card-filtering, organizer-card-drag-reorder, work-area-views, smart-folders, resource-subtype, explicit-document-status, folder-metadata-sources-core, sources-module-seam, writer-project-types-and-paragraph-leading, claim-ledger, paired-device-limits
- Owns: US-50, FR-176, FR-177, FR-178, FR-179, FR-180, FR-181, FR-182, FR-183, FR-184, FR-185, FR-186, FR-187, FR-188, FR-189
- Documents: [spec](../specs/features/organizer-grid/organizer-grid.spec.md)

## trash

### trash-ui

- Status: shipped
- Milestone: Current
- Areas: trash
- Summary: A writer on deadline recovers an accidentally deleted resource from within the app, with no filesystem detour, and can trust that permanently emptying Trash actually removes everything it should.
- Depends on: local-first-persistence
- Owns: US-11, FR-28
- Documents: [spec](../specs/features/trash-ui.md)

### native-trash-transport

- Status: shipped
- Milestone: Current
- Areas: trash, android
- Summary: A writer using GetWrite's native Android app can browse, restore, and purge deleted items the same way a writer on hosted web or Electron desktop already can, instead of hitting a Trash tab that silently does nothing on their platform.
- Depends on: trash-ui
- Owns: none
- Documents: [spec](../specs/features/native-trash-transport.md)

## hosted-service

### hosted-multi-device-access

- Status: in progress
- Milestone: Current
- Areas: hosted-service
- Summary: A plain-file writer reaches the same project from more than one device instead of being bound to a single machine.
- Depends on: none
- Owns: US-12, FR-30

### multi-device-conflict-resolution

- Status: planned
- Milestone: Current
- Areas: hosted-service, project-storage
- Summary: A plain-file writer whose device was offline gets their edits merged predictably when it reconnects, instead of silently losing or duplicating work — without any notion of another person editing the project.
- Depends on: hosted-multi-device-access
- Owns: FR-32

## import

### scrivener-cli-importer

- Status: shipped
- Milestone: Later
- Areas: import, cli
- Summary: A novelist migrating from Scrivener imports their Scrivener 3, Mac-authored project's binder — Draft, user-created top-level folders beside Draft, and text documents within Research — document text, and per-document metadata into a fresh GetWrite project with one CLI command, instead of manually re-creating it.
- Depends on: project-type-scaffolding
- Owns: US-4, FR-42
- Documents: [spec](../specs/features/scrivener-cli-importer.md)

### scrivener-ui-import

- Status: shipped
- Milestone: Later
- Areas: import, desktop-app
- Summary: A novelist using the Electron desktop app who doesn't want to touch the CLI can import their Scrivener project directly from the app, with the same one-shot scope `scrivener-cli-importer`'s CLI command already provides.
- Depends on: scrivener-cli-importer
- Owns: FR-43
- Documents: [spec](../specs/features/scrivener-ui-import.md)

### scrivener-repeatable-import

- Status: planned
- Milestone: Later
- Areas: import
- Summary: A novelist who already imported a Scrivener project can re-run the import later to bring across changes made in Scrivener since, instead of being limited to a single one-time conversion that leaves the GetWrite project to diverge on its own from then on.
- Depends on: scrivener-cli-importer
- Owns: FR-44

### docx-importer

- Status: shipped
- Milestone: Later
- Areas: import, cli, desktop-app
- Summary: A novelist migrating from Word imports their existing DOCX project structure into GetWrite instead of manually re-creating it, from either a single `.docx` file or a folder of them, without touching the command line.
- Depends on: project-type-scaffolding, scrivener-cli-importer, scrivener-ui-import
- Owns: US-18, FR-33
- Documents: [spec](../specs/features/docx-importer.md)

### scrivener-web-import

- Status: planned
- Milestone: Later
- Areas: import, hosted-service
- Summary: A novelist using GetWrite's hosted web product imports their Scrivener project directly from the browser, with the same one-shot scope `scrivener-cli-importer`'s CLI command and `scrivener-ui-import`'s desktop UI already provide.
- Depends on: scrivener-cli-importer, scrivener-ui-import
- Owns: none

### scrivener-android-import

- Status: planned
- Milestone: Later
- Areas: import, android
- Summary: A novelist using GetWrite's native Android app imports their Scrivener project directly from the device, with the same one-shot scope `scrivener-cli-importer`'s CLI command and `scrivener-ui-import`'s desktop UI already provide.
- Depends on: scrivener-cli-importer, scrivener-ui-import
- Owns: none

### plain-text-import

- Status: shipped
- Milestone: Current
- Areas: import, cli
- Summary: A writer with plain-text (`.txt`) source material can bring it into GetWrite the same way they already can with Word documents and Scrivener projects, instead of hand-copying content in through the editor.
- Depends on: scrivener-cli-importer, docx-importer, daily-writing-log
- Owns: none
- Documents: [spec](../specs/features/plain-text-import.md)

## entities

### entity-layer

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist who declares a resource as a character, place, or object gets every prose mention of it across the whole project — by name or alias — attributed automatically, instead of losing the connection the moment they forget to bracket a manual link.
- Depends on: typed-resource-metadata, full-text-search, backlinks-index
- Owns: FR-35
- Documents: [spec](../specs/features/entity-layer.md)

### entity-highlighting

- Status: shipped
- Milestone: Current
- Areas: entities, editor
- Summary: A writer toggles a working mode that visually marks every declared entity's name and aliases inline as they read a scene, so the entities in a passage are apparent at a glance instead of requiring a trip to a sidebar panel or a search. The highlight is a view-layer decoration only; it never touches persisted content.
- Depends on: entity-layer
- Owns: FR-36
- Documents: [spec](../specs/features/entity-highlighting.md)

### entity-scoped-compile

- Status: shipped
- Milestone: Current
- Areas: entities, compile-and-export
- Summary: A novelist tracking a character or thread across a large project compiles every resource associated with that entity into one continuous document — the same consistency-check read-through `compile-manuscript`'s whole-project and subtree compile already offer, but scoped to an entity's thread instead of a manuscript position, so they can review that entity across the whole project without following mention links one at a time.
- Depends on: compile-manuscript, entity-layer
- Owns: FR-37
- Documents: [spec](../specs/features/entity-scoped-compile.md)

### entity-roster

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A writer with dozens of declared entities today can only see them one resource's sidebar at a time; a project-wide roster lets them see every declared entity as a set, spot one that was declared and never mentioned anywhere, and jump straight to its alias editor — the same at-a-glance review Organizer and Data already give for resources, but for entities.
- Depends on: entity-layer
- Owns: FR-38
- Documents: [spec](../specs/features/entity-roster.md)

### entity-cooccurrence

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist looking at one entity's own view sees which other declared entities usually appear alongside it — "who does this character share a scene with most" — without opening a graph canvas, authoring anything, or waiting on `entity-relationships`'s typed-relationship schema.
- Depends on: entity-layer
- Owns: none
- Documents: [spec](../specs/features/entity-cooccurrence.md)

### entity-relationships

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist records a relationship between two entities they already know — "ally of," "parent of," and so on — as a durable, structured fact instead of leaving it to be reconstructed from prose or a co-occurrence count that can't distinguish "these two characters are related" from "these two characters happened to share a scene."
- Depends on: entity-layer
- Owns: none
- Documents: [spec](../specs/features/entity-relationships.md)

### entity-relationship-graph

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist sees how their declared entities connect to one another — not just where each individually appears — surfacing a question neither the flat entity roster (`entity-roster`) nor a single entity's own thread (`entity-scoped-compile`) can answer.
- Depends on: entity-cooccurrence, entity-relationships
- Owns: US-17, FR-39
- Documents: [spec](../specs/features/entity-relationship-graph.md)

### entity-graph-edge-tooltips

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist looking at `entity-relationship-graph`'s graph can tell what a given edge actually represents — a co-occurrence count or an authored relationship type — without leaving the canvas for the accessible list, which today is the only place that spells an edge out in words.
- Depends on: entity-relationship-graph
- Owns: none
- Documents: [spec](../specs/features/entity-graph-edge-tooltips.md)

### entity-graph-node-dragging

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist looking at `entity-relationship-graph`'s graph can pull a node into a clearer spot — away from an overlapping neighbour, or toward the part of the canvas they're focused on — instead of being stuck with whatever position `computeGraphLayout` happened to compute on load.
- Depends on: entity-relationship-graph
- Owns: FR-40
- Documents: [spec](../specs/features/entity-graph-node-dragging.md)

### remove-entity

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist who declared a resource as an entity by mistake, or no longer wants it tracked as one, can fully un-declare it in one action — clearing `entityKind` and `aliases` together — instead of using the existing field-clearing path, which deliberately leaves `aliases` dormant with no UI left to remove them once `isEntity` goes false.
- Depends on: entity-layer, entity-relationships
- Owns: FR-41
- Documents: [spec](../specs/features/remove-entity.md)

### entity-graph-connections-persistence-focal-point

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist customizes which kinds of connection appear on the entity relationship graph (`entity-relationship-graph`) — turning on backlinks between declared entities' resources, proximity-weighted mentions, or shared-tag/ metadata edges alongside the authored-relationship and co-occurrence edges already shown by default — keeps a node where they dragged it (`entity-graph-node-dragging`) across reloads instead of losing the arrangement every time the view remounts, and can select one entity as a focal point to read its own neighborhood instead of scanning the whole graph at once.
- Depends on: entity-relationship-graph, entity-graph-node-dragging
- Owns: FR-51
- Documents: [spec](../specs/features/entity-graph-connections-persistence-focal-point.md)

### entity-graph-kind-encoding-visual-consistency

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist glancing at the entity relationship graph (`entity-relationship-graph`) can tell a character node from a place or faction node at a glance, by color and shape together rather than by reading labels one at a time, and customizes that per-kind mapping to match how they think about their own story's cast; separately, the graph's chrome — nodes, edges, canvas, settings panel, reset-view control, and tooltip overlay — stops looking visually bolted-on and reads as part of the same product as everything around it.
- Depends on: entity-graph-connections-persistence-focal-point
- Owns: FR-52, FR-53
- Documents: [spec](../specs/features/entity-graph-kind-encoding-visual-consistency.md)

### entity-mention-noise-flagging

- Status: shipped
- Milestone: Current
- Areas: entities
- Summary: A novelist naming a character or alias that happens to also be an ordinary English word (e.g. "Case," "Hope," "Tiny") gets a heads-up that detected prose mentions of it may include false positives — now on the entity's `name` as well as its `aliases`, checked against a much larger bundled word list rather than the ~20-word hardcoded list that preceded it — and can tune that check per-project, maintain one noise-word list across every project they write in, and dismiss an observation once acknowledged, all without any mention ever being hidden or filtered.
- Depends on: entity-layer
- Owns: US-24, FR-54, FR-55, FR-56
- Documents: [spec](../specs/features/entity-mention-noise-flagging.md)

### entity-mention-navigation

- Status: shipped
- Milestone: Current
- Areas: entities, editor
- Summary: A novelist reviewing an entity's own "mentioned in" list no longer has to re-scan a resource by eye to find the exact sentence a snippet came from — clicking the snippet itself jumps the editor straight to that occurrence, switching resources first if needed, and briefly marks the spot so it's unmistakable at a glance.
- Depends on: entity-layer
- Owns: none
- Documents: [spec](../specs/features/entity-mention-navigation.md)

## transport

### transport-response-validation

- Status: shipped
- Milestone: chore
- Areas: transport
- Summary: A writer whose UI receives a malformed response body from a GetWrite server — e.g. after a project restore, the failure that motivated this feature — sees the app degrade or report an error the way the module already handles a bad input, instead of an unvalidated `undefined` reaching the Redux store and crashing a downstream view.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/transport-response-validation.md)

### transport-response-validation-degrade-sites

- Status: shipped
- Milestone: chore
- Areas: transport
- Summary: A writer using a card excerpt, a tag list, an entity mention list, an entity co-occurrence/roster count, or a resource's fetched content that silently degrades to an empty or null fallback on a malformed response gets that degrade path validated and reported through `transport-response-validation`'s shared helper, instead of a bad response body being cast unchecked and only accidentally behaving like the fallback already in place.
- Depends on: transport-response-validation
- Owns: none
- Documents: [spec](../specs/features/transport-response-validation-degrade-sites.md)

### transport-validation-status-only-reject

- Status: shipped
- Milestone: chore
- Areas: transport
- Summary: A writer compiling or exporting a manuscript, or saving a revision's content, and receiving a malformed 200 response body gets that failure surfaced through `transport-response-validation`'s shared helper before it reaches the Redux store or a downloaded file, instead of a silent bad cast into content the writer might not notice is wrong until they open the exported file or see a stale timestamp.
- Depends on: transport-response-validation
- Owns: none
- Documents: [spec](../specs/features/transport-validation-status-only-reject.md)

### transport-validation-separate-error-body

- Status: shipped
- Milestone: chore
- Areas: transport, encryption
- Summary: A writer reading the workspace's encryption lock state and receiving a malformed response body — on either the error or the success path — gets that failure surfaced through `transport-response-validation`'s shared helper, instead of a silent bad cast into security-relevant state.
- Depends on: transport-response-validation
- Owns: none
- Documents: [spec](../specs/features/transport-validation-remaining-sites.md)

### transport-validation-dual-purpose-bodies

- Status: shipped
- Milestone: chore
- Areas: transport, app-settings
- Summary: A writer whose editor-heading/body settings save, or whose default-revision-name preference save, gets a response the UI cannot parse sees the same explicit failure surfacing `transport-response-validation` already gives every other validated write, instead of these three call sites' unusual shape — the same parsed body doubling as both the error message source and the success return value — being skipped over because no existing tier assigned it a home.
- Depends on: transport-response-validation
- Owns: none
- Documents: [spec](../specs/features/transport-validation-remaining-sites.md)

## writing-goals

### daily-writing-log

- Status: shipped
- Milestone: Current
- Areas: writing-goals
- Summary: A writer on deadline can see, per project per day, how many words they added, deleted and netted, and compare today's figures against a daily goal they set, so progress is measured in writing done rather than total length.
- Depends on: canonical-autosave, scrivener-cli-importer, docx-importer
- Owns: US-21, FR-48, FR-50
- Documents: [spec](../specs/features/daily-writing-log.md)

### project-status-rollup

- Status: shipped
- Milestone: Current
- Areas: writing-goals, metadata
- Summary: A writer on deadline can see, for a project, how many resources and how many words sit at each status, so they can tell how much of the project is at each stage of completion.
- Depends on: typed-resource-metadata, work-area-views
- Owns: US-19, FR-46
- Documents: [spec](../specs/features/project-status-rollup.md)

### word-count-goals

- Status: shipped
- Milestone: Current
- Areas: writing-goals
- Summary: A writer on deadline can set, change and clear a project word-count goal and an optional per-resource goal from inside the app, instead of editing `project.json` by hand, and track progress against them.
- Depends on: typed-resource-metadata, work-area-views
- Owns: US-20, FR-47
- Documents: [spec](../specs/features/word-count-goals.md)

### writing-goal-filter

- Status: shipped
- Milestone: Current
- Areas: writing-goals
- Summary: A writer on deadline can say which documents count toward the project's total word-count goal and daily goal, so notes, research and set-aside drafts do not inflate progress, and every goal figure says when it is filtered.
- Depends on: daily-writing-log, word-count-goals
- Owns: US-34, FR-79
- Documents: [spec](../specs/features/writing-goal-filter.md)

## prose-diagnostics

### prose-diagnostics

- Status: shipped
- Milestone: Current
- Areas: prose-diagnostics
- Summary: A writer on deadline can see cheap prose observations for each resource (dialogue ratio, average sentence length, top repeated words) and request located detail such as repeated phrases with positions, with no AI or network dependency.
- Depends on: full-text-search
- Owns: US-22, FR-49
- Documents: [spec](../specs/features/prose-diagnostics.md)

### prose-diagnostics-benchmark

- Status: shipped
- Milestone: chore
- Areas: prose-diagnostics
- Summary: Settle, before `prose-diagnostics`'s design is committed, the compute cost of each of the three scalar metrics its parent requirement names (dialogue ratio, average sentence length, top repeated words) at 1k, 10k and 100k words of realistic prose, so the "computed by the existing indexer at save time" design in `prose-diagnostics`'s own Vertical Slice is not sized against an unmeasured cost.
- Depends on: full-text-search
- Owns: none
- Documents: [spec](../specs/features/prose-diagnostics-benchmark.md)

## home-network-sharing

### home-network-sharing

- Status: shipped
- Milestone: Later
- Areas: home-network-sharing, desktop-app
- Summary: A writer who works on the GetWrite desktop app can turn on one setting, pair their own tablet or second computer with a short code shown in the desktop window, and open their projects in that device's browser over the home network, with no account and no hosted service. Nobody on the network who has not been paired can read or change anything.
- Depends on: none
- Owns: US-27, FR-66, FR-67, FR-68
- Documents: [spec](../specs/features/home-network-sharing.md)

### paired-device-management

- Status: shipped
- Milestone: Later
- Areas: home-network-sharing
- Summary: A writer can see which of their devices are paired, give each a name they recognise, and cut one off (for example a lost tablet), after which that device is refused until it pairs again.
- Depends on: home-network-sharing
- Owns: none
- Documents: [spec](../specs/features/paired-device-management.md)

### paired-device-limits

- Status: shipped
- Milestone: Later
- Areas: home-network-sharing
- Summary: A writer who shares their projects chooses, in the desktop app, which of five things a paired device may do (delete a project, unlock, lock, change encryption, permanently delete from the Trash), every one of them restricted until the writer switches it off; a paired device cannot be tricked into sending the workspace passphrase over the network while unlocking is restricted; and a writer on a paired device sees a limited control disabled with the reason, and is told when an action is refused, instead of nothing happening or a project appearing to be deleted.
- Depends on: home-network-sharing, paired-device-management
- Owns: none
- Documents: [spec](../specs/features/paired-device-limits.md)

### two-client-save-measurement

- Status: shipped
- Milestone: chore
- Areas: home-network-sharing
- Summary: Before the product says anything to a writer about what happens when two of their own devices save the same resource, this establishes what the save path actually does, by running two clients against one resource. The statement the requirement wants (`last-save-wins-statement`) can only be true if this measurement shows it.
- Depends on: none
- Owns: none
- Documents: [spec](../specs/features/two-client-save-measurement.md)

### last-save-wins-statement

- Status: planned
- Milestone: Later
- Areas: home-network-sharing
- Summary: A writer who has the same resource open on two of their own devices is told plainly, in the product, what happens when both save, and that statement is true because `two-client-save-measurement`'s two-client measurement demonstrated it.
- Depends on: home-network-sharing, two-client-save-measurement
- Owns: none

## user-handbook

### user-handbook

- Status: shipped
- Milestone: Later
- Areas: user-handbook
- Summary: A writer (and a maintainer of a repository that publishes GetWrite's online documentation) gets one navigable handbook at `docs/user/handbook/`, with a contents page, a stable file per topic and a "verified against version or commit" line on every page, built from the user pages GetWrite already has, so there is a single written source of user documentation and a place for every later slice to add to.
- Depends on: none
- Owns: US-28, US-29, FR-69
- Documents: [spec](../specs/features/user-handbook.md)

### user-handbook-feature-coverage

- Status: in progress
- Milestone: Later
- Areas: user-handbook
- Summary: A writer learns the released features that GetWrite's current user pages do not cover, home-network sharing included, and meets each feature's warnings, limits and gotchas (work that can be lost or overwritten, actions that cannot be undone, settings that need a restart or reload) in the handbook before meeting them by surprise in the app.
- Depends on: user-handbook
- Owns: none

### user-handbook-runtimes-cli

- Status: planned
- Milestone: Later
- Areas: user-handbook
- Summary: A writer who uses GetWrite somewhere other than the desktop app, or who runs a command-line import or repair, can find in the handbook what differs and which commands exist, and a page that is desktop-only says so.
- Depends on: user-handbook
- Owns: none

### user-handbook-upcoming

- Status: dropped ([decision](../specs/product.decisions.md#the-handbook-has-no-separate-section-for-unreleased-sharing))
- Milestone: Later
- Areas: user-handbook
- Summary: A writer who reads the handbook can see that home-network sharing exists in the code but is not yet in a release, and what it does, without it being mistaken for something they can use today; and a consuming repository can leave it out.
- Depends on: user-handbook
- Owns: none

### user-handbook-upkeep

- Status: planned
- Milestone: Later
- Areas: user-handbook
- Summary: The handbook stays accurate: a later feature that changes what a writer sees cannot be finished without updating the handbook in the same pull request, and a broken link in the handbook fails a check instead of reaching a reader.
- Depends on: user-handbook
- Owns: none

## spell-checker

### spell-checker-engine-spike

- Status: dropped ([decision](../specs/product.decisions.md#the-spell-checker-engine-spike-is-folded-into-the-spell-checker))
- Milestone: chore
- Areas: spell-checker
- Summary: Before GetWrite ships its own spell checker, this establishes which engine (`nspell` with `dictionary-en`, or `harper.js`) meets the owner's "minimal" bar on the three platforms, and whether Android's WebView honours `spellcheck="false"`, so `spell-checker` is built on a measured choice and not a guess. It delivers no writer-facing change.
- Depends on: none
- Owns: none

### spell-checker

- Status: shipped
- Milestone: Current
- Areas: spell-checker, editor
- Summary: A writer on deadline sees a real misspelling underlined the same way on the web, on desktop and on Android, can replace it from suggestions, can Ignore a flagged word or Add it to the project's own word list so a name or term used on purpose is not flagged again, and can turn the checker off and on for the whole app, with the change applied at once to every open project. Entity names and aliases are never flagged. This is the smallest slice a writer can use on its own.
- Depends on: none
- Owns: US-33, FR-78
- Documents: [spec](../specs/features/spell-checker.md)

### user-word-list

- Status: shipped
- Milestone: Current
- Areas: spell-checker, app-settings
- Summary: A writer who adds a word to their own dictionary (not to one project) has it treated as correct in every project they open on that device, so a term they use everywhere is not flagged project by project.
- Depends on: spell-checker
- Owns: none
- Documents: [spec](../specs/features/user-word-list.md)

## sources

### folder-metadata-sources-core

- Status: shipped
- Milestone: Current
- Areas: sources, metadata
- Summary: A writer who organises research or a long work into folders can give a folder its own notes, its own fields and a kind, and find and filter folders by them; and a writer gathering evidence for nonfiction, true crime or folklore can keep a source (an interview, an archive item, a newspaper piece) as its own kind of item that holds a write-up and its images and audio, and recover an attachment removed by mistake.
- Depends on: compile-defaults-annotations-native-pdf, resource-subtype, subtype-templates-duplicates, trash-ui
- Owns: US-39, US-40, FR-93, FR-94, FR-95, FR-96, FR-97, FR-98, FR-99, FR-100, FR-101, FR-102, FR-103, FR-104, FR-105, FR-106, FR-107, FR-108, FR-109, FR-110, FR-111
- Documents: [spec](../specs/features/folder-metadata-sources-core.md)

### sources-module-seam

- Status: shipped
- Milestone: Current
- Areas: sources, modules, annotations
- Summary: A writer gathering evidence for nonfiction, true crime or folklore can open a Sources view that lists every Source with its attachments, see an image and play audio, mark excerpts with a page or timestamp, tie a passage of their own text to a Source or one of its excerpts, and choose Source in a query's Type filter; and a maintainer can add a first-party module to the app through one internal registry that the Sources module is the first user of.
- Depends on: compile-defaults-annotations-native-pdf, folder-metadata-sources-core
- Owns: US-41, US-42, US-43, US-44, US-45, FR-112, FR-113, FR-114, FR-115, FR-116, FR-117, FR-118, FR-119, FR-120, FR-121, FR-122, FR-123, FR-124, FR-125, FR-126, FR-127, FR-128, FR-129, FR-130, FR-131, FR-132, FR-133, FR-134, FR-135, FR-136, FR-137, FR-138, FR-139, FR-140
- Documents: [spec](../specs/features/sources-module-seam.md)

## inbox

### inbox-quick-capture

- Status: shipped
- Milestone: Current
- Areas: inbox
- Summary: A writer on desktop, hosted web or a paired device can press a shortcut (or use the command palette), type a thought, press Enter and be back where they were, with the text saved as a text resource in the Inbox of a project they chose (without opening that project), and can later file it out of the Inbox with the existing tree move or a "File to..." action.
- Depends on: compile-defaults-annotations-native-pdf, writing-goal-filter, paired-device-limits, folder-metadata-sources-core
- Owns: US-48, FR-151, FR-152, FR-153, FR-156, FR-157, FR-158, FR-159, FR-160, FR-161, FR-162
- Documents: [spec](../specs/features/inbox-quick-capture.md)

### android-share-capture

- Status: shipped
- Milestone: Current
- Areas: inbox, android
- Summary: A writer on the Android app can tap a capture button, or share text, a link or an image to GetWrite from another app, and have each item saved as its own resource in the Inbox of a project they choose, with an over-cap image refused individually and plainly and the other items kept.
- Depends on: inbox-quick-capture, android-large-media-writes, android-media-viewer-display
- Owns: FR-154, FR-155
- Documents: [spec](../specs/features/android-share-capture.md)

## claims

### claim-ledger

- Status: shipped
- Milestone: Current
- Areas: claims, annotations
- Summary: A writer gathering evidence for nonfiction, true crime or folklore can mark a statement in a text resource as a claim, tie it to a Source, set its verification status, and open a project-wide Claims tab to see which statements are backed by evidence and which are not, on desktop, hosted web, a paired device and Android.
- Depends on: compile-defaults-annotations-native-pdf, folder-metadata-sources-core, sources-module-seam, writer-project-types-and-paragraph-leading, paired-device-limits
- Owns: US-49, FR-163, FR-164, FR-165, FR-166, FR-167, FR-168, FR-169, FR-170, FR-171, FR-172, FR-173, FR-174, FR-175
- Documents: [spec](../specs/features/claim-ledger.md)

## narratives

### folklore-variants

- Status: shipped
- Milestone: Current
- Areas: narratives
- Summary: A writer researching a legend, a folktale or an event with several accounts can keep each telling as a variant inside a narrative folder with its teller, date and place, tag each variant with motifs and tale types from lists the writer keeps, and read two or more variants side by side in one Work Area tab, on desktop, hosted web, a paired device and Android (a wide screen; the phone layout is `folklore-phone-comparison`).
- Depends on: folder-metadata-sources-core, sources-module-seam, claim-ledger, android-large-media-writes, paired-device-limits
- Owns: US-51, US-52, FR-190, FR-191, FR-192, FR-193, FR-194, FR-195, FR-196, FR-197, FR-198, FR-199, FR-200, FR-201, FR-209
- Documents: [pitch](../specs/features/folklore-variants/folklore-variants.pitch.md), [spec](../specs/features/folklore-variants.md)

### folklore-find

- Status: planned
- Milestone: Later
- Areas: narratives, search, organizer
- Summary: A writer with several narratives can find every variant with a given motif or tale type across them, lay variants out in the Organizer grid by motif or tale type, and find a variant by the code or name of a tag through search, on desktop, hosted web, a paired device and Android.
- Depends on: folklore-variants, smart-folders, organizer-grid, sources-module-seam
- Owns: FR-202, FR-203, FR-204

### folklore-project-type

- Status: planned
- Milestone: Later
- Areas: narratives, project-types
- Summary: A writer starting a folklore project can choose a built-in "Folklore collection" project type that creates a project with the folklore module on, the Narrative and Variant subtypes, the teller, date and place fields, empty motif and tale-type lists and a grid arrangement grouped by motif, so a first narrative costs no setup by hand, and a writer-made project type can declare the same.
- Depends on: folklore-variants, claim-ledger, organizer-grid, writer-project-types-and-paragraph-leading
- Owns: FR-205

### folklore-phone-comparison

- Status: planned
- Milestone: Later
- Areas: narratives
- Summary: A writer on a phone can read a comparison with the variants stacked, each under its own header and none hidden, on Android and on a phone-width browser.
- Depends on: folklore-variants
- Owns: FR-206

### folklore-list-csv-import

- Status: planned
- Milestone: Later
- Areas: narratives
- Summary: A writer who holds a licence to a published motif or tale-type index can import it into the project's list from a CSV file with a code column and a name column, after a preview, so the writer does not retype it.
- Depends on: folklore-variants
- Owns: FR-207

### folklore-motif-marks

- Status: planned
- Milestone: Later
- Areas: narratives, annotations
- Summary: A writer can mark the passage of a variant where a motif appears, so the writer finds the place in the text and not only the variant.
- Depends on: folklore-variants, compile-defaults-annotations-native-pdf, claim-ledger
- Owns: FR-208

## citations

### citations-at-compile

- Status: shipped
- Milestone: Current
- Areas: citations, compile-and-export
- Summary: A nonfiction, true-crime or local-history writer who cites books, articles, web pages and interviews can enter a Source's bibliographic details in fixed fields, turn on citations when compiling, pick a bundled citation style, be told before the run which citations cannot be rendered in full, and get the manuscript as PDF or DOCX with each citation as a footnote or in-text reference and a bibliography of the cited Sources at the end, on desktop and hosted web.
- Depends on: sources-module-seam, compile-defaults-annotations-native-pdf, folder-metadata-sources-core, claim-ledger
- Owns: US-53, US-54, FR-210, FR-211, FR-212, FR-213, FR-214, FR-215, FR-216, FR-217, FR-218, FR-219, FR-220, FR-225, FR-226, FR-227, FR-228, FR-229, FR-230, FR-231
- Documents: [pitch](../specs/features/citations-at-compile/citations-at-compile.pitch.md), [spec](../specs/features/citations-at-compile.md)

### citations-style-set

- Status: planned
- Milestone: Current
- Areas: citations
- Summary: A student, academic or nonfiction writer who must hand in Chicago notes, Chicago author-date, APA or MLA can choose any of the four styles for a compile run and keep one as the project's preferred style, so compile starts from it and the writer does not re-pick it on every draft; a true-crime, local-history or folklore writer who cites an archive item or a recording can enter and render those Sources too.
- Depends on: citations-at-compile
- Owns: FR-221, FR-223

### citations-markdown-android

- Status: planned
- Milestone: Current
- Areas: citations, android
- Summary: A writer who compiles to Markdown or plain text, or who compiles on an Android device, gets the same citations and bibliography as in PDF and DOCX, so every existing compile path carries them and not just the two main ones.
- Depends on: citations-at-compile
- Owns: FR-224

### citations-bibliography-scope

- Status: planned
- Milestone: Current
- Areas: citations
- Summary: A writer who wants the bibliography to list every Source in the project, cited or not, can choose that in the compile dialog, and the default stays the cited Sources only.
- Depends on: citations-at-compile
- Owns: FR-222

## split-and-merge

### split-at-cursor

- Status: shipped
- Milestone: Current
- Areas: split-and-merge, revisions
- Summary: A novelist or long-form writer whose chapter has grown can split an open text document at the cursor into two documents, choose what carries over, and undo the split later without losing text, on desktop and hosted web.
- Depends on: none
- Owns: US-55, FR-232, FR-233, FR-234, FR-235, FR-236, FR-241, FR-242, FR-243, FR-244, FR-245, FR-246, FR-247, FR-248, FR-249, FR-250, FR-251, FR-252, FR-253, FR-254, FR-255, FR-261, FR-262, FR-263
- Documents: [pitch](../specs/features/split-at-cursor/split-at-cursor.pitch.md), [spec](../specs/features/split-at-cursor.md)

### merge-documents

- Status: shipped
- Milestone: Current
- Areas: split-and-merge, compile-and-export, writing-goals
- Summary: A writer who has drafted several captures or fragments that turned out to be one piece can select them, merge them into the first selected document, choose what carries over, and undo the merge, with the absorbed documents kept in the tree and marked until the writer removes them, on desktop and hosted web.
- Depends on: split-at-cursor
- Owns: US-56, FR-237, FR-238, FR-239, FR-240
- Documents: [pitch](../specs/features/split-at-cursor/split-at-cursor.pitch.md), [spec](../specs/features/merge-documents.md)

### split-merge-lineage-view

- Status: planned
- Milestone: Current
- Areas: split-and-merge, revisions
- Summary: A writer can see in a document's history where it came from or where it went (split from X at revision N, merged into Y) and open the named document, in every state the record can be in.
- Depends on: merge-documents
- Owns: FR-256

### split-at-headings

- Status: planned
- Milestone: Current
- Areas: split-and-merge
- Summary: A writer with an imported file as one long document can split it at every heading of a chosen level in one step, with one carry-over dialog for the whole step.
- Depends on: split-at-cursor
- Owns: FR-257

### split-merge-paired-device

- Status: planned
- Milestone: Current
- Areas: split-and-merge, home-network-sharing
- Summary: A writer on a paired device gets Split, Merge and their Undo, under the existing paired-device limits.
- Depends on: merge-documents
- Owns: FR-258

### split-merge-entities

- Status: planned
- Milestone: Current
- Areas: split-and-merge, entities
- Summary: A writer can split or merge a document that is an entity, with the entity declaration kept where the writer expects it.
- Depends on: merge-documents
- Owns: FR-264

### unmerge

- Status: planned
- Milestone: Later
- Areas: split-and-merge
- Summary: A writer who merged documents some time ago can unmerge them, using the recorded lineage, and get the merged-away documents back as separate documents.
- Depends on: merge-documents
- Owns: FR-259

### split-at-selection

- Status: planned
- Milestone: Later
- Areas: split-and-merge
- Summary: A writer can select a range in an open text document and make it its own document, with the text before and after it staying in place.
- Depends on: split-at-cursor
- Owns: FR-260

### split-merge-android

- Status: planned
- Milestone: Current
- Areas: split-and-merge, android
- Summary: A writer on an Android device gets Split, Merge and their Undo on the device, offline.
- Depends on: merge-documents
- Owns: none

### split-merge-sources

- Status: planned
- Milestone: Later
- Areas: split-and-merge, sources
- Summary: A nonfiction or research writer can split a Source's body or merge Sources, with the Source's attachments and excerpts following stated rules.
- Depends on: merge-documents
- Owns: FR-265
