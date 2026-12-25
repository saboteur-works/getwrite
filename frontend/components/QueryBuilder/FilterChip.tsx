"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GripVertical, MoreHorizontal } from "lucide-react";
import type {
  MetadataFieldType,
  ResourceRef,
} from "../../src/lib/models/types";
import type { ResourceOption } from "../Sidebar/controls/ResourceRefInput";
import {
  DEFAULT_RELATIVE_DATE,
  getDefaultOperator,
  getOperatorOption,
  getOperators,
  isRelativeDateValue,
  valueForOperatorChange,
  wholeAmountFromInput,
} from "./operator-utils";
import FieldPicker, {
  type FieldPickerField,
  type FieldPickerSource,
} from "./FieldPicker";
import {
  DateConditionBox,
  DateConditionRange,
  SingleRefInput,
} from "./ValuePicker";
import { getIntrinsicField } from "../../src/lib/models/query-intrinsics";
import EditContextMenu from "../common/UI/ContextMenu/EditContextMenu";
import "./filter-chip.css";

// ─── Value types ──────────────────────────────────────────────────────────────

export interface RelativeDateValue {
  amount: number;
  unit: "days" | "weeks" | "months";
}

export interface RangeValue {
  from: string | number;
  to: string | number;
}

export type FilterChipValue =
  | string
  | number
  | string[]
  | RelativeDateValue
  | RangeValue
  | ResourceRef
  | null;

// ─── Field type ───────────────────────────────────────────────────────────────

export interface FilterChipField {
  key: string;
  label: string;
  type: MetadataFieldType;
  /** Allowed values for select / multiselect types. */
  options?: string[];
  /** For resource-ref / multi-resource-ref fields: the folder ID whose resources are candidates. */
  refFolder?: string;
  /** When true, resources in descendant folders of refFolder are also candidates. */
  includeSubfolders?: boolean;
  /** When true, the ref value resolves to folders rather than resources. */
  isFolderField?: boolean;
  /** When set (the Tags field), the project's tags are the value box's options, not its resources. */
  tagOptions?: ResourceOption[];
  /** Set on the Tags field when reading the project's tags failed (not "no tags"). */
  tagsReadFailed?: boolean;
  /** Picker section and badge; set by buildFieldPickerFields. Absent reads as "project". */
  source?: FieldPickerSource;
  /** Picker annotation for a folder-scoped project field, e.g. "Characters only". */
  folderScope?: string;
  /** When true, the picker shows the field muted with a "deprecated" badge. */
  deprecated?: boolean;
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface FilterChipProps {
  /** Currently selected field. Null when unset. */
  field: FilterChipField | null;
  /** Currently selected operator value (e.g. "is", "contains"). Null when unset. */
  operator: string | null;
  /** Current filter value. Null when the operator requires no value. */
  value: FilterChipValue;
  /** All available fields shown in the field picker dropdown. */
  availableFields?: FilterChipField[];
  /** Saved queries shown in the field picker's "Saved queries" section. */
  savedQueries?: Array<{ id: string; name: string }>;
  /** Validation error message. When set, chip renders in error state. */
  error?: string;
  /** ID of the saved query this chip references. When set, renders as a ref chip. */
  refId?: string;
  /** Display name for the saved query referenced by refId. */
  refName?: string;
  /**
   * When provided, resource-ref / multi-resource-ref fields render a typeahead
   * instead of a plain text input. Called with the field's refFolder to get candidates.
   */
  resolveResourceOptions?: (
    refFolder: string | undefined,
    includeSubfolders?: boolean,
  ) => ResourceOption[];
  /** When provided, folder-ref fields (isFolderField=true) render a folder typeahead. */
  resolveFolderOptions?: () => ResourceOption[];
  onFieldChange?: (field: FilterChipField | null) => void;
  onOperatorChange?: (operator: string | null) => void;
  onValueChange?: (value: FilterChipValue) => void;
  /** Called when the user picks a saved query from the field picker. */
  onRefChange?: (refId: string, refName: string) => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onMove?: (direction: "up" | "down") => void;
}

// ─── Type guards ──────────────────────────────────────────────────────────────

function isRangeValue(v: FilterChipValue): v is RangeValue {
  return (
    v !== null &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    "from" in v &&
    "to" in v
  );
}

/**
 * A date field whose values are typed in date boxes (flexible-dates SR-16).
 * The timestamps `createdAt` and `updatedAt` keep their date pickers.
 */
function isSchemaDateField(field: FilterChipField): boolean {
  return field.type === "date" && !getIntrinsicField(field.key);
}

// ─── Operator select ──────────────────────────────────────────────────────────

function OperatorSelect({
  fieldType,
  value,
  onChange,
}: {
  fieldType: MetadataFieldType;
  value: string;
  onChange: (v: string) => void;
}): JSX.Element {
  const groups = getOperators(fieldType);

  return (
    <select
      className="filter-chip__select"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Operator"
    >
      {groups.map((entry, i) => {
        if (entry === "divider") {
          return (
            <option key={`divider-${i}`} disabled value="">
              ─────────────
            </option>
          );
        }
        return (
          <option key={entry.value} value={entry.value}>
            {entry.label}
          </option>
        );
      })}
    </select>
  );
}

// ─── Value input ──────────────────────────────────────────────────────────────

function ValueInput({
  field,
  operatorValue,
  value,
  onChange,
  resolveResourceOptions,
  resolveFolderOptions,
}: {
  field: FilterChipField;
  operatorValue: string;
  value: FilterChipValue;
  onChange: (v: FilterChipValue) => void;
  resolveResourceOptions?: (
    refFolder: string | undefined,
    includeSubfolders?: boolean,
  ) => ResourceOption[];
  resolveFolderOptions?: () => ResourceOption[];
}): JSX.Element | null {
  const opOption = getOperatorOption(field.type, operatorValue);
  if (!opOption || opOption.noValue) return null;

  const { valueShape } = opOption;

  if (valueShape === "relativeDate") {
    const rel = isRelativeDateValue(value) ? value : DEFAULT_RELATIVE_DATE;
    return (
      <span className="filter-chip__value-relative">
        <EditContextMenu>
          <input
            spellCheck={false}
            type="number"
            className="filter-chip__value-input filter-chip__value-input--number"
            value={rel.amount}
            min={1}
            aria-label="Amount"
            onChange={(e) => {
              const amount = wholeAmountFromInput(e.target.value);
              if (amount === null) return;
              onChange({ amount, unit: rel.unit });
            }}
          />
        </EditContextMenu>
        <select
          className="filter-chip__value-unit"
          value={rel.unit}
          aria-label="Unit"
          onChange={(e) =>
            onChange({
              amount: rel.amount,
              unit: e.target.value as RelativeDateValue["unit"],
            })
          }
        >
          <option value="days">days</option>
          <option value="weeks">weeks</option>
          <option value="months">months</option>
        </select>
      </span>
    );
  }

  if (isSchemaDateField(field)) {
    return valueShape === "twoValues" ? (
      <DateConditionRange
        label={field.label}
        targetKey={field.key}
        value={value}
        onChange={onChange}
      />
    ) : (
      <DateConditionBox
        label={field.label}
        targetKey={field.key}
        value={value}
        onCommit={onChange}
      />
    );
  }

  if (valueShape === "twoValues") {
    const range = isRangeValue(value) ? value : { from: "", to: "" };
    if (field.type === "number") {
      return (
        <span className="filter-chip__value-range">
          <EditContextMenu>
            <input
              spellCheck={false}
              type="number"
              className="filter-chip__value-input filter-chip__value-input--number"
              value={range.from as number}
              aria-label="From"
              onChange={(e) =>
                onChange({ from: Number(e.target.value), to: range.to })
              }
            />
          </EditContextMenu>
          <span className="filter-chip__value-range-sep">–</span>
          <EditContextMenu>
            <input
              spellCheck={false}
              type="number"
              className="filter-chip__value-input filter-chip__value-input--number"
              value={range.to as number}
              aria-label="To"
              onChange={(e) =>
                onChange({ from: range.from, to: Number(e.target.value) })
              }
            />
          </EditContextMenu>
        </span>
      );
    }
    return (
      <span className="filter-chip__value-range">
        <EditContextMenu>
          <input
            spellCheck={false}
            type="date"
            className="filter-chip__value-input filter-chip__value-input--date"
            value={range.from as string}
            aria-label="From date"
            onChange={(e) => onChange({ from: e.target.value, to: range.to })}
          />
        </EditContextMenu>
        <span className="filter-chip__value-range-sep">–</span>
        <EditContextMenu>
          <input
            spellCheck={false}
            type="date"
            className="filter-chip__value-input filter-chip__value-input--date"
            value={range.to as string}
            aria-label="To date"
            onChange={(e) => onChange({ from: range.from, to: e.target.value })}
          />
        </EditContextMenu>
      </span>
    );
  }

  if (valueShape === "multiValues") {
    const opts = field.options ?? [];
    if (opts.length === 0) {
      return (
        <EditContextMenu>
          <input
            spellCheck={false}
            type="text"
            className="filter-chip__value-input"
            value={typeof value === "string" ? value : ""}
            placeholder="values..."
            aria-label="Values"
            onChange={(e) => onChange(e.target.value)}
          />
        </EditContextMenu>
      );
    }
    const selected = Array.isArray(value) ? value : [];
    return (
      <select
        className="filter-chip__select"
        multiple
        value={selected}
        aria-label="Values"
        onChange={(e) => {
          const picked = Array.from(e.target.selectedOptions).map(
            (o) => o.value,
          );
          onChange(picked);
        }}
      >
        {opts.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  // single value
  switch (field.type) {
    case "number":
      return (
        <EditContextMenu>
          <input
            spellCheck={false}
            type="number"
            className="filter-chip__value-input filter-chip__value-input--number"
            value={typeof value === "number" ? value : ""}
            aria-label="Value"
            onChange={(e) => onChange(Number(e.target.value))}
          />
        </EditContextMenu>
      );
    case "date":
      return (
        <EditContextMenu>
          <input
            spellCheck={false}
            type="date"
            className="filter-chip__value-input filter-chip__value-input--date"
            value={typeof value === "string" ? value : ""}
            aria-label="Date"
            onChange={(e) => onChange(e.target.value)}
          />
        </EditContextMenu>
      );
    case "select":
    case "multiselect": {
      const opts = field.options ?? [];
      const current = typeof value === "string" ? value : "";
      // Feature 99 Task 9 (RQ-6, F-13) verification: the live chip's `status`
      // value input is this `<select>`, not ValuePicker's SelectPickerInput
      // (FilterChip imports only SingleRefInput from ValuePicker). It lacked
      // SelectPickerInput's off-list "(unknown)" option, so a saved value no
      // longer in the project's list silently showed as "select...". The
      // same label is given here.
      const isOffList = current !== "" && !opts.includes(current);
      return (
        <select
          className="filter-chip__select"
          value={current}
          aria-label="Value"
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">select...</option>
          {isOffList && <option value={current}>{current} (unknown)</option>}
          {opts.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }
    case "resource-ref":
    case "multi-resource-ref": {
      if (field.tagOptions) {
        const hasSavedRef =
          value !== null &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          "name" in value;
        if (field.tagsReadFailed && !hasSavedRef) {
          return (
            <span className="filter-chip__value-input" role="alert">
              Could not load tags.
            </span>
          );
        }
        if (field.tagOptions.length === 0 && !hasSavedRef) {
          return (
            <EditContextMenu>
              <input
                spellCheck={false}
                type="text"
                className="filter-chip__value-input"
                value={typeof value === "string" ? value : ""}
                placeholder="tag..."
                aria-label="Tag"
                onChange={(e) => onChange(e.target.value)}
              />
            </EditContextMenu>
          );
        }
        return (
          <SingleRefInput
            value={value}
            resourceOptions={field.tagOptions}
            onChange={(v) => onChange(v as FilterChipValue)}
          />
        );
      }
      const resourceOptions = field.isFolderField
        ? (resolveFolderOptions?.() ?? [])
        : (resolveResourceOptions?.(field.refFolder, field.includeSubfolders) ??
          []);
      if (resourceOptions.length === 0) {
        return (
          <EditContextMenu>
            <input
              spellCheck={false}
              type="text"
              className="filter-chip__value-input"
              value={typeof value === "string" ? value : ""}
              placeholder="resource..."
              aria-label="Resource"
              onChange={(e) => onChange(e.target.value)}
            />
          </EditContextMenu>
        );
      }
      return (
        <SingleRefInput
          value={value}
          resourceOptions={resourceOptions}
          onChange={(v) => onChange(v as FilterChipValue)}
        />
      );
    }
    default:
      return (
        <EditContextMenu>
          <input
            spellCheck={false}
            type="text"
            className="filter-chip__value-input"
            value={typeof value === "string" ? value : ""}
            aria-label="Value"
            onChange={(e) => onChange(e.target.value)}
          />
        </EditContextMenu>
      );
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toPickerFields(fields: FilterChipField[]): FieldPickerField[] {
  return fields.map((f) => ({
    key: f.key,
    label: f.label,
    type: f.type,
    source: f.source ?? "project",
    folderScope: f.folderScope,
    deprecated: f.deprecated,
    options: f.options,
  }));
}

// ─── FilterChip ───────────────────────────────────────────────────────────────

export default function FilterChip({
  field: chipField,
  operator,
  value,
  availableFields,
  savedQueries,
  error,
  refId,
  refName,
  resolveResourceOptions,
  resolveFolderOptions,
  onFieldChange,
  onOperatorChange,
  onValueChange,
  onRefChange,
  onDuplicate,
  onDelete,
  onMove,
}: FilterChipProps): JSX.Element {
  // A chip stores the field it was built with; a restored chip is built before
  // the project's tags have loaded. Resolving the field against the current
  // field list at render time lets the Tags value box see tags that arrive
  // (or fail to load) after the chip exists.
  const field =
    (chipField
      ? availableFields?.find((f) => f.key === chipField.key)
      : undefined) ?? chipField;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuWrapperRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => setIsMenuOpen(false), []);

  useEffect(() => {
    if (!isMenuOpen) return;
    function handleOutsideClick(e: MouseEvent): void {
      if (
        menuWrapperRef.current &&
        !menuWrapperRef.current.contains(e.target as Node)
      ) {
        closeMenu();
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isMenuOpen, closeMenu]);

  function handleOperatorChange(next: string): void {
    if (!onOperatorChange || !field) return;
    const nextOption = getOperatorOption(field.type, next);
    onOperatorChange(next);
    if (!onValueChange) return;
    // A date box would show a leftover range as text; it starts empty instead.
    const isLeftoverRange =
      isSchemaDateField(field) &&
      isRangeValue(value) &&
      nextOption?.valueShape === "single";
    const nextValue = isLeftoverRange
      ? ""
      : valueForOperatorChange(field.type, next, value);
    if (
      nextOption?.noValue ||
      nextOption?.valueShape === "relativeDate" ||
      nextValue !== value
    ) {
      onValueChange(nextValue);
    }
  }

  // Wraps a menu action: executes it, then closes the menu.
  const menuAction = useCallback(
    (action: () => void) => () => {
      action();
      closeMenu();
    },
    [closeMenu],
  );

  const effectiveOperator =
    operator ?? (field ? getDefaultOperator(field.type) : null);

  const hasMenu = Boolean(onDuplicate ?? onDelete ?? onMove);
  const outerClass = [
    "filter-chip",
    "chip",
    "chip--sharp",
    "chip--md",
    error ? "filter-chip--error" : "",
    refId ? "filter-chip--ref" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={outerClass} role="group" aria-label="Filter condition">
      {/* Decorative. The grip is not the drag handle — `FilterGroup` marks the
          whole chip row `draggable` — so an accessible name here announced a
          control that does not exist. `aria-label` is also prohibited on a
          roleless span, which is what axe flagged (68 nodes, all this one
          element). */}
      <span className="filter-chip__drag" aria-hidden="true">
        <GripVertical size={12} aria-hidden="true" />
      </span>

      {/* Field slot */}
      <span className="filter-chip__slot filter-chip__slot--field">
        {availableFields ? (
          <FieldPicker
            fields={toPickerFields(availableFields)}
            value={refId ? null : (field?.key ?? null)}
            refDisplay={refId ? (refName ?? "") : undefined}
            savedQueries={savedQueries}
            onSelect={(pickerField) => {
              const found =
                availableFields.find((f) => f.key === pickerField.key) ?? null;
              onFieldChange?.(found);
              if (found && onOperatorChange) {
                onOperatorChange(getDefaultOperator(found.type));
              }
              if (onValueChange) onValueChange(null);
            }}
            onSelectRef={onRefChange}
          />
        ) : (
          <span className="filter-chip__select" style={{ cursor: "default" }}>
            {refId ? `@${refName ?? ""}` : (field?.label ?? "field…")}
          </span>
        )}
      </span>

      {/* Operator slot — omitted for ref chips */}
      {!refId && field && effectiveOperator && (
        <span className="filter-chip__slot filter-chip__slot--operator">
          <OperatorSelect
            fieldType={field.type}
            value={effectiveOperator}
            onChange={handleOperatorChange}
          />
        </span>
      )}

      {/* Value slot — omitted for ref chips */}
      {!refId && field && effectiveOperator && (
        <div className="filter-chip__slot filter-chip__slot--value">
          <ValueInput
            field={field}
            operatorValue={effectiveOperator}
            value={value}
            onChange={onValueChange ?? (() => undefined)}
            resolveResourceOptions={resolveResourceOptions}
            resolveFolderOptions={resolveFolderOptions}
          />
        </div>
      )}

      {/* Overflow menu */}
      {hasMenu && (
        <div className="filter-chip__overflow-wrapper" ref={menuWrapperRef}>
          <button
            type="button"
            className="filter-chip__overflow"
            aria-label="Chip actions"
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
            onClick={() => setIsMenuOpen((v) => !v)}
          >
            <MoreHorizontal size={12} aria-hidden="true" />
          </button>
          {isMenuOpen && (
            <div className="filter-chip__menu" role="menu">
              {onDuplicate && (
                <button
                  type="button"
                  role="menuitem"
                  className="filter-chip__menu-item"
                  onClick={menuAction(onDuplicate)}
                >
                  Duplicate
                </button>
              )}
              {onMove && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    className="filter-chip__menu-item"
                    onClick={menuAction(() => onMove("up"))}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="filter-chip__menu-item"
                    onClick={menuAction(() => onMove("down"))}
                  >
                    Move down
                  </button>
                </>
              )}
              {onDelete && (
                <>
                  {(onDuplicate ?? onMove) && (
                    <div className="filter-chip__menu-divider" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="filter-chip__menu-item filter-chip__menu-item--destructive"
                    onClick={menuAction(onDelete)}
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
