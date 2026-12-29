### D-65: Two colors in the editor's styles refer to tokens that are not defined

- Area: editor
- What happens: Read in code, not looked at in the app. Table cells take their background from `--color-gw-surface`, which nothing in `frontend/` defines and which has no fallback. Wiki links take their color from `--color-gw-accent`, also not defined, and always use the fallback `#2563eb`.
- Reproduce: Not yet run. Open a document with a table and inspect the background of a cell.
- Evidence: `frontend/styles/editor.css` (`.tiptap table td`, `.tiptap .wiki-link`)
- Found: defect pass, 2026-12-29

### D-66: A field key rename that fails partway cannot be retried and shows no message

- Area: metadata
- What happens: Read in code, not reproduced. "Rename key" changes the schema first and the stored values after. If a later step fails, for example on a corrupt resource sidecar, some values stay under the old key, the metadata settings show no message, and the same rename then fails because the field is no longer found under its old key.
- Reproduce: Not yet run. Make one resource sidecar unreadable, rename a custom field's key, then try the same rename again.
- Evidence: `frontend/src/lib/models/metadata-schema.ts` (`renameFieldKey`), `frontend/components/SchemaManager/SchemaManager.tsx` (`confirmKeyRename`)
- Found: defect pass, 2026-12-29

### D-67: Clearing a field leaves its values on folders, in templates and in the trash

- Area: metadata
- What happens: Read in code, not reproduced. Removing a field with its values deletes them from resource sidecars only. The function's own comment says every stored value is deleted.
- Reproduce: Not yet run. Give a folder and a template a value in a custom field, remove the field with its values, then look at their files.
- Evidence: `frontend/src/lib/models/metadata-schema.ts` (`clearField`, `clearFieldFromSidecars`)
- Found: defect pass, 2026-12-29

### D-68: The folder list hides a locked-access error

- Area: resource-tree
- What happens: Read in code, not reproduced. `readFolderTree` leaves out any folder whose `folder.json` cannot be read, whatever the reason, so a locked project's folders can look as if they do not exist. `frontend/CLAUDE.md` asks for a locked-access error to be rethrown at every catch.
- Reproduce: Not yet run. Make the read of a `folder.json` throw a locked-access error and list the folders.
- Evidence: `frontend/src/lib/models/folder-utils.ts` (`readFolderTree`)
- Found: defect pass, 2026-12-29

### D-69: The app can stay dark while its page is set to light

- Area: preferences
- What happens: Measured in Chromium with no color mode chosen. After the app had run with a dark system scheme, the scheme was set to light and the page reloaded. The app stayed dark (`appshell-theme-dark`), with `getwrite-color-mode` stored as `dark`, while the page root was set to light (`gw-theme-light`). Dialogs take their colors from the page root; how one looks in this state was not checked.
- Reproduce: With the color mode following the system, open a project in a dark scheme, switch the system to light and reload.
- Evidence: `frontend/src/lib/user-preferences.ts` (`GLOBAL_COLOR_MODE_STORAGE_KEY`, `resolveColorModeFromAppearance`), `frontend/components/preferences/AppearanceRuntime.tsx`
- Found: defect pass, 2026-12-29

### D-70: Creating or restoring a folder can overwrite an unreadable folder file with the same name

- Area: resource-tree
- What happens: Read in code, not reproduced. When a folder is created or restored, GetWrite checks whether a folder directory with that name is already in use. An existing `folder.json` that cannot be read, a locked project's included, counts as not in use, so the new folder's file replaces it.
- Reproduce: Not yet run. Make the `folder.json` of a top-level folder invalid, then create a folder with the same name and compare the file.
- Evidence: `frontend/src/lib/models/resource-persistence.ts` (`readFolderDescriptorId`, `resolveFolderDir`)
- Found: defect pass, 2026-12-29

### D-71: Renaming a field's key while a folder save is in progress may bring the old key back

- Area: metadata
- What happens: Suspected from reading the code, not reproduced. If a folder's metadata save, or an Organizer drop that sets a field, is still in progress when the field's key is renamed, that write may store the value under the old key after the rename has finished. The value would then be missing from the renamed field.
- Reproduce: Not yet run. Delay the folder metadata write, rename the field's key while it is pending, then read the folder's stored values.
- Evidence: `frontend/components/Sidebar/FolderMetadataSection.tsx`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerFieldDrop.ts`, `frontend/src/lib/models/field-key-rename.ts`
- Found: defect pass, 2026-12-29
