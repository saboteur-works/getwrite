# Metadata (developer reference)

This is the complete on-disk metadata field reference for every scope (project, resource, folder, revision), including system-managed and schema-defined fields. For the writer-facing guide to editing metadata in the app, see [docs/user/handbook/story/metadata.md](../../user/handbook/story/metadata.md).

> Symbol Legend
>
> - 💡: Metadata with this symbol is prescribed and automatically added to its scope.
> - ❗️: Metadata with this symbol is expected to be in its scope, and should not be deleted by the user.
> - 🤖: Metadata with this symbol is managed by the system and should not be directly edited by the user. Direct changes may break files or projects.
> - ✏️: Metadata with this symbol is safe to edit directly in a text editor or via the filesystem.
>
> Fields with none of the above symbols should be modified through the UI. Direct edits may be overwritten or cause inconsistency.

## System vs User Metadata

GetWrite consumes either System Metadata or User Metadata.

**System Metadata** is created automatically and managed primarily by GetWrite. Examples include file locations, creation dates, and slugs.

**User Metadata** is usually created as a result of user input. Examples include notes, file status (such as Draft, In Review, Published), and POV.

`Resources` contain top-level system metadata fields (e.g. `id`, `name`, `createdAt`, `orderIndex`) alongside a `userMetadata` field that holds user-defined key/value pairs. These are intentionally distinct to avoid confusion between system-managed and user-managed data.

## Scopes

### Project Metadata

Project-level metadata is split across two fields in `project.json`: `metadata` for runtime preferences and `config` for behavioral settings.

#### `metadata`

A free-form key/value map on the project record. Currently used to persist project-scoped user preferences.

##### `metadata.userPreferences`

💡❗️✏️ **colorMode** ["light" | "dark"]: The preferred color mode for this project. Overrides the global app-level color mode preference when set, so users don't have to reset it each time they open the project.

#### `config`

Behavioral configuration for the project, persisted in `project.json`.

💡✏️ **maxRevisions** \[Number]: Maximum number of revisions to retain per resource. Defaults to 50 when omitted.

💡✏️ **statuses** \[String[]]: Custom status values available to resources in this project (e.g. `["Draft", "In Review", "Complete"]`).

💡✏️ **autoPrune** \[Boolean]: When `true`, the oldest non-canonical revisions are pruned automatically when the `maxRevisions` limit is exceeded. When `false`, the UI prompts the user interactively (or aborts in headless contexts).

✏️ **subtypes** \[String[]]: Optional ordered list of resource-subtype labels (Feature 72). Absent when the project never set a list; entries are trimmed, non-blank, and unique under a trim-then-lowercase comparison. Manage it from the Metadata tab of Project Settings. See [resource-subtype.md](../resource-subtype.md).

💡 **tags** \[Tag[]]: Project-scoped tags. Each tag has an `id` (UUID), `name` (String), and optional `color` (String). Tag IDs must stay consistent with `tagAssignments` — use the UI to manage these.

💡 **tagAssignments** \[Record\<UUID, UUID[]\>]: Map of resource UUIDs to arrays of tag UUIDs. UUIDs must match valid resources and entries in `tags` — use the UI to manage these.

---

### Resource Metadata

Resource-level metadata is persisted in a sidecar file at `meta/resource-<uuid>.meta.json`. It consists of a set of system fields plus a `userMetadata` map for user-defined data. All resource types share a common base, with additional type-specific fields.

#### Base fields (all resource types)

The following fields are written to the sidecar file by the primary persistence path.

🤖 **id** \[UUID]: The unique identifier for the `Resource`

✏️ **name** \[String]: The display name of the resource

🤖 **type** \["text" | "image" | "audio"]: The resource type

🤖 **orderIndex** \[Number]: The order the resource appears in tree views. Note: when persisting, this value is sourced from `userMetadata.orderIndex`.

🤖 **folderId** \[UUID | null]: The UUID of the containing folder, or `null` if top-level

**slug** \[String]: The resource's URL/file slug. For folder resources, this is used as the directory name on disk — changing it directly without renaming the directory will cause inconsistency. Use the UI.

🤖 **createdAt** \[ISO Date]: Creation timestamp

The following fields are defined in the schema and may be present in the sidecar (e.g. after a sidecar update via the UI), but are not written by the primary resource creation path.

✏️ **resourceSubtype** \[String]: Optional single subtype label for the resource (Feature 72); defined on the base schema, so text, image, and audio resources can all carry it. Absent when unset. It is not an entry of `type`, and it is stored as typed (matching against the project's list and against a field's `appliesTo` is by trimmed, lowercased label). Set from the sidebar's Subtype control. See [resource-subtype.md](../resource-subtype.md).

🤖 **sizeBytes** \[Number]: File size in bytes, derived from the filesystem.

🤖 **updatedAt** \[ISO Date]: Last-modified timestamp

#### `userMetadata`

✏️ **userMetadata** \[Record\<String, MetadataValue\>]: A free-form key/value map for user-defined metadata. Values may be strings, numbers, booleans, null, homogeneous primitive arrays, or nested objects. This field is populated from templates and can be extended freely by the user.

##### Well-known `userMetadata` keys

The following keys are set by the MetadataSidebar UI and have defined meaning within the app. They are safe to edit directly.

Apart from `status`, the built-in fields are optional and gated by the per-project `config.features` toggles (`synopsis`, `notes`, `pov`, and the timeline date fields via `timeline`). A toggle that is absent or `false` hides the field in the sidebar but never touches stored values, so the keys below may be present on disk even when their field is currently disabled. See [Project Configuration](../../user/handbook/protect-and-finish/project-configuration.md).

✏️ **notes** \[String]: Free-text notes for the resource.

✏️ **status** (string): Publication status of the resource. A document has none until one is chosen. The values offered are defined by `config.statuses` in `project.json`, edited in Project Settings, Metadata tab.

✏️ **characters** \[String[]]: Character names associated with the resource.

✏️ **locations** \[String[]]: Location names associated with the resource.

✏️ **items** \[String[]]: Item or prop names associated with the resource.

✏️ **pov** \[String]: Point-of-view character name for the resource.

✏️ **storyDate** (date): Labelled "Event Date". When the thing happens; the Timeline places the resource by it. See [Date values](#date-values).

✏️ **storyDuration** \[Number]: Labelled "Duration (minutes)" in the schema.

✏️ **storyEndDate** (date): Labelled "Event End Date". Absent, `null` or empty means the end is worked out from `storyDuration` and not stored.

A `timeframe` or `storyTime` key left in a sidecar is not read or removed by GetWrite; the Timeline does not use either.

**orderIndex** \[Number]: The resource's position in tree views. Sourced from this key by the persistence layer when writing the top-level `orderIndex` sidecar field. Use the UI to reorder.

##### Date values

A **date field** is `storyDate`, `storyEndDate` or a custom field of type `date`. Its value is a string. It is a date only if `parseFlexibleDate` (`frontend/src/lib/models/flexible-date.ts`) accepts it; nothing else on disk marks the difference. An accepted date has a **precision** (decade, year, month, day, or day with a time), may be approximate, and is BCE or CE. There is no time zone.

The stored form of an understood date is the following, prefixed `c. ` when approximate. A CE year or decade under 1000 carries `CE` in every form except the ISO ones.

| Precision | CE                                 | BCE                           |
| --------- | ---------------------------------- | ----------------------------- |
| Decade    | `1880s`, `1800s decade`, `850s CE` | `480s BCE`, `400s decade BCE` |
| Year      | `1847`, `850 CE`                   | `200 BCE`                     |
| Month     | `March 1847`, `March 850 CE`       | `March 44 BCE`                |
| Day       | `1847-03-04`, `0850-03-04`         | `15 March 44 BCE`             |
| Time      | `1847-03-04T21:30`                 | `15 March 44 BCE 21:30`       |

Days and times stored as `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm` before this format are read at that precision and are not rewritten. The form a Scrivener import stores, `YYYY-MM-DD HH:MM:SS ±HHMM` with optional fractional seconds, is read the same way as a day with a time: the date and time as written, with the seconds and the time zone ignored. The display form writes days in words (`12 March 1847`, `12 March 1847, 21:30`).

**Kept text** is any other stored value, including a non-string. It is shown as stored, is not placed on the Timeline, and is neither true nor false in a date comparison. Loading, viewing or leaving a date box unchanged does not rewrite it.

The reader is applied to text committed in a date box (resource and folder sidebars), to template values placed in a date field, and to replacement values when a field's type is changed to `date`: understood text is stored in the form above, other text exactly as given. A value written by hand or by an import is stored as given.

An Event End Date worked out from a Duration (`flexible-date-span.ts`) is shown under the empty box and is not stored. It needs a start that is a day or a day with a time.

##### Event date labels

The default labels of `storyDate` and `storyEndDate` are "Event Date" and "Event End Date" (formerly "Story Date" and "Story End Date"). When a project's stored schema is loaded, a label exactly equal to the old default is renamed, once; any other label is left alone. 🤖 `config.eventDateLabelsRenamed` in `project.json` records that this ran, or that the schema was created with the new labels. A project with no stored schema has no record. Field keys and values are unchanged.

#### Text resource fields

Additional fields present on resources with `type: "text"`.

`plainText` and `tiptap` are stored in separate files under `resources/<uuid>/`, not in the sidecar. `wordCount`, `charCount`, and `paragraphCount` are computed in-memory at creation time; they may appear in the sidecar after a UI-triggered update but are not written by the primary resource creation path.

🤖 **plainText** \[String]: Canonical plain-text representation of the resource content. Stored at `resources/<uuid>/content.txt`. Used for exports and search.

🤖 **tiptap** \[TipTapDocument]: TipTap editor document (JSON AST) used for rich editing and persistence. Stored at `resources/<uuid>/content.tiptap.json`.

🤖 **wordCount** \[Number]: Derived word count.

🤖 **charCount** \[Number]: Derived character count.

🤖 **paragraphCount** \[Number]: Derived paragraph count.

#### Image resource fields

Additional fields present on resources with `type: "image"`. Schema-defined; not written by the primary persistence path.

🤖 **width** \[Number]: Image width in pixels.

🤖 **height** \[Number]: Image height in pixels.

🤖 **exif** \[Record\<String, MetadataValue\>]: EXIF and related metadata extracted from the image file.

#### Audio resource fields

Additional fields present on resources with `type: "audio"`. Schema-defined; not written by the primary persistence path.

🤖 **durationSeconds** \[Number]: Duration of the audio file in seconds.

🤖 **format** \[String]: Audio file format (e.g. `"mp3"`, `"wav"`).

---

### Folder Metadata

Folder metadata is persisted as a `folder.json` file inside the folder's own directory at `folders/<slug>/folder.json`. Unlike resources, folders do not use a sidecar file.

🤖 **id** \[UUID]: The unique identifier for the `Folder`.

✏️ **name** \[String]: The display name of the folder.

🤖 **type** \["folder"]: Always `"folder"`. Discriminates folders from resources.

🤖 **slug** \[String]: Used as the folder's directory name on disk. Changing this directly without renaming the directory will break the folder. Use the UI.

🤖 **parentId** \[UUID | null]: The UUID of the parent folder, or `null` for top-level folders.

🤖 **orderIndex** \[Number]: The order the folder appears in tree views.

🤖 **createdAt** \[ISO Date]: Creation timestamp.

🤖 **special** \[Boolean]: **Deprecated and ignored.** Formerly marked a system-designated special folder (e.g. Workspace). The Workspace requirement was removed and no folder name or flag now carries application semantics — the value is still accepted and propagated for backward compatibility, but nothing reads it for ordering or UI. Should not be set by the user.

---

### Revision Metadata

`Revision` metadata is automatically created and handled by the system. These files should **not** be edited by the user.

Changes may cause revisions to break or behave in unexpected ways.

🤖 **id** \[UUID]: The unique identifier of the `Revision`.

🤖 **resourceId** \[UUID]: The Resource the `Revision` represents.

🤖 **versionNumber** \[Number]: The `Revision` version number. The `versionNumber` is created sequentially. The latest `Revision` should have the highest `versionNumber`.

🤖 **createdAt** \[ISO Date]: The ISO date string representing the time the `Revision` was created.

🤖 **savedAt** \[ISO Date]: The ISO date the `Revision` was last saved.

🤖 **filePath** \[String]: The absolute path of the `Revision` on the user's file system.

🤖 **isCanonical** \[Boolean]: `True` if the revision is currently set as the canonical `Revision` of the `Resource`. Only 1 `Revision` is allowed to be set as canonical for any given `Resource` at a time.

✏️ **author** \[String]: Optional author identifier or display name associated with the revision.
