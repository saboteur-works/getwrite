import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  DateQueryValueError,
  evaluate,
  EvaluatorNotImplementedError,
  QueryCycleError,
  QuerySchemaUnreadableError,
} from "../../src/lib/models/query-evaluator";
import type { EvaluationInput } from "../../src/lib/models/query-evaluator";
import type { QueryContext } from "../../src/lib/models/query-intrinsics";
import type { ResourceBase, MetadataValue } from "../../src/lib/models/types";
import { QueryASTSchema } from "../../src/lib/models/query-ast";
import type { QueryAST } from "../../src/lib/models/query-ast";

// ── Fixtures ──────────────────────────────────────────────────────────────

const R1 = "aaaaaaaa-0000-4000-a000-000000000001";
const R2 = "aaaaaaaa-0000-4000-a000-000000000002";
const R3 = "aaaaaaaa-0000-4000-a000-000000000003";
const FOLDER_A = "ffffffff-0000-4000-a000-000000000001";
const TAG_1 = "tttttttt-0000-4000-a000-000000000001";
const TAG_2 = "tttttttt-0000-4000-a000-000000000002";
const ENTITY_A = "eeeeeeee-0000-4000-a000-000000000001";
const ENTITY_B = "eeeeeeee-0000-4000-a000-000000000002";

const r1: ResourceBase = {
  id: R1,
  slug: "scene-one",
  name: "Scene One",
  type: "text",
  folderId: FOLDER_A,
  orderIndex: 0,
  statuses: ["draft", "revised"],
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-06-01T00:00:00.000Z",
};

const r2: ResourceBase = {
  id: R2,
  slug: "scene-two",
  name: "Scene Two",
  type: "image",
  folderId: null,
  orderIndex: 1,
  statuses: [],
  createdAt: "2024-03-01T00:00:00.000Z",
  updatedAt: undefined,
};

const r3: ResourceBase = {
  id: R3,
  slug: "scene-three",
  name: "Scene Three",
  type: "text",
  folderId: FOLDER_A,
  orderIndex: 2,
  statuses: ["published"],
  createdAt: "2024-05-01T00:00:00.000Z",
  updatedAt: "2024-07-01T00:00:00.000Z",
};

const sidecars: Record<string, Record<string, MetadataValue>> = {
  [R1]: {
    title: "A long chapter",
    wordCount: 1200,
    pov: { id: R2, name: "Bob" },
    tags: [
      { id: TAG_1, name: "Action" },
      { id: TAG_2, name: "Drama" },
    ],
    rating: 4,
    notes: "Contains dragon reference",
    active: true,
    score: 8.5,
  },
  [R2]: {
    title: "A short note",
    wordCount: 200,
    pov: null,
    active: false,
    score: 3.0,
  },
  [R3]: {
    title: "Medium chapter",
    wordCount: 600,
    pov: { id: R1, name: "Alice" },
    active: true,
    score: 6.0,
  },
};

const ctx: QueryContext = {
  config: {
    editorConfig: {},
    tags: [
      { id: TAG_1, name: "Action" },
      { id: TAG_2, name: "Drama" },
    ],
    tagAssignments: { [R1]: [TAG_1], [R3]: [TAG_1, TAG_2] },
    statuses: ["draft", "revised", "published"],
  },
  backlinks: { [R1]: [R2, R3], [R2]: [R1], [R3]: [] },
  // ENTITY_A mentions R1 and R3; ENTITY_B mentions only R2.
  mentions: { [ENTITY_A]: [R1, R3], [ENTITY_B]: [R2] },
};

const resources = [r1, r2, r3];

function input(overrides?: Partial<EvaluationInput>): EvaluationInput {
  return { resources, sidecars, context: ctx, ...overrides };
}

async function ids(
  ast: QueryAST,
  inp?: Partial<EvaluationInput>,
): Promise<string[]> {
  return evaluate(ast, input(inp));
}

// ── eq predicate ──────────────────────────────────────────────────────────

describe("eq predicate", () => {
  it("matches a string sidecar field", async () => {
    const result = await ids({
      op: "eq",
      field: "title",
      value: "A long chapter",
    });
    expect(result).toEqual([R1]);
  });

  it("does not match when value differs", async () => {
    const result = await ids({ op: "eq", field: "title", value: "Nope" });
    expect(result).toEqual([]);
  });

  it("matches a number sidecar field", async () => {
    const result = await ids({ op: "eq", field: "score", value: 6.0 });
    expect(result).toEqual([R3]);
  });

  it("matches a boolean sidecar field", async () => {
    const result = await ids({ op: "eq", field: "active", value: true });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("matches resource-ref field by id string", async () => {
    const result = await ids({ op: "eq", field: "pov", value: R2 });
    expect(result).toEqual([R1]);
  });

  it("matches resource-ref field by ResourceRef object", async () => {
    const result = await ids({
      op: "eq",
      field: "pov",
      value: { id: R2, name: "Bob" },
    });
    expect(result).toEqual([R1]);
  });

  it("returns empty when field is missing from sidecar", async () => {
    const result = await ids({ op: "eq", field: "nonexistent", value: "x" });
    expect(result).toEqual([]);
  });

  it("matches intrinsic `type` field", async () => {
    const result = await ids({ op: "eq", field: "type", value: "text" });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("matches intrinsic `folderId` field by UUID string", async () => {
    const result = await ids({ op: "eq", field: "folderId", value: FOLDER_A });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });
});

// ── ne predicate ──────────────────────────────────────────────────────────

describe("ne predicate", () => {
  it("excludes matching resources", async () => {
    const result = await ids({ op: "ne", field: "type", value: "text" });
    expect(result).toEqual([R2]);
  });

  it("includes resources with missing field", async () => {
    const result = await ids({
      op: "ne",
      field: "nonexistent",
      value: "anything",
    });
    expect(result).toEqual([R1, R2, R3]);
  });
});

// ── FR7: query-continuity for hidden / removed fields ─────────────────────

describe("FR7 — querying field keys hidden or removed from the schema", () => {
  // The evaluator is schema-agnostic: EvaluationInput carries `resources`,
  // `sidecars`, and `context` — never a metadata schema. A field key that has
  // been removed or hidden from the schema therefore stays fully queryable as
  // long as its values remain in the sidecars (FR6 preserves them; FR7 keeps
  // them matchable). `removedField` below is intentionally absent from any
  // schema yet present in stored sidecar values.
  const legacyResources: ResourceBase[] = [{ ...r1 }, { ...r3 }];
  const legacySidecars: Record<string, Record<string, MetadataValue>> = {
    [R1]: { removedField: "legacy value" },
    [R3]: { removedField: "other value" },
  };

  it("matches resources by a removed/hidden field key that still has stored values", async () => {
    const result = await ids(
      { op: "eq", field: "removedField", value: "legacy value" },
      { resources: legacyResources, sidecars: legacySidecars },
    );
    expect(result).toEqual([R1]);
  });

  it("evaluates inequality on a removed field key independent of any schema", async () => {
    const result = await ids(
      { op: "ne", field: "removedField", value: "legacy value" },
      { resources: legacyResources, sidecars: legacySidecars },
    );
    expect(result).toEqual([R3]);
  });
});

// ── FR-20: querying a field restricted by subtype (appliesTo) ─────────────

describe("FR-20 — a field carrying appliesTo stays queryable regardless of subtype", () => {
  // The evaluator takes no metadata schema, so an `appliesTo` restriction on a
  // MetadataField cannot reach it. The field-key values below are stored on all
  // three resources; resources R1 and R3 carry a subtype that a restriction
  // would hide the field for, R2 has none.
  const baseline = async (): Promise<string[]> =>
    ids({ op: "eq", field: "active", value: true });

  const withSubtypes: Record<string, Record<string, MetadataValue>> = {
    [R1]: { ...sidecars[R1], resourceSubtype: "Memoir" },
    [R2]: { ...sidecars[R2] },
    [R3]: { ...sidecars[R3], resourceSubtype: "Essay" },
  };

  it("returns identical results for eq whether or not resources carry resourceSubtype", async () => {
    const without = await baseline();
    const withSub = await ids(
      { op: "eq", field: "active", value: true },
      { sidecars: withSubtypes },
    );
    expect(withSub).toEqual(without);
    expect(withSub).toEqual([R1, R3]);
  });

  it("returns identical results for a numeric comparison with subtypes present", async () => {
    const ast: QueryAST = { op: "gte", field: "score", value: 6 };
    const without = await ids(ast);
    const withSub = await ids(ast, { sidecars: withSubtypes });
    expect(withSub).toEqual(without);
    expect(withSub).toEqual([R1, R3]);
  });

  it("can query resourceSubtype itself, leaving other fields unaffected", async () => {
    const result = await ids(
      { op: "eq", field: "resourceSubtype", value: "Memoir" },
      {
        resources: resources.map((r) =>
          r.id === R1 ? { ...r, resourceSubtype: "Memoir" } : r,
        ),
      },
    );
    expect(result).toEqual([R1]);
  });
});

// ── lt / gt / gte / lte predicates ───────────────────────────────────────

describe("comparison predicates on numbers", () => {
  it("lt selects resources below threshold", async () => {
    const result = await ids({ op: "lt", field: "score", value: 5.0 });
    expect(result).toEqual([R2]);
  });

  it("gt selects resources above threshold", async () => {
    const result = await ids({ op: "gt", field: "score", value: 6.0 });
    expect(result).toEqual([R1]);
  });

  it("gte includes the boundary", async () => {
    const result = await ids({ op: "gte", field: "score", value: 6.0 });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("lte includes the boundary", async () => {
    const result = await ids({ op: "lte", field: "score", value: 6.0 });
    expect(result).toContain(R2);
    expect(result).toContain(R3);
    expect(result).not.toContain(R1);
  });

  it("returns empty when field is missing", async () => {
    const result = await ids({ op: "lt", field: "nonexistent", value: 100 });
    expect(result).toEqual([]);
  });
});

describe("comparison predicates on dates (intrinsic)", () => {
  it("gt on createdAt filters by ISO date string", async () => {
    const result = await ids({
      op: "gt",
      field: "createdAt",
      value: "2024-02-01T00:00:00.000Z",
    });
    expect(result).toContain(R2);
    expect(result).toContain(R3);
    expect(result).not.toContain(R1);
  });

  it("lt on updatedAt filters by ISO date string", async () => {
    const result = await ids({
      op: "lt",
      field: "updatedAt",
      value: "2024-07-01T00:00:00.000Z",
    });
    expect(result).toEqual([R1]);
  });
});

// ── in predicate ──────────────────────────────────────────────────────────

describe("in predicate", () => {
  it("matches select-style field against value array", async () => {
    const result = await ids({
      op: "in",
      field: "type",
      value: ["text", "audio"],
    });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("matches resource-ref field by UUID strings in array", async () => {
    const result = await ids({ op: "in", field: "pov", value: [R1, R2] });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
  });

  it("matches multiselect-style field (any overlap)", async () => {
    const result = await ids({
      op: "in",
      field: "statuses",
      value: ["published", "archived"],
    });
    expect(result).toEqual([R3]);
  });

  it("returns empty when no items match", async () => {
    const result = await ids({ op: "in", field: "type", value: ["audio"] });
    expect(result).toEqual([]);
  });

  it("returns empty when field is missing", async () => {
    const result = await ids({ op: "in", field: "nonexistent", value: ["x"] });
    expect(result).toEqual([]);
  });

  it("matches multi-resource-ref array element by name when predicate is a plain string", async () => {
    // Simulates the QueryBuilder chip storing a typed name rather than a ResourceRef UUID.
    // R1 has pov = { id: R2, name: "Bob" } — querying by name "Bob" should match.
    const result = await ids({ op: "in", field: "pov", value: "Bob" });
    expect(result).toContain(R1);
    expect(result).not.toContain(R2);
    expect(result).not.toContain(R3);
  });

  it("name matching is case-insensitive", async () => {
    const result = await ids({ op: "in", field: "pov", value: "bob" });
    expect(result).toContain(R1);
  });

  it("matches a ResourceRef element in an array by name string predicate", async () => {
    // R1 has tags = [{ id: TAG_1, name: "Action" }, { id: TAG_2, name: "Drama" }]
    const result = await ids({ op: "in", field: "tags", value: "Action" });
    expect(result).toContain(R1);
    expect(result).not.toContain(R2);
  });
});

// ── Tags conditions saved before the Tags chip offered tags (Feature 86 D-19, FR-21) ──
// Pinning tests: a stored condition in either older value form must keep
// evaluating to the same resources after the chip's option source changed.
// The evaluator was not changed by the fix.

describe("tags condition saved in an earlier value form", () => {
  it("an array of { id, name } references matches the resources holding those tags", async () => {
    const result = await ids({
      op: "in",
      field: "tags",
      value: [{ id: TAG_2, name: "Drama" }],
    });
    expect(result).toEqual([R3]);
  });

  it("an array of plain strings matches the resources holding those tags", async () => {
    const result = await ids({ op: "in", field: "tags", value: ["Drama"] });
    expect(result).toEqual([R3]);
  });
});

// ── exists predicate ──────────────────────────────────────────────────────

describe("exists predicate", () => {
  it("returns resources where field has a non-null value", async () => {
    const result = await ids({ op: "exists", field: "pov" });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("returns empty for a field absent from all sidecars", async () => {
    const result = await ids({ op: "exists", field: "completely-missing" });
    expect(result).toEqual([]);
  });

  it("returns empty when field is null", async () => {
    const result = await ids({ op: "exists", field: "pov" });
    // R2 has pov: null, should not be in result
    expect(result).not.toContain(R2);
  });

  it("returns empty when statuses is an empty array", async () => {
    const result = await ids({ op: "exists", field: "statuses" });
    // r2 has statuses: [] on resource, so the intrinsic returns []
    expect(result).not.toContain(R2);
  });

  it("matches intrinsic field when it has a value", async () => {
    const result = await ids({ op: "exists", field: "folderId" });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });
});

// ── contains / matches predicates ────────────────────────────────────────

describe("contains predicate (text fields)", () => {
  it("matches case-insensitively", async () => {
    const result = await ids({
      op: "contains",
      field: "title",
      value: "CHAPTER",
    });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("matches substring within longer string", async () => {
    const result = await ids({
      op: "contains",
      field: "notes",
      value: "dragon",
    });
    expect(result).toEqual([R1]);
  });

  it("returns empty when no fields match", async () => {
    const result = await ids({ op: "contains", field: "title", value: "zzz" });
    expect(result).toEqual([]);
  });

  it("returns empty for non-string field", async () => {
    const result = await ids({
      op: "contains",
      field: "wordCount",
      value: "12",
    });
    expect(result).toEqual([]);
  });
});

describe("matches predicate (regex on text fields)", () => {
  it("matches valid regex pattern", async () => {
    const result = await ids({ op: "matches", field: "title", value: "^A" });
    expect(result).toContain(R1);
    expect(result).toContain(R2);
    expect(result).not.toContain(R3);
  });

  it("returns empty for non-matching regex", async () => {
    const result = await ids({ op: "matches", field: "title", value: "^ZZZ" });
    expect(result).toEqual([]);
  });

  it("returns empty for invalid regex without throwing", async () => {
    const result = await ids({
      op: "matches",
      field: "title",
      value: "[invalid",
    });
    expect(result).toEqual([]);
  });
});

// ── linksTo / linkedFrom predicates ──────────────────────────────────────

describe("linksTo predicate", () => {
  it("matches resources that link to the specified id", async () => {
    const result = await ids({ op: "linksTo", id: R2 });
    expect(result).toEqual([R1]);
  });

  it("returns empty when nothing links to the specified id", async () => {
    const result = await ids({ op: "linksTo", id: TAG_1 });
    expect(result).toEqual([]);
  });
});

describe("linkedFrom predicate", () => {
  it("matches resources that are linked from the specified id", async () => {
    const result = await ids({ op: "linkedFrom", id: R1 });
    expect(result).toContain(R2);
    expect(result).toContain(R3);
  });

  it("returns empty when the source has no outgoing links", async () => {
    const result = await ids({ op: "linkedFrom", id: R3 });
    expect(result).toEqual([]);
  });
});

// ── boolean composition ───────────────────────────────────────────────────

describe("and combinator", () => {
  it("returns resources matching all children", async () => {
    const result = await ids({
      op: "and",
      children: [
        { op: "eq", field: "type", value: "text" },
        { op: "gt", field: "score", value: 7.0 },
      ],
    });
    expect(result).toEqual([R1]);
  });

  it("returns empty when no resource satisfies all conditions", async () => {
    const result = await ids({
      op: "and",
      children: [
        { op: "eq", field: "type", value: "image" },
        { op: "gt", field: "wordCount", value: 500 },
      ],
    });
    expect(result).toEqual([]);
  });

  it("returns all resources for empty children list", async () => {
    const result = await ids({ op: "and", children: [] });
    expect(result).toHaveLength(3);
  });
});

describe("or combinator", () => {
  it("returns resources matching any child", async () => {
    const result = await ids({
      op: "or",
      children: [
        { op: "eq", field: "type", value: "image" },
        { op: "lt", field: "wordCount", value: 300 },
      ],
    });
    expect(result).toContain(R2);
  });

  it("returns empty for empty children list", async () => {
    const result = await ids({ op: "or", children: [] });
    expect(result).toEqual([]);
  });
});

describe("not combinator", () => {
  it("inverts the child predicate", async () => {
    const result = await ids({
      op: "not",
      child: { op: "eq", field: "type", value: "text" },
    });
    expect(result).toEqual([R2]);
  });

  it("not of a false predicate matches everything", async () => {
    const result = await ids({
      op: "not",
      child: { op: "eq", field: "type", value: "audio" },
    });
    expect(result).toHaveLength(3);
  });
});

describe("nested boolean composition", () => {
  it("and(or(...), ...) composes correctly", async () => {
    const result = await ids({
      op: "and",
      children: [
        {
          op: "or",
          children: [
            { op: "eq", field: "type", value: "text" },
            { op: "eq", field: "type", value: "image" },
          ],
        },
        { op: "gt", field: "score", value: 7.0 },
      ],
    });
    expect(result).toEqual([R1]);
  });
});

// ── ref node — no resolveRef (backward compat) ────────────────────────────

describe("ref node — no resolveRef", () => {
  it("throws EvaluatorNotImplementedError when resolveRef is not provided", async () => {
    await expect(ids({ op: "ref", id: "some-saved-query-id" })).rejects.toThrow(
      EvaluatorNotImplementedError,
    );
  });
});

// ── ref node — with resolveRef ─────────────────────────────────────────────

const Q_TEXT = "q1111111-0000-4000-a000-000000000001";
const Q_IMAGE = "q2222222-0000-4000-a000-000000000002";
const Q_MISSING = "qmissing-0000-4000-a000-000000000099";

/** Simple resolveRef that returns canned definitions for known query IDs. */
function makeResolver(
  entries: Record<string, QueryAST>,
): (id: string) => Promise<QueryAST | null> {
  return async (id) => entries[id] ?? null;
}

describe("ref node — with resolveRef", () => {
  it("transparently splices a single-hop ref", async () => {
    const resolveRef = makeResolver({
      [Q_TEXT]: { op: "eq", field: "type", value: "text" },
    });
    const result = await evaluate(
      { op: "ref", id: Q_TEXT },
      input({ resolveRef }),
    );
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("splices a ref nested inside an `and` combinator", async () => {
    const resolveRef = makeResolver({
      [Q_TEXT]: { op: "eq", field: "type", value: "text" },
    });
    // and([ref(Q_TEXT), eq(active, true)]) — text resources where active=true
    const result = await evaluate(
      {
        op: "and",
        children: [
          { op: "ref", id: Q_TEXT },
          { op: "eq", field: "active", value: true },
        ],
      },
      input({ resolveRef }),
    );
    expect(result).toContain(R1); // text + active=true
    expect(result).toContain(R3); // text + active=true
    expect(result).not.toContain(R2); // image
  });

  it("splices a ref nested inside a `not` combinator", async () => {
    const resolveRef = makeResolver({
      [Q_TEXT]: { op: "eq", field: "type", value: "text" },
    });
    // not(ref(Q_TEXT)) — non-text resources
    const result = await evaluate(
      { op: "not", child: { op: "ref", id: Q_TEXT } },
      input({ resolveRef }),
    );
    expect(result).toContain(R2);
    expect(result).not.toContain(R1);
    expect(result).not.toContain(R3);
  });

  it("resolves a two-hop chain (A refs B which is a leaf)", async () => {
    const resolveRef = makeResolver({
      [Q_TEXT]: { op: "ref", id: Q_IMAGE },
      [Q_IMAGE]: { op: "eq", field: "type", value: "image" },
    });
    const result = await evaluate(
      { op: "ref", id: Q_TEXT },
      input({ resolveRef }),
    );
    expect(result).toEqual([R2]);
  });

  it("throws QueryCycleError for a direct self-cycle (A → A)", async () => {
    const resolveRef = makeResolver({ [Q_TEXT]: { op: "ref", id: Q_TEXT } });
    await expect(
      evaluate({ op: "ref", id: Q_TEXT }, input({ resolveRef })),
    ).rejects.toThrow(QueryCycleError);
  });

  it("throws QueryCycleError for a two-node cycle (A → B → A)", async () => {
    const resolveRef = makeResolver({
      [Q_TEXT]: { op: "ref", id: Q_IMAGE },
      [Q_IMAGE]: { op: "ref", id: Q_TEXT },
    });
    await expect(
      evaluate({ op: "ref", id: Q_TEXT }, input({ resolveRef })),
    ).rejects.toThrow(QueryCycleError);
  });

  it("QueryCycleError message includes the cycle path", async () => {
    const resolveRef = makeResolver({
      [Q_TEXT]: { op: "ref", id: Q_IMAGE },
      [Q_IMAGE]: { op: "ref", id: Q_TEXT },
    });
    const err = await evaluate(
      { op: "ref", id: Q_TEXT },
      input({ resolveRef }),
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(QueryCycleError);
    const msg = (err as QueryCycleError).message;
    expect(msg).toContain(Q_TEXT);
    expect(msg).toContain(Q_IMAGE);
  });

  it("throws a descriptive Error when the ref target is not found", async () => {
    const resolveRef = makeResolver({});
    await expect(
      evaluate({ op: "ref", id: Q_MISSING }, input({ resolveRef })),
    ).rejects.toThrow(/not found/i);
  });
});

describe("param node", () => {
  it("throws EvaluatorNotImplementedError", async () => {
    await expect(ids({ op: "param", name: "myParam" })).rejects.toThrow(
      EvaluatorNotImplementedError,
    );
  });
});

// ── intrinsic field coverage ──────────────────────────────────────────────

describe("intrinsic fields — evaluator integration", () => {
  it("wordCount intrinsic: lt matches TextResource below threshold", async () => {
    const TXT_ID = "text-r-wc-1";
    const txtResource: ResourceBase = {
      ...r1,
      id: TXT_ID,
      type: "text",
      wordCount: 800,
    } as ResourceBase;
    const result = await evaluate(
      { op: "lt", field: "wordCount", value: 1000 },
      input({
        resources: [txtResource, r2],
        sidecars: { [TXT_ID]: {}, [R2]: {} },
      }),
    );
    expect(result).toContain(TXT_ID);
    expect(result).not.toContain(R2); // image — wordCount intrinsic returns null
  });

  it("statuses intrinsic with `in` predicate", async () => {
    const result = await ids({ op: "in", field: "statuses", value: ["draft"] });
    expect(result).toContain(R1);
    expect(result).not.toContain(R2);
    expect(result).not.toContain(R3);
  });

  it("tags intrinsic with `in` predicate", async () => {
    const result = await ids({ op: "in", field: "tags", value: [TAG_2] });
    expect(result).toContain(R3);
    expect(result).not.toContain(R1);
    expect(result).not.toContain(R2);
  });

  it("linksTo intrinsic via linksTo predicate node", async () => {
    const result = await ids({ op: "linksTo", id: R3 });
    expect(result).toEqual([R1]);
  });

  it("linkedFrom intrinsic via linkedFrom predicate node", async () => {
    const result = await ids({ op: "linkedFrom", id: R2 });
    expect(result).toEqual([R1]);
  });

  it("mentions intrinsic with `in` predicate returns exactly the resources mentioning the entity", async () => {
    const result = await ids({
      op: "in",
      field: "mentions",
      value: [ENTITY_A],
    });
    expect(result).toEqual(expect.arrayContaining([R1, R3]));
    expect(result).toHaveLength(2);
    expect(result).not.toContain(R2);
  });

  it("mentions intrinsic with `in` predicate for a different entity", async () => {
    const result = await ids({
      op: "in",
      field: "mentions",
      value: [ENTITY_B],
    });
    expect(result).toEqual([R2]);
  });

  it("mentions intrinsic returns no resources for an entity with no mentions", async () => {
    const result = await ids({
      op: "in",
      field: "mentions",
      value: ["unmentioned-entity-uuid"],
    });
    expect(result).toEqual([]);
  });
});

// ── charCount intrinsic ────────────────────────────────────────────────────

describe("charCount intrinsic (TextResource)", () => {
  const CC_ID = "text-r-cc-1";
  const charResource: ResourceBase = {
    ...r1,
    id: CC_ID,
    type: "text",
    charCount: 4200,
  } as ResourceBase;

  it("gt matches TextResource above threshold", async () => {
    const result = await evaluate(
      { op: "gt", field: "charCount", value: 4000 },
      input({
        resources: [charResource, r2],
        sidecars: { [CC_ID]: {}, [R2]: {} },
      }),
    );
    expect(result).toContain(CC_ID);
    expect(result).not.toContain(R2);
  });

  it("returns empty for non-text resources", async () => {
    const result = await evaluate(
      { op: "lt", field: "charCount", value: 99999 },
      input({ resources: [r2], sidecars: { [R2]: {} } }),
    );
    expect(result).toEqual([]);
  });
});

// ── not(contains) — does-not-contain ─────────────────────────────────────

describe("not(contains) — does-not-contain", () => {
  it("excludes resources whose field contains the term", async () => {
    const result = await ids({
      op: "not",
      child: { op: "contains", field: "title", value: "chapter" },
    });
    expect(result).toEqual([R2]); // only "A short note" lacks "chapter"
  });

  it("includes resources with a missing field (not contains → true)", async () => {
    const result = await ids({
      op: "not",
      child: { op: "contains", field: "notes", value: "dragon" },
    });
    expect(result).toContain(R2); // notes absent → contains false → not true
    expect(result).toContain(R3); // notes absent
    expect(result).not.toContain(R1); // "Contains dragon reference"
  });
});

// ── not(in) — is-none-of / includes-none-of ───────────────────────────────

describe("not(in) — is-none-of (scalar) and includes-none-of (array)", () => {
  it("scalar: excludes resources whose field value is in the array", async () => {
    const result = await ids({
      op: "not",
      child: { op: "in", field: "type", value: ["text"] },
    });
    expect(result).toEqual([R2]);
  });

  it("multiselect: excludes resources with any matching element", async () => {
    const result = await ids({
      op: "not",
      child: { op: "in", field: "statuses", value: ["published"] },
    });
    expect(result).toContain(R1); // statuses: ["draft","revised"]
    expect(result).toContain(R2); // statuses: [] → evalIn false → not true
    expect(result).not.toContain(R3); // statuses: ["published"]
  });
});

// ── and([gte, lte]) — is-between ──────────────────────────────────────────

describe("and([gte, lte]) — is-between range", () => {
  it("number: selects resources within inclusive range", async () => {
    const result = await ids({
      op: "and",
      children: [
        { op: "gte", field: "score", value: 4.0 },
        { op: "lte", field: "score", value: 7.0 },
      ],
    });
    expect(result).toEqual([R3]); // 6.0 ∈ [4, 7]; R1=8.5 > 7; R2=3.0 < 4
  });

  it("date: selects resources within date range", async () => {
    const result = await ids({
      op: "and",
      children: [
        { op: "gte", field: "createdAt", value: "2024-02-01T00:00:00.000Z" },
        { op: "lte", field: "createdAt", value: "2024-04-30T00:00:00.000Z" },
      ],
    });
    expect(result).toEqual([R2]); // 2024-03-01 is in range; R1=2024-01-01; R3=2024-05-01
  });

  it("excludes all when range is inverted (gte > lte)", async () => {
    const result = await ids({
      op: "and",
      children: [
        { op: "gte", field: "score", value: 10 },
        { op: "lte", field: "score", value: 1 },
      ],
    });
    expect(result).toEqual([]);
  });
});

// ── multi-resource-ref patterns for tags ──────────────────────────────────
// Fixture: R1→[TAG_1], R3→[TAG_1,TAG_2], R2→[]

describe("multi-resource-ref: includes-all-of / includes-any-of / includes-none-of via tags", () => {
  it("and([in,in]) — both tags required (includes-all-of)", async () => {
    const result = await ids({
      op: "and",
      children: [
        { op: "in", field: "tags", value: [TAG_1] },
        { op: "in", field: "tags", value: [TAG_2] },
      ],
    });
    expect(result).toEqual([R3]); // Only R3 has both TAG_1 and TAG_2
  });

  it("or([in,in]) — either tag matches (includes-any-of)", async () => {
    const result = await ids({
      op: "or",
      children: [
        { op: "in", field: "tags", value: [TAG_1] },
        { op: "in", field: "tags", value: [TAG_2] },
      ],
    });
    expect(result).toContain(R1); // has TAG_1
    expect(result).toContain(R3); // has both
    expect(result).not.toContain(R2); // no tags
  });

  it("not(or([in,in])) — neither tag (includes-none-of)", async () => {
    const result = await ids({
      op: "not",
      child: {
        op: "or",
        children: [
          { op: "in", field: "tags", value: [TAG_1] },
          { op: "in", field: "tags", value: [TAG_2] },
        ],
      },
    });
    expect(result).toEqual([R2]); // R2 has no tags
  });

  it("exists on tags returns false for resources with no assignments", async () => {
    const result = await ids({ op: "exists", field: "tags" });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("not(exists) on tags matches resources with no tag assignments", async () => {
    const result = await ids({
      op: "not",
      child: { op: "exists", field: "tags" },
    });
    expect(result).toEqual([R2]);
  });
});

// ── saved all-of shape over a multiselect field (Feature 86, D-16) ────────

describe("and[in(field, [Alpha, Beta])] over a multiselect field", () => {
  const SCENE_A = "bbbbbbbb-0000-4000-a000-00000000000a";
  const SCENE_B = "bbbbbbbb-0000-4000-a000-00000000000b";
  const SCENE_C = "bbbbbbbb-0000-4000-a000-00000000000c";
  const SCENE_D = "bbbbbbbb-0000-4000-a000-00000000000d";

  function scene(id: string, name: string, orderIndex: number): ResourceBase {
    return {
      id,
      slug: name.toLowerCase().replace(/ /g, "-"),
      name,
      type: "text",
      folderId: null,
      orderIndex,
      statuses: [],
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
    };
  }

  const sceneResources: ResourceBase[] = [
    scene(SCENE_A, "Scene A", 0),
    scene(SCENE_B, "Scene B", 1),
    scene(SCENE_C, "Scene C", 2),
    scene(SCENE_D, "Scene D", 3),
  ];

  const sceneSidecars: Record<string, Record<string, MetadataValue>> = {
    [SCENE_A]: { characters: ["Alpha", "Beta"] },
    [SCENE_B]: { characters: ["Alpha"] },
    [SCENE_C]: { characters: ["Beta"] },
    [SCENE_D]: {},
  };

  it("returns only Scene A for the saved all-of shape", async () => {
    const result = await ids(
      {
        op: "and",
        children: [{ op: "in", field: "characters", value: ["Alpha", "Beta"] }],
      },
      { resources: sceneResources, sidecars: sceneSidecars },
    );
    expect(result).toEqual([SCENE_A]);
  });
});

// ── Feature 86 FR-7: shapes the and-of-one-in reading must leave unchanged ─

describe("in / and / or / not shapes around the and-of-one-in reading (FR-7 pinning)", () => {
  const XID = "cccccccc-0000-4000-a000-0000000000a1";
  const YID = "cccccccc-0000-4000-a000-0000000000a2";
  const ids6 = [
    "dddddddd-0000-4000-a000-00000000000a",
    "dddddddd-0000-4000-a000-00000000000b",
    "dddddddd-0000-4000-a000-00000000000c",
    "dddddddd-0000-4000-a000-00000000000d",
    "dddddddd-0000-4000-a000-00000000000e",
    "dddddddd-0000-4000-a000-00000000000f",
  ];
  const [PA, PB, PC, PD, PE, PF] = ids6;
  const xena = { id: XID, name: "Xena" };
  const yara = { id: YID, name: "Yara" };

  const pinResources: ResourceBase[] = ids6.map((id, i) => ({
    id,
    slug: `pin-${i}`,
    name: `Pin ${i}`,
    type: "text" as const,
    folderId: null,
    orderIndex: i,
    statuses: [],
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  }));

  const pinSidecars: Record<string, Record<string, MetadataValue>> = {
    [PA]: { characters: ["Alpha", "Beta"], kind: "x", allies: [xena, yara] },
    [PB]: { characters: ["Alpha"], kind: "y", allies: [xena] },
    [PC]: { characters: ["Beta"], kind: "z", allies: [yara] },
    [PD]: {},
    [PE]: { characters: [], allies: [] },
    [PF]: { characters: ["Alpha", "Beta", "Gamma"], kind: "x" },
  };

  const run = (ast: QueryAST): Promise<string[]> =>
    ids(ast, { resources: pinResources, sidecars: pinSidecars });

  const inChars = (value: MetadataValue): QueryAST => ({
    op: "in",
    field: "characters",
    value,
  });

  it("bare in is any-of", async () => {
    expect(await run(inChars(["Alpha", "Beta"]))).toEqual([PA, PB, PC, PF]);
  });

  it("or of one in is any-of", async () => {
    expect(
      await run({ op: "or", children: [inChars(["Alpha", "Beta"])] }),
    ).toEqual([PA, PB, PC, PF]);
  });

  it("and of two ins reads each child as it does today", async () => {
    expect(
      await run({
        op: "and",
        children: [inChars(["Alpha"]), inChars(["Beta"])],
      }),
    ).toEqual([PA, PF]);
  });

  it("and of two ins, one carrying two values, reads each child as any-of", async () => {
    expect(
      await run({
        op: "and",
        children: [inChars(["Alpha", "Gamma"]), inChars(["Beta"])],
      }),
    ).toEqual([PA, PF]);
  });

  it("and of one non-in child is that child", async () => {
    expect(
      await run({
        op: "and",
        children: [{ op: "exists", field: "characters" }],
      }),
    ).toEqual([PA, PB, PC, PF]);
  });

  it("not of an in excludes any-of matches", async () => {
    expect(await run({ op: "not", child: inChars(["Alpha", "Beta"]) })).toEqual(
      [PD, PE],
    );
  });

  it("not of an or of in excludes any-of matches", async () => {
    expect(
      await run({
        op: "not",
        child: { op: "or", children: [inChars(["Alpha", "Beta"])] },
      }),
    ).toEqual([PD, PE]);
  });

  it("and of one in over a scalar-resolved select field is any-of", async () => {
    expect(
      await run({
        op: "and",
        children: [{ op: "in", field: "kind", value: ["x", "y"] }],
      }),
    ).toEqual([PA, PB, PF]);
  });

  it("and of one in over the intrinsic type field is any-of", async () => {
    expect(
      await run({
        op: "and",
        children: [{ op: "in", field: "type", value: ["text", "image"] }],
      }),
    ).toEqual(ids6);
    expect(
      await run({
        op: "and",
        children: [{ op: "in", field: "type", value: ["image", "audio"] }],
      }),
    ).toEqual([]);
  });

  it("and of one in with a single-element list matches resources holding it", async () => {
    expect(await run({ op: "and", children: [inChars(["Alpha"])] })).toEqual([
      PA,
      PB,
      PF,
    ]);
  });

  it("and of one in with an empty list matches nothing", async () => {
    expect(await run({ op: "and", children: [inChars([])] })).toEqual([]);
  });

  it("and of one in with a non-array value reads as a single value", async () => {
    expect(await run({ op: "and", children: [inChars("Alpha")] })).toEqual([
      PA,
      PB,
      PF,
    ]);
  });

  it("a resource with the field absent or an empty array does not match and[in]", async () => {
    const result = await run({
      op: "and",
      children: [inChars(["Alpha", "Beta"])],
    });
    expect(result).not.toContain(PD);
    expect(result).not.toContain(PE);
  });

  it("single-value matching against a resource-ref element uses id or case-insensitive name", async () => {
    const field = (value: MetadataValue): QueryAST => ({
      op: "and",
      children: [{ op: "in", field: "allies", value }],
    });
    expect(await run(field([XID]))).toEqual([PA, PB]);
    expect(await run(field(["xena"]))).toEqual([PA, PB]);
    expect(await run(field(["YARA"]))).toEqual([PA, PC]);
  });
});

// ── ResourceRef with id: null (deleted target) ────────────────────────────

describe("ResourceRef with id: null — deleted reference edge cases", () => {
  const deletedPov = { id: null as null, name: "Deleted Character" };
  const sidecarWithDeleted: Record<string, Record<string, MetadataValue>> = {
    ...sidecars,
    [R1]: { ...sidecars[R1], pov: deletedPov },
  };

  it("eq never matches a null-id ResourceRef", async () => {
    const result = await ids(
      { op: "eq", field: "pov", value: R2 },
      { sidecars: sidecarWithDeleted },
    );
    expect(result).not.toContain(R1);
  });

  it("exists returns true for a ResourceRef with null id (slot is populated)", async () => {
    const result = await ids(
      { op: "exists", field: "pov" },
      { sidecars: sidecarWithDeleted },
    );
    expect(result).toContain(R1); // {id:null, name:"..."} is a non-null object
  });

  it("in never matches a null-id ResourceRef against any candidate UUID", async () => {
    const result = await ids(
      { op: "in", field: "pov", value: [R1, R2] },
      { sidecars: sidecarWithDeleted },
    );
    expect(result).not.toContain(R1); // null id → no match
    expect(result).toContain(R3); // pov: { id: R1, name: "Alice" } → matches
  });

  it("ne returns false for null-id ref compared to any UUID (no match → ne is true)", async () => {
    const result = await ids(
      { op: "ne", field: "pov", value: R2 },
      { sidecars: sidecarWithDeleted },
    );
    expect(result).toContain(R1); // valuesEqual returns false → ne returns true
  });
});

// ── Additional intrinsic field coverage ───────────────────────────────────

describe("intrinsic fields — additional coverage", () => {
  it("ne on intrinsic type excludes matched resources", async () => {
    const result = await ids({ op: "ne", field: "type", value: "text" });
    expect(result).toEqual([R2]);
  });

  it("folderId: not(exists) matches root-level resources", async () => {
    const result = await ids({
      op: "not",
      child: { op: "exists", field: "folderId" },
    });
    expect(result).toEqual([R2]); // only R2 has folderId: null
  });

  it("folderId: in predicate matches resources in any listed folder", async () => {
    const OTHER_FOLDER = "ffffffff-0000-4000-a000-000000000002";
    const result = await ids({
      op: "in",
      field: "folderId",
      value: [FOLDER_A, OTHER_FOLDER],
    });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });

  it("updatedAt: undefined excluded from lt (compareValues returns null)", async () => {
    // r2 has updatedAt: undefined; r1 has 2024-06-01; r3 has 2024-07-01
    const result = await ids({
      op: "lt",
      field: "updatedAt",
      value: "2099-01-01T00:00:00.000Z",
    });
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2); // undefined → null → compareValues returns null → false
  });

  it("ne on missing field includes all resources", async () => {
    const result = await ids({
      op: "ne",
      field: "nonexistent",
      value: "anything",
    });
    expect(result).toEqual([R1, R2, R3]);
  });
});

// ── or result ordering and deduplication ─────────────────────────────────

describe("or result ordering", () => {
  it("result preserves resource order and contains no duplicates", async () => {
    const result = await ids({
      op: "or",
      children: [
        { op: "eq", field: "type", value: "text" },
        { op: "gt", field: "score", value: 5.0 },
      ],
    });
    // R1: text + score 8.5 → matches both; should appear once
    // R2: image + score 3.0 → matches neither
    // R3: text + score 6.0 → matches both
    const uniqueSet = new Set(result);
    expect(uniqueSet.size).toBe(result.length);
    expect(result).toContain(R1);
    expect(result).toContain(R3);
    expect(result).not.toContain(R2);
  });
});

// ── exists semantics across value types ───────────────────────────────────

describe("exists semantics across value types", () => {
  it("empty string is not considered 'exists'", async () => {
    const emptyStrSidecars: Record<string, Record<string, MetadataValue>> = {
      ...sidecars,
      [R1]: { ...sidecars[R1], title: "" },
    };
    const result = await ids(
      { op: "exists", field: "title" },
      { sidecars: emptyStrSidecars },
    );
    expect(result).not.toContain(R1);
    expect(result).toContain(R2);
  });

  it("boolean false is considered 'exists' (field is set, just false)", async () => {
    const result = await ids({ op: "exists", field: "active" });
    expect(result).toContain(R1); // active: true
    expect(result).toContain(R2); // active: false — still exists
    expect(result).toContain(R3); // active: true — also exists
  });

  it("not(exists) — is-empty — matches missing and null fields", async () => {
    const result = await ids({
      op: "not",
      child: { op: "exists", field: "pov" },
    });
    expect(result).toContain(R2); // pov: null
    expect(result).not.toContain(R1); // pov: { id: R2, name: "Bob" }
    expect(result).not.toContain(R3); // pov: { id: R1, name: "Alice" }
  });

  it("not(exists) matches resources where field is absent from sidecar", async () => {
    // notes field only exists for R1
    const result = await ids({
      op: "not",
      child: { op: "exists", field: "notes" },
    });
    expect(result).toContain(R2);
    expect(result).toContain(R3);
    expect(result).not.toContain(R1);
  });
});

// ── Feature 86 D-17: a resource created minutes ago, date predicates on createdAt ─

describe("createdAt predicates on a resource created 3 minutes before the evaluation time (D-17)", () => {
  const FRESH = "eeeeeeee-0000-4000-a000-0000000000f1";
  // 2026-03-10 11:00 in America/New_York; evaluated 3 minutes later.
  const CREATED_AT = "2026-03-10T15:00:00.000Z";
  const EVALUATION_TIME = new Date("2026-03-10T15:03:00.000Z");
  const CREATION_DAY = "2026-03-10";

  const fresh: ResourceBase = {
    id: FRESH,
    slug: "fresh",
    name: "Fresh",
    type: "text",
    folderId: null,
    orderIndex: 0,
    statuses: [],
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  };

  let previousTz: string | undefined;
  beforeAll(() => {
    previousTz = process.env.TZ;
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  });

  const run = (ast: QueryAST): Promise<string[]> =>
    ids(ast, {
      resources: [fresh],
      sidecars: {},
      evaluationTime: EVALUATION_TIME,
    });

  it("returns a resource created 3 minutes ago for gte 1 days on createdAt", async () => {
    const result = await run({
      op: "gte",
      field: "createdAt",
      value: { amount: 1, unit: "days" },
    });
    expect(result).toEqual([FRESH]);
  });

  it("returns a resource created 3 minutes ago for eq of its creation day on createdAt", async () => {
    const result = await run({
      op: "eq",
      field: "createdAt",
      value: CREATION_DAY,
    });
    expect(result).toEqual([FRESH]);
  });
});

// ── Feature 86 D-17 / FR-15: eq of a day on the intrinsic timestamps ───────

describe("eq of a YYYY-MM-DD value on createdAt and updatedAt compares by local calendar day (FR-15)", () => {
  let previousTz: string | undefined;
  beforeAll(() => {
    previousTz = process.env.TZ;
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  });

  // America/New_York is UTC-4 on 2026-03-10 (DST began 2026-03-08).
  // Local midnight starting 2026-03-10 is 2026-03-10T04:00:00.000Z.
  const BEFORE_MIDNIGHT = "eeeeeeee-0000-4000-a000-0000000000b1"; // 03-09 23:59 local
  const AFTER_MIDNIGHT = "eeeeeeee-0000-4000-a000-0000000000b2"; // 03-10 00:01 local
  const END_OF_DAY = "eeeeeeee-0000-4000-a000-0000000000b3"; // 03-10 23:59 local
  const NEXT_DAY = "eeeeeeee-0000-4000-a000-0000000000b4"; // 03-11 00:01 local
  const STAMPS: Record<string, string> = {
    [BEFORE_MIDNIGHT]: "2026-03-10T03:59:00.000Z",
    [AFTER_MIDNIGHT]: "2026-03-10T04:01:00.000Z",
    [END_OF_DAY]: "2026-03-11T03:59:00.000Z",
    [NEXT_DAY]: "2026-03-11T04:01:00.000Z",
  };

  function at(id: string): ResourceBase {
    return {
      id,
      slug: id,
      name: id,
      type: "text",
      folderId: null,
      orderIndex: 0,
      statuses: [],
      createdAt: STAMPS[id],
      updatedAt: STAMPS[id],
    };
  }
  const resources = Object.keys(STAMPS).map(at);

  const day = (field: string, value: string): Promise<string[]> =>
    ids({ op: "eq", field, value }, { resources, sidecars: {} });

  for (const field of ["createdAt", "updatedAt"]) {
    it(`${field}: 2026-03-10 returns the minute after local midnight through 23:59, not the minute before or the next day`, async () => {
      expect(await day(field, "2026-03-10")).toEqual([
        AFTER_MIDNIGHT,
        END_OF_DAY,
      ]);
    });
    it(`${field}: 2026-03-09 returns the minute before local midnight on the neighbouring day only`, async () => {
      expect(await day(field, "2026-03-09")).toEqual([BEFORE_MIDNIGHT]);
    });
    it(`${field}: 2026-03-11 returns the minute after local midnight on the next day only`, async () => {
      expect(await day(field, "2026-03-11")).toEqual([NEXT_DAY]);
    });
  }

  it("a custom date field holding a date-only string keeps string equality", async () => {
    const r = at(AFTER_MIDNIGHT);
    const result = await ids(
      { op: "eq", field: "due", value: "2026-03-10" },
      {
        resources: [r, at(NEXT_DAY)],
        sidecars: {
          [AFTER_MIDNIGHT]: { due: "2026-03-10" },
          [NEXT_DAY]: { due: "2026-03-10T04:01:00.000Z" },
        },
      },
    );
    expect(result).toEqual([AFTER_MIDNIGHT]);
  });

  it("a text field holding a timestamp-shaped string keeps string equality", async () => {
    const result = await ids(
      { op: "eq", field: "note", value: "2026-03-10" },
      {
        resources: [at(AFTER_MIDNIGHT), at(NEXT_DAY)],
        sidecars: {
          [AFTER_MIDNIGHT]: { note: "2026-03-10T04:01:00.000Z" },
          [NEXT_DAY]: { note: "2026-03-10" },
        },
      },
    );
    expect(result).toEqual([NEXT_DAY]);
  });

  it("eq of a full timestamp on createdAt stays exact string equality", async () => {
    expect(await day("createdAt", STAMPS[AFTER_MIDNIGHT])).toEqual([
      AFTER_MIDNIGHT,
    ]);
  });
});

// ── Feature 86 FR-16 (b): before / after / between on createdAt, updatedAt ──

describe("lt, gt, gte, lte of a YYYY-MM-DD value on createdAt and updatedAt compare by local calendar day (FR-16, FR-35)", () => {
  let previousTz: string | undefined;
  beforeAll(() => {
    previousTz = process.env.TZ;
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  });

  // America/New_York is UTC-4 from 2026-03-08. Local days around 2026-03-10.
  const A = "eeeeeeee-0000-4000-a000-0000000000c1"; // 03-09 23:59 local
  const B = "eeeeeeee-0000-4000-a000-0000000000c2"; // 03-10 00:01 local
  const C = "eeeeeeee-0000-4000-a000-0000000000c3"; // 03-10 23:59 local
  const D = "eeeeeeee-0000-4000-a000-0000000000c4"; // 03-11 00:01 local
  const E = "eeeeeeee-0000-4000-a000-0000000000c5"; // 03-08 00:01 local
  const STAMPS: Record<string, string> = {
    [A]: "2026-03-10T03:59:00.000Z",
    [B]: "2026-03-10T04:01:00.000Z",
    [C]: "2026-03-11T03:59:00.000Z",
    [D]: "2026-03-11T04:01:00.000Z",
    [E]: "2026-03-08T05:01:00.000Z",
  };
  const resources: ResourceBase[] = Object.keys(STAMPS).map((id) => ({
    id,
    slug: id,
    name: id,
    type: "text",
    folderId: null,
    orderIndex: 0,
    statuses: [],
    createdAt: STAMPS[id],
    updatedAt: STAMPS[id],
  }));
  const run = (ast: QueryAST): Promise<string[]> =>
    ids(ast, { resources, sidecars: {} });
  const between = (field: string, x: string, y: string): QueryAST => ({
    op: "and",
    children: [
      { op: "gte", field, value: x },
      { op: "lte", field, value: y },
    ],
  });

  for (const field of ["createdAt", "updatedAt"]) {
    it(`${field}: is before 2026-03-10 returns earlier days including 23:59 the day before, not day D`, async () => {
      expect(await run({ op: "lt", field, value: "2026-03-10" })).toEqual(
        [A, E].sort(),
      );
    });
    it(`${field}: is after 2026-03-10 returns later days only, not day D and not the day before`, async () => {
      expect(await run({ op: "gt", field, value: "2026-03-10" })).toEqual([D]);
    });
    it(`${field}: is between 2026-03-09 and 2026-03-10 includes both end days`, async () => {
      expect(await run(between(field, "2026-03-09", "2026-03-10"))).toEqual(
        [A, B, C].sort(),
      );
    });
    it(`${field}: is between 2026-03-10 and 2026-03-10 returns the whole of that day`, async () => {
      expect(await run(between(field, "2026-03-10", "2026-03-10"))).toEqual(
        [B, C].sort(),
      );
    });
    it(`${field}: gte and lte of the same day include that day at both ends`, async () => {
      expect(await run({ op: "gte", field, value: "2026-03-10" })).toEqual(
        [B, C, D].sort(),
      );
      expect(await run({ op: "lte", field, value: "2026-03-10" })).toEqual(
        [A, B, C, E].sort(),
      );
    });
    it(`${field}: a full-timestamp comparison value keeps exact comparison`, async () => {
      expect(
        await run({ op: "lt", field, value: "2026-03-10T04:01:00.000Z" }),
      ).toEqual([A, E].sort());
      expect(
        await run({ op: "gt", field, value: "2026-03-10T04:01:00.000Z" }),
      ).toEqual([C, D].sort());
    });
  }

  it("a custom date field holding date-only strings keeps string comparison", async () => {
    const result = await ids(
      {
        op: "and",
        children: [
          { op: "gte", field: "due", value: "2026-03-09" },
          { op: "lte", field: "due", value: "2026-03-10" },
        ],
      },
      {
        resources,
        sidecars: {
          [A]: { due: "2026-03-09" },
          [B]: { due: "2026-03-10" },
          [C]: { due: "2026-03-11" },
          [D]: { due: "2026-03-08" },
        },
      },
    );
    expect(result).toEqual([A, B].sort());
  });
});

// ── Feature 86 D-17: relative-date gte ("in the last") ────────────────────

describe("gte with a relative-date object (D-17, FR-11..FR-14)", () => {
  let previousTz: string | undefined;
  beforeAll(() => {
    previousTz = process.env.TZ;
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  });

  const INSIDE = "eeeeeeee-0000-4000-a000-0000000000a1";
  const OUTSIDE = "eeeeeeee-0000-4000-a000-0000000000a2";

  function stamped(id: string, when: Date | string | undefined): ResourceBase {
    return {
      id,
      slug: id,
      name: id,
      type: "text",
      folderId: null,
      orderIndex: 0,
      statuses: [],
      createdAt: when instanceof Date ? when.toISOString() : (when ?? ""),
      updatedAt: when instanceof Date ? when.toISOString() : when,
    };
  }

  /** Evaluates `gte createdAt {amount, unit}`; returns [inside?, outside?]. */
  async function insideOutside(
    now: Date,
    amount: number,
    unit: string,
    inside: Date,
    outside: Date,
  ): Promise<[boolean, boolean]> {
    const result = await evaluate(
      {
        op: "gte",
        field: "createdAt",
        value: { amount, unit } as unknown as MetadataValue,
      },
      {
        resources: [stamped(INSIDE, inside), stamped(OUTSIDE, outside)],
        sidecars: {},
        context: ctx,
        evaluationTime: now,
      },
    );
    return [result.includes(INSIDE), result.includes(OUTSIDE)];
  }

  const MIN = 60 * 1000;
  const NOW = new Date("2026-03-10T15:00:00.000Z");
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const before = (ms: number): Date => new Date(NOW.getTime() - ms);

  it("1 day: 24 hours back is the boundary", async () => {
    expect(
      await insideOutside(NOW, 1, "days", before(DAY - MIN), before(DAY + MIN)),
    ).toEqual([true, false]);
  });

  it("7 days: 7 x 24 hours back is the boundary", async () => {
    expect(
      await insideOutside(
        NOW,
        7,
        "days",
        before(7 * DAY - MIN),
        before(7 * DAY + MIN),
      ),
    ).toEqual([true, false]);
  });

  it("1 week: 7 x 24 hours back is the boundary", async () => {
    expect(
      await insideOutside(
        NOW,
        1,
        "weeks",
        before(7 * DAY - MIN),
        before(7 * DAY + MIN),
      ),
    ).toEqual([true, false]);
  });

  it("1 month: the same local time one calendar month earlier is the boundary", async () => {
    const now = new Date(2026, 2, 10, 11, 0);
    expect(
      await insideOutside(
        now,
        1,
        "months",
        new Date(2026, 1, 10, 11, 1),
        new Date(2026, 1, 10, 10, 59),
      ),
    ).toEqual([true, false]);
  });

  it("the evaluation instant itself matches (upper bound inclusive)", async () => {
    expect(await insideOutside(NOW, 1, "days", NOW, NOW)).toEqual([true, true]);
  });

  describe("a month span is clamped to the end of the earlier month", () => {
    // Built inside each test, after beforeAll has set TZ, so the local-time
    // dates and the evaluator use the same zone whatever zone the runner has.
    const cases: Array<[string, () => Date, () => Date]> = [
      [
        "31 March 2026 -> 28 February",
        () => new Date(2026, 2, 31, 12, 0),
        () => new Date(2026, 1, 28, 12, 0),
      ],
      [
        "30 March 2026 -> 28 February",
        () => new Date(2026, 2, 30, 12, 0),
        () => new Date(2026, 1, 28, 12, 0),
      ],
      [
        "29 March 2026 -> 28 February",
        () => new Date(2026, 2, 29, 12, 0),
        () => new Date(2026, 1, 28, 12, 0),
      ],
      [
        "31 March 2028 -> 29 February (leap)",
        () => new Date(2028, 2, 31, 12, 0),
        () => new Date(2028, 1, 29, 12, 0),
      ],
      [
        "30 March 2028 -> 29 February (leap)",
        () => new Date(2028, 2, 30, 12, 0),
        () => new Date(2028, 1, 29, 12, 0),
      ],
      [
        "29 March 2028 -> 29 February (leap)",
        () => new Date(2028, 2, 29, 12, 0),
        () => new Date(2028, 1, 29, 12, 0),
      ],
      [
        "31 May 2026 -> 30 April",
        () => new Date(2026, 4, 31, 12, 0),
        () => new Date(2026, 3, 30, 12, 0),
      ],
      [
        "31 January 2026 -> 31 December 2025",
        () => new Date(2026, 0, 31, 12, 0),
        () => new Date(2025, 11, 31, 12, 0),
      ],
    ];
    for (const [name, nowAt, boundaryAt] of cases) {
      it(name, async () => {
        const now = nowAt();
        const boundary = boundaryAt();
        expect(
          await insideOutside(
            now,
            1,
            "months",
            new Date(boundary.getTime() + MIN),
            new Date(boundary.getTime() - MIN),
          ),
        ).toEqual([true, false]);
      });
    }
  });

  it("does not match a date after the evaluation time (2099)", async () => {
    expect(
      await insideOutside(
        NOW,
        1,
        "months",
        new Date("2099-01-01T00:00:00.000Z"),
        new Date(NOW.getTime() + MIN),
      ),
    ).toEqual([false, false]);
  });

  it("reads a date-only custom field as local midnight", async () => {
    const result = await evaluate(
      {
        op: "gte",
        field: "dt",
        value: { amount: 7, unit: "days" } as unknown as MetadataValue,
      },
      {
        resources: [stamped(INSIDE, undefined), stamped(OUTSIDE, undefined)],
        sidecars: {
          [INSIDE]: { dt: "2026-03-09" },
          [OUTSIDE]: { dt: "2026-03-11" },
        },
        context: ctx,
        evaluationTime: NOW,
      },
    );
    expect(result).toEqual([INSIDE]);
  });

  describe("a field that is absent, null or unparseable does not match and does not throw", () => {
    const value = { amount: 7, unit: "days" } as unknown as MetadataValue;
    const run = (sidecar: Record<string, MetadataValue>): Promise<string[]> =>
      evaluate(
        { op: "gte", field: "dt", value },
        {
          resources: [stamped(INSIDE, undefined)],
          sidecars: { [INSIDE]: sidecar },
          context: ctx,
          evaluationTime: NOW,
        },
      );

    it("absent", async () => expect(await run({})).toEqual([]));
    it("null", async () => expect(await run({ dt: null })).toEqual([]));
    it("unparseable string", async () =>
      expect(await run({ dt: "not a date" })).toEqual([]));
    it("a number", async () => expect(await run({ dt: 5 })).toEqual([]));
    it("absent updatedAt", async () => {
      const result = await evaluate(
        { op: "gte", field: "updatedAt", value },
        {
          resources: [stamped(INSIDE, undefined)],
          sidecars: {},
          context: ctx,
          evaluationTime: NOW,
        },
      );
      expect(result).toEqual([]);
    });
  });

  describe("a malformed relative-date object throws an error naming the problem", () => {
    const attempt = (value: unknown): Promise<string[]> =>
      evaluate(
        { op: "gte", field: "createdAt", value: value as MetadataValue },
        input({ evaluationTime: NOW }),
      );

    it("unit years", async () => {
      await expect(attempt({ amount: 1, unit: "years" })).rejects.toThrow(
        /unit must be days, weeks or months/,
      );
    });
    it("unit missing", async () => {
      await expect(attempt({ amount: 1 })).rejects.toThrow(/unit must be/);
    });
    it("amount 0", async () => {
      await expect(attempt({ amount: 0, unit: "days" })).rejects.toThrow(
        /amount must be an integer of at least 1/,
      );
    });
    it("amount negative", async () => {
      await expect(attempt({ amount: -3, unit: "days" })).rejects.toThrow(
        /amount must be an integer of at least 1/,
      );
    });
    it("amount fractional", async () => {
      await expect(attempt({ amount: 1.5, unit: "days" })).rejects.toThrow(
        /amount must be an integer of at least 1/,
      );
    });
    it("amount a string", async () => {
      await expect(attempt({ amount: "7", unit: "days" })).rejects.toThrow(
        /amount must be an integer of at least 1/,
      );
    });
    it("amount missing", async () => {
      await expect(attempt({ unit: "days" })).rejects.toThrow(
        /amount must be an integer of at least 1/,
      );
    });
  });

  describe("ordinary gte is unchanged", () => {
    it("on numbers", async () => {
      expect(await ids({ op: "gte", field: "score", value: 6 })).toEqual([
        R1,
        R3,
      ]);
    });
    it("on strings", async () => {
      expect(
        await ids({
          op: "gte",
          field: "createdAt",
          value: "2024-03-01T00:00:00.000Z",
        }),
      ).toEqual([R2, R3]);
    });
    it("a ResourceRef-valued gte does not read as a relative date", async () => {
      expect(
        await ids({ op: "gte", field: "score", value: { id: R1, name: "x" } }),
      ).toEqual([]);
    });
  });
});

// ── matches with the optional caseInsensitive marker (Feature 86 FR-32, F-1) ──

describe("matches predicate with the optional caseInsensitive marker (F-1)", () => {
  const matchesNode = (value: string, caseInsensitive?: boolean): QueryAST => {
    const node = {
      op: "matches" as const,
      field: "title",
      value,
      ...(caseInsensitive === undefined ? {} : { caseInsensitive }),
    };
    return node;
  };

  const values = ["Alpha one", "alpha two", "the alpha", "ALPHA three", "beta"];
  const rs: ResourceBase[] = values.map((_, i) => ({
    ...r1,
    id: `cccccccc-0000-4000-a000-0000000000${String(i).padStart(2, "0")}`,
    slug: `m${i}`,
    orderIndex: i,
  }));
  const scs: Record<string, Record<string, MetadataValue>> = {};
  rs.forEach((r, i) => {
    scs[r.id] = { title: values[i] };
  });
  async function returned(ast: QueryAST): Promise<string[]> {
    const found = new Set(
      await evaluate(ast, { resources: rs, sidecars: scs, context: ctx }),
    );
    return values.filter((_, i) => found.has(rs[i].id));
  }

  it("caseInsensitive true compares without regard to case", async () => {
    expect(await returned(matchesNode("^alpha", true))).toEqual([
      "Alpha one",
      "alpha two",
      "ALPHA three",
    ]);
  });

  it("caseInsensitive true on an unanchored value still ignores case", async () => {
    expect(await returned(matchesNode("alpha", true))).toEqual([
      "Alpha one",
      "alpha two",
      "the alpha",
      "ALPHA three",
    ]);
  });

  it("absent marker: case-sensitive, unanchored (today)", async () => {
    expect(await returned(matchesNode("alpha"))).toEqual([
      "alpha two",
      "the alpha",
    ]);
  });

  it("absent marker with ^: case-sensitive and anchored (today)", async () => {
    expect(await returned(matchesNode("^alpha"))).toEqual(["alpha two"]);
  });

  it("caseInsensitive false behaves as the absent marker", async () => {
    expect(await returned(matchesNode("alpha", false))).toEqual([
      "alpha two",
      "the alpha",
    ]);
  });

  it("an invalid pattern still returns nothing without throwing, marker or not", async () => {
    expect(await returned(matchesNode("[invalid"))).toEqual([]);
    expect(await returned(matchesNode("[invalid", true))).toEqual([]);
  });

  describe("QueryAST schema", () => {
    it("a matches node without the marker parses unchanged (saved queries from before)", () => {
      const node = { op: "matches", field: "title", value: "^foo" };
      expect(QueryASTSchema.parse(node)).toStrictEqual(node);
    });

    it("a matches node with caseInsensitive true parses and keeps the marker", () => {
      const node = {
        op: "matches",
        field: "title",
        value: "^foo",
        caseInsensitive: true,
      };
      expect(QueryASTSchema.parse(node)).toStrictEqual(node);
    });
  });
});

// ── flexible-dates Task 7: date fields compare by period (SR-14, SR-15) ────

/** A resource per stored `eventDate`; its id is the case's label. */
function dated(
  values: Record<string, MetadataValue | undefined>,
  dateFields: QueryContext["dateFields"] = new Set(["eventDate"]),
): Partial<EvaluationInput> {
  return {
    resources: Object.keys(values).map((id) => ({ ...r1, id })),
    sidecars: Object.fromEntries(
      Object.entries(values).map(
        ([id, value]): [string, Record<string, MetadataValue>] => [
          id,
          value === undefined ? {} : { eventDate: value },
        ],
      ),
    ),
    context: { ...ctx, dateFields },
  };
}

/** A condition on `eventDate`; the value may be anything a saved file holds. */
function on(op: string, value: unknown, field = "eventDate"): QueryAST {
  return { op, field, value } as QueryAST;
}

describe("date fields compare by position and period (SR-14)", () => {
  const stored = {
    before: "31 December 1893",
    first: "1894-01-01",
    year: "c. 1894",
    last: "1894-12-31T23:59",
    after: "1895-01-01",
    decade: "the 1890s",
    bce: "44 BCE",
  };
  const run = (ast: QueryAST) => ids(ast, dated(stored));

  it("is on: a position inside the period", async () => {
    expect(await run(on("eq", "1894"))).toEqual(["first", "year", "last"]);
  });

  it("is on a day matches a year that starts on it", async () => {
    expect(await run(on("eq", "1 January 1894"))).toEqual(["first", "year"]);
  });

  it("ignores the approximate mark on the queried value", async () => {
    expect(await run(on("eq", "about 1894"))).toEqual([
      "first",
      "year",
      "last",
    ]);
  });

  it("ne: not on the period", async () => {
    expect(await run(on("ne", "1894"))).toEqual([
      "before",
      "after",
      "decade",
      "bce",
    ]);
  });

  it("before: a position before the period starts", async () => {
    expect(await run(on("lt", "1894"))).toEqual(["before", "decade", "bce"]);
    expect(await run(on("lt", "1 CE"))).toEqual(["bce"]);
  });

  it("after: a position after the period ends", async () => {
    expect(await run(on("gt", "1894"))).toEqual(["after"]);
  });

  it("gte: not before the period starts", async () => {
    expect(await run(on("gte", "1894"))).toEqual([
      "first",
      "year",
      "last",
      "after",
    ]);
  });

  it("lte: not after the period ends", async () => {
    expect(await run(on("lte", "1894"))).toEqual([
      "before",
      "first",
      "year",
      "last",
      "decade",
      "bce",
    ]);
  });

  it("between: from the start of the first period to the end of the second", async () => {
    const between: QueryAST = {
      op: "and",
      children: [on("gte", "December 1893"), on("lte", "1 January 1894")],
    };
    expect(await run(between)).toEqual(["before", "first", "year"]);
  });

  it("in: on any listed value", async () => {
    expect(await run(on("in", ["44 BCE", "1895"]))).toEqual(["after", "bce"]);
    expect(await run(on("in", "1895"))).toEqual(["after"]);
  });

  it("an and of one `in` reads as `in`, not as includes-all-of", async () => {
    const ast: QueryAST = {
      op: "and",
      children: [on("in", ["44 BCE", "1895"])],
    };
    expect(await run(ast)).toEqual(["after", "bce"]);
  });

  it("applies inside a saved-query ref", async () => {
    const result = await ids(
      { op: "ref", id: "q" },
      { ...dated(stored), resolveRef: async () => on("eq", "1895") },
    );
    expect(result).toEqual(["after"]);
  });
});

describe("kept text is neither true nor false (SR-14)", () => {
  const stored = {
    match: "1894",
    miss: "1900",
    kept: "next spring",
    number: 1894,
    list: ["1894"],
    blank: " ",
  };
  const unread = ["kept", "number", "list", "blank"];
  const run = (ast: QueryAST) => ids(ast, dated(stored));
  const isOn = on("eq", "1894");
  const always: QueryAST = { op: "exists", field: "eventDate" };
  const never = on("eq", "no such title", "title");

  it.each(["eq", "lt", "gt", "gte", "lte", "in", "ne"])(
    "%s does not match kept or non-string values",
    async (op) => {
      for (const id of await run(on(op, "1894"))) {
        expect(unread).not.toContain(id);
      }
    },
  );

  it("stays unmatched under not, and under a double not", async () => {
    expect(await run({ op: "not", child: isOn })).toEqual(["miss"]);
    expect(await run({ op: "not", child: on("ne", "1894") })).toEqual([
      "match",
    ]);
    expect(await run({ op: "not", child: { op: "not", child: isOn } })).toEqual(
      ["match"],
    );
  });

  it("or: true wins over unknown, otherwise unknown stays unknown", async () => {
    expect(await run({ op: "or", children: [isOn, always] })).toEqual(
      Object.keys(stored),
    );
    expect(
      await run({ op: "not", child: { op: "or", children: [isOn, never] } }),
    ).toEqual(["miss"]);
  });

  it("and: false wins over unknown, otherwise unknown stays unknown", async () => {
    expect(await run({ op: "and", children: [isOn, always] })).toEqual([
      "match",
    ]);
    expect(
      await run({ op: "not", child: { op: "and", children: [isOn, never] } }),
    ).toEqual(Object.keys(stored));
    expect(
      await run({ op: "not", child: { op: "and", children: [isOn, always] } }),
    ).toEqual(["miss"]);
  });

  it("exists, contains and matches act on the stored value", async () => {
    expect(await run(always)).toEqual(Object.keys(stored));
    expect(await run(on("contains", "spring"))).toEqual(["kept"]);
    expect(await run(on("matches", "^next"))).toEqual(["kept"]);
  });
});

describe("a date field with no value (SR-14)", () => {
  const stored = { absent: undefined, none: null, empty: "" };
  const all = Object.keys(stored);
  const run = (ast: QueryAST) => ids(ast, dated(stored));

  it.each(["eq", "lt", "gt", "gte", "lte", "in"])(
    "%s is false, and true under not",
    async (op) => {
      expect(await run(on(op, "1894"))).toEqual([]);
      expect(await run({ op: "not", child: on(op, "1894") })).toEqual(all);
    },
  );

  it("ne is true", async () => {
    expect(await run(on("ne", "1894"))).toEqual(all);
  });

  it("in the last is false", async () => {
    expect(await run(on("gte", { amount: 1, unit: "days" }))).toEqual([]);
  });
});

describe('"in the last" on a date field compares local calendar time', () => {
  let previousTz: string | undefined;
  beforeAll(() => {
    previousTz = process.env.TZ;
  });
  afterAll(() => {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  });

  const NOW = new Date("2026-03-10T15:00:00.000Z");

  it.each([
    [
      "UTC",
      "days",
      "2026-03-09T15:00",
      "2026-03-09T14:59",
      "15:00",
      "15:01",
      "10",
    ],
    [
      "UTC",
      "weeks",
      "2026-03-03T15:00",
      "2026-03-03T14:59",
      "15:00",
      "15:01",
      "10",
    ],
    [
      "UTC",
      "months",
      "2026-02-10T15:00",
      "2026-02-10T14:59",
      "15:00",
      "15:01",
      "10",
    ],
    // New York enters daylight time on 8 March, so a week back reads 10:00.
    [
      "America/New_York",
      "days",
      "2026-03-09T11:00",
      "2026-03-09T10:59",
      "11:00",
      "11:01",
      "10",
    ],
    [
      "America/New_York",
      "weeks",
      "2026-03-03T10:00",
      "2026-03-03T09:59",
      "11:00",
      "11:01",
      "10",
    ],
    [
      "America/New_York",
      "months",
      "2026-02-10T11:00",
      "2026-02-10T10:59",
      "11:00",
      "11:01",
      "10",
    ],
    [
      "Asia/Tokyo",
      "days",
      "2026-03-10T00:00",
      "2026-03-09T23:59",
      "00:00",
      "00:01",
      "11",
    ],
    [
      "Asia/Tokyo",
      "weeks",
      "2026-03-04T00:00",
      "2026-03-03T23:59",
      "00:00",
      "00:01",
      "11",
    ],
    [
      "Asia/Tokyo",
      "months",
      "2026-02-11T00:00",
      "2026-02-10T23:59",
      "00:00",
      "00:01",
      "11",
    ],
  ])(
    "%s, 1 of %s",
    async (zone, unit, first, tooEarly, nowClock, tooLate, today) => {
      process.env.TZ = zone;
      const result = await ids(on("gte", { amount: 1, unit }), {
        ...dated({
          first,
          tooEarly,
          now: `2026-03-${today}T${nowClock}`,
          tooLate: `2026-03-${today}T${tooLate}`,
        }),
        evaluationTime: NOW,
      });
      expect(result).toEqual(["first", "now"]);
    },
  );

  it("places a coarse date by its start", async () => {
    process.env.TZ = "UTC";
    const result = await ids(on("gte", { amount: 1, unit: "months" }), {
      ...dated({ march: "March 2026", year: "2026" }),
      evaluationTime: NOW,
    });
    expect(result).toEqual(["march"]);
  });

  it("a span longer than the calendar reaches takes every past date", async () => {
    const result = await ids(on("gte", { amount: 1e12, unit: "days" }), {
      ...dated({ bce: "200 BCE", future: "2030" }),
      evaluationTime: NOW,
    });
    expect(result).toEqual(["bce"]);
  });

  it("checks amount and unit even with no resource to compare", async () => {
    await expect(
      ids(on("gte", { amount: 0, unit: "days" }), dated({})),
    ).rejects.toThrow(/amount must be an integer of at least 1/);
  });
});

describe("a queried value that cannot be read fails (SR-15)", () => {
  it.each(["eq", "ne", "lt", "gt", "gte", "lte", "in"])(
    "%s with text that is not understood",
    async (op) => {
      const attempt = ids(on(op, "03/04/1850"), dated({ a: "1894" }));
      await expect(attempt).rejects.toBeInstanceOf(DateQueryValueError);
      await expect(attempt).rejects.toMatchObject({
        field: "eventDate",
        reason: "not-understood",
        message: expect.stringContaining('"03/04/1850" is not understood'),
      });
    },
  );

  it.each([
    ["eq", "", "empty"],
    ["eq", "  ", "empty"],
    ["lt", null, "empty"],
    ["in", [], "empty"],
    ["in", ["1894", ""], "empty"],
    ["eq", 1894, "not-text"],
    ["gt", true, "not-text"],
    ["lte", ["1894"], "not-text"],
    ["in", [1894], "not-text"],
    ["eq", { amount: 1, unit: "days" }, "not-text"],
    ["in", ["1894", "soon"], "not-understood"],
  ])("%s of %j is %s", async (op, value, reason) => {
    const attempt = ids(on(op, value), dated({ a: "1894" }));
    await expect(attempt).rejects.toBeInstanceOf(DateQueryValueError);
    await expect(attempt).rejects.toMatchObject({
      reason,
      message: expect.stringContaining("eventDate"),
    });
  });

  it("fails with no resources, and in a branch never reached", async () => {
    await expect(ids(on("eq", "soon"), dated({}))).rejects.toBeInstanceOf(
      DateQueryValueError,
    );
    const unreached: QueryAST = {
      op: "or",
      children: [{ op: "exists", field: "type" }, on("eq", "soon")],
    };
    await expect(ids(unreached, dated({ a: "1894" }))).rejects.toBeInstanceOf(
      DateQueryValueError,
    );
  });
});

describe("fields the date rules leave alone", () => {
  const context: QueryContext = { ...ctx, dateFields: new Set(["createdAt"]) };

  it("createdAt and updatedAt keep their comparison", async () => {
    expect(
      await ids(on("gte", "2024-03-01T00:00:00.000Z", "createdAt"), {
        context,
      }),
    ).toEqual([R2, R3]);
    expect(await ids(on("eq", "soon", "updatedAt"), { context })).toEqual([]);
  });

  it("a non-date field compares as before", async () => {
    const withDates = dated({ a: "1894" });
    const inp = {
      ...withDates,
      sidecars: { a: { title: "1894-05-01", score: 4 } },
    };
    expect(await ids(on("eq", "1894", "title"), inp)).toEqual([]);
    expect(await ids(on("gt", "1894", "title"), inp)).toEqual(["a"]);
    expect(await ids(on("gte", 4, "score"), inp)).toEqual(["a"]);
  });

  it("without date fields in the context a date is compared as a string", async () => {
    const inp = { ...dated({ a: "1894-05-01" }), context: ctx };
    expect(await ids(on("eq", "1894"), inp)).toEqual([]);
    expect(await ids(on("gt", "1894"), inp)).toEqual(["a"]);
  });
});

describe("an unreadable schema (SR-15)", () => {
  const context: QueryContext = { ...ctx, dateFields: "schema-unreadable" };

  it.each(["eq", "lt", "in", "contains", "exists"])(
    "fails %s on a field that is not built in",
    async (op) => {
      const attempt = ids(on(op, "1894"), { context });
      await expect(attempt).rejects.toBeInstanceOf(QuerySchemaUnreadableError);
      await expect(attempt).rejects.toMatchObject({
        fields: ["eventDate"],
        message: expect.stringContaining("eventDate"),
      });
    },
  );

  it("fails a nested condition with no resources to compare", async () => {
    const ast: QueryAST = {
      op: "not",
      child: { op: "and", children: [on("eq", "x", "title")] },
    };
    await expect(ids(ast, { context, resources: [] })).rejects.toBeInstanceOf(
      QuerySchemaUnreadableError,
    );
  });

  it("leaves built-in fields and link conditions working", async () => {
    const ast: QueryAST = {
      op: "and",
      children: [
        on("eq", "text", "type"),
        on("gte", "2024-04-01", "createdAt"),
        { op: "linkedFrom", id: R1 },
      ],
    };
    expect(await ids(ast, { context })).toEqual([R3]);
  });
});
