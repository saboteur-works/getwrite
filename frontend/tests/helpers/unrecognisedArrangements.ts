/**
 * Made-up stored arrangements that this version does not recognise
 * (telling-and-date-order SR-27): each has a valid id and name and holds a
 * source or axis value, or a field, that no version defines.
 */

const FOLDER_ID = "99999999-9999-4999-8999-999999999999";

const id = (n: number): string => `7777777${n}-7777-4777-8777-777777777777`;

const known = {
  source: { kind: "folder", folderId: FOLDER_ID, scope: "children" },
  rows: { kind: "status" },
  columns: "order",
};

/** One entry per way of being unrecognised, in plain JSON values. */
export const UNRECOGNISED_ARRANGEMENTS = [
  { ...known, id: id(0), name: "New string axis", columns: "by-moon" },
  {
    ...known,
    id: id(1),
    name: "New axis kind",
    rows: { kind: "lunar", phase: "full" },
  },
  {
    ...known,
    id: id(2),
    name: "New source kind",
    source: { kind: "collection", collectionId: "c-1" },
  },
  { ...known, id: id(3), name: "Extra top field", pinned: { by: ["a", 1] } },
  {
    ...known,
    id: id(4),
    name: "Extra source field",
    source: { ...known.source, depth: 2 },
  },
  {
    ...known,
    id: id(5),
    name: "Extra rows field",
    rows: { kind: "status", collapsed: true },
  },
  {
    ...known,
    id: id(6),
    name: "Extra columns field",
    columns: {
      kind: "chronological",
      key: "storyDate",
      reverse: { deep: [null] },
    },
  },
  {
    ...known,
    id: id(7),
    name: "New folder scope",
    source: { ...known.source, scope: "siblings" },
  },
] as const;
