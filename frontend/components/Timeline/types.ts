import type { DateExtent } from "../../src/lib/models/flexible-date-span";

/** A single event or scene placed on the story timeline. */
export interface TimelineItem {
  /** Stable unique identifier (matches the resource id). */
  id: string;
  /** Display label shown on the item chip. */
  label: string;
  /**
   * The Event Date as stored, in any form. An item whose value is not
   * understood is not drawn, and is counted as left out.
   */
  startDate: unknown;
  /** The Event End Date as stored, if any. */
  endDate?: unknown;
  /** Optional group id linking this item to a TimelineGroup row. */
  groupId?: string;
  /** Fired when the user clicks the item chip. */
  onClick?: (id: string) => void;
  /** Human-readable tooltip shown on chip hover (date, time, duration). */
  tooltip?: string;
  /** Background color for the chip, derived from POV character or other grouping. */
  color?: string;
  /** Duration in minutes. 0 = point event (pin variant). Undefined = unknown. */
  durationMinutes?: number;
  /** Primary workflow status string: "Final" | "Outline" | "Draft" | undefined. */
  status?: string;
  /** Structured metadata for tooltip display. */
  metadata?: {
    pov?: string;
    status?: string[];
    folder?: string;
    notes?: string;
  };
}

/** A document listed in the "No date" group instead of on the axis. */
export interface TimelineUndatedItem {
  /** Stable unique identifier (matches the resource id). */
  id: string;
  /** Display label. */
  label: string;
  /**
   * The stored Event Date that is not understood, as text, or null when there
   * is no value.
   */
  notUnderstood: string | null;
  /** Fired when the item is activated. It opens no panel. */
  onClick?: (id: string) => void;
}

/** An item whose Event Date is understood, with what it covers on the axis. */
export interface PlacedTimelineItem extends TimelineItem {
  /** Start, end and vagueness, from `getDateExtent`. */
  extent: DateExtent;
}

/** A row-level group shown in the group label column. */
export interface TimelineGroup {
  /** Stable unique identifier. */
  id: string;
  /** Human-readable row label (e.g. folder name). */
  label: string;
}

/** Optional configuration for the timeline. */
interface TimelineConfig {
  /**
   * Initial zoom level (1 = 100%, maximum 10).
   * Defaults to 1. The user can still zoom in/out via the controls after mount.
   */
  initialZoom?: number;
}

/** Props for the pure <Timeline> component. */
export interface TimelineProps {
  /** In resource-tree order, which decides between items in equal positions. */
  items: TimelineItem[];
  groups?: TimelineGroup[];
  /**
   * The documents with no understood Event Date, in As written order. The "No
   * date" group is shown whenever this is given, also when empty; a caller
   * that does not know which documents are undated leaves it out.
   */
  undated?: TimelineUndatedItem[];
  config?: TimelineConfig;
  className?: string;
  /** Ordered list of POV character names for the filter pill group. */
  povNames?: string[];
}
