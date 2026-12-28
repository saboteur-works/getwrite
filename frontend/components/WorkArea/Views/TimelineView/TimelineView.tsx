import React from "react";
import useAppSelector, { useAppDispatch } from "../../../../src/store/hooks";
import { setSelectedResourceId } from "../../../../src/store/resourcesSlice";
import {
  selectPovEnabled,
  selectNotesEnabled,
} from "../../../../src/store/projectsSlice";
import { Timeline } from "../../../Timeline";
import OrderComparison from "../../../Timeline/OrderComparison";
import type { TimelineItem, TimelineGroup } from "../../../Timeline";
import type { TimelineUndatedItem } from "../../../Timeline/types";
import { hasStoredDate } from "../../../Timeline/utils";
import { orderByTelling } from "../../../../src/lib/models/telling-order";
import { resolveSmartFolderSource } from "../OrganizerView/organizerSource";

export interface TimelineViewProps {
  className?: string;
  /**
   * POV chip color palette. Each entry is any valid CSS color value or
   * `var(--some-token)` reference. Defaults to the `--timeline-pov-*` CSS
   * custom properties defined by the host stylesheet, which automatically
   * respond to light/dark mode. Pass explicit hex values here when using
   * TimelineView outside the GetWrite app (e.g., as a standalone package
   * without the host CSS loaded).
   */
  colors?: string[];
  /**
   * Called with a resource's id just before activating its item selects it,
   * so the host can tell this selection from one made elsewhere.
   */
  onSelectItem?: (id: string) => void;
}

function resolvePovDisplay(pov: unknown): string | undefined {
  if (!pov) return undefined;
  if (typeof pov === "string") return pov;
  if (typeof pov === "object" && pov !== null && "name" in pov) {
    return (pov as { name: string }).name || undefined;
  }
  return undefined;
}

/** A stored Duration, held as a number or as numeric text. */
function readDurationMinutes(value: unknown): number | undefined {
  const isText = typeof value === "string" && value.trim() !== "";
  if (!isText && typeof value !== "number") return undefined;
  const minutes = Number(value);
  return Number.isFinite(minutes) ? minutes : undefined;
}

const DEFAULT_POV_PALETTE = [
  "var(--timeline-pov-0)",
  "var(--timeline-pov-1)",
  "var(--timeline-pov-2)",
  "var(--timeline-pov-3)",
  "var(--timeline-pov-4)",
  "var(--timeline-pov-5)",
  "var(--timeline-pov-6)",
  "var(--timeline-pov-7)",
];

export default function TimelineView({
  className = "",
  colors = DEFAULT_POV_PALETTE,
  onSelectItem,
}: TimelineViewProps) {
  const dispatch = useAppDispatch();

  const resources = useAppSelector((state) => state.resources.resources);
  const folders = useAppSelector((state) => state.resources.folders);

  // POV and Notes are independent opt-ins (spec FR4): when a feature is off the
  // Timeline must ignore its data entirely — no coloring, pills, or legend for
  // POV; no notes carried into item metadata. Values are preserved on disk.
  const isPovEnabled = useAppSelector(selectPovEnabled);
  const isNotesEnabled = useAppSelector(selectNotesEnabled);

  const povColorMap = React.useMemo(() => {
    if (!isPovEnabled) return {} as Record<string, string>;
    const povs = [
      ...new Set(
        resources
          .map((r) => resolvePovDisplay(r.userMetadata?.pov))
          .filter((p): p is string => !!p),
      ),
    ];
    return Object.fromEntries(
      povs.map((p, i) => [p, colors[i % colors.length]]),
    );
  }, [resources, colors, isPovEnabled]);

  // As written is the resource tree's order, folders left out.
  const asWritten = React.useMemo(
    () =>
      resolveSmartFolderSource(
        resources.map((r) => r.id),
        [...folders, ...resources],
      ).cards,
    [resources, folders],
  );

  // Selects and nothing else: the host is told first, so it keeps the Timeline.
  const selectItem = React.useCallback(
    (id: string) => {
      onSelectItem?.(id);
      dispatch(setSelectedResourceId(id));
    },
    [dispatch, onSelectItem],
  );

  const undated = React.useMemo(
    (): TimelineUndatedItem[] =>
      orderByTelling(asWritten, "storyDate").undated.map(
        ({ document, notUnderstood }) => ({
          id: document.id,
          label: document.name ?? document.id,
          notUnderstood,
          onClick: selectItem,
        }),
      ),
    [asWritten, selectItem],
  );

  const items = React.useMemo((): TimelineItem[] => {
    // As written decides between items in equal positions (SR-17).
    return asWritten
      .filter((r) => hasStoredDate(r.userMetadata?.storyDate))
      .map((r) => {
        const pov = isPovEnabled
          ? resolvePovDisplay(r.userMetadata?.pov)
          : undefined;
        const statusArr = r.userMetadata?.status as string[] | undefined;
        const status = r.userMetadata?.status as string | undefined;
        // Notes is the `userMetadata.notes` metadata field (what the sidebar
        // reads/writes and the Notes toggle gates) — not the legacy
        // resource-level `r.notes`.
        const rawNotes = r.userMetadata?.notes;
        const notesText =
          isNotesEnabled && typeof rawNotes === "string" ? rawNotes : undefined;
        const notes = notesText
          ? notesText.slice(0, 120) + (notesText.length > 120 ? "…" : "")
          : undefined;
        const folder = folders.find((f) => f.id === r.folderId)?.name;

        return {
          id: r.id,
          label: r.name ?? r.id,
          startDate: r.userMetadata?.storyDate,
          endDate: r.userMetadata?.storyEndDate,
          groupId: r.folderId ?? undefined,
          color: pov ? povColorMap[pov] : undefined,
          durationMinutes: readDurationMinutes(r.userMetadata?.storyDuration),
          status,
          onClick: selectItem,
          metadata: { pov, status: statusArr, folder, notes },
        };
      });
  }, [
    asWritten,
    povColorMap,
    folders,
    selectItem,
    isPovEnabled,
    isNotesEnabled,
  ]);

  const groups = React.useMemo((): TimelineGroup[] => {
    const groupIds = new Set(
      items.map((i) => i.groupId).filter(Boolean) as string[],
    );
    return folders
      .filter((f) => groupIds.has(f.id))
      .map((f) => ({ id: f.id, label: f.name ?? f.id }));
  }, [items, folders]);

  const povNames = React.useMemo(() => Object.keys(povColorMap), [povColorMap]);

  // The comparison takes the chart's place; it is part of this view (SR-4).
  const [isComparing, setIsComparing] = React.useState(false);

  return (
    <div className="timeline-view">
      <div className="timeline-view-bar">
        <button
          type="button"
          className="timeline-view-toggle"
          aria-pressed={isComparing}
          onClick={() => setIsComparing((current) => !current)}
        >
          Compare orders
        </button>
      </div>
      <div className="timeline-view-body">
        {isComparing ? (
          <OrderComparison
            className={className}
            documents={asWritten}
            folders={folders}
            onSelect={selectItem}
          />
        ) : (
          <Timeline
            className={className}
            items={items}
            groups={groups}
            undated={undated}
            povNames={povNames}
            config={{ initialZoom: 2 }}
          />
        )}
      </div>
    </div>
  );
}
