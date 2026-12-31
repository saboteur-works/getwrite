/**
 * @module mentions-core
 *
 * Transport-agnostic reads over the mention index (see `mention-index.ts`,
 * Task 4). Two directions are exposed, matching FR-9 and FR-10 of
 * `specs/features/entity-layer.md`:
 *
 * - {@link getResourceMentions} — "which entities does this resource
 *   mention" (FR-9), read via the index's native `resourceId` key.
 * - {@link getEntityMentionedIn} — "which resources mention this entity,
 *   with a snippet per occurrence" (FR-10), read via
 *   {@link invertMentionIndex}.
 *
 * Both are pure reads: neither writes to the mention index nor triggers
 * (re)detection. Detection itself is the indexer-queue's responsibility
 * (FR-7/FR-8), not this module's.
 *
 * **Task 15 addition — merging in explicit links (FR-12) and ambiguity
 * (FR-14).** `getEntityMentionedIn` is the one place an entity's detected
 * mentions and its explicit `linkedFrom` backlinks need to appear together
 * as a single list (FR-12: "wherever this list and the entity's explicit
 * backlinks appear together..."), so rather than add a second route/
 * transport/native-backend pair (a full ADR-021 plumbing set) purely to
 * fetch `linkedFrom` for one resource, this function now reads the already-
 * persisted `backlinks.json` (`loadBacklinks`, degrades to `{}` when
 * missing, same as the mention index) and merges explicit linkers into the
 * same result set, keyed by `resourceId` so a resource that is both linked
 * and mentioned appears exactly once with both flags set. This keeps the
 * existing route/transport/native-backend untouched — no new plumbing layer
 * — while satisfying FR-12's merge requirement at the one call site that
 * needs it.
 *
 * Ambiguity (FR-14) is likewise derived here rather than exposed via a new
 * client-facing read of `entity-alias-table.ts`'s `claimedBy` map:
 * `indexer-queue.ts` already records a mention against *every* claiming
 * entity when an alias is ambiguous, and it does so by re-running
 * `findMentionOffsets` per entity — so an ambiguous occurrence surfaces as
 * two (or more) `MentionRecord`s for the *same* `resourceId` and the *same*
 * character offset, one per claiming `entityId`. `resolveAmbiguousWith`
 * below detects this directly from the already-loaded `MentionIndex` by
 * checking, for each of our entity's occurrence offsets, whether any other
 * entity's record for that resource also claims that exact offset. No new
 * index, field, or route is needed for this — the ambiguity is already
 * latent in the persisted mention data once two entities share a term.
 */
import { loadResourceContent } from "../tiptap-utils";
import { hardBreakText } from "../tiptap-text";
import {
  buildEntityAliasTable,
  type EntityAliasTable,
} from "./entity-alias-table";
import { findMentionOffsets } from "./entity-detection";
import {
  loadMentionIndex,
  invertMentionIndex,
  type MentionIndex,
  type MentionRecord,
} from "./mention-index";
import { loadBacklinks } from "./backlinks";
import { readSidecar } from "./sidecar";

/** A single entity mentioned in a resource (FR-9). */
export type ResourceMention = { entityId: string; name: string };

/**
 * A single resource associated with an entity, either by an explicit link
 * (`isLinked`, FR-12) or a detected prose mention (`isMentioned`, FR-10), or
 * both. A resource that is both linked and mentioned appears once with both
 * flags set — never as two rows.
 *
 * `snippets`, `offsets`, and `ambiguousWith` are only populated for
 * mentioned occurrences (empty arrays for a linked-only row, since a plain
 * explicit link carries no occurrence offsets to snippet). `offsets` is
 * parallel to `snippets`: `offsets[i]` is the character offset `snippets[i]`
 * was built from (FR-1 of `specs/features/entity-mention-navigation.md`).
 * `ambiguousWith` is likewise parallel to `snippets`: `ambiguousWith[i]`
 * names every other entity whose own mention record also claims
 * `snippets[i]`'s occurrence (FR-14) — empty when that occurrence is
 * unambiguous.
 */
export type EntityMentionedIn = {
  resourceId: string;
  name: string;
  snippets: string[];
  offsets: number[];
  isLinked: boolean;
  isMentioned: boolean;
  ambiguousWith: string[][];
};

const SNIPPET_MAX_WORDS = 20;

/**
 * Resolves a resource or entity's display name from its sidecar's `name`
 * field, falling back to the id itself when the sidecar is missing or has
 * no `name` (e.g. deleted between indexing and read).
 */
async function resolveName(projectRoot: string, id: string): Promise<string> {
  const sidecar = await readSidecar(projectRoot, id);
  const name = sidecar?.["name"];
  return typeof name === "string" && name.length > 0 ? name : id;
}

/**
 * Extracts a snippet of `text` spanning a fixed number of words, centered on
 * a known character offset.
 *
 * This is a small offset-based sibling of `search-snippet.ts`'s
 * `extractSnippet`, not a reuse of it. `extractSnippet` takes a query
 * *string* and re-searches `text` for its first occurrence — appropriate
 * when the caller only has a term, not a position. Here the mention index
 * already carries the exact character offset of each occurrence (FR-6), so
 * re-searching would be redundant work that can additionally center the
 * wrong occurrence whenever an alias appears more than once in a resource
 * (the leftmost match `extractSnippet` finds is not necessarily the one at
 * this offset). Centering directly on the stored offset is the correct
 * disambiguation and the entire reason FR-6 stores offsets in the first
 * place, so this small helper mirrors `extractSnippet`'s centering/clamping
 * logic, just counting whole words instead of characters so a snippet never
 * starts or ends mid-word.
 */
function snippetAtOffset(
  text: string,
  offset: number,
  maxWords: number = SNIPPET_MAX_WORDS,
): string {
  if (!text) return "";

  const words: { start: number; end: number }[] = [];
  const wordPattern = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = wordPattern.exec(text)) !== null) {
    words.push({ start: match.index, end: match.index + match[0].length });
  }
  if (words.length === 0) return "";

  let centerIndex = words.findIndex((w) => offset >= w.start && offset < w.end);
  if (centerIndex === -1) {
    centerIndex = words.findIndex((w) => w.start >= offset);
  }
  if (centerIndex === -1) {
    centerIndex = words.length - 1;
  }

  let startIndex = Math.max(0, centerIndex - Math.floor(maxWords / 2));
  const endIndex = Math.min(words.length, startIndex + maxWords);
  if (endIndex - startIndex < maxWords) {
    startIndex = Math.max(0, endIndex - maxWords);
  }

  const startWord = words[startIndex];
  const endWord = words[endIndex - 1];
  if (!startWord || !endWord) return "";
  return text.slice(startWord.start, endWord.end);
}

/**
 * Returns every entity detected as mentioned within `resourceId` (FR-9),
 * resolving each entity's display name from its sidecar.
 *
 * Returns an empty array when the resource has no mention records, or when
 * the mention index has never been built for this project.
 */
export async function getResourceMentions(
  projectRoot: string,
  resourceId: string,
): Promise<ResourceMention[]> {
  const index = await loadMentionIndex(projectRoot);
  const records = index[resourceId] ?? [];

  const seen = new Set<string>();
  const mentions: ResourceMention[] = [];
  for (const record of records) {
    if (seen.has(record.entityId)) continue;
    seen.add(record.entityId);
    const name = await resolveName(projectRoot, record.entityId);
    mentions.push({ entityId: record.entityId, name });
  }
  return mentions;
}

/**
 * For each of `offsets` (one entity's occurrence offsets within
 * `resourceId`), finds every *other* entity whose own mention record for
 * the same resource also claims that exact offset (FR-14) and resolves
 * their display names.
 *
 * Returns a parallel array to `offsets`: `result[i]` is the (possibly
 * empty) list of other entity names claiming `offsets[i]`.
 */
async function resolveAmbiguousWith(
  projectRoot: string,
  index: MentionIndex,
  resourceId: string,
  entityId: string,
  offsets: number[],
): Promise<string[][]> {
  const otherRecords = (index[resourceId] ?? []).filter(
    (record) => record.entityId !== entityId,
  );
  if (otherRecords.length === 0) return offsets.map(() => []);

  const nameCache = new Map<string, string>();
  const resolveCached = async (id: string): Promise<string> => {
    const cached = nameCache.get(id);
    if (cached !== undefined) return cached;
    const name = await resolveName(projectRoot, id);
    nameCache.set(id, name);
    return name;
  };

  const result: string[][] = [];
  for (const offset of offsets) {
    const claimants = otherRecords.filter((record) =>
      record.offsets.includes(offset),
    );
    const names: string[] = [];
    for (const claimant of claimants) {
      names.push(await resolveCached(claimant.entityId));
    }
    result.push(names);
  }
  return result;
}

/**
 * Builds the mentioned-occurrence half of one `EntityMentionedIn` row from a
 * single `MentionRecord`, or `null` when the resource's content can no
 * longer be loaded (e.g. deleted after indexing but before the mention
 * index was rebuilt) — such a record is skipped rather than surfaced with
 * empty snippets.
 */
async function buildMentionedRow(
  projectRoot: string,
  index: MentionIndex,
  record: MentionRecord,
): Promise<EntityMentionedIn | null> {
  let plainText: string | undefined;
  try {
    const loaded = await loadResourceContent(projectRoot, record.resourceId);
    plainText = loaded.plainText;
  } catch {
    return null;
  }
  if (plainText === undefined) return null;

  const name = await resolveName(projectRoot, record.resourceId);
  const snippets = record.offsets.map((offset) =>
    snippetAtOffset(plainText, offset),
  );
  const ambiguousWith = await resolveAmbiguousWith(
    projectRoot,
    index,
    record.resourceId,
    record.entityId,
    record.offsets,
  );

  return {
    resourceId: record.resourceId,
    name,
    snippets,
    offsets: record.offsets,
    isLinked: false,
    isMentioned: true,
    ambiguousWith,
  };
}

/**
 * `index` with the records of `resourceIds` found again in the current text,
 * for those whose document holds a hard break: offsets indexed while a break
 * added nothing fall short by one for each break before them. A record whose
 * entity is not in the alias table is left as stored. Reads only; the stored
 * index is corrected by the next save or a reindex.
 */
async function refindAroundHardBreaks(
  projectRoot: string,
  index: MentionIndex,
  resourceIds: readonly string[],
): Promise<MentionIndex> {
  const current: MentionIndex = { ...index };
  let aliasTable: EntityAliasTable | undefined;
  for (const resourceId of resourceIds) {
    const { tiptap } = await loadResourceContent(projectRoot, resourceId);
    const text = hardBreakText(tiptap);
    if (text === undefined) continue;
    aliasTable ??= await buildEntityAliasTable(projectRoot);
    const { entities } = aliasTable;
    current[resourceId] = (index[resourceId] ?? []).flatMap((record) => {
      const entity = entities[record.entityId];
      if (!entity) return [record];
      const offsets = entity.terms
        .flatMap((term) => findMentionOffsets(text, term))
        .sort((a, b) => a - b);
      if (offsets.length === 0) return [];
      return [{ ...record, count: offsets.length, offsets }];
    });
  }
  return current;
}

/**
 * How often an entity is mentioned, and how widely those mentions are spread.
 *
 * These are two different facts and the roster shows both, because either one
 * alone misleads. `mentions` counts prose occurrences — the sense the
 * glossary gives the term: "a prose occurrence of an entity's name or one of
 * its aliases ... recorded with its character offset". `resources` counts the
 * documents those occurrences are distributed across.
 *
 * A protagonist named 593 times across 32 scenes and a walk-on named twice in
 * those same 32 scenes are indistinguishable on `resources` alone; two
 * entities with equal totals, one concentrated in a single chapter and one
 * threaded through the whole book, are indistinguishable on `mentions` alone.
 */
export type EntityMentionCounts = {
  /** Prose occurrences across the project — the sum of each record's `count`. */
  mentions: number;
  /** Distinct resources containing at least one of those occurrences. */
  resources: number;
};

/**
 * Returns the mention and resource counts for every entity that has at least
 * one mention recorded anywhere in the project's mention index (FR-6 of
 * `specs/features/entity-roster.md`).
 *
 * Loads the mention index once and inverts it via {@link invertMentionIndex}
 * — no per-entity re-read of the index and no `getEntityMentionedIn` call in
 * a loop, which would both re-read the (already-loaded) index and perform
 * unnecessary per-resource content loads for a purely numeric count.
 *
 * `mentions` sums each record's `count`, which `mention-index.ts` guarantees
 * equals `offsets.length`. An earlier version of this function returned
 * `records.length` for a field the roster labelled "mentions", so an entity
 * mentioned 593 times across 32 resources was reported as 32 — the doc
 * comment claimed a total while the code counted documents.
 *
 * An entity with zero mentions is omitted from the returned map entirely —
 * defaulting an absent entity to zero is the roster layer's job, not this
 * function's. Returns `{}` when the project has no mention index yet.
 */
export async function getProjectMentionCounts(
  projectRoot: string,
): Promise<Record<string, EntityMentionCounts>> {
  const index = await loadMentionIndex(projectRoot);
  const byEntity = invertMentionIndex(index);

  const counts: Record<string, EntityMentionCounts> = {};
  for (const [entityId, records] of Object.entries(byEntity)) {
    counts[entityId] = {
      mentions: records.reduce((total, record) => total + record.count, 0),
      // Distinct `resourceId`s, not `records.length`. The index normally holds
      // one record per (resource, entity) pair, which makes the two identical
      // — but nothing in `MentionIndex`'s type enforces that, and counting
      // records would silently report a document twice if it ever held two.
      resources: new Set(records.map((record) => record.resourceId)).size,
    };
  }
  return counts;
}

/**
 * Returns every resource associated with `entityId`, merging two sources
 * (FR-10, FR-12):
 *
 * - Detected prose mentions, one snippet per occurrence, resolved via the
 *   persisted mention index (FR-10).
 * - Explicit links, read from the persisted backlink index — any resource
 *   whose backlinks target `entityId` (the same relationship the
 *   `linkedFrom` query intrinsic exposes for query evaluation).
 *
 * A resource present in both sources is returned once, with both
 * `isLinked` and `isMentioned` set — never as two rows. A resource that is
 * mentioned but whose content can no longer be loaded (e.g. deleted after
 * indexing but before the mention index was rebuilt) is skipped for the
 * mention side; if it is also explicitly linked it still appears as a
 * link-only row (a stale backlink entry with a resolvable sidecar name).
 *
 * Returns an empty array when the entity has neither mentions nor explicit
 * links.
 */
export async function getEntityMentionedIn(
  projectRoot: string,
  entityId: string,
): Promise<EntityMentionedIn[]> {
  const stored = await loadMentionIndex(projectRoot);
  const index = await refindAroundHardBreaks(
    projectRoot,
    stored,
    (invertMentionIndex(stored)[entityId] ?? []).map((r) => r.resourceId),
  );
  const records = invertMentionIndex(index)[entityId] ?? [];

  let backlinks: Record<string, string[]> = {};
  try {
    backlinks = await loadBacklinks(projectRoot);
  } catch {
    backlinks = {};
  }
  const linkedResourceIds = new Set(
    Object.entries(backlinks)
      .filter(([, targets]) => targets.includes(entityId))
      .map(([sourceId]) => sourceId),
  );

  const results = new Map<string, EntityMentionedIn>();

  for (const record of records) {
    const row = await buildMentionedRow(projectRoot, index, record);
    if (row === null) continue;
    row.isLinked = linkedResourceIds.has(row.resourceId);
    results.set(row.resourceId, row);
    linkedResourceIds.delete(row.resourceId);
  }

  // Whatever remains in linkedResourceIds is linked but not (successfully)
  // mentioned above — an explicit-link-only row.
  for (const resourceId of linkedResourceIds) {
    const name = await resolveName(projectRoot, resourceId);
    results.set(resourceId, {
      resourceId,
      name,
      snippets: [],
      offsets: [],
      isLinked: true,
      isMentioned: false,
      ambiguousWith: [],
    });
  }

  return Array.from(results.values());
}

/**
 * One other entity a given entity co-occurs with (shares at least one
 * resource with, by detected mention), and how much
 * (`specs/features/entity-cooccurrence.md` FR-1).
 */
export type EntityCooccurrenceEntry = {
  entityId: string;
  count: number;
  resourceIds: string[];
};

/**
 * Returns, for every declared entity that shares at least one resource with
 * another declared entity's detected mention, the set of entities it
 * co-occurs with (`specs/features/entity-cooccurrence.md` FR-1).
 *
 * This is a sibling of {@link getProjectMentionCounts}, not an extension of
 * it or of {@link getEntityMentionedIn}: `getProjectMentionCounts` returns
 * per-entity totals, not pairs, and `getEntityMentionedIn` is scoped to one
 * entity and does per-resource content loads, name resolution, and snippet
 * work a bare pairwise count does not need.
 *
 * Loads the mention index once via {@link loadMentionIndex} and groups its
 * `MentionRecord`s by their own `resourceId` key — the index is already
 * keyed by `resourceId` (see `mention-index.ts`), so no second read or
 * inversion is needed. Within each resource, every two distinct entities
 * mentioned there are paired; `count` is the number of resources a pair
 * shares and `resourceIds` lists them. Pairs are unordered and non-reflexive
 * (FR-3): an entity is never paired with itself, and if A co-occurs with B,
 * B's entry array includes A with the identical count and resource set.
 *
 * This function reads only `MentionRecord`s from the mention index. It never
 * loads or merges `backlinks.json` and never calls
 * {@link getEntityMentionedIn} — an explicit link with no corresponding
 * detected mention MUST NOT be counted toward co-occurrence (FR-2).
 * Co-occurrence is same-resource only; `MentionRecord.offsets` is not
 * consulted (OQ-1, resolved).
 *
 * An entity that shares no resource with any other declared entity's mention
 * is omitted from the returned map entirely — no zero-entry key (FR-4).
 * Returns `{}` when the project has no mention index yet.
 */
export async function getEntityCooccurrence(
  projectRoot: string,
): Promise<Record<string, EntityCooccurrenceEntry[]>> {
  const index = await loadMentionIndex(projectRoot);

  // pairs[a][b] -> Set of resourceIds shared by a and b, where a < b
  // lexicographically, so each unordered pair is tracked under exactly one
  // key before being mirrored into the final per-entity result below. The
  // ordering has to be canonical rather than whatever order the records
  // happen to arrive in: `MentionIndex` makes no guarantee that two
  // resources list the same two entities in the same order, and bucketing
  // (a, b) and (b, a) separately emitted two entries naming the same other
  // entity — a split count, and a duplicate React key in the consuming
  // "Also appears with" list.
  const pairs = new Map<string, Map<string, Set<string>>>();

  const addPair = (a: string, b: string, resourceId: string): void => {
    let bucket = pairs.get(a);
    if (!bucket) {
      bucket = new Map<string, Set<string>>();
      pairs.set(a, bucket);
    }
    let resourceIds = bucket.get(b);
    if (!resourceIds) {
      resourceIds = new Set<string>();
      bucket.set(b, resourceIds);
    }
    resourceIds.add(resourceId);
  };

  for (const [resourceId, records] of Object.entries(index)) {
    const entityIds = Array.from(
      new Set(records.map((record) => record.entityId)),
    ).sort();
    for (let i = 0; i < entityIds.length; i++) {
      for (let j = i + 1; j < entityIds.length; j++) {
        const a = entityIds[i];
        const b = entityIds[j];
        if (a === undefined || b === undefined) continue;
        addPair(a, b, resourceId);
      }
    }
  }

  const result: Record<string, EntityCooccurrenceEntry[]> = {};
  const appendEntry = (
    entityId: string,
    otherId: string,
    resourceIds: string[],
  ): void => {
    const entries = result[entityId] ?? [];
    entries.push({ entityId: otherId, count: resourceIds.length, resourceIds });
    result[entityId] = entries;
  };

  for (const [a, bucket] of pairs) {
    for (const [b, resourceIdSet] of bucket) {
      const resourceIds = Array.from(resourceIdSet);
      appendEntry(a, b, resourceIds);
      appendEntry(b, a, resourceIds);
    }
  }

  return result;
}

/**
 * One other entity a given entity is mentioned near, in a specific resource
 * where both are mentioned, for the entity relationship graph's
 * `proximityMentions` connection type (`specs/features/entity-graph-
 * connections-persistence-focal-point.md` FR-4, OQ-5).
 *
 * `weight` is the **averaged character-offset distance** across every
 * (this-entity-mention, other-entity-mention) pair within `resourceId` — not
 * the nearest pair only (OQ-5's resolution: given entity A's offsets
 * `[10, 50]` and entity B's offsets `[20, 200]` in the same resource, every
 * one of the four pairwise distances `|10-20|, |10-200|, |50-20|, |50-200|`
 * is computed and averaged, not just the minimum). `weight` is a **raw
 * average distance in characters**: a *smaller* number means the two
 * entities' mentions cluster more closely together in that resource (a
 * *stronger* connection), and a *larger* number means they are far apart on
 * average (a *weaker* connection). Callers that render this as a visual
 * encoding (Task 8) must invert it themselves (e.g. thinner/lighter stroke
 * for a larger `weight`) — this function does not pre-invert the number,
 * since "distance" is the more natural unit to store and test against.
 */
export type ProximityMentionEdge = {
  entityId: string;
  resourceId: string;
  weight: number;
};

/**
 * Returns, for every declared entity, every other declared entity it is
 * mentioned alongside in at least one shared resource, with one entry **per
 * shared resource** (not aggregated across resources the way
 * {@link getEntityCooccurrence}'s `count`/`resourceIds` are) — FR-4 calls for
 * "a weighted edge ... for every resource in which both are mentioned", so a
 * pair sharing two resources produces two entries, each with its own
 * resource-scoped `weight`.
 *
 * Mirrors {@link getEntityCooccurrence}'s precedent for reading the mention
 * index — loads it once via {@link loadMentionIndex} and groups its
 * `MentionRecord`s by their own `resourceId` key, no second read or
 * inversion — but additionally consults each record's `offsets` (which
 * `getEntityCooccurrence` deliberately does not) to compute the
 * averaged-distance weight described on {@link ProximityMentionEdge}.
 *
 * Pairs are unordered but **not symmetrized into a single entry**: as with
 * `getEntityCooccurrence`, if A is mentioned near B in a resource, B's own
 * entry array includes the mirrored entry for A in that same resource (same
 * `resourceId`, same `weight` — the averaged distance is symmetric by
 * construction), but each entity's array only ever lists the *other* entity,
 * never itself (no self-pairs, matching `getEntityCooccurrence`'s FR-3
 * precedent).
 *
 * An entity mentioned in a resource together with no other declared entity's
 * mention contributes no entries there. An entity that never shares a
 * resource with any other declared entity's mention anywhere is omitted from
 * the returned map entirely. Returns `{}` when the project has no mention
 * index yet.
 */
export async function getProximityMentionEdges(
  projectRoot: string,
): Promise<Record<string, ProximityMentionEdge[]>> {
  const index = await loadMentionIndex(projectRoot);

  const result: Record<string, ProximityMentionEdge[]> = {};
  const appendEdge = (
    entityId: string,
    otherId: string,
    resourceId: string,
    weight: number,
  ): void => {
    const entries = result[entityId] ?? [];
    entries.push({ entityId: otherId, resourceId, weight });
    result[entityId] = entries;
  };

  for (const [resourceId, records] of Object.entries(index)) {
    // One record per (resource, entity) under normal operation, but fold by
    // entityId defensively (mirroring getEntityCooccurrence's own dedup via
    // Set) so a duplicate record never double-counts offsets.
    const offsetsByEntity = new Map<string, number[]>();
    for (const record of records) {
      const existing = offsetsByEntity.get(record.entityId);
      if (existing) {
        existing.push(...record.offsets);
      } else {
        offsetsByEntity.set(record.entityId, [...record.offsets]);
      }
    }

    const entityIds = Array.from(offsetsByEntity.keys()).sort();
    for (let i = 0; i < entityIds.length; i++) {
      for (let j = i + 1; j < entityIds.length; j++) {
        const a = entityIds[i];
        const b = entityIds[j];
        if (a === undefined || b === undefined) continue;
        const aOffsets = offsetsByEntity.get(a) ?? [];
        const bOffsets = offsetsByEntity.get(b) ?? [];
        if (aOffsets.length === 0 || bOffsets.length === 0) continue;

        let totalDistance = 0;
        let pairCount = 0;
        for (const aOffset of aOffsets) {
          for (const bOffset of bOffsets) {
            totalDistance += Math.abs(aOffset - bOffset);
            pairCount += 1;
          }
        }
        const weight = totalDistance / pairCount;

        appendEdge(a, b, resourceId, weight);
        appendEdge(b, a, resourceId, weight);
      }
    }
  }

  return result;
}

const mentionsCore = {
  getResourceMentions,
  getEntityMentionedIn,
  getProjectMentionCounts,
  getEntityCooccurrence,
  getProximityMentionEdges,
};
export default mentionsCore;
