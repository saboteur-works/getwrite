"use client";

import React from "react";
import type {
  OrganizerArrangementResult,
  OrganizerAxis,
  OrganizerSource,
} from "../../../../src/lib/models/organizer-grid-types";
import useAppSelector from "../../../../src/store/hooks";
import {
  selectActiveProjectMetadataSchema,
  selectProject,
  selectTimelineEnabled,
} from "../../../../src/store/projectsSlice";
import { getDateOrderProblem } from "./organizerArrangementAvailability";
import {
  useOrganizerArrangements,
  type OrganizerArrangementOutcome,
  type OrganizerPicks,
  type UseOrganizerArrangementsResult,
} from "./useOrganizerArrangements";
import {
  columnsAxisFor,
  isThisFolderSource,
  readColumnsChoice,
  type OrganizerColumnsChoice,
} from "./organizerAxisFields";
import { useFollowFieldKeyRename } from "../../../../src/hooks/useFollowFieldKeyRename";
import { renameAxisField } from "../../../../src/lib/models/field-key-references";

/**
 * @module useOrganizerPicks
 * The Organizer's arrangement picks (source, Rows, Columns) and the saved
 * arrangements wired to them (Feature 109, FR-3, FR-14 to FR-16). Local state
 * here; applying a saved arrangement sets source, rows and columns only, and
 * the filters are never touched. A folder source follows the browsed folder
 * live unless pinned, which applying a saved folder source does.
 *
 * Columns is held as the writer's choice, `null` while nothing is chosen
 * (telling-and-date-order SR-14); `columnsAxis` is that choice on the current
 * source, in its stored form. A date order whose field is lost gives way to
 * the default, with source and Rows kept (SR-18).
 */

const DEFAULT_SOURCE: OrganizerSource = {
  kind: "folder",
  folderId: "",
  scope: "children",
};

/** Adapts the hook's outcome to the controls' result type; the controls show only `message`. */
export function asArrangementResult(
  outcome: OrganizerArrangementOutcome,
): OrganizerArrangementResult<{ id: string }> {
  return outcome.ok
    ? outcome
    : { ok: false, reason: "invalid-input", message: outcome.message };
}

export interface UseOrganizerPicksResult {
  /** The source with a followed folder resolved to the browsed one. */
  effectiveSource: OrganizerSource;
  rowsAxis: OrganizerAxis;
  columnsAxis: OrganizerAxis;
  setRowsAxis: (axis: OrganizerAxis) => void;
  setColumnsAxis: (axis: OrganizerAxis) => void;
  /** A source chosen in the toolbar: unpinned, so a folder source follows browsing. */
  chooseSource: (source: OrganizerSource) => void;
  arrangements: UseOrganizerArrangementsResult;
  /** Applies an arrangement (`null` = Default) and records a refusal as text. */
  selectArrangement: (id: string | null) => void;
  /** The refusal text of the latest apply, or `null`. */
  arrangementMessage: string | null;
}

/** The source-change check a chronological choice waits for. */
export interface UseOrganizerPicksHookResult extends UseOrganizerPicksResult {
  /** True after a source change until the chosen date order is checked. */
  isDateOrderUnchecked: boolean;
  /**
   * Called once the new source's cards are known, with the date fields offered
   * for them: a chosen date order not among them gives way to the default.
   */
  checkDateOrder: (offeredKeys: readonly string[]) => void;
}

/**
 * Drops a chosen date order whose field is deleted, retyped or turned off
 * with the Timeline fields. Nothing is judged while the project is not loaded.
 */
function useDropLostDateOrder(
  columnsChoice: OrganizerColumnsChoice | null,
  setColumnsChoice: React.Dispatch<
    React.SetStateAction<OrganizerColumnsChoice | null>
  >,
): void {
  const isProjectLoaded = useAppSelector((state) => {
    const id = state.projects.selectedProjectId;
    return Boolean(id && selectProject(state, id));
  });
  const schema = useAppSelector(selectActiveProjectMetadataSchema);
  const isTimelineEnabled = useAppSelector(selectTimelineEnabled);
  const isLost = React.useCallback(
    (choice: OrganizerColumnsChoice | null): boolean =>
      isProjectLoaded &&
      typeof choice === "object" &&
      choice?.kind === "chronological" &&
      getDateOrderProblem(
        choice.key,
        schema.groups.flatMap((group) => group.fields),
        isTimelineEnabled,
      ) !== null,
    [isProjectLoaded, schema, isTimelineEnabled],
  );
  React.useEffect(() => {
    // Judged again on the latest choice: applying a remembered arrangement
    // can replace it in the same commit.
    if (isLost(columnsChoice)) {
      setColumnsChoice((chosen) => (isLost(chosen) ? null : chosen));
    }
  }, [columnsChoice, isLost, setColumnsChoice]);
}

/**
 * @param browsedFolderId - The folder being browsed, `""` when none.
 */
export function useOrganizerPicks(
  browsedFolderId: string,
): UseOrganizerPicksHookResult {
  const [source, setSource] = React.useState<OrganizerSource>(DEFAULT_SOURCE);
  const [isSourcePinned, setIsSourcePinned] = React.useState(false);
  const [rowsAxis, setRowsAxis] = React.useState<OrganizerAxis>("none");
  const [columnsChoice, setColumnsChoice] =
    React.useState<OrganizerColumnsChoice | null>(null);
  const [isDateOrderUnchecked, setIsDateOrderUnchecked] = React.useState(false);
  const [arrangementMessage, setArrangementMessage] = React.useState<
    string | null
  >(null);

  const effectiveSource: OrganizerSource = React.useMemo(
    () =>
      source.kind === "folder" && !isSourcePinned
        ? { ...source, folderId: browsedFolderId }
        : source,
    [source, isSourcePinned, browsedFolderId],
  );
  const columnsAxis = React.useMemo(
    () => columnsAxisFor(columnsChoice, effectiveSource),
    [columnsChoice, effectiveSource],
  );
  const current: OrganizerPicks = React.useMemo(
    () => ({ source: effectiveSource, rows: rowsAxis, columns: columnsAxis }),
    [effectiveSource, rowsAxis, columnsAxis],
  );
  const defaultPicks: OrganizerPicks = React.useMemo(
    () => ({
      source: { ...DEFAULT_SOURCE, folderId: browsedFolderId },
      rows: "none",
      columns: "order",
    }),
    [browsedFolderId],
  );
  const onApply = React.useCallback(
    (picks: OrganizerPicks, isSaved: boolean) => {
      setSource(picks.source);
      setIsSourcePinned(
        picks.source.kind === "folder" && picks.source.folderId !== "",
      );
      setRowsAxis(picks.rows);
      setColumnsChoice(
        isSaved ? readColumnsChoice(picks.columns, picks.source) : null,
      );
      setIsDateOrderUnchecked(false);
    },
    [],
  );
  // A saved arrangement is applied, so its order counts as chosen.
  const onSaved = React.useCallback((picks: OrganizerPicks) => {
    setColumnsChoice(
      (chosen) => chosen ?? readColumnsChoice(picks.columns, picks.source),
    );
  }, []);
  const arrangements = useOrganizerArrangements({
    current,
    defaultPicks,
    onApply,
    onSaved,
  });
  // Before the drop below: the picks take a renamed key first, so a date
  // order by a renamed field is not read as lost.
  useFollowFieldKeyRename((rename) => {
    if (!rename.referencesFollowed) return;
    setRowsAxis((axis) => renameAxisField(axis, rename));
    setColumnsChoice((choice) => renameAxisField(choice, rename));
  });
  useDropLostDateOrder(columnsChoice, setColumnsChoice);
  const selectArrangement = (id: string | null): void => {
    const outcome = arrangements.apply(id);
    setArrangementMessage(outcome.ok ? null : outcome.message);
  };
  const setColumnsAxis = (axis: OrganizerAxis): void => {
    setColumnsChoice(readColumnsChoice(axis, effectiveSource));
    setIsDateOrderUnchecked(false);
  };
  const chooseSource = (next: OrganizerSource): void => {
    setSource(next);
    setIsSourcePinned(false);
    // Only "This folder" offers "Folders first".
    if (columnsChoice === "folders-first" && !isThisFolderSource(next)) {
      setColumnsChoice(null);
    }
    // Which date fields a source offers is known only from its cards.
    setIsDateOrderUnchecked(
      typeof columnsChoice === "object" &&
        columnsChoice?.kind === "chronological",
    );
  };
  const checkDateOrder = React.useCallback(
    (offeredKeys: readonly string[]): void => {
      setIsDateOrderUnchecked(false);
      setColumnsChoice((chosen) =>
        typeof chosen === "object" &&
        chosen?.kind === "chronological" &&
        !offeredKeys.includes(chosen.key)
          ? null
          : chosen,
      );
    },
    [],
  );

  return {
    isDateOrderUnchecked,
    checkDateOrder,
    effectiveSource,
    rowsAxis,
    columnsAxis,
    setRowsAxis,
    setColumnsAxis,
    chooseSource,
    arrangements,
    selectArrangement,
    arrangementMessage,
  };
}
