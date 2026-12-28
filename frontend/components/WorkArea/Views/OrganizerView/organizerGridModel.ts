import { normalizeSubtypeLabel } from "../../../../src/lib/models/field-subtype-scope";
import type {
  OrganizerAxis,
  OrganizerAxisValue,
  OrganizerAxisValueList,
  OrganizerGridCard,
  OrganizerGridCell,
  OrganizerGridModel,
  OrganizerGridPlacement,
} from "../../../../src/lib/models/organizer-grid-types";
import { orderByTelling } from "../../../../src/lib/models/telling-order";
import type { MetadataValue } from "../../../../src/lib/models/types";
import { isOrderAxis, isSourceOrderAxis } from "./organizerAxisFields";
import { applyCardCap } from "./organizerGridCap";

/**
 * @module organizerGridModel
 * Pure placement model for the Organizer grid (Feature 109, FR-2, FR-5, FR-10,
 * FR-12): puts cards into cells by their field values and the axis value
 * lists, with the "None" line always last, one "Other values" line before it,
 * a card with several values in every matching cell, the card cap, and the
 * phone grouping. No React, Redux or `@dnd-kit` import. The axis value lists
 * are an input (they are produced elsewhere), and the cap is a parameter.
 *
 * A chronological order (telling-and-date-order SR-20) has columns for the
 * dated cards, for "No date" and, when there are folder cards, for "Folders".
 * The order itself is `orderByTelling`'s. The phone groups list the cards in
 * the same sequence and say on each card what a column heading says here.
 */

/** Key of the single row or column of an axis that is `none` (rows) or an order (columns). */
export const ORGANIZER_ALL_ROWS_KEY = "all";
export const ORGANIZER_ORDER_COLUMN_KEY = "order";
/** The other columns of a chronological order, whose dated cards sit under the order column. */
const NO_DATE_COLUMN_KEY = "no-date";
const FOLDERS_COLUMN_KEY = "folders";

const OTHER_KEY = "other";
const NONE_KEY = "none";
const OTHER_LABEL = "Other values";
const NONE_LABEL = "None";

/** One axis as the model reads it. */
export interface OrganizerGridAxisInput {
  axis: OrganizerAxis;
  /** The axis lines; required for status, subtype and field axes, `null` for `none` and order axes. */
  list: OrganizerAxisValueList | null;
  /**
   * Raw stored value per card id; an absent or blank entry places the card in
   * None. For a chronological order, the value of its date field.
   */
  values: ReadonlyMap<string, MetadataValue | undefined>;
  /** The order's name, heading the one column of an order axis. */
  heading?: string;
}

export interface OrganizerGridInput {
  /**
   * Cards in the source's order, which the cap counts along. Documents among
   * themselves must be in tree order (As written), which breaks date ties.
   */
  cards: readonly OrganizerGridCard[];
  rows: OrganizerGridAxisInput;
  columns: OrganizerGridAxisInput;
  /** Card cap, or `null` for none; a bad figure throws (see `applyCardCap`). */
  cap: number | null;
}

/** The placed grid plus what the layout needs beyond the shared contract type. */
export interface OrganizerGridResult extends OrganizerGridModel {
  /** Rows none and columns order: the one cell is one sequence in tree order. */
  isSingleSequence: boolean;
  /** Whether the columns carry values a phone card should name. */
  hasColumnValues: boolean;
  /** Ids of the shown cards in the order given. */
  shownCardIds: string[];
  /** Whether the columns are those of a chronological order. */
  isByDate: boolean;
  /**
   * Stored date text that is not understood, by card id, in a chronological
   * order; empty in every other arrangement.
   */
  notUnderstoodDates: ReadonlyMap<string, string>;
}

const isFieldLike = (axis: OrganizerAxis): boolean =>
  axis !== "none" && !isOrderAxis(axis);

function singleLine(key: string, label: string): OrganizerAxisValue {
  return { key, kind: "value", label, isDropTarget: false };
}

/** Lines of one axis: list values, then Other values (only if a shown card uses it), then None. */
function buildAxisLines(
  input: OrganizerGridAxisInput,
  otherUsed: boolean,
): OrganizerAxisValue[] {
  const { axis, list } = input;
  if (axis === "none") return [singleLine(ORGANIZER_ALL_ROWS_KEY, "All")];
  if (isOrderAxis(axis)) {
    const fallback =
      typeof axis === "string" ? "As written" : "Chronological order";
    return [singleLine(ORGANIZER_ORDER_COLUMN_KEY, input.heading ?? fallback)];
  }
  if (list === null) {
    throw new RangeError("a field axis needs its value list");
  }
  const values = list.values.filter((v) => v.kind === "value");
  const listedOther = list.values.find((v) => v.kind === "other");
  const lines = [...values];
  // Shown only when a shown card has an off-list value; a list that carries
  // an Other entry (the wired view's does) only supplies its label.
  if (otherUsed) {
    lines.push({
      key: OTHER_KEY,
      kind: "other",
      label: listedOther?.label ?? OTHER_LABEL,
      isDropTarget: false,
    });
  }
  const listedNone = list.values.find((v) => v.kind === "none");
  lines.push(
    listedNone ?? {
      key: NONE_KEY,
      kind: "none",
      label: NONE_LABEL,
      isDropTarget: true,
    },
  );
  return lines;
}

/** The cards of a chronological order, placed along it and beside it. */
interface DateArrangement {
  /** Dated cards by date, then undated ones, then folder cards. */
  cards: OrganizerGridCard[];
  columnOf: ReadonlyMap<string, string>;
  notUnderstood: ReadonlyMap<string, string>;
}

function arrangeByDate(
  cards: readonly OrganizerGridCard[],
  dateKey: string,
  values: OrganizerGridAxisInput["values"],
): DateArrangement {
  // Folder cards are dropped by the ordering and keep the order given.
  const order = orderByTelling(
    cards.map((card) => ({
      id: card.id,
      type: card.kind,
      userMetadata: { [dateKey]: values.get(card.id) },
      card,
    })),
    dateKey,
  );
  const dated = order.chronological.map((entry) => entry.document.card);
  const undated = order.undated.map((entry) => entry.document.card);
  const folders = cards.filter((card) => card.kind === "folder");
  const columnOf = new Map<string, string>();
  for (const [group, key] of [
    [dated, ORGANIZER_ORDER_COLUMN_KEY],
    [undated, NO_DATE_COLUMN_KEY],
    [folders, FOLDERS_COLUMN_KEY],
  ] as const) {
    for (const card of group) columnOf.set(card.id, key);
  }
  const notUnderstood = new Map<string, string>();
  for (const entry of order.undated) {
    if (entry.notUnderstood !== null) {
      notUnderstood.set(entry.document.id, entry.notUnderstood);
    }
  }
  return { cards: [...dated, ...undated, ...folders], columnOf, notUnderstood };
}

/**
 * The columns of a chronological order. None of them refuses a drop by itself:
 * a drop's column is not written, and the row decides what is.
 */
function buildDateColumns(
  heading: string | undefined,
  hasFolders: boolean,
): OrganizerAxisValue[] {
  const column = (key: string, label: string): OrganizerAxisValue => ({
    key,
    kind: "value",
    label,
    isDropTarget: true,
  });
  return [
    column(ORGANIZER_ORDER_COLUMN_KEY, heading ?? "Chronological order"),
    column(NO_DATE_COLUMN_KEY, "No date"),
    ...(hasFolders ? [column(FOLDERS_COLUMN_KEY, "Folders")] : []),
  ];
}

/** Tokens a stored value names; `null` entries are values no list can match. */
function tokensOf(value: MetadataValue | undefined): (string | null)[] {
  if (value === undefined || value === null) return [];
  const items: MetadataValue[] = Array.isArray(value)
    ? (value as MetadataValue[])
    : [value];
  const tokens: (string | null)[] = [];
  for (const item of items) {
    if (typeof item === "string") {
      if (item.trim() !== "") tokens.push(item);
    } else if (typeof item === "number" || typeof item === "boolean") {
      tokens.push(String(item));
    } else if (item !== null && typeof item === "object" && "id" in item) {
      const id = (item as { id: unknown }).id;
      tokens.push(typeof id === "string" && id !== "" ? id : null);
    } else if (item !== null) {
      tokens.push(null);
    }
  }
  return tokens;
}

/** The line keys of one card on one axis (never empty). */
function lineKeysFor(
  input: OrganizerGridAxisInput,
  lines: readonly OrganizerAxisValue[],
  cardId: string,
): string[] {
  if (input.axis === "none") return [ORGANIZER_ALL_ROWS_KEY];
  if (isOrderAxis(input.axis)) return [ORGANIZER_ORDER_COLUMN_KEY];
  const isSubtype =
    typeof input.axis !== "string" && input.axis.kind === "subtype";
  const norm = (s: string): string =>
    isSubtype ? normalizeSubtypeLabel(s) : s;
  const tokens = tokensOf(input.values.get(cardId));
  if (tokens.length === 0) return [NONE_KEY];
  const keys = new Set<string>();
  for (const token of tokens) {
    const match =
      token === null
        ? undefined
        : lines.find((l) => l.kind === "value" && norm(l.key) === norm(token));
    keys.add(match ? match.key : OTHER_KEY);
  }
  return [...keys];
}

/** Whether any shown card lands in Other values on this axis. */
function needsOther(
  input: OrganizerGridAxisInput,
  cards: readonly OrganizerGridCard[],
): boolean {
  if (!isFieldLike(input.axis) || input.list === null) return false;
  const lines = input.list.values.filter((v) => v.kind === "value");
  return cards.some((c) => lineKeysFor(input, lines, c.id).includes(OTHER_KEY));
}

const cellKey = (r: string, c: string): string => `${r}\u0000${c}`;

/**
 * Places the cards left by the cap into the grid, in the order given or, for a
 * chronological order, by date. Every row-by-column cell exists, empty or not.
 * A card is counted once however many cells hold it; each of its placements
 * says how many other cells hold it.
 */
export function buildOrganizerGridModel(
  input: OrganizerGridInput,
): OrganizerGridResult {
  const { shown, notShown } = applyCardCap(input.cards.length, input.cap);
  const cards = input.cards.slice(0, shown);
  const rows = buildAxisLines(input.rows, needsOther(input.rows, cards));
  const columnsAxis = input.columns.axis;
  const byDate =
    typeof columnsAxis === "object" && columnsAxis.kind === "chronological"
      ? arrangeByDate(cards, columnsAxis.key, input.columns.values)
      : null;
  const columns = byDate
    ? buildDateColumns(
        input.columns.heading,
        cards.some((c) => c.kind === "folder"),
      )
    : buildAxisLines(input.columns, needsOther(input.columns, cards));
  const rowValueLines = rows.filter((l) => l.kind === "value");
  const colValueLines = columns.filter((l) => l.kind === "value");

  const cellMap = new Map<string, OrganizerGridCell>();
  const cells: OrganizerGridCell[] = [];
  for (const r of rows) {
    for (const c of columns) {
      const cell: OrganizerGridCell = {
        rowKey: r.key,
        columnKey: c.key,
        placements: [],
      };
      cellMap.set(cellKey(r.key, c.key), cell);
      cells.push(cell);
    }
  }

  const rowIndex = new Map(rows.map((r, i) => [r.key, i]));
  const colIndex = new Map(columns.map((c, i) => [c.key, i]));
  for (const card of byDate?.cards ?? cards) {
    const rowKeys = lineKeysFor(input.rows, rowValueLines, card.id);
    const dateColumn = byDate?.columnOf.get(card.id);
    const colKeys = dateColumn
      ? [dateColumn]
      : lineKeysFor(input.columns, colValueLines, card.id);
    const coords = rowKeys
      .flatMap((r) => colKeys.map((c) => ({ r, c })))
      .sort(
        (x, y) =>
          (rowIndex.get(x.r) ?? 0) - (rowIndex.get(y.r) ?? 0) ||
          (colIndex.get(x.c) ?? 0) - (colIndex.get(y.c) ?? 0),
      );
    coords.forEach(({ r, c }, appearance) => {
      const placement: OrganizerGridPlacement = {
        cardId: card.id,
        rowKey: r,
        columnKey: c,
        appearance,
        alsoInOtherCells: coords.length - 1,
      };
      cellMap.get(cellKey(r, c))?.placements.push(placement);
    });
  }

  return {
    rows,
    columns,
    cells,
    shownCardCount: shown,
    notShownCount: notShown,
    isSingleSequence:
      input.rows.axis === "none" && isSourceOrderAxis(input.columns.axis),
    hasColumnValues: isFieldLike(input.columns.axis),
    shownCardIds: cards.map((c) => c.id),
    isByDate: byDate !== null,
    notUnderstoodDates: byDate?.notUnderstood ?? new Map<string, string>(),
  };
}

// ---------------------------------------------------------------------------
// Phone grouping (FR-10)
// ---------------------------------------------------------------------------

/** One card in one phone group. */
export interface OrganizerPhoneGroupCard {
  cardId: string;
  /** Text naming the card's column value or values in this group; empty when columns carry none. */
  columnLabels: string[];
  /** 0 in the first group holding the card, 1.. in later ones. */
  appearance: number;
  /** Number of other groups holding the same card. */
  alsoInOtherGroups: number;
  /** In a chronological order, set on a card that is not dated. */
  dateGroup?: "no-date" | "folder";
  /** Stored date text that is not understood, in a chronological order. */
  notUnderstoodDate?: string;
}

/** One group per row value; empty groups are kept. */
export interface OrganizerPhoneGroup {
  rowKey: string;
  label: string;
  kind: OrganizerAxisValue["kind"];
  cards: OrganizerPhoneGroupCard[];
}

/** What a card's column says about it in a chronological order. */
function dateGroupOf(
  columnKeys: readonly string[],
): OrganizerPhoneGroupCard["dateGroup"] {
  if (columnKeys.includes(NO_DATE_COLUMN_KEY)) return "no-date";
  return columnKeys.includes(FOLDERS_COLUMN_KEY) ? "folder" : undefined;
}

/**
 * Builds the phone grouped lists from a placed grid; no card is dropped. A
 * group lists its cards in the source's order or, for a chronological order,
 * column by column: dated by date, then undated, then folders.
 */
export function buildOrganizerPhoneGroups(
  model: OrganizerGridResult,
): OrganizerPhoneGroup[] {
  const columnLabel = new Map(model.columns.map((c) => [c.key, c.label]));
  const order = new Map(model.shownCardIds.map((id, i) => [id, i]));
  const perRow = model.rows.map((row) => {
    // Column keys per card, in the order the row's cells hold them.
    const byCard = new Map<string, string[]>();
    for (const cell of model.cells) {
      if (cell.rowKey !== row.key) continue;
      for (const p of cell.placements) {
        const keys = byCard.get(p.cardId) ?? [];
        keys.push(p.columnKey);
        byCard.set(p.cardId, keys);
      }
    }
    return { row, byCard };
  });
  const groupsHolding = new Map<string, number>();
  for (const { byCard } of perRow) {
    for (const id of byCard.keys()) {
      groupsHolding.set(id, (groupsHolding.get(id) ?? 0) + 1);
    }
  }
  const seen = new Map<string, number>();
  return perRow.map(({ row, byCard }) => {
    const ids = [...byCard.keys()];
    if (!model.isByDate) {
      ids.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    }
    const cards = ids.map((cardId): OrganizerPhoneGroupCard => {
      const appearance = seen.get(cardId) ?? 0;
      seen.set(cardId, appearance + 1);
      const columnKeys = byCard.get(cardId) ?? [];
      return {
        cardId,
        columnLabels: model.hasColumnValues
          ? columnKeys.map((key) => columnLabel.get(key) ?? key)
          : [],
        appearance,
        alsoInOtherGroups: (groupsHolding.get(cardId) ?? 1) - 1,
        dateGroup: model.isByDate ? dateGroupOf(columnKeys) : undefined,
        notUnderstoodDate: model.notUnderstoodDates.get(cardId),
      };
    });
    return { rowKey: row.key, label: row.label, kind: row.kind, cards };
  });
}
