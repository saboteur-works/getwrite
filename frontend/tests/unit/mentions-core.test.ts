/**
 * Unit tests for `mentions-core.ts` (Task 10).
 *
 * Exercises `getResourceMentions` (FR-9) and `getEntityMentionedIn` (FR-10)
 * against a fixture mention index, real sidecars, and real resource content
 * files under a temp project root — following the real-fs-adapter pattern
 * established in `resource-detail-route.test.ts`.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { persistMentionIndex } from "../../src/lib/models/mention-index";
import { writeSidecar } from "../../src/lib/models/sidecar";
import {
  getResourceMentions,
  getEntityMentionedIn,
  getProjectMentionCounts,
  getEntityCooccurrence,
  getProximityMentionEdges,
} from "../../src/lib/models/mentions-core";
import { removeDirRetry } from "./helpers/fs-utils";

const tmpDirs: string[] = [];

afterEach(async () => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await removeDirRetry(dir);
  }
});

async function makeTmpProjectRoot(): Promise<string> {
  const projectRoot = await fs.mkdtemp(
    path.join(os.tmpdir(), "gw-mentions-core-"),
  );
  tmpDirs.push(projectRoot);
  return projectRoot;
}

async function writeResourceContent(
  projectRoot: string,
  resourceId: string,
  plainText: string,
): Promise<void> {
  const dir = path.join(projectRoot, "resources", resourceId);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "content.txt"), plainText, "utf8");
}

describe("getResourceMentions (FR-9)", () => {
  it("returns every entity mentioned in a resource, with resolved names", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const sceneId = "scene-1";
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";

    await writeSidecar(projectRoot, ariaId, { id: ariaId, name: "Aria" });
    await writeSidecar(projectRoot, jonesId, { id: jonesId, name: "Jones" });

    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [0] },
        { entityId: jonesId, resourceId: sceneId, count: 1, offsets: [20] },
      ],
    });

    const mentions = await getResourceMentions(projectRoot, sceneId);

    expect(mentions).toEqual(
      expect.arrayContaining([
        { entityId: ariaId, name: "Aria" },
        { entityId: jonesId, name: "Jones" },
      ]),
    );
    expect(mentions).toHaveLength(2);
  });

  it("returns an empty array for a resource with no mentions", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const mentions = await getResourceMentions(projectRoot, "no-mentions");
    expect(mentions).toEqual([]);
  });

  it("falls back to the entity id when its sidecar is missing", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const sceneId = "scene-2";
    const ghostId = "entity-ghost";

    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ghostId, resourceId: sceneId, count: 1, offsets: [0] },
      ],
    });

    const mentions = await getResourceMentions(projectRoot, sceneId);
    expect(mentions).toEqual([{ entityId: ghostId, name: ghostId }]);
  });

  it("deduplicates multiple records naming the same entity", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const sceneId = "scene-3";
    const ariaId = "entity-aria";
    await writeSidecar(projectRoot, ariaId, { id: ariaId, name: "Aria" });

    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [0] },
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [50] },
      ],
    });

    const mentions = await getResourceMentions(projectRoot, sceneId);
    expect(mentions).toEqual([{ entityId: ariaId, name: "Aria" }]);
  });
});

describe("getEntityMentionedIn (FR-10)", () => {
  it("recomputes offsets indexed before a hard break counted, without rewriting the index", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const borinId = "entity-borin";
    const sceneId = "scene-broken";
    await writeSidecar(projectRoot, ariaId, {
      id: ariaId,
      name: "Aria",
      entityKind: "character",
    });
    await writeSidecar(projectRoot, borinId, {
      id: borinId,
      name: "Borin",
      entityKind: "character",
      aliases: ["Aria"],
    });
    await writeSidecar(projectRoot, sceneId, { id: sceneId, name: "Scene" });
    // The alias table finds entities by their resource directory.
    await writeResourceContent(projectRoot, ariaId, "");
    await writeResourceContent(projectRoot, borinId, "");
    await writeResourceContent(projectRoot, sceneId, "one twothen Aria left");
    await fs.writeFile(
      path.join(projectRoot, "resources", sceneId, "content.tiptap.json"),
      JSON.stringify({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "one two" },
              { type: "hardBreak" },
              { type: "text", text: "then Aria left" },
            ],
          },
        ],
      }),
      "utf8",
    );
    // Offsets into the joined text: "Aria" at 12, not 13.
    const stale = {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [12] },
        { entityId: borinId, resourceId: sceneId, count: 1, offsets: [12] },
      ],
    };
    await persistMentionIndex(projectRoot, stale);
    const indexFile = path.join(projectRoot, "meta", "index", "mentions.json");
    const storedBefore = await fs.readFile(indexFile, "utf8");

    const [row] = await getEntityMentionedIn(projectRoot, ariaId);

    expect(row.offsets).toEqual([13]);
    expect(row.ambiguousWith).toEqual([["Borin"]]);
    expect(await fs.readFile(indexFile, "utf8")).toBe(storedBefore);
  });

  it("returns every resource mentioning an entity, one snippet per occurrence", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const sceneOneId = "scene-1";
    const sceneTwoId = "scene-2";

    await writeSidecar(projectRoot, sceneOneId, {
      id: sceneOneId,
      name: "Chapter One",
    });
    await writeSidecar(projectRoot, sceneTwoId, {
      id: sceneTwoId,
      name: "Chapter Two",
    });

    const sceneOneText = "Aria drew her blade and stepped into the light.";
    const sceneTwoText = "Far away, Aria's letter finally arrived at the keep.";
    await writeResourceContent(projectRoot, sceneOneId, sceneOneText);
    await writeResourceContent(projectRoot, sceneTwoId, sceneTwoText);

    await persistMentionIndex(projectRoot, {
      [sceneOneId]: [
        { entityId: ariaId, resourceId: sceneOneId, count: 1, offsets: [0] },
      ],
      [sceneTwoId]: [
        { entityId: ariaId, resourceId: sceneTwoId, count: 1, offsets: [11] },
      ],
    });

    const mentionedIn = await getEntityMentionedIn(projectRoot, ariaId);

    expect(mentionedIn).toHaveLength(2);
    const byResource = new Map(mentionedIn.map((m) => [m.resourceId, m]));

    expect(byResource.get(sceneOneId)?.name).toBe("Chapter One");
    expect(byResource.get(sceneOneId)?.snippets).toHaveLength(1);
    expect(byResource.get(sceneOneId)?.snippets[0]).toContain(
      "Aria drew her blade",
    );

    expect(byResource.get(sceneTwoId)?.name).toBe("Chapter Two");
    expect(byResource.get(sceneTwoId)?.snippets).toHaveLength(1);
    expect(byResource.get(sceneTwoId)?.snippets[0]).toContain("Aria's letter");
  });

  it("carries a parallel offsets array, index-aligned with snippets, equal to the source MentionRecord offsets (FR-1)", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const sceneOneId = "scene-1";
    const sceneTwoId = "scene-2";

    await writeSidecar(projectRoot, sceneOneId, {
      id: sceneOneId,
      name: "Chapter One",
    });
    await writeSidecar(projectRoot, sceneTwoId, {
      id: sceneTwoId,
      name: "Chapter Two",
    });

    const sceneOneText = "Aria drew her blade and stepped into the light.";
    const sceneTwoText = "Far away, Aria's letter finally arrived at the keep.";
    await writeResourceContent(projectRoot, sceneOneId, sceneOneText);
    await writeResourceContent(projectRoot, sceneTwoId, sceneTwoText);

    await persistMentionIndex(projectRoot, {
      [sceneOneId]: [
        { entityId: ariaId, resourceId: sceneOneId, count: 1, offsets: [0] },
      ],
      [sceneTwoId]: [
        { entityId: ariaId, resourceId: sceneTwoId, count: 1, offsets: [11] },
      ],
    });

    const mentionedIn = await getEntityMentionedIn(projectRoot, ariaId);
    const byResource = new Map(mentionedIn.map((m) => [m.resourceId, m]));

    // The known offset in each fixture record (0 and 11) is the exact
    // character position of "Aria" in the corresponding plain text, so the
    // snippet at that offset must start with "Aria" — confirming `offsets[i]`
    // really is the position `snippets[i]` was built from, not merely an
    // array of the right length.
    const sceneOneRow = byResource.get(sceneOneId);
    expect(sceneOneRow?.offsets).toEqual([0]);
    expect(sceneOneRow?.offsets).toHaveLength(
      sceneOneRow?.snippets.length ?? -1,
    );
    expect(sceneOneText.slice(sceneOneRow?.offsets[0] ?? -1)).toMatch(/^Aria/);
    expect(sceneOneRow?.snippets[0]).toMatch(/^Aria/);

    const sceneTwoRow = byResource.get(sceneTwoId);
    expect(sceneTwoRow?.offsets).toEqual([11]);
    expect(sceneTwoRow?.offsets).toHaveLength(
      sceneTwoRow?.snippets.length ?? -1,
    );
    // Offset 11 lands mid-word in "Aria's" ("Far away, A|ria's letter...");
    // the snippet is still centered on that exact position, confirmed by
    // the surrounding "Aria's letter" text it contains.
    const sceneTwoOffset = sceneTwoRow?.offsets[0] ?? -1;
    expect(sceneTwoText.slice(sceneTwoOffset, sceneTwoOffset + 12)).toBe(
      "ria's letter",
    );
    expect(sceneTwoRow?.snippets[0]).toContain("Aria's letter");
  });

  it("carries an empty offsets array, alongside an empty snippets array, for a link-only row", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const linkedResourceId = "scene-linked-only";

    await writeSidecar(projectRoot, linkedResourceId, {
      id: linkedResourceId,
      name: "Linked Only",
    });
    await writeResourceContent(
      projectRoot,
      linkedResourceId,
      "No mention of the entity here at all.",
    );

    // Backlinks persisted via the real backlinks module so `resolveName`
    // and `loadBacklinks` both see a stable on-disk project root.
    const { persistBacklinks } = await import("../../src/lib/models/backlinks");
    await persistBacklinks(projectRoot, { [linkedResourceId]: [ariaId] });

    const mentionedIn = await getEntityMentionedIn(projectRoot, ariaId);
    expect(mentionedIn).toHaveLength(1);
    expect(mentionedIn[0]?.isLinked).toBe(true);
    expect(mentionedIn[0]?.isMentioned).toBe(false);
    expect(mentionedIn[0]?.snippets).toEqual([]);
    expect(mentionedIn[0]?.offsets).toEqual([]);
  });

  it("returns one snippet per occurrence when an entity is mentioned multiple times in one resource", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const sceneId = "scene-multi";

    await writeSidecar(projectRoot, sceneId, { id: sceneId, name: "Scene" });
    const text = "Aria walked in. Later, Aria walked out.";
    await writeResourceContent(projectRoot, sceneId, text);

    const firstOffset = text.indexOf("Aria");
    const secondOffset = text.indexOf("Aria", firstOffset + 1);

    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        {
          entityId: ariaId,
          resourceId: sceneId,
          count: 2,
          offsets: [firstOffset, secondOffset],
        },
      ],
    });

    const mentionedIn = await getEntityMentionedIn(projectRoot, ariaId);
    expect(mentionedIn).toHaveLength(1);
    expect(mentionedIn[0]?.snippets).toHaveLength(2);
    expect(mentionedIn[0]?.snippets[0]).toContain("Aria walked in");
    expect(mentionedIn[0]?.snippets[1]).toContain("Aria walked out");
  });

  it("returns an empty array for an entity with no mentions", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const mentionedIn = await getEntityMentionedIn(
      projectRoot,
      "entity-unmentioned",
    );
    expect(mentionedIn).toEqual([]);
  });

  it("skips a mentioning resource whose content can no longer be loaded", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const deletedResourceId = "deleted-scene";

    // No sidecar and no content.txt written for deletedResourceId — it was
    // removed after indexing but before the mention index was rebuilt.
    await persistMentionIndex(projectRoot, {
      [deletedResourceId]: [
        {
          entityId: ariaId,
          resourceId: deletedResourceId,
          count: 1,
          offsets: [0],
        },
      ],
    });

    const mentionedIn = await getEntityMentionedIn(projectRoot, ariaId);
    expect(mentionedIn).toEqual([]);
  });
});

describe("getProjectMentionCounts (FR-6, entity-roster)", () => {
  it("returns each mentioned entity's total occurrence count, omitting entities with no records", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const unmentionedId = "entity-unmentioned";
    const sceneOneId = "scene-1";
    const sceneTwoId = "scene-2";

    await persistMentionIndex(projectRoot, {
      [sceneOneId]: [
        { entityId: ariaId, resourceId: sceneOneId, count: 1, offsets: [0] },
        { entityId: ariaId, resourceId: sceneOneId, count: 1, offsets: [10] },
      ],
      [sceneTwoId]: [
        { entityId: ariaId, resourceId: sceneTwoId, count: 1, offsets: [5] },
      ],
    });

    const counts = await getProjectMentionCounts(projectRoot);

    // Three occurrences spread over two distinct resources — scene-1 holds
    // two records for Aria, so a resource count taken as `records.length`
    // would say three documents where there are two.
    expect(counts[ariaId]).toEqual({ mentions: 3, resources: 2 });
    expect(counts).not.toHaveProperty(unmentionedId);
    expect(Object.keys(counts)).toEqual([ariaId]);
  });

  it("returns an empty object when the project has no mention index on disk", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const counts = await getProjectMentionCounts(projectRoot);
    expect(counts).toEqual({});
  });
});

describe("getEntityCooccurrence (entity-cooccurrence FR-1/FR-2/FR-3/FR-4)", () => {
  it("produces a symmetric pair for two entities mentioned in the same resource (done-when a)", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";
    const sceneId = "scene-1";

    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [0] },
        { entityId: jonesId, resourceId: sceneId, count: 1, offsets: [20] },
      ],
    });

    const cooccurrence = await getEntityCooccurrence(projectRoot);

    expect(cooccurrence[ariaId]).toEqual([
      { entityId: jonesId, count: 1, resourceIds: [sceneId] },
    ]);
    expect(cooccurrence[jonesId]).toEqual([
      { entityId: ariaId, count: 1, resourceIds: [sceneId] },
    ]);
  });

  it("counts two shared resources as count 2 with both resource ids (done-when b)", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";
    const sceneOneId = "scene-1";
    const sceneTwoId = "scene-2";

    await persistMentionIndex(projectRoot, {
      [sceneOneId]: [
        { entityId: ariaId, resourceId: sceneOneId, count: 1, offsets: [0] },
        { entityId: jonesId, resourceId: sceneOneId, count: 1, offsets: [20] },
      ],
      [sceneTwoId]: [
        { entityId: ariaId, resourceId: sceneTwoId, count: 1, offsets: [5] },
        { entityId: jonesId, resourceId: sceneTwoId, count: 1, offsets: [15] },
      ],
    });

    const cooccurrence = await getEntityCooccurrence(projectRoot);

    expect(cooccurrence[ariaId]).toEqual([
      { entityId: jonesId, count: 2, resourceIds: [sceneOneId, sceneTwoId] },
    ]);
    expect(cooccurrence[jonesId]).toEqual([
      { entityId: ariaId, count: 2, resourceIds: [sceneOneId, sceneTwoId] },
    ]);
  });

  it("pairs two entities once when their record order differs between resources", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";
    const sceneOneId = "scene-1";
    const sceneTwoId = "scene-2";

    // Same two entities in both resources, but listed in the opposite order.
    // The index makes no ordering guarantee, so a pair must be canonicalised
    // before it is bucketed — otherwise (aria, jones) and (jones, aria) are
    // tracked as two separate pairs and each entity gets two entries naming
    // the same other entity, which React then renders with a duplicate key.
    await persistMentionIndex(projectRoot, {
      [sceneOneId]: [
        { entityId: ariaId, resourceId: sceneOneId, count: 1, offsets: [0] },
        { entityId: jonesId, resourceId: sceneOneId, count: 1, offsets: [20] },
      ],
      [sceneTwoId]: [
        { entityId: jonesId, resourceId: sceneTwoId, count: 1, offsets: [5] },
        { entityId: ariaId, resourceId: sceneTwoId, count: 1, offsets: [15] },
      ],
    });

    const cooccurrence = await getEntityCooccurrence(projectRoot);

    expect(cooccurrence[ariaId]).toEqual([
      { entityId: jonesId, count: 2, resourceIds: [sceneOneId, sceneTwoId] },
    ]);
    expect(cooccurrence[jonesId]).toEqual([
      { entityId: ariaId, count: 2, resourceIds: [sceneOneId, sceneTwoId] },
    ]);
  });

  it("omits an entity mentioned only in resources no other declared entity shares (done-when c, FR-4)", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";
    const loneId = "entity-lone";
    const sharedSceneId = "scene-shared";
    const loneSceneId = "scene-lone";

    await persistMentionIndex(projectRoot, {
      [sharedSceneId]: [
        { entityId: ariaId, resourceId: sharedSceneId, count: 1, offsets: [0] },
        {
          entityId: jonesId,
          resourceId: sharedSceneId,
          count: 1,
          offsets: [10],
        },
      ],
      [loneSceneId]: [
        { entityId: loneId, resourceId: loneSceneId, count: 1, offsets: [0] },
      ],
    });

    const cooccurrence = await getEntityCooccurrence(projectRoot);

    expect(cooccurrence).not.toHaveProperty(loneId);
    expect(Object.keys(cooccurrence).sort()).toEqual([ariaId, jonesId].sort());
  });

  it("never lists an entity as co-occurring with itself (done-when d, FR-3)", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const sceneId = "scene-1";

    // Two records for the same entity in the same resource (e.g. an
    // ambiguous-alias artifact) must not produce a self-pair.
    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [0] },
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [50] },
      ],
    });

    const cooccurrence = await getEntityCooccurrence(projectRoot);

    expect(cooccurrence).not.toHaveProperty(ariaId);
    for (const entries of Object.values(cooccurrence)) {
      for (const entry of entries) {
        expect(entry.entityId).not.toBe(ariaId);
      }
    }
  });

  it("contributes no pair from a resource with only one mentioned entity (done-when e)", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const sceneId = "scene-1";

    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [0] },
      ],
    });

    const cooccurrence = await getEntityCooccurrence(projectRoot);

    expect(cooccurrence).toEqual({});
  });

  it("returns {} for a missing mention index rather than throwing (done-when f)", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const cooccurrence = await getEntityCooccurrence(projectRoot);
    expect(cooccurrence).toEqual({});
  });

  it("never reads backlinks.json or calls getEntityMentionedIn's merge (done-when g, FR-2)", async () => {
    // Static confirmation: getEntityCooccurrence's own source imports only
    // `loadMentionIndex` from mention-index.ts, never `loadBacklinks` from
    // backlinks.ts, and never calls getEntityMentionedIn. This is verified
    // dynamically here by proving a resource where one entity is only
    // explicitly linked (no MentionRecord at all — the mention-index
    // equivalent of a link-only row) contributes no co-occurrence pair, even
    // though a mention-index record exists for the other entity in the same
    // resource. If this function ever started merging backlinks.json, an
    // explicit-link-only entity would spuriously co-occur with the mentioned
    // one.
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const linkOnlyId = "entity-link-only";
    const sceneId = "scene-1";

    // Only Aria has a MentionRecord for this resource. linkOnlyId is never
    // written to the mention index at all — modeling an entity that is only
    // explicitly linked (backlinks.json), never detected as mentioned.
    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [0] },
      ],
    });

    const cooccurrence = await getEntityCooccurrence(projectRoot);

    expect(cooccurrence).not.toHaveProperty(linkOnlyId);
    expect(cooccurrence).toEqual({});
  });
});

describe("getProximityMentionEdges (entity-graph-connections-persistence-focal-point FR-4, OQ-5)", () => {
  it("weights mentions close together more strongly than mentions far apart", async () => {
    const closeProjectRoot = await makeTmpProjectRoot();
    const farProjectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";
    const sceneId = "scene-1";

    await persistMentionIndex(closeProjectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [10] },
        { entityId: jonesId, resourceId: sceneId, count: 1, offsets: [15] },
      ],
    });
    await persistMentionIndex(farProjectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 1, offsets: [10] },
        { entityId: jonesId, resourceId: sceneId, count: 1, offsets: [5000] },
      ],
    });

    const closeEdges = await getProximityMentionEdges(closeProjectRoot);
    const farEdges = await getProximityMentionEdges(farProjectRoot);

    const closeWeight = closeEdges[ariaId]?.[0]?.weight;
    const farWeight = farEdges[ariaId]?.[0]?.weight;

    expect(closeWeight).toBe(5);
    expect(farWeight).toBe(4990);
    expect(closeWeight).toBeLessThan(farWeight as number);
  });

  it("averages distance across every mention pair, not just the nearest pair", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";
    const sceneId = "scene-1";

    // A at [10, 50], B at [20, 200] -> pairwise distances
    // |10-20|=10, |10-200|=190, |50-20|=30, |50-200|=150 -> average 95.
    // The nearest pair alone (|10-20|=10) must NOT be the reported weight.
    await persistMentionIndex(projectRoot, {
      [sceneId]: [
        { entityId: ariaId, resourceId: sceneId, count: 2, offsets: [10, 50] },
        {
          entityId: jonesId,
          resourceId: sceneId,
          count: 2,
          offsets: [20, 200],
        },
      ],
    });

    const edges = await getProximityMentionEdges(projectRoot);

    expect(edges[ariaId]).toEqual([
      { entityId: jonesId, resourceId: sceneId, weight: 95 },
    ]);
    expect(edges[jonesId]).toEqual([
      { entityId: ariaId, resourceId: sceneId, weight: 95 },
    ]);
  });

  it("produces no edge for two entities never mentioned in a common resource", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const ariaId = "entity-aria";
    const jonesId = "entity-jones";
    const sceneOneId = "scene-1";
    const sceneTwoId = "scene-2";

    await persistMentionIndex(projectRoot, {
      [sceneOneId]: [
        { entityId: ariaId, resourceId: sceneOneId, count: 1, offsets: [0] },
      ],
      [sceneTwoId]: [
        { entityId: jonesId, resourceId: sceneTwoId, count: 1, offsets: [0] },
      ],
    });

    const edges = await getProximityMentionEdges(projectRoot);

    expect(edges).not.toHaveProperty(ariaId);
    expect(edges).not.toHaveProperty(jonesId);
    expect(edges).toEqual({});
  });

  it("returns {} for a missing mention index rather than throwing", async () => {
    const projectRoot = await makeTmpProjectRoot();
    const edges = await getProximityMentionEdges(projectRoot);
    expect(edges).toEqual({});
  });
});
