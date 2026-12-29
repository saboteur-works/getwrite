/**
 * Telling and date order, Task 2 (SR-2, SR-6, SR-7; FR-288): the one ordering
 * the comparison and the Organizer share.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  orderByTelling,
  type TellingDocument,
  type TellingOrder,
} from "../../src/lib/models/telling-order";
import type { AnyResource } from "../../src/lib/models/types";

const FIELD = "storyDate";

function doc(id: string, value?: unknown, field = FIELD): TellingDocument {
  return {
    id,
    type: "text",
    userMetadata: value === undefined ? {} : { [field]: value },
  };
}

/** Documents named `d1`, `d2`, ... holding the given values, in order. */
function written(...values: unknown[]): TellingDocument[] {
  return values.map((value, index) => doc(`d${index + 1}`, value));
}

const ids = (entries: ReadonlyArray<{ document: TellingDocument }>) =>
  entries.map((entry) => entry.document.id);

const jumpsOf = (order: TellingOrder<TellingDocument>) =>
  order.jumps.map((jump) => `${jump.fromId}>${jump.toId} ${jump.direction}`);

describe("orderByTelling: places and order", () => {
  it("counts As written and chronological places from 1", () => {
    const order = orderByTelling(written("1900", "1850", "1875"), FIELD);

    expect(order.asWritten.map((e) => e.writtenPlace)).toEqual([1, 2, 3]);
    expect(ids(order.asWritten)).toEqual(["d1", "d2", "d3"]);
    expect(ids(order.chronological)).toEqual(["d2", "d3", "d1"]);
    expect(order.chronological.map((e) => e.chronologicalPlace)).toEqual([
      1, 2, 3,
    ]);
    expect(order.chronological.map((e) => e.writtenPlace)).toEqual([2, 3, 1]);
  });

  it("counts places over the list given, not a wider one", () => {
    const all = written("1900", "1850", "1875");

    const order = orderByTelling(all.slice(1), FIELD);

    expect(order.asWritten.map((e) => e.writtenPlace)).toEqual([1, 2]);
    expect(ids(order.chronological)).toEqual(["d2", "d3"]);
    expect(jumpsOf(order)).toEqual([]);
  });

  it("gives each As written entry its chronological place", () => {
    const order = orderByTelling(written("1900", undefined, "1850"), FIELD);

    expect(
      order.asWritten.map((e) =>
        e.status === "dated" ? e.chronologicalPlace : null,
      ),
    ).toEqual([2, null, 1]);
  });

  it("treats a typed and an imported moment as equal (D-47)", () => {
    const imported = "2024-01-05 10:00:00 +0000";
    const typed = "2024-01-05T10:00";

    for (const values of [
      [imported, typed],
      [typed, imported],
    ]) {
      const order = orderByTelling(written(...values), FIELD);

      expect(ids(order.chronological)).toEqual(["d1", "d2"]);
      expect(jumpsOf(order)).toEqual([]);
      expect(order.asWritten.map((e) => e.status)).toEqual(["dated", "dated"]);
    }
  });

  it("follows As written for equal positions", () => {
    // The approximate mark is ignored, and both spellings are one day.
    const order = orderByTelling(
      written("c. 1880", "1847-03-12", "1880", "12 March 1847"),
      FIELD,
    );

    expect(ids(order.chronological)).toEqual(["d2", "d4", "d1", "d3"]);
  });

  it("returns empty results for no documents", () => {
    expect(orderByTelling([], FIELD)).toEqual({
      asWritten: [],
      chronological: [],
      undated: [],
      jumps: [],
    });
  });
});

describe("orderByTelling: jumps", () => {
  it("has none when the telling is chronological", () => {
    const order = orderByTelling(written("1850", "1875", "1900"), FIELD);

    expect(order.jumps).toEqual([]);
    expect(order.asWritten.map((e) => e.status === "dated" && e.jump)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('marks "3 May 1894" then "1894" as a jump back', () => {
    const order = orderByTelling(written("3 May 1894", "1894"), FIELD);

    expect(jumpsOf(order)).toEqual(["d1>d2 back"]);
  });

  it('marks a step past the next chronological document as "ahead"', () => {
    const order = orderByTelling(written("1850", "1900", "1875"), FIELD);

    expect(jumpsOf(order)).toEqual(["d1>d2 ahead", "d2>d3 back"]);
  });

  it("puts each jump on the document it arrives at", () => {
    const order = orderByTelling(written("1900", "1850"), FIELD);
    const [first, second] = order.asWritten;

    expect(first.status === "dated" && first.jump).toBeNull();
    expect(second.status === "dated" && second.jump).toEqual({
      fromId: "d1",
      toId: "d2",
      direction: "back",
    });
    expect(order.chronological[0]).toBe(second);
  });

  it("never marks adjacent equal dates", () => {
    const order = orderByTelling(
      written("1850", "1850", "c. 1850", "1900"),
      FIELD,
    );

    expect(order.jumps).toEqual([]);
  });

  it("marks a step that passes a later equal date", () => {
    const order = orderByTelling(written("1850", "1900", "1850"), FIELD);

    expect(jumpsOf(order)).toEqual(["d1>d2 ahead", "d2>d3 back"]);
  });

  it("skips undated documents", () => {
    const forward = orderByTelling(
      written("1850", undefined, "sometime", "1900"),
      FIELD,
    );
    const back = orderByTelling(written("1900", undefined, "1850"), FIELD);

    expect(forward.jumps).toEqual([]);
    expect(jumpsOf(back)).toEqual(["d1>d3 back"]);
  });
});

describe("orderByTelling: undated documents", () => {
  it("lists them in As written order with their places", () => {
    const order = orderByTelling(
      written(undefined, "1850", "03/04/1850", null, ""),
      FIELD,
    );

    expect(ids(order.undated)).toEqual(["d1", "d3", "d4", "d5"]);
    expect(order.undated.map((e) => e.writtenPlace)).toEqual([1, 3, 4, 5]);
    expect(order.undated.map((e) => e.notUnderstood)).toEqual([
      null,
      "03/04/1850",
      null,
      null,
    ]);
    expect(ids(order.chronological)).toEqual(["d2"]);
  });

  it("keeps a stored value that is not text, rather than calling it absent", () => {
    const order = orderByTelling(written(1850, false, ["a", "b"]), FIELD);

    expect(order.undated.map((e) => e.notUnderstood)).toEqual([
      "1850",
      "false",
      "a,b",
    ]);
  });

  it("treats a document with no metadata as undated", () => {
    const order = orderByTelling([{ id: "d1", type: "image" }], FIELD);

    expect(order.undated).toHaveLength(1);
    expect(order.undated[0].notUnderstood).toBeNull();
  });
});

describe("orderByTelling: input", () => {
  it("reads only the date field asked for", () => {
    const documents = [
      doc("a", "1900", "storyEndDate"),
      doc("b", "1850", "storyEndDate"),
      doc("c", "1800", "born"),
    ];

    const byEnd = orderByTelling(documents, "storyEndDate");
    const byCustom = orderByTelling(documents, "born");

    expect(ids(byEnd.chronological)).toEqual(["b", "a"]);
    expect(ids(byEnd.undated)).toEqual(["c"]);
    expect(ids(byCustom.chronological)).toEqual(["c"]);
  });

  it("leaves folders out of places, order and jumps", () => {
    const folder = (id: string, value: string): TellingDocument => ({
      id,
      type: "folder",
      userMetadata: { [FIELD]: value },
    });
    const documents = [
      folder("f1", "2000"),
      doc("a", "1850"),
      folder("f2", "1700"),
      doc("b", "1900"),
      folder("f3", "not a date"),
    ];

    const order = orderByTelling(documents, FIELD);

    expect(ids(order.asWritten)).toEqual(["a", "b"]);
    expect(order.asWritten.map((e) => e.writtenPlace)).toEqual([1, 2]);
    expect(ids(order.chronological)).toEqual(["a", "b"]);
    expect(order.undated).toEqual([]);
    expect(order.jumps).toEqual([]);
  });

  it("returns the caller's own objects and does not reorder its list", () => {
    const resources: AnyResource[] = ["1900", "1850"].map((value, index) => ({
      id: `00000000-0000-4000-8000-00000000000${index}`,
      slug: `r${index}`,
      name: `r${index}`,
      type: "text",
      orderIndex: index,
      createdAt: "",
      userMetadata: { [FIELD]: value },
    }));
    const before = [...resources];

    const order = orderByTelling(resources, FIELD);
    const first: AnyResource = order.chronological[0].document;

    expect(first).toBe(resources[1]);
    expect(resources).toEqual(before);
  });
});

describe("telling-order module", () => {
  const file = path.resolve(__dirname, "../../src/lib/models/telling-order.ts");
  const source = readFileSync(file, "utf8");

  it("imports only the flexible date models", () => {
    // Those are held free of React, JSON and Node in
    // `flexible-date-import-graph.test.ts`.
    const imported = ts
      .preProcessFile(source, true, true)
      .importedFiles.map((i) => i.fileName);

    expect(imported.sort()).toEqual([
      "./flexible-date",
      "./flexible-date-format",
    ]);
  });

  it("names neither Date nor JSON in code", () => {
    const names = new Set<string>();
    const visit = (node: ts.Node): void => {
      if (ts.isIdentifier(node)) names.add(node.text);
      ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile("x.ts", source, ts.ScriptTarget.ES2022));

    expect(names.has("orderByTelling")).toBe(true);
    expect(names.has("Date")).toBe(false);
    expect(names.has("JSON")).toBe(false);
  });
});
