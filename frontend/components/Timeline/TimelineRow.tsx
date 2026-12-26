import React from "react";
import type { TimelineItem, TimelineGroup, PlacedTimelineItem } from "./types";
import type { TimeAxisBounds, TimeAxisTick } from "./time-axis";
import { dateToPercent, formatGapLabel, getDrawnEnd } from "./utils";
import TimelineChip from "./TimelineChip";

export type ChipVariant = "bar" | "pill" | "pin" | "vague";

export interface TimelineRowProps {
  group?: TimelineGroup;
  /** In the order `placeTimelineItems` gives, which is drawing and Tab order. */
  items: PlacedTimelineItem[];
  axisBounds: TimeAxisBounds;
  trackWidthPx: number;
  rowIndex: number;
  ticks: TimeAxisTick[];
  labelWidth: number;
  onChipHover: (item: TimelineItem | null, x: number, y: number) => void;
}

const CHIP_HEIGHT = 28;
const LANE_SLOT = 40; // 28px chip + 6px top + 6px bottom
const ROW_PADDING = 16; // 2 × 8px
const LANE_TOP = ROW_PADDING / 2; // vertical offset for lane 0
/** `--timeline-item-vague-min-width` in pixels. */
const VAGUE_MIN_WIDTH_PX = 24;

interface ChipLayout {
  item: PlacedTimelineItem;
  leftPct: number;
  widthPct: number;
  variant: ChipVariant;
  lane: number;
  topOffset: number;
}

/** The last occupant of a lane. */
interface Lane {
  start: number;
  end: number;
}

function computeLayouts(
  items: PlacedTimelineItem[],
  axisBounds: TimeAxisBounds,
  trackWidthPx: number,
  labelWidth: number,
): ChipLayout[] {
  const span = axisBounds.end - axisBounds.start;
  // The label column takes its width out of the track, at its narrowest.
  const vagueMinSpan =
    (VAGUE_MIN_WIDTH_PX / (trackWidthPx - labelWidth)) * span;

  // Lane assignment is based on each chip's real start/end positions, not
  // its rendered pixel position. A pixel-space test would make the lane
  // count depend on zoom level and on minimum-width rendering (pins/pills),
  // pushing chronologically back-to-back (non-overlapping) scenes into
  // separate lanes just because they render close together. A lane is
  // reused once its last occupant's end is at or before the new chip's
  // start — true touching is not overlap. Chips that start together never
  // share a lane, so that points in equal positions do not hide each other
  // and read top to bottom in the order given. The one pixel-space exception
  // is a dashed bar, which holds its lane for its minimum width so that it
  // does not hide the chip after it.
  const lanes: Lane[] = [];

  return items.map((item) => {
    const { start } = item.extent;
    const end = getDrawnEnd(item.extent);
    const rawWidthPct = ((end - start) / span) * 100;
    const physicalPx = (rawWidthPct / 100) * trackWidthPx;

    // A vague date is never a pin or a pill, whatever its length (SR-18).
    const { isVague } = item.extent;
    const variant: ChipVariant = isVague
      ? "vague"
      : end === start
        ? "pin"
        : physicalPx < 48
          ? "pill"
          : "bar";

    let lane = lanes.findIndex(
      (last) => last.end <= start && last.start !== start,
    );
    if (lane === -1) lane = lanes.length;
    const laneEnd = isVague ? Math.max(end, start + vagueMinSpan) : end;
    lanes[lane] = { start, end: laneEnd };

    return {
      item,
      leftPct: dateToPercent(start, axisBounds.start, axisBounds.end),
      widthPct: Math.max(0.01, rawWidthPct),
      variant,
      lane,
      topOffset: lane * LANE_SLOT,
    };
  });
}

/**
 * Render gap labels in lane 0 for gaps wider than 5% of the axis span. A gap
 * is labelled only between two exact days or times (SR-19).
 */
function renderGapLabels(
  items: PlacedTimelineItem[],
  axisBounds: TimeAxisBounds,
): React.ReactNode[] {
  const threshold = (axisBounds.end - axisBounds.start) * 0.05;

  return items.slice(1).flatMap((item, i) => {
    const previous = items[i];
    if (previous.extent.isVague || item.extent.isVague) return [];
    const previousEnd = getDrawnEnd(previous.extent);
    const gap = item.extent.start - previousEnd;
    if (gap <= threshold) return [];
    const leftPct = dateToPercent(
      previousEnd + gap / 2,
      axisBounds.start,
      axisBounds.end,
    );
    return [
      <div
        key={`gap-${item.id}`}
        style={{
          position: "absolute",
          left: `${leftPct}%`,
          transform: "translateX(-50%)",
          top: LANE_TOP,
          height: CHIP_HEIGHT,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          zIndex: 1,
        }}
      >
        <span
          data-testid="timeline-gap-label"
          style={{
            fontFamily: "var(--timeline-font-family)",
            fontSize: "8px",
            letterSpacing: "0.08em",
            color: "var(--color-gw-secondary)",
            whiteSpace: "nowrap",
            userSelect: "none",
          }}
        >
          {formatGapLabel(gap)}
        </span>
      </div>,
    ];
  });
}

export default function TimelineRow({
  group,
  items,
  axisBounds,
  trackWidthPx,
  rowIndex,
  ticks,
  labelWidth,
  onChipHover,
}: TimelineRowProps): JSX.Element {
  const layouts = React.useMemo(
    () => computeLayouts(items, axisBounds, trackWidthPx, labelWidth),
    [items, axisBounds, trackWidthPx, labelWidth],
  );

  const numLanes =
    layouts.length > 0 ? Math.max(...layouts.map((c) => c.lane)) + 1 : 1;
  const rowHeight = Math.max(56, numLanes * LANE_SLOT + ROW_PADDING);

  const isEven = rowIndex % 2 === 0;

  return (
    <div
      style={{
        display: "flex",
        height: `${rowHeight}px`,
        alignItems: "flex-start",
        borderBottom: "0.5px solid var(--timeline-row-separator)",
      }}
    >
      {/* Row label — sticky left */}
      <div
        style={{
          width: labelWidth,
          minWidth: labelWidth,
          position: "sticky",
          left: 0,
          zIndex: 5,
          background: "var(--color-gw-chrome2, var(--timeline-bg))",
          borderRight: "0.5px solid var(--timeline-axis-color)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "6px 10px",
          height: "100%",
          boxSizing: "border-box",
          flexShrink: 0,
          overflow: "hidden",
        }}
      >
        {group && (
          <>
            <span
              style={{
                fontFamily: "var(--timeline-font-family)",
                fontSize: "9px",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--timeline-axis-label-color)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                userSelect: "none",
              }}
            >
              {group.label}
            </span>
            <span
              style={{
                fontFamily: "var(--timeline-font-family)",
                fontSize: "8px",
                letterSpacing: "0.08em",
                color: "var(--color-gw-secondary)",
                marginTop: 3,
                userSelect: "none",
              }}
            >
              {items.length} {items.length === 1 ? "scene" : "scenes"}
            </span>
          </>
        )}
      </div>

      {/* Track */}
      <div
        role="list"
        aria-label={group ? `${group.label} items` : "timeline items"}
        style={{
          flex: 1,
          position: "relative",
          height: `${rowHeight}px`,
          backgroundColor: isEven
            ? "var(--timeline-track-bg)"
            : `color-mix(in srgb, var(--timeline-track-bg) 100%, transparent)`,
          boxSizing: "border-box",
        }}
      >
        {/* Even-row tint overlay */}
        {isEven && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "var(--timeline-row-tint)",
              pointerEvents: "none",
              zIndex: 0,
            }}
          />
        )}

        {/* Gridlines */}
        {ticks.map(({ position }) => {
          const leftPct = dateToPercent(
            position,
            axisBounds.start,
            axisBounds.end,
          );
          return (
            <div
              key={position}
              style={{
                position: "absolute",
                left: `${leftPct}%`,
                top: 0,
                bottom: 0,
                width: "0.5px",
                background: "var(--timeline-row-separator)",
                zIndex: 0,
                pointerEvents: "none",
              }}
            />
          );
        })}

        {/* Chips */}
        {layouts.map(({ item, leftPct, widthPct, variant, topOffset }) => (
          <TimelineChip
            key={item.id}
            item={item}
            leftPercent={leftPct}
            widthPercent={widthPct}
            variant={variant}
            topOffset={topOffset + LANE_TOP}
            rowHeight={rowHeight}
            onMouseEnter={(e) => {
              const rect = (
                e.currentTarget.closest(".timeline-root") as HTMLElement
              )?.getBoundingClientRect();
              if (!rect) return;
              onChipHover(item, e.clientX - rect.left, e.clientY - rect.top);
            }}
            onMouseLeave={() => onChipHover(null, 0, 0)}
          />
        ))}

        {/* Gap labels — lane 0 only */}
        {renderGapLabels(items, axisBounds)}
      </div>
    </div>
  );
}
