# Organizer card drag reordering: spec evidence

Moved from the feature spec on 2026-12-26, in its own words. Labels are the
spec's current ones (SR-n was FR-n).

## Where reordering writes

OQ-1: Where does reordering write, and how does it interact with the
filtered subset? Evidence gathered this session: resources and folders
already carry a persisted `orderIndex` (`schemas.ts`), read by
`OrganizerView.tsx` today (`.sort((a, b) => a.orderIndex - b.orderIndex)`)
and by other consumers (e.g. `compileSelection.ts`'s "siblings by
orderIndex", Trash's folder-manifest ordering). A full reorder
transport already exists and is reused across the app: `POST
/api/projects/[projectId]/reorder` → `reorderResourcesCore`
(`resource-crud-core.ts`) → writes `orderIndex`/`folderId` onto folder
descriptors and resource sidecars; client-side it is
`reorderResources`/`persistReorder` (`lib/api/resources.ts`,
`resourcesSlice.ts`), already `createTransport`-collapsed with a native
(Android) backend (`native-resource-backend.ts`'s `reorder`). It is
currently driven only by the sidebar tree's `useResourceReorder.ts`, which
recomputes a dense `orderIndex` (0, 1, 2, …) for every child of the
affected parent(s) on each drop. Reusing this same mechanism from Organizer
would make Organizer order and sidebar tree order the same single order —
consistent with every other `orderIndex` consumer, but it also means a
drag performed while a filter narrows the visible set must decide what
happens to the `orderIndex` of the filtered-out siblings that weren't
touched: do they keep their existing values (leaving gaps/non-density) or
get renumbered around the moved/visible set? — Impact: SR-3, SR-4, SR-5.
