/**
 * @module organizerOrderDrop
 * Pure model for a drop in the Organizer's list or grid when the order is
 * "Folders first" or "As written" (Feature 109, FR-9, OQ-15;
 * telling-and-date-order SR-22; D-59). It maps the drop onto the full,
 * unfiltered sibling order of the browsed folder as the resource tree has it,
 * in the shape the function returned by `useOrganizerCardReorder` takes
 * (`newChildIds`), or returns a refusal with the text to show. It writes
 * nothing and imports no React, Redux or `@dnd-kit`.
 *
 * In both orders the dragged card alone moves and every other sibling keeps
 * its order. It lands after the card it is dropped on when that card is shown
 * later, and before it when shown earlier.
 *
 * "Folders first" shows folders ahead of documents whatever their places in
 * the tree, so there a drop must also give the order the cards are shown in:
 * folders and documents each keep the order of the dragged card's move. A card
 * dropped across that boundary therefore ends at the edge of its own group. If
 * the place next to the drop target does not give that order, the card goes
 * next to its neighbour in its own group instead. A drop that leaves the shown
 * order as it was writes nothing.
 */
import type { OrganizerFolderScope } from "../../../../src/lib/models/organizer-grid-types";

/** Shown while any filter is active (same text the Organizer shows today). */
export const ORGANIZER_FILTER_ACTIVE_REASON = "Clear filters to reorder cards";

/** The order a drag changes, by how the folder's cards are listed. */
export type OrderDropOrder = "folders-first" | "as-written";

const ORDER_NAMES: Record<OrderDropOrder, string> = {
  "folders-first": "Folders first",
  "as-written": "As written",
};

/** Shown for a drop into another row: order never sets the row field. */
const otherRowMessage = (order: OrderDropOrder): string =>
  `Use a field drag to change a card's row. A drop in ${ORDER_NAMES[order]} only reorders within a row.`;

/** Shown for a drop among another folder's cards. */
export const ORGANIZER_ORDER_USE_TREE_MESSAGE =
  "Moving a document between folders is done in the tree.";

/** Shown when the grid lists the descendants of a folder. */
export const ORGANIZER_ORDER_FLATTENED_REASON =
  "Cards from several folders are shown together, so they cannot be reordered here. Reorder in the tree.";

/** Shown when the source is a smart folder. */
export const ORGANIZER_ORDER_SMART_FOLDER_REASON =
  "A smart folder can hold cards from several folders, so they cannot be reordered here. Reorder in the tree.";

const INVALID_INPUT_MESSAGE = "This card could not be reordered.";

export type OrderDropSource =
  | { kind: "folder"; scope: OrganizerFolderScope }
  | { kind: "smart-folder" };

export interface OrderDropInput {
  source: OrderDropSource;
  order: OrderDropOrder;
  /** True while any Organizer filter is active. */
  filterActive: boolean;
  /** Full unfiltered direct children of the browsed folder, in tree order. */
  siblingIds: readonly string[];
  /** Which of the siblings are folders. */
  folderIds: readonly string[];
  activeCardId: string;
  activeRowKey: string;
  /** Row of the drop target. */
  overRowKey: string;
  /** Cards of the active card's row band, in the order shown. */
  rowCardIds: readonly string[];
  /** Card dropped on; null when dropped on no card. */
  overCardId: string | null;
}

export type OrderDropRefusalReason =
  | "filter-active"
  | "flattened-source"
  | "smart-folder-source"
  | "other-row"
  | "other-folder"
  | "invalid-input";

export type OrderDropResult =
  | { kind: "reorder"; newChildIds: string[] }
  | { kind: "noop" }
  | { kind: "refused"; reason: OrderDropRefusalReason; message: string };

function refuse(
  reason: OrderDropRefusalReason,
  message: string,
): OrderDropResult {
  return { kind: "refused", reason, message };
}

function hasDuplicates(ids: readonly string[]): boolean {
  return new Set(ids).size !== ids.length;
}

function moveWithin(
  ids: readonly string[],
  from: number,
  to: number,
): string[] {
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Refusals that depend on the source and filters alone, before any position. */
function refusalForSource(input: OrderDropInput): OrderDropResult | null {
  if (input.source.kind === "smart-folder") {
    return refuse("smart-folder-source", ORGANIZER_ORDER_SMART_FOLDER_REASON);
  }
  if (input.source.scope === "descendants") {
    return refuse("flattened-source", ORGANIZER_ORDER_FLATTENED_REASON);
  }
  if (input.filterActive) {
    return refuse("filter-active", ORGANIZER_FILTER_ACTIVE_REASON);
  }
  return null;
}

/**
 * Resolves a drop in an order-column layout. Refusals are checked in this
 * order: source, filter, malformed input, other row, other folder.
 */
export function resolveOrderDrop(input: OrderDropInput): OrderDropResult {
  const sourceRefusal = refusalForSource(input);
  if (sourceRefusal) return sourceRefusal;

  const { siblingIds, rowCardIds, activeCardId, overCardId } = input;
  if (hasDuplicates(siblingIds) || hasDuplicates(rowCardIds)) {
    return refuse("invalid-input", INVALID_INPUT_MESSAGE);
  }
  const from = rowCardIds.indexOf(activeCardId);
  if (from === -1) return refuse("invalid-input", INVALID_INPUT_MESSAGE);

  if (input.overRowKey !== input.activeRowKey) {
    return refuse("other-row", otherRowMessage(input.order));
  }

  const siblingSet = new Set(siblingIds);
  if (!siblingSet.has(activeCardId)) {
    return refuse("other-folder", ORGANIZER_ORDER_USE_TREE_MESSAGE);
  }
  if (overCardId === null || overCardId === activeCardId) {
    return { kind: "noop" };
  }
  if (!siblingSet.has(overCardId)) {
    return refuse("other-folder", ORGANIZER_ORDER_USE_TREE_MESSAGE);
  }
  const to = rowCardIds.indexOf(overCardId);
  if (to === -1 || rowCardIds.some((id) => !siblingSet.has(id))) {
    return refuse("invalid-input", INVALID_INPUT_MESSAGE);
  }

  const nextToTarget = placeBeside(
    siblingIds,
    activeCardId,
    overCardId,
    to > from,
  );
  if (input.order === "as-written") {
    return { kind: "reorder", newChildIds: nextToTarget };
  }

  const folders = new Set(input.folderIds);
  const isOwnGroup = (id: string): boolean =>
    folders.has(id) === folders.has(activeCardId);
  const shown = rowCardIds.filter(isOwnGroup);
  const wanted = moveWithin(rowCardIds, from, to).filter(isOwnGroup);
  if (isSameOrder(shown, wanted)) return { kind: "noop" };

  const shownIn = (ids: readonly string[]): string[] => {
    const band = new Set(wanted);
    return ids.filter((id) => band.has(id));
  };
  if (isSameOrder(shownIn(nextToTarget), wanted)) {
    return { kind: "reorder", newChildIds: nextToTarget };
  }
  // The order changed, so the group holds another card to go next to.
  const at = wanted.indexOf(activeCardId);
  const isLast = at === wanted.length - 1;
  return {
    kind: "reorder",
    newChildIds: placeBeside(
      siblingIds,
      activeCardId,
      wanted[isLast ? at - 1 : at + 1],
      isLast,
    ),
  };
}

/** Moves one id to just after, or just before, another; the rest keep order. */
function placeBeside(
  ids: readonly string[],
  movedId: string,
  targetId: string,
  isAfter: boolean,
): string[] {
  const next = ids.filter((id) => id !== movedId);
  next.splice(next.indexOf(targetId) + (isAfter ? 1 : 0), 0, movedId);
  return next;
}

function isSameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}
