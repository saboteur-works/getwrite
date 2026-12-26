import { compareFlexibleDates } from "../../src/lib/models/flexible-date-format";
import {
  getDateExtent,
  type DateExtent,
} from "../../src/lib/models/flexible-date-span";
import type { PlacedTimelineItem, TimelineItem } from "./types";

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;

/** The items to draw and how many could not be. */
export interface PlacedTimeline {
  /** In position order; equal positions keep the order they were given in. */
  placed: PlacedTimelineItem[];
  /** Items with a stored Event Date that is not understood. */
  leftOutCount: number;
}

/** Whether there is a stored Event Date: anything but absent, null or empty. */
export function hasStoredDate(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

/**
 * Reads each item's dates and orders what can be placed (SR-13).
 *
 * @param items - In resource-tree order.
 * @returns The placed items and the count of those left out.
 */
export function placeTimelineItems(
  items: readonly TimelineItem[],
): PlacedTimeline {
  const placed: PlacedTimelineItem[] = [];
  let leftOutCount = 0;
  for (const item of items) {
    const extent = getDateExtent(
      item.startDate,
      item.endDate,
      item.durationMinutes,
    );
    if (extent) placed.push({ ...item, extent });
    else if (hasStoredDate(item.startDate)) leftOutCount += 1;
  }
  placed.sort((a, b) => compareFlexibleDates(a.extent.date, b.extent.date));
  return { placed, leftOutCount };
}

/**
 * The position an item is drawn to. An exact day or time with no end of its
 * own is a point; a vague one with no end covers its period.
 */
export function getDrawnEnd(extent: DateExtent): number {
  const isPoint = extent.endSource === "period" && !extent.isVague;
  return isPoint ? extent.start : extent.end;
}

/** "1 date not understood" or "N dates not understood". */
export function formatLeftOutCount(count: number): string {
  return `${count} ${count === 1 ? "date" : "dates"} not understood`;
}

/** Map a position to a percentage within [start, end]. Clamped to [0, 100]. */
export function dateToPercent(
  position: number,
  start: number,
  end: number,
): number {
  if (end === start) return 0;
  const pct = ((position - start) / (end - start)) * 100;
  return Math.max(0, Math.min(100, pct));
}

// ── Formatting ──────────────────────────────────────────────────────────────

/**
 * Format a duration in minutes as the largest unit ≥ 1.
 * Units: w (weeks), d (days), h (hours), m (minutes).
 */
export function formatDuration(minutes: number): string {
  if (minutes < MINUTES_PER_HOUR) return `${Math.round(minutes)}m`;
  const hours = minutes / MINUTES_PER_HOUR;
  if (hours < 24) return `${Math.round(hours)}h`;
  const days = minutes / MINUTES_PER_DAY;
  if (days < 7) return `${Math.round(days)}d`;
  return `${Math.round(days / 7)}w`;
}

/** Format a gap as "· Nd ·" (middle-dot + thin-space + duration + thin-space + middle-dot). */
export function formatGapLabel(minutes: number): string {
  return `· ${formatDuration(minutes)} ·`;
}

/**
 * Format a duration in hours for the tooltip duration field.
 * 0 → "Point event", <1h → "Nm", ≥1h → "Nh"
 */
export function formatTooltipDuration(durationH: number): string {
  if (durationH === 0) return "Point event";
  if (durationH < 1) return `${Math.round(durationH * 60)}m`;
  return `${Math.round(durationH)}h`;
}

/**
 * The value of the tooltip's Duration row, or null for no row: a vague date
 * with no stored Duration has none, so it is never called a point (SR-19).
 */
export function getTooltipDuration(item: TimelineItem): string | null {
  const { startDate, endDate, durationMinutes } = item;
  if (durationMinutes === undefined) {
    const extent = getDateExtent(startDate, endDate, durationMinutes);
    if (extent?.isVague) return null;
  }
  return formatTooltipDuration((durationMinutes ?? 0) / MINUTES_PER_HOUR);
}
