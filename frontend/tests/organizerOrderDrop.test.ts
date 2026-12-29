import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import type { AnyResource } from "../src/lib/models";
import type { AppDispatch } from "../src/store/store";

vi.mock("../src/store/resourcesSlice", () => ({
  updateFolders: (payload: unknown) => ({
    type: "resources/updateFolders",
    payload,
  }),
  updateResources: (payload: unknown) => ({
    type: "resources/updateResources",
    payload,
  }),
  persistReorder: (payload: unknown) => ({
    type: "projects/persistReorder",
    payload,
  }),
}));

import { useOrganizerCardReorder } from "../components/WorkArea/Views/OrganizerView/useOrganizerCardReorder";
import {
  ORGANIZER_FILTER_ACTIVE_REASON,
  ORGANIZER_ORDER_FLATTENED_REASON,
  ORGANIZER_ORDER_SMART_FOLDER_REASON,
  ORGANIZER_ORDER_USE_TREE_MESSAGE,
  resolveOrderDrop,
  type OrderDropInput,
} from "../components/WorkArea/Views/OrganizerView/organizerOrderDrop";

const SIBLINGS = ["a", "b", "c", "d", "e"];

function input(overrides: Partial<OrderDropInput> = {}): OrderDropInput {
  return {
    source: { kind: "folder", scope: "children" },
    order: "folders-first",
    filterActive: false,
    siblingIds: SIBLINGS,
    folderIds: [],
    activeCardId: "a",
    activeRowKey: "todo",
    overRowKey: "todo",
    rowCardIds: ["a", "c", "e"],
    overCardId: "e",
    ...overrides,
  };
}

describe("resolveOrderDrop", () => {
  it("moves only the dragged card when a row band skips siblings (D-59)", () => {
    expect(resolveOrderDrop(input())).toEqual({
      kind: "reorder",
      newChildIds: ["b", "c", "d", "e", "a"],
    });
  });

  it("moves a card earlier within the band", () => {
    expect(
      resolveOrderDrop(input({ activeCardId: "e", overCardId: "a" })),
    ).toEqual({ kind: "reorder", newChildIds: ["e", "a", "b", "c", "d"] });
  });

  // Tree a, b, c(folder), d, e(folder); shown c, e, a, b, d.
  const mixed = (activeCardId: string, overCardId: string) =>
    resolveOrderDrop(
      input({
        folderIds: ["c", "e"],
        rowCardIds: ["c", "e", "a", "b", "d"],
        activeCardId,
        overCardId,
      }),
    );

  it.each([
    ["a", "d", ["b", "c", "d", "a", "e"]],
    ["d", "a", ["d", "a", "b", "c", "e"]],
    ["c", "e", ["a", "b", "d", "e", "c"]],
    ["e", "c", ["a", "b", "e", "c", "d"]],
    // A document onto a folder becomes the first document.
    ["d", "e", ["d", "a", "b", "c", "e"]],
    // A folder onto a document becomes the last folder.
    ["c", "d", ["a", "b", "d", "e", "c"]],
    ["c", "a", ["a", "b", "d", "e", "c"]],
  ])(
    "in Folders first with folders between, moves only %s when dropped on %s",
    (active, over, newChildIds) => {
      expect(mixed(active, over)).toEqual({ kind: "reorder", newChildIds });
    },
  );

  it.each([
    ["a", "e"],
    ["a", "c"],
    ["e", "a"],
    ["e", "d"],
  ])(
    "is a no-op when %s dropped on %s leaves the shown order as it was",
    (active, over) => {
      expect(mixed(active, over)).toEqual({ kind: "noop" });
    },
  );

  it("returns every sibling exactly once", () => {
    const result = resolveOrderDrop(input());
    if (result.kind !== "reorder") throw new Error("expected reorder");
    expect([...result.newChildIds].sort()).toEqual([...SIBLINGS].sort());
  });

  it("is a no-op when dropped on itself", () => {
    expect(resolveOrderDrop(input({ overCardId: "a" }))).toEqual({
      kind: "noop",
    });
  });

  it("is a no-op when dropped on nothing", () => {
    expect(resolveOrderDrop(input({ overCardId: null }))).toEqual({
      kind: "noop",
    });
  });

  it.each([
    ["folders-first", "Folders first"],
    ["as-written", "As written"],
  ] as const)(
    "refuses a %s drop into another row, naming the order %s",
    (order, name) => {
      expect(resolveOrderDrop(input({ order, overRowKey: "done" }))).toEqual({
        kind: "refused",
        reason: "other-row",
        message: `Use a field drag to change a card's row. A drop in ${name} only reorders within a row.`,
      });
    },
  );

  it("refuses a drop among another folder's cards with the do-it-in-the-tree message", () => {
    expect(resolveOrderDrop(input({ overCardId: "z-other-folder" }))).toEqual({
      kind: "refused",
      reason: "other-folder",
      message: ORGANIZER_ORDER_USE_TREE_MESSAGE,
    });
    expect(ORGANIZER_ORDER_USE_TREE_MESSAGE).toBe(
      "Moving a document between folders is done in the tree.",
    );
  });

  it("refuses when the dragged card is not a sibling of the browsed folder", () => {
    expect(
      resolveOrderDrop(
        input({ activeCardId: "z", rowCardIds: ["z", "c"], overCardId: "c" }),
      ),
    ).toMatchObject({ kind: "refused", reason: "other-folder" });
  });

  it("refuses the flattened (descendants) source with a reason", () => {
    expect(
      resolveOrderDrop(
        input({ source: { kind: "folder", scope: "descendants" } }),
      ),
    ).toEqual({
      kind: "refused",
      reason: "flattened-source",
      message: ORGANIZER_ORDER_FLATTENED_REASON,
    });
  });

  it("refuses the smart-folder source with a reason", () => {
    expect(
      resolveOrderDrop(input({ source: { kind: "smart-folder" } })),
    ).toEqual({
      kind: "refused",
      reason: "smart-folder-source",
      message: ORGANIZER_ORDER_SMART_FOLDER_REASON,
    });
  });

  it("refuses with `Clear filters to reorder cards` while a filter is active", () => {
    expect(ORGANIZER_FILTER_ACTIVE_REASON).toBe(
      "Clear filters to reorder cards",
    );
    expect(resolveOrderDrop(input({ filterActive: true }))).toEqual({
      kind: "refused",
      reason: "filter-active",
      message: "Clear filters to reorder cards",
    });
  });

  it("refuses a malformed band (active absent, duplicated cards)", () => {
    expect(resolveOrderDrop(input({ rowCardIds: ["c", "e"] }))).toMatchObject({
      kind: "refused",
      reason: "invalid-input",
    });
    expect(
      resolveOrderDrop(input({ rowCardIds: ["a", "c", "c", "e"] })),
    ).toMatchObject({ kind: "refused", reason: "invalid-input" });
    expect(
      resolveOrderDrop(input({ siblingIds: ["a", "a", "c", "e"] })),
    ).toMatchObject({ kind: "refused", reason: "invalid-input" });
  });
});

describe("resolveOrderDrop in As written (telling-and-date-order SR-22)", () => {
  const asWritten = (overrides: Partial<OrderDropInput> = {}) =>
    resolveOrderDrop(input({ order: "as-written", ...overrides }));

  const without = (list: readonly string[], id: string): string[] =>
    list.filter((x) => x !== id);

  it("moves only the dragged card when a row band skips siblings", () => {
    // Band a, c, e: b and d belong to other rows.
    expect(asWritten({ activeCardId: "a", overCardId: "e" })).toEqual({
      kind: "reorder",
      newChildIds: ["b", "c", "d", "e", "a"],
    });
    expect(asWritten({ activeCardId: "e", overCardId: "a" })).toEqual({
      kind: "reorder",
      newChildIds: ["e", "a", "b", "c", "d"],
    });
  });

  it("changes only the dragged card's place, for every pair in the list and in a row", () => {
    for (const rowCardIds of [SIBLINGS, ["a", "c", "e"]]) {
      for (const activeCardId of rowCardIds) {
        for (const overCardId of rowCardIds) {
          if (activeCardId === overCardId) continue;
          const result = asWritten({ rowCardIds, activeCardId, overCardId });
          if (result.kind !== "reorder") throw new Error("expected reorder");
          const next = result.newChildIds;
          expect(without(next, activeCardId)).toEqual(
            without(SIBLINGS, activeCardId),
          );
          // The card lands where the target was: just after it going down,
          // just before it going up.
          const isDown =
            SIBLINGS.indexOf(activeCardId) < SIBLINGS.indexOf(overCardId);
          expect(next.indexOf(activeCardId)).toBe(
            next.indexOf(overCardId) + (isDown ? 1 : -1),
          );
        }
      }
    }
  });

  it.each([
    [{ filterActive: true }, "filter-active", ORGANIZER_FILTER_ACTIVE_REASON],
    [
      { source: { kind: "folder", scope: "descendants" } },
      "flattened-source",
      ORGANIZER_ORDER_FLATTENED_REASON,
    ],
    [
      { source: { kind: "smart-folder" } },
      "smart-folder-source",
      ORGANIZER_ORDER_SMART_FOLDER_REASON,
    ],
  ] as const)("refuses %o as %s", (overrides, reason, message) => {
    expect(asWritten(overrides)).toEqual({ kind: "refused", reason, message });
  });
});

describe("resolveOrderDrop against useOrganizerCardReorder's input shape", () => {
  let dispatchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    dispatchMock = vi.fn();
  });

  it("feeds the hook's returned function a full unfiltered sibling id list", () => {
    const allChildren = SIBLINGS.map((id, i) => ({
      id,
      type: "text",
      name: id,
      folderId: "browsed",
      orderIndex: i,
    })) as unknown as AnyResource[];
    const reorder = useOrganizerCardReorder({
      dispatch: dispatchMock as unknown as AppDispatch,
      currentProject: { id: "p", rootPath: "/tmp/p" },
      projectDirectoryId: "p-dir",
      browsedFolderId: "browsed",
      allChildren,
    });

    const result = resolveOrderDrop(input());
    if (result.kind !== "reorder") throw new Error("expected reorder");
    reorder(result.newChildIds);

    const persist = dispatchMock.mock.calls
      .map((c) => c[0] as { type: string; payload: Record<string, unknown> })
      .find((a) => a.type === "projects/persistReorder");
    expect(persist?.payload.resourceOrder).toEqual(
      ["b", "c", "d", "e", "a"].map((id, i) => ({
        id,
        orderIndex: i,
        folderId: "browsed",
      })),
    );
    expect(persist?.payload.folderOrder).toEqual([]);
  });

  it("a refusal carries no newChildIds to pass on", () => {
    const result = resolveOrderDrop(input({ overRowKey: "done" }));
    expect(result.kind).toBe("refused");
    expect("newChildIds" in result).toBe(false);
  });
});

describe("organizerOrderDrop module", () => {
  it("imports no React, Redux or dnd-kit and no randomUUID", () => {
    const src = readFileSync(
      new URL(
        "../components/WorkArea/Views/OrganizerView/organizerOrderDrop.ts",
        import.meta.url,
      ),
      "utf8",
    );
    expect(src).not.toMatch(
      /^\s*import[^;]*["'](react|react-redux|@reduxjs|@dnd-kit)/m,
    );
    expect(src).not.toMatch(/randomUUID/);
  });
});
