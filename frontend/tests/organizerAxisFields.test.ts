import { describe, it, expect } from "vitest";
import {
  buildAxisValueList,
  columnsAxisFor,
  getAxisChoices,
  getDateOrderFields,
  getOrderName,
  readColumnsChoice,
  OTHER_VALUES_LABEL,
  NONE_LABEL,
  type DateOrderFieldsInput,
} from "../components/WorkArea/Views/OrganizerView/organizerAxisFields";
import { DEFAULT_METADATA_SCHEMA } from "../src/lib/models/default-metadata-schema";
import type { MetadataField, MetadataSchema } from "../src/lib/models/types";
import type { OrganizerAxis } from "../src/lib/models/organizer-grid-types";

const schemaOf = (fields: MetadataField[]): MetadataSchema => ({
  groups: [
    ...DEFAULT_METADATA_SCHEMA.groups,
    { id: "custom", label: "Custom", fields },
  ],
});

const allTypes: MetadataField[] = [
  { key: "mood", label: "Mood", type: "select", options: ["calm", "tense"] },
  { key: "tags", label: "Tags", type: "multiselect", options: ["a", "b"] },
  { key: "txt", label: "Txt", type: "text" },
  { key: "num", label: "Num", type: "number" },
  { key: "dt", label: "Dt", type: "date" },
  { key: "flag", label: "Flag", type: "boolean" },
  { key: "who", label: "Who", type: "resource-ref" },
  { key: "cast", label: "Cast", type: "multi-resource-ref" },
  {
    key: "old",
    label: "Old",
    type: "select",
    options: ["x"],
    deprecated: true,
  },
];

/** Short name of an axis for assertions: a word, or the field key. */
const nameOf = (axis: OrganizerAxis): string =>
  typeof axis === "string"
    ? axis
    : axis.kind === "field"
      ? axis.key
      : axis.kind;

describe("getAxisChoices: offered fields", () => {
  const base = {
    schema: schemaOf(allTypes),
    source: "children" as const,
    documentSubtypes: [] as (string | undefined)[],
    folderSubtypes: [] as (string | undefined)[],
    other: "none" as OrganizerAxis,
  };

  it("offers select, multiselect, status, subtype and both reference types", () => {
    const names = getAxisChoices(base).map((c) => nameOf(c.axis));
    expect(names).toEqual([
      "none",
      "status",
      "subtype",
      "pov",
      "mood",
      "tags",
      "who",
      "cast",
    ]);
  });

  it("does not offer text, number, date, boolean or deprecated fields", () => {
    const names = getAxisChoices(base).map((c) => nameOf(c.axis));
    for (const k of ["txt", "num", "dt", "flag", "old", "synopsis", "notes"]) {
      expect(names).not.toContain(k);
    }
  });

  it("offers no order (order choices are separate), and None first", () => {
    const choices = getAxisChoices(base);
    expect(choices.map((c) => c.label)).not.toContain("Order");
    expect(choices.some((c) => c.axis === "order")).toBe(false);
    expect(choices[0].label).toBe("None");
  });

  it("offers the status once, as the status axis and not as a field", () => {
    const names = getAxisChoices(base).map((c) => nameOf(c.axis));
    expect(names.filter((n) => n === "status")).toHaveLength(1);
    const status = getAxisChoices(base).find(
      (c) => nameOf(c.axis) === "status",
    );
    expect(status?.axis).toEqual({ kind: "status" });
  });

  it("cannot pick the same field for both axes", () => {
    const pick = (other: OrganizerAxis) =>
      getAxisChoices({ ...base, other }).map((c) => nameOf(c.axis));
    expect(pick({ kind: "field", key: "mood" })).not.toContain("mood");
    expect(pick({ kind: "status" })).not.toContain("status");
    expect(pick({ kind: "subtype" })).not.toContain("subtype");
    expect(pick({ kind: "subtype" })).toContain("status");
  });

  it("lets both axes be none", () => {
    const names = getAxisChoices({ ...base, other: "none" }).map((c) =>
      nameOf(c.axis),
    );
    expect(names).toContain("none");
  });
});

describe("getAxisChoices: folder fields", () => {
  const fields: MetadataField[] = [
    {
      key: "folder-mood",
      label: "FM",
      type: "select",
      options: ["a"],
      appliesTo: ["Act"],
      appliesToFolders: true,
    },
    {
      key: "doc-only",
      label: "DO",
      type: "select",
      options: ["a"],
      appliesTo: ["Scene"],
    },
  ];
  const schema = schemaOf(fields);
  const choose = (
    source: "children" | "descendants" | "smart-folder",
    folderSubtypes: (string | undefined)[],
  ): string[] =>
    getAxisChoices({
      schema,
      source,
      documentSubtypes: ["Scene"],
      folderSubtypes,
      other: "none",
    }).map((c) => nameOf(c.axis));

  it("offers a folder-scoped field for a matching folder subtype in the children source", () => {
    expect(choose("children", ["act"])).toContain("folder-mood");
  });

  it("does not offer it when no folder subtype matches", () => {
    expect(choose("children", [undefined])).not.toContain("folder-mood");
    expect(choose("children", [])).not.toContain("folder-mood");
  });

  it("does not offer it in the descendants or smart-folder source", () => {
    expect(choose("descendants", ["act"])).not.toContain("folder-mood");
    expect(choose("smart-folder", ["act"])).not.toContain("folder-mood");
  });

  it("offers a document field once even when folders also offer it", () => {
    const free = schemaOf([
      { key: "free", label: "Free", type: "select", options: ["a"] },
    ]);
    const names = getAxisChoices({
      schema: free,
      source: "children",
      documentSubtypes: [undefined],
      folderSubtypes: ["act", undefined],
      other: "none",
    }).map((c) => nameOf(c.axis));
    expect(names.filter((n) => n === "free")).toHaveLength(1);
  });
});

describe("getDateOrderFields (telling-and-date-order SR-14)", () => {
  const custom: MetadataField[] = [
    { key: "drafted", label: "Drafted", type: "date" },
    {
      key: "sceneOnly",
      label: "Scene day",
      type: "date",
      appliesTo: ["Scene"],
    },
    { key: "oldDate", label: "Old date", type: "date", deprecated: true },
    { key: "mood", label: "Mood", type: "select", options: ["a"] },
    {
      key: "actDate",
      label: "Act opens",
      type: "date",
      appliesTo: ["Act"],
      appliesToFolders: true,
    },
  ];
  const schema: MetadataSchema = {
    groups: [
      ...schemaOf(custom).groups,
      {
        id: "scoped",
        label: "Scoped",
        folderId: "f-9",
        fields: [{ key: "scopedDate", label: "Scoped day", type: "date" }],
      },
    ],
  };
  const keys = (over: Partial<DateOrderFieldsInput> = {}): string[] =>
    getDateOrderFields({
      schema,
      source: "descendants",
      documents: [{ folderId: "f-1" }],
      folderSubtypes: [],
      browsedFolderId: "f-1",
      isTimelineEnabled: true,
      ...over,
    }).map((f) => f.key);

  it("offers Event Date, Event End Date and custom date fields, labelled", () => {
    expect(keys()).toEqual(["storyDate", "storyEndDate", "drafted"]);
    expect(
      getDateOrderFields({
        schema,
        source: "descendants",
        documents: [],
        folderSubtypes: [],
        browsedFolderId: "f-1",
        isTimelineEnabled: true,
      })[0],
    ).toEqual({ key: "storyDate", label: "Event Date" });
  });

  it("offers no Event Date or Event End Date with the Timeline fields off", () => {
    expect(keys({ isTimelineEnabled: false })).toEqual(["drafted"]);
  });

  it("follows a field's subtype scope over the document cards", () => {
    expect(
      keys({ documents: [{ folderId: "f-1", resourceSubtype: "Scene" }] }),
    ).toContain("sceneOnly");
    expect(keys()).not.toContain("sceneOnly");
  });

  it("offers a folder group's field only for a document in that folder", () => {
    expect(keys({ documents: [{ folderId: "f-9" }] })).toContain("scopedDate");
    expect(keys()).not.toContain("scopedDate");
  });

  it("reads an empty source as one document with no subtype in the browsed folder", () => {
    expect(keys({ documents: [], browsedFolderId: "f-9" })).toContain(
      "scopedDate",
    );
    expect(keys({ documents: [] })).not.toContain("sceneOnly");
  });

  it("offers a field the sidebar gives a folder card, in This folder only", () => {
    expect(keys({ source: "children", folderSubtypes: ["Act"] })).toContain(
      "actDate",
    );
    expect(keys({ folderSubtypes: ["Act"] })).not.toContain("actDate");
  });
});

describe("Columns order readings (telling-and-date-order SR-14, SR-15)", () => {
  const children = {
    kind: "folder" as const,
    folderId: "f-1",
    scope: "children" as const,
  };
  const descendants = { ...children, scope: "descendants" as const };
  const smart = { kind: "smart-folder" as const, queryId: "q" };

  it("reads a stored order as Folders first in This folder, else As written", () => {
    expect(readColumnsChoice("order", children)).toBe("folders-first");
    expect(readColumnsChoice("order", descendants)).toBe("as-written");
    expect(readColumnsChoice("order", smart)).toBe("as-written");
  });

  it("stores Folders first and As written elsewhere as order", () => {
    expect(columnsAxisFor("folders-first", children)).toBe("order");
    expect(columnsAxisFor("as-written", descendants)).toBe("order");
    expect(columnsAxisFor("as-written", smart)).toBe("order");
    expect(columnsAxisFor("as-written", children)).toBe("as-written");
  });

  it("gives the source's default when nothing is chosen", () => {
    for (const source of [children, descendants, smart]) {
      expect(columnsAxisFor(null, source)).toBe("order");
    }
  });

  it("keeps a field axis and a chronological order as they are", () => {
    const chrono = { kind: "chronological" as const, key: "storyDate" };
    expect(columnsAxisFor(chrono, descendants)).toBe(chrono);
    expect(readColumnsChoice(chrono, children)).toBe(chrono);
  });

  it("names each order, with the date field in use", () => {
    const fields = [{ key: "storyDate", label: "Event Date" }];
    // Stored "order" is named by its source.
    expect(getOrderName("order", children, fields)).toBe("Folders first");
    expect(getOrderName("order", smart, fields)).toBe("As written");
    expect(getOrderName("as-written", children, fields)).toBe("As written");
    expect(
      getOrderName(
        { kind: "chronological", key: "storyDate" },
        children,
        fields,
      ),
    ).toBe("Chronological order by Event Date");
    expect(
      getOrderName({ kind: "chronological", key: "gone" }, children, fields),
    ).toBe("Chronological order by a date field that was not found");
  });
});

describe("buildAxisValueList", () => {
  const schema = schemaOf(allTypes);
  const base = {
    schema,
    statuses: [] as string[],
    subtypes: [] as string[],
    presentValues: [] as unknown[],
  };

  it.each([
    "as-written" as const,
    { kind: "chronological" as const, key: "mood" },
  ])("gives the order %j no lines: it is not a field axis", (axis) => {
    expect(buildAxisValueList({ ...base, axis }).values).toEqual([]);
  });

  it("lists select options in the field's order, then Other values, then None", () => {
    const list = buildAxisValueList({
      ...base,
      axis: { kind: "field", key: "mood" },
    });
    expect(list.axis).toEqual({ kind: "field", key: "mood" });
    expect(list.values.map((v) => [v.kind, v.label])).toEqual([
      ["value", "calm"],
      ["value", "tense"],
      ["other", OTHER_VALUES_LABEL],
      ["none", NONE_LABEL],
    ]);
    expect(list.values[0]).toMatchObject({ isDropTarget: true, value: "calm" });
    expect(list.values[2].isDropTarget).toBe(false);
    expect(list.values[2].value).toBeUndefined();
    expect(list.values[3].value).toBeUndefined();
    expect(list.values[3].isDropTarget).toBe(true);
  });

  it("lists multiselect options in order", () => {
    const list = buildAxisValueList({
      ...base,
      axis: { kind: "field", key: "tags" },
    });
    expect(list.values.slice(0, 2).map((v) => v.value)).toEqual(["a", "b"]);
  });

  it("follows config.statuses for the status axis", () => {
    const list = buildAxisValueList({
      ...base,
      statuses: ["Draft", "Done", "Cut"],
      axis: { kind: "status" },
    });
    expect(list.values.map((v) => v.label)).toEqual([
      "Draft",
      "Done",
      "Cut",
      OTHER_VALUES_LABEL,
      NONE_LABEL,
    ]);
  });

  it("follows config.subtypes for the subtype axis", () => {
    const list = buildAxisValueList({
      ...base,
      subtypes: ["Scene", "Act"],
      axis: { kind: "subtype" },
    });
    expect(list.values.slice(0, 2).map((v) => v.value)).toEqual([
      "Scene",
      "Act",
    ]);
  });

  it("returns only Other and None for a field with no values", () => {
    const kinds = (axis: OrganizerAxis, s: MetadataSchema) =>
      buildAxisValueList({ ...base, schema: s, axis }).values.map(
        (v) => v.kind,
      );
    const s = schemaOf([
      { key: "empty", label: "E", type: "select", options: [] },
      { key: "noopts", label: "N", type: "multiselect" },
    ]);
    expect(kinds({ kind: "field", key: "empty" }, s)).toEqual([
      "other",
      "none",
    ]);
    expect(kinds({ kind: "field", key: "noopts" }, s)).toEqual([
      "other",
      "none",
    ]);
    expect(kinds({ kind: "status" }, s)).toEqual(["other", "none"]);
    expect(kinds({ kind: "subtype" }, s)).toEqual(["other", "none"]);
  });

  it("returns only Other and None for a field absent from the schema", () => {
    const list = buildAxisValueList({
      ...base,
      axis: { kind: "field", key: "missing" },
    });
    expect(list.values.map((v) => v.kind)).toEqual(["other", "none"]);
  });

  it("keeps keys unique when an option is named other or none or repeats", () => {
    const list = buildAxisValueList({
      ...base,
      schema: schemaOf([
        {
          key: "k",
          label: "K",
          type: "select",
          options: ["other", "none", "x", "x"],
        },
      ]),
      axis: { kind: "field", key: "k" },
    });
    const keys = list.values.map((v) => v.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(list.values.filter((v) => v.kind === "value")).toHaveLength(3);
  });

  it("returns no lines for none and order axes", () => {
    expect(buildAxisValueList({ ...base, axis: "none" }).values).toEqual([]);
    expect(buildAxisValueList({ ...base, axis: "order" }).values).toEqual([]);
  });

  describe("reference axis", () => {
    const axis: OrganizerAxis = { kind: "field", key: "who" };
    const valueLines = (list: ReturnType<typeof buildAxisValueList>) =>
      list.values.filter((v) => v.kind === "value");

    it("groups present values by id in first-appearance order with the saved name", () => {
      const list = buildAxisValueList({
        ...base,
        axis,
        presentValues: [
          { id: "r2", name: "Bea" },
          undefined,
          { id: "r1", name: "Al" },
          { id: "r2", name: "Bea renamed" },
        ],
      });
      expect(list.values.map((v) => [v.key, v.label, v.isDropTarget])).toEqual([
        ["r2", "Bea", true],
        ["r1", "Al", true],
        ["other", OTHER_VALUES_LABEL, false],
        ["none", NONE_LABEL, true],
      ]);
      expect(list.values[0].value).toEqual({ id: "r2", name: "Bea" });
    });

    it("reads each ref of a multi-reference array", () => {
      const list = buildAxisValueList({
        ...base,
        axis: { kind: "field", key: "cast" },
        presentValues: [
          [
            { id: "a", name: "A" },
            { id: "b", name: "B" },
          ],
          [{ id: "b", name: "B" }],
        ],
      });
      expect(valueLines(list).map((v) => v.key)).toEqual(["a", "b"]);
    });

    it("routes a null id to Other values: no line of its own, not a drop target", () => {
      const list = buildAxisValueList({
        ...base,
        axis,
        presentValues: [{ id: null, name: "Gone" }],
      });
      expect(list.values.map((v) => v.kind)).toEqual(["other", "none"]);
      expect(list.values[0].isDropTarget).toBe(false);
    });

    it("keeps two references with the same name and different ids apart", () => {
      const list = buildAxisValueList({
        ...base,
        axis,
        presentValues: [
          { id: "p", name: "Sam" },
          { id: "q", name: "Sam" },
        ],
      });
      expect(valueLines(list)).toHaveLength(2);
    });

    it("ignores values of the wrong shape", () => {
      const list = buildAxisValueList({
        ...base,
        axis,
        presentValues: [
          "text",
          3,
          true,
          [],
          { id: 5 },
          { id: "z", name: "Zed" },
        ],
      });
      expect(valueLines(list).map((v) => v.key)).toEqual(["z"]);
    });

    it("keeps keys unique when a reference id is other or none", () => {
      const list = buildAxisValueList({
        ...base,
        axis,
        presentValues: [
          { id: "other", name: "O" },
          { id: "none", name: "N" },
        ],
      });
      const keys = list.values.map((v) => v.key);
      expect(new Set(keys).size).toBe(keys.length);
      expect(valueLines(list)).toHaveLength(2);
    });
  });
});
