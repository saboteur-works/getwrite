"use client";

import React, { useCallback, useState } from "react";
import FilterGroup, {
  type GroupChip,
  type GroupCombinator,
} from "./FilterGroup";
import type { FilterChipField } from "./FilterChip";
import type { ResourceOption } from "../Sidebar/controls/ResourceRefInput";
import type { QueryAST } from "../../src/lib/models/query-ast";
import type { FieldKeyRename } from "../../src/lib/models/field-key-references";
import AdvancedModeToggle from "./AdvancedModeToggle";
import { groupsToAst } from "./ast-chip-bridge";
import {
  dateFieldsOf,
  describeDateConditionProblems,
  findDateConditionProblems,
  withEmptyDateRanges,
} from "../../src/lib/date-condition-validity";
import "./query-builder.css";

// ─── Types ────────────────────────────────────────────────────────────────────

export type GlobalCombinator = "and" | "or";

export interface QueryGroup {
  id: string;
  /** Combinator joining chips within this group. */
  combinator: GroupCombinator;
  /** Ordered chip conditions. */
  chips: GroupChip[];
  /** Optional per-group match subtotal. */
  matchCount?: number;
}

export interface QueryBuilderProps {
  /** Ordered list of filter groups. */
  groups: QueryGroup[];
  /**
   * Single combinator shared across ALL between-group joins.
   * No mixed `g1 AND g2 OR g3` — all joins use the same operator.
   */
  globalCombinator: GlobalCombinator;
  /** Fields available in every chip's field picker. */
  availableFields?: FilterChipField[];
  /** Saved queries shown in the field picker's "Saved queries" section. */
  savedQueries?: Array<{ id: string; name: string }>;
  /** When provided, resource-ref / multi-resource-ref chips render a typeahead. */
  resolveResourceOptions?: (
    refFolder: string | undefined,
    includeSubfolders?: boolean,
  ) => ResourceOption[];
  /** When provided, folder-ref fields render a folder typeahead. */
  resolveFolderOptions?: () => ResourceOption[];
  /** Overall match count displayed in the footer. Omit to hide. */
  matchCount?: number;
  /**
   * When true, the query uses nesting beyond two levels. Shows a banner
   * and disables group/chip mutation.
   */
  isAdvanced?: boolean;
  /**
   * Raw AST for advanced queries that cannot be represented as chips.
   * Used to pre-populate the JSON editor when the user opens advanced mode.
   * If omitted when isAdvanced=true, the editor derives the AST from the
   * current chip groups.
   */
  rawAst?: QueryAST;
  /** A field key rename, applied to JSON typed in the advanced editor. */
  fieldKeyRename?: FieldKeyRename;
  onGlobalCombinatorChange?: (combinator: GlobalCombinator) => void;
  onGroupCombinatorChange?: (
    groupId: string,
    combinator: GroupCombinator,
  ) => void;
  onGroupAdd?: () => void;
  /** When provided and groups.length > 1, a delete affordance appears per group. */
  onGroupDelete?: (groupId: string) => void;
  onChipUpdate?: (
    groupId: string,
    chipId: string,
    updates: Partial<Omit<GroupChip, "id">>,
  ) => void;
  onChipAdd?: (groupId: string) => void;
  onChipDelete?: (groupId: string, chipId: string) => void;
  onChipDuplicate?: (groupId: string, chipId: string) => void;
  onChipReorder?: (groupId: string, fromIndex: number, toIndex: number) => void;
  /**
   * Called when the user edits the AST in the JSON editor and the result
   * is two-level compatible — the groups and combinator to restore.
   */
  onRestoreFromAdvanced?: (
    groups: QueryGroup[],
    globalCombinator: GlobalCombinator,
  ) => void;
  /**
   * When provided, a "Save query" button appears in the footer. It is not
   * called while a date condition is empty or not understood; the builder
   * says why instead.
   */
  onSaveRequest?: () => void;
}

// ─── QueryBuilder ─────────────────────────────────────────────────────────────

/** Enough of a query to tell it from another one loaded into the builder. */
interface QueryIdentity {
  groupIds: string[];
  rawAst: QueryAST | undefined;
}

/**
 * Editing keeps at least one group id; loading a query makes all of them new,
 * or, in advanced mode, brings another AST.
 */
function isSameQuery(
  query: QueryIdentity,
  groups: QueryGroup[],
  rawAst: QueryAST | undefined,
): boolean {
  if (query.rawAst !== rawAst) return false;
  return (
    query.groupIds.length === 0 ||
    groups.some((g) => query.groupIds.includes(g.id))
  );
}

export default function QueryBuilder({
  groups,
  globalCombinator,
  availableFields,
  savedQueries,
  resolveResourceOptions,
  resolveFolderOptions,
  matchCount,
  isAdvanced = false,
  rawAst,
  fieldKeyRename,
  onGlobalCombinatorChange,
  onGroupCombinatorChange,
  onGroupAdd,
  onGroupDelete,
  onChipUpdate,
  onChipAdd,
  onChipDelete,
  onChipDuplicate,
  onChipReorder,
  onRestoreFromAdvanced,
  onSaveRequest,
}: QueryBuilderProps): JSX.Element {
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  // The query a save was refused for, until it is put right or replaced.
  const [refused, setRefused] = useState<QueryIdentity | null>(null);

  const savedAst =
    isAdvanced && rawAst
      ? rawAst
      : groupsToAst(withEmptyDateRanges(groups), globalCombinator);
  const dateRefusal = savedAst
    ? describeDateConditionProblems(
        findDateConditionProblems(
          savedAst,
          dateFieldsOf(availableFields ?? []),
        ),
      )
    : null;

  // Adjusted during render, so a stale refusal is never drawn.
  if (refused && (!dateRefusal || !isSameQuery(refused, groups, rawAst))) {
    setRefused(null);
  }

  const handleSaveClick = (): void => {
    if (dateRefusal === null) onSaveRequest?.();
    else setRefused({ groupIds: groups.map((g) => g.id), rawAst });
  };

  const shouldShowGroupDelete =
    Boolean(onGroupDelete) && groups.length > 1 && !isAdvanced;
  const nextGlobal: GlobalCombinator =
    globalCombinator === "and" ? "or" : "and";

  const handleRestoreFromAdvanced = useCallback(
    (restoredGroups: QueryGroup[], restoredCombinator: GlobalCombinator) => {
      setIsEditorOpen(false);
      onRestoreFromAdvanced?.(restoredGroups, restoredCombinator);
    },
    [onRestoreFromAdvanced],
  );

  const editorJson = React.useMemo((): string => {
    if (rawAst) return JSON.stringify(rawAst, null, 2);
    const ast = groupsToAst(groups, globalCombinator);
    return ast ? JSON.stringify(ast, null, 2) : "{}";
  }, [rawAst, groups, globalCombinator]);

  return (
    <div className="query-builder">
      {/* ── Advanced mode banner ── */}
      {isAdvanced && !isEditorOpen && (
        <div className="query-builder__advanced" role="status">
          <span className="query-builder__advanced-label">
            Query uses advanced nesting — chip editing is disabled
          </span>
          <button
            type="button"
            className="query-builder__advanced-edit"
            onClick={() => setIsEditorOpen(true)}
          >
            Edit in advanced mode
          </button>
        </div>
      )}

      {/* ── Advanced JSON editor ── */}
      {isEditorOpen && (
        <AdvancedModeToggle
          initialJson={editorJson}
          availableFields={availableFields}
          fieldKeyRename={fieldKeyRename}
          onRestore={handleRestoreFromAdvanced}
          onCancel={() => setIsEditorOpen(false)}
        />
      )}

      {/* ── Group list ── */}
      <div className="query-builder__groups">
        {groups.length === 0 ? (
          <div className="query-builder__empty">
            No conditions — click &quot;+ Add group&quot; to start
          </div>
        ) : (
          groups.map((group, index) => (
            <React.Fragment key={group.id}>
              {/* Between-group combinator pill */}
              {index > 0 && (
                <div className="query-builder__pill-row">
                  <button
                    type="button"
                    className="query-builder__pill"
                    disabled={isAdvanced}
                    aria-label={`Groups joined by ${globalCombinator.toUpperCase()}. Click to switch to ${nextGlobal.toUpperCase()}.`}
                    onClick={() => onGlobalCombinatorChange?.(nextGlobal)}
                  >
                    {globalCombinator.toUpperCase()}
                  </button>
                </div>
              )}

              {/* Group row */}
              <div className="query-builder__group-row">
                <FilterGroup
                  combinator={group.combinator}
                  chips={group.chips}
                  availableFields={availableFields}
                  savedQueries={savedQueries}
                  resolveResourceOptions={resolveResourceOptions}
                  resolveFolderOptions={resolveFolderOptions}
                  matchCount={group.matchCount}
                  onCombinatorChange={
                    isAdvanced
                      ? undefined
                      : (combinator) =>
                          onGroupCombinatorChange?.(group.id, combinator)
                  }
                  onChipUpdate={
                    isAdvanced
                      ? undefined
                      : (chipId, updates) =>
                          onChipUpdate?.(group.id, chipId, updates)
                  }
                  onChipAdd={
                    isAdvanced ? undefined : () => onChipAdd?.(group.id)
                  }
                  onChipDelete={
                    isAdvanced
                      ? undefined
                      : (chipId) => onChipDelete?.(group.id, chipId)
                  }
                  onChipDuplicate={
                    isAdvanced
                      ? undefined
                      : (chipId) => onChipDuplicate?.(group.id, chipId)
                  }
                  onChipReorder={
                    isAdvanced
                      ? undefined
                      : (fromIndex, toIndex) =>
                          onChipReorder?.(group.id, fromIndex, toIndex)
                  }
                />
                {shouldShowGroupDelete && (
                  <button
                    type="button"
                    className="query-builder__group-delete"
                    aria-label="Delete group"
                    onClick={() => onGroupDelete?.(group.id)}
                  >
                    ×
                  </button>
                )}
              </div>
            </React.Fragment>
          ))
        )}
      </div>

      {refused && dateRefusal && (
        <p className="font-mono text-[10px] text-gw-secondary" role="alert">
          {dateRefusal}
        </p>
      )}

      {/* ── Footer: add group + overall match count + save ── */}
      <div className="query-builder__footer">
        <button
          type="button"
          className="query-builder__add-group"
          disabled={isAdvanced}
          onClick={onGroupAdd}
        >
          + Add group
        </button>
        <div className="query-builder__footer-right">
          {matchCount !== undefined && (
            <span className="query-builder__match-count">
              [ {matchCount} {matchCount === 1 ? "match" : "matches"} ]
            </span>
          )}
          {onSaveRequest && (
            <button
              type="button"
              className="query-builder__save"
              onClick={handleSaveClick}
            >
              Save query
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
