"use client";

import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type {
  MetadataFieldType,
  ResourceRef,
} from "../../src/lib/models/types";
import type { ResourceOption } from "../Sidebar/controls/ResourceRefInput";
import { getIntrinsicField } from "../../src/lib/models/query-intrinsics";
import DateBox from "../common/DateBox";
import { getOperatorOption } from "./operator-utils";
import RefHoverPreview from "./RefHoverPreview";
import EditContextMenu from "../common/UI/ContextMenu/EditContextMenu";
import { useEscapeClosesPopup } from "./FieldPicker";
import "./value-picker.css";

// ─── Value types ──────────────────────────────────────────────────────────────

export type ValuePickerRange = { from: string | number; to: string | number };
export type ValuePickerRelativeDate = {
  amount: number;
  unit: "days" | "weeks" | "months";
};

export type ValuePickerValue =
  | string
  | number
  | string[]
  | ResourceRef
  | ResourceRef[]
  | ValuePickerRange
  | ValuePickerRelativeDate
  | null;

export type { ResourceRef, ResourceOption };

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ValuePickerProps {
  /** Field type — determines available inputs. */
  fieldType: MetadataFieldType;
  /**
   * The field's key. A date field takes a date box unless the key names a
   * timestamp (`createdAt`, `updatedAt`), which keeps its date picker.
   */
  fieldKey?: string;
  /** The field's label, which names its date box or boxes. */
  fieldLabel?: string;
  /** Selected operator value (e.g. "is", "contains", "is-between"). */
  operator: string;
  value: ValuePickerValue;
  onChange: (value: ValuePickerValue) => void;
  /** Allowed values for select / multiselect fields. */
  options?: string[];
  /** Typeahead candidates for resource-ref / multi-resource-ref fields. */
  resourceOptions?: ResourceOption[];
  /** Maximum simultaneous selections for multi-resource-ref. */
  maxSelections?: number;
  /** When set, an error indicator is rendered next to the input. */
  error?: string;
}

// ─── Type guards ──────────────────────────────────────────────────────────────

function isRange(v: ValuePickerValue): v is ValuePickerRange {
  return (
    v !== null && typeof v === "object" && !Array.isArray(v) && "from" in v
  );
}

function isRelativeDate(v: ValuePickerValue): v is ValuePickerRelativeDate {
  return (
    v !== null && typeof v === "object" && !Array.isArray(v) && "amount" in v
  );
}

function isResourceRef(v: ValuePickerValue): v is ResourceRef {
  return (
    v !== null &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    "id" in v &&
    "name" in v
  );
}

function isResourceRefArray(v: ValuePickerValue): v is ResourceRef[] {
  return (
    Array.isArray(v) &&
    (v.length === 0 ||
      (typeof v[0] === "object" && v[0] !== null && "name" in v[0]))
  );
}

// ─── Date boxes ───────────────────────────────────────────────────────────────

/**
 * The date box of one query value (flexible-dates SR-16). It commits on Enter
 * or when focus leaves, and a box holding only spaces commits as empty.
 */
export function DateConditionBox({
  label,
  targetKey,
  value,
  onCommit,
}: {
  label: string;
  /** Tells apart the values one mounted box can be asked to write. */
  targetKey: string;
  /** The queried value as it is; one that is not a string is shown as text. */
  value: unknown;
  onCommit: (value: string) => void;
}): JSX.Element {
  return (
    <DateBox
      label={label}
      value={value}
      targetKey={targetKey}
      onCommit={(text) => onCommit(text.trim() === "" ? "" : text)}
      place="query"
      isLabelHidden
      className="w-52 max-w-full whitespace-normal normal-case"
    />
  );
}

/** Both ends of an "is between" date condition. */
export function DateConditionRange({
  label,
  targetKey,
  value,
  onChange,
}: {
  label: string;
  targetKey: string;
  value: unknown;
  onChange: (value: ValuePickerRange) => void;
}): JSX.Element {
  const range: ValuePickerRange =
    value !== null &&
    typeof value === "object" &&
    "from" in value &&
    "to" in value
      ? (value as ValuePickerRange)
      : { from: "", to: "" };

  return (
    <div className="picker-date-range inline-flex min-w-0 max-w-full flex-wrap items-start gap-1">
      <DateConditionBox
        label={`${label} from`}
        targetKey={`${targetKey}:from`}
        value={range.from}
        onCommit={(from) => onChange({ from, to: range.to })}
      />
      <span className="picker-range__sep">–</span>
      <DateConditionBox
        label={`${label} to`}
        targetKey={`${targetKey}:to`}
        value={range.to}
        onCommit={(to) => onChange({ from: range.from, to })}
      />
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function TextInput({
  value,
  onChange,
}: {
  value: ValuePickerValue;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  return (
    <EditContextMenu>
      <input
        spellCheck={false}
        type="text"
        className="picker-input picker-input--text"
        value={typeof value === "string" ? value : ""}
        aria-label="Value"
        onChange={(e) => onChange(e.target.value)}
      />
    </EditContextMenu>
  );
}

function NumberInput({
  value,
  onChange,
}: {
  value: ValuePickerValue;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  return (
    <EditContextMenu>
      <input
        spellCheck={false}
        type="number"
        className="picker-input picker-input--number"
        value={typeof value === "number" ? value : ""}
        aria-label="Value"
        onChange={(e) => {
          const n = parseFloat(e.target.value);
          onChange(isNaN(n) ? 0 : n);
        }}
      />
    </EditContextMenu>
  );
}

/** Shared range wrapper used by NumberBetweenInput and DateBetweenInput. */
function BetweenInput({
  type,
  value,
  onChange,
}: {
  type: "number" | "date";
  value: ValuePickerValue;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  const isNumber = type === "number";
  const range = isRange(value)
    ? value
    : { from: isNumber ? 0 : "", to: isNumber ? 0 : "" };

  return (
    <span className="picker-range">
      <EditContextMenu>
        <input
          spellCheck={false}
          type={type}
          className={`picker-input picker-input--${type}`}
          value={
            isNumber
              ? typeof range.from === "number"
                ? range.from
                : ""
              : typeof range.from === "string"
                ? range.from
                : ""
          }
          aria-label={isNumber ? "From" : "From date"}
          onChange={(e) => {
            const from = isNumber
              ? (() => {
                  const n = parseFloat(e.target.value);
                  return isNaN(n) ? 0 : n;
                })()
              : e.target.value;
            onChange({ from, to: range.to });
          }}
        />
      </EditContextMenu>
      <span className="picker-range__sep">–</span>
      <EditContextMenu>
        <input
          spellCheck={false}
          type={type}
          className={`picker-input picker-input--${type}`}
          value={
            isNumber
              ? typeof range.to === "number"
                ? range.to
                : ""
              : typeof range.to === "string"
                ? range.to
                : ""
          }
          aria-label={isNumber ? "To" : "To date"}
          onChange={(e) => {
            const to = isNumber
              ? (() => {
                  const n = parseFloat(e.target.value);
                  return isNaN(n) ? 0 : n;
                })()
              : e.target.value;
            onChange({ from: range.from, to });
          }}
        />
      </EditContextMenu>
    </span>
  );
}

function NumberBetweenInput({
  value,
  onChange,
}: {
  value: ValuePickerValue;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  return <BetweenInput type="number" value={value} onChange={onChange} />;
}

function DateBetweenInput({
  value,
  onChange,
}: {
  value: ValuePickerValue;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  return <BetweenInput type="date" value={value} onChange={onChange} />;
}

function DateInput({
  value,
  onChange,
}: {
  value: ValuePickerValue;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  return (
    <EditContextMenu>
      <input
        spellCheck={false}
        type="date"
        className="picker-input picker-input--date"
        value={typeof value === "string" ? value : ""}
        aria-label="Date"
        onChange={(e) => onChange(e.target.value)}
      />
    </EditContextMenu>
  );
}

function InTheLastInput({
  value,
  onChange,
}: {
  value: ValuePickerValue;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  const rel = isRelativeDate(value)
    ? value
    : { amount: 7, unit: "days" as const };
  return (
    <span className="picker-relative">
      <EditContextMenu>
        <input
          spellCheck={false}
          type="number"
          className="picker-input picker-input--number"
          value={rel.amount}
          min={1}
          aria-label="Amount"
          onChange={(e) => {
            const n = Math.max(1, parseInt(e.target.value, 10) || 1);
            onChange({ amount: n, unit: rel.unit });
          }}
        />
      </EditContextMenu>
      <select
        className="picker-relative__unit"
        value={rel.unit}
        aria-label="Time unit"
        onChange={(e) =>
          onChange({
            amount: rel.amount,
            unit: e.target.value as ValuePickerRelativeDate["unit"],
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

function SelectPickerInput({
  value,
  options,
  onChange,
}: {
  value: ValuePickerValue;
  options: string[];
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  const currentVal = typeof value === "string" ? value : "";
  const isInDomain = !currentVal || options.includes(currentVal);
  return (
    <select
      className="picker-select"
      value={currentVal}
      aria-label="Value"
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">select…</option>
      {!isInDomain && currentVal && (
        <option value={currentVal}>{currentVal} (unknown)</option>
      )}
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  );
}

function MultiOptionInput({
  value,
  options,
  onChange,
}: {
  value: ValuePickerValue;
  options: string[];
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  useEscapeClosesPopup(isOpen, () => setIsOpen(false));

  const selected: string[] =
    Array.isArray(value) && (value.length === 0 || typeof value[0] === "string")
      ? (value as string[])
      : [];

  useEffect(() => {
    if (!isOpen) return;
    function handleOutside(e: MouseEvent): void {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isOpen]);

  function toggle(opt: string): void {
    const next = selected.includes(opt)
      ? selected.filter((s) => s !== opt)
      : [...selected, opt];
    onChange(next);
  }

  const unselected = options.filter((o) => !selected.includes(o));

  return (
    <div className="picker-multi-wrapper" ref={wrapperRef}>
      {selected.map((val) => {
        const isInDomain = options.includes(val);
        return (
          <span
            key={val}
            className={
              isInDomain
                ? "picker-multi__chip"
                : "picker-multi__chip picker-multi__chip--unknown"
            }
          >
            {isInDomain ? val : <em>{val}</em>}
            <button
              type="button"
              className="picker-multi__chip-dismiss"
              aria-label={`Remove ${val}`}
              onClick={() => toggle(val)}
            >
              <X size={8} aria-hidden="true" />
            </button>
          </span>
        );
      })}
      {unselected.length > 0 && (
        <button
          type="button"
          className="picker-multi-trigger"
          aria-label="Add value"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((v) => !v)}
        >
          + add
        </button>
      )}
      {isOpen && (
        <div className="picker-multi-dropdown" role="listbox">
          {unselected.map((opt) => (
            <button
              key={opt}
              type="button"
              role="option"
              aria-selected={false}
              className="picker-multi-option"
              onClick={() => {
                toggle(opt);
                if (unselected.length <= 1) setIsOpen(false);
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Shared typeahead dropdown used by SingleRefInput and MultiRefInput. */
function SuggestionList({
  suggestions,
  onSelect,
}: {
  suggestions: ResourceOption[];
  onSelect: (opt: ResourceOption) => void;
}): JSX.Element | null {
  if (suggestions.length === 0) return null;
  return (
    <div className="picker-typeahead__suggestions" role="listbox">
      {suggestions.map((opt) => (
        <button
          key={opt.id}
          type="button"
          role="option"
          aria-selected={false}
          className="picker-typeahead__suggestion"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onSelect(opt)}
        >
          {opt.name}
        </button>
      ))}
    </div>
  );
}

export function SingleRefInput({
  value,
  resourceOptions,
  onChange,
}: {
  value: ValuePickerValue;
  resourceOptions: ResourceOption[];
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  const currentRef = isResourceRef(value) ? value : null;
  const [inputVal, setInputVal] = useState("");
  const [suggestions, setSuggestions] = useState<ResourceOption[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  useEscapeClosesPopup(suggestions.length > 0, () => setSuggestions([]));

  function handleChange(e: React.ChangeEvent<HTMLInputElement>): void {
    const q = e.target.value;
    setInputVal(q);
    if (!q) {
      setSuggestions([]);
      return;
    }
    setSuggestions(
      resourceOptions
        .filter((opt) => opt.name.toLowerCase().includes(q.toLowerCase()))
        .slice(0, 8),
    );
  }

  function handleSelect(opt: ResourceOption): void {
    onChange({ id: opt.id, name: opt.name });
    setInputVal("");
    setSuggestions([]);
  }

  function handleClear(): void {
    onChange(null);
    setInputVal("");
    setSuggestions([]);
    inputRef.current?.focus();
  }

  if (currentRef) {
    return (
      <RefHoverPreview resource={currentRef}>
        <span className="picker-multi__chip">
          {currentRef.id === null ? (
            <em>{currentRef.name}</em>
          ) : (
            currentRef.name
          )}
          <button
            type="button"
            className="picker-multi__chip-dismiss"
            aria-label={`Clear ${currentRef.name}`}
            onClick={handleClear}
          >
            <X size={8} aria-hidden="true" />
          </button>
        </span>
      </RefHoverPreview>
    );
  }

  return (
    <span className="picker-typeahead">
      <EditContextMenu>
        <input
          spellCheck={false}
          ref={inputRef}
          type="text"
          className="picker-typeahead__input"
          value={inputVal}
          placeholder="search…"
          aria-label="Search resource"
          autoComplete="off"
          onChange={handleChange}
          onBlur={() => setTimeout(() => setSuggestions([]), 150)}
        />
      </EditContextMenu>
      <SuggestionList suggestions={suggestions} onSelect={handleSelect} />
    </span>
  );
}

function MultiRefInput({
  value,
  resourceOptions,
  maxSelections,
  onChange,
}: {
  value: ValuePickerValue;
  resourceOptions: ResourceOption[];
  maxSelections?: number;
  onChange: (v: ValuePickerValue) => void;
}): JSX.Element {
  const currentRefs = isResourceRefArray(value) ? value : [];
  const [inputVal, setInputVal] = useState("");
  const [suggestions, setSuggestions] = useState<ResourceOption[]>([]);
  useEscapeClosesPopup(suggestions.length > 0, () => setSuggestions([]));

  const isAtCap =
    maxSelections !== undefined && currentRefs.length >= maxSelections;
  const selectedNames = new Set(currentRefs.map((r) => r.name.toLowerCase()));

  function handleChange(e: React.ChangeEvent<HTMLInputElement>): void {
    const q = e.target.value;
    setInputVal(q);
    if (!q) {
      setSuggestions([]);
      return;
    }
    setSuggestions(
      resourceOptions
        .filter(
          (opt) =>
            opt.name.toLowerCase().includes(q.toLowerCase()) &&
            !selectedNames.has(opt.name.toLowerCase()),
        )
        .slice(0, 8),
    );
  }

  function handleAdd(opt: ResourceOption): void {
    if (isAtCap) return;
    onChange([...currentRefs, { id: opt.id, name: opt.name }]);
    setInputVal("");
    setSuggestions([]);
  }

  function handleRemove(idx: number): void {
    onChange(currentRefs.filter((_, i) => i !== idx));
  }

  return (
    <span className="picker-multi-ref">
      {currentRefs.map((ref, i) => (
        <RefHoverPreview key={`${ref.id ?? "null"}-${i}`} resource={ref}>
          <span className="picker-multi__chip">
            {ref.id === null ? <em>{ref.name}</em> : ref.name}
            <button
              type="button"
              className="picker-multi__chip-dismiss"
              aria-label={`Remove ${ref.name}`}
              onClick={() => handleRemove(i)}
            >
              <X size={8} aria-hidden="true" />
            </button>
          </span>
        </RefHoverPreview>
      ))}
      {!isAtCap && (
        <span className="picker-typeahead">
          <EditContextMenu>
            <input
              spellCheck={false}
              type="text"
              className="picker-typeahead__input"
              value={inputVal}
              placeholder="search…"
              aria-label="Add resource"
              autoComplete="off"
              onChange={handleChange}
              onBlur={() => setTimeout(() => setSuggestions([]), 150)}
            />
          </EditContextMenu>
          <SuggestionList suggestions={suggestions} onSelect={handleAdd} />
        </span>
      )}
    </span>
  );
}

// ─── ValuePicker ──────────────────────────────────────────────────────────────

export default function ValuePicker({
  fieldType,
  fieldKey = "",
  fieldLabel = "Date",
  operator,
  value,
  onChange,
  options = [],
  resourceOptions = [],
  maxSelections,
  error,
}: ValuePickerProps): JSX.Element | null {
  const opOption = getOperatorOption(fieldType, operator);
  if (!opOption || opOption.noValue) return null;

  const { valueShape } = opOption;
  let input: JSX.Element | null = null;

  const isDateBox = fieldType === "date" && !getIntrinsicField(fieldKey);

  if (valueShape === "relativeDate") {
    input = <InTheLastInput value={value} onChange={onChange} />;
  } else if (isDateBox && valueShape === "twoValues") {
    input = (
      <DateConditionRange
        label={fieldLabel}
        targetKey={fieldKey}
        value={value}
        onChange={onChange}
      />
    );
  } else if (isDateBox) {
    input = (
      <DateConditionBox
        label={fieldLabel}
        targetKey={fieldKey}
        value={value}
        onCommit={onChange}
      />
    );
  } else if (valueShape === "twoValues") {
    if (fieldType === "number") {
      input = <NumberBetweenInput value={value} onChange={onChange} />;
    } else {
      input = <DateBetweenInput value={value} onChange={onChange} />;
    }
  } else if (valueShape === "multiValues") {
    if (fieldType === "resource-ref" || fieldType === "multi-resource-ref") {
      input = (
        <MultiRefInput
          value={value}
          resourceOptions={resourceOptions}
          maxSelections={maxSelections}
          onChange={onChange}
        />
      );
    } else {
      input = (
        <MultiOptionInput value={value} options={options} onChange={onChange} />
      );
    }
  } else {
    switch (fieldType) {
      case "text":
        input = <TextInput value={value} onChange={onChange} />;
        break;
      case "number":
        input = <NumberInput value={value} onChange={onChange} />;
        break;
      case "date":
        input = <DateInput value={value} onChange={onChange} />;
        break;
      case "select":
      case "multiselect":
        input = (
          <SelectPickerInput
            value={value}
            options={options}
            onChange={onChange}
          />
        );
        break;
      case "resource-ref":
      case "multi-resource-ref":
        input = (
          <SingleRefInput
            value={value}
            resourceOptions={resourceOptions}
            onChange={onChange}
          />
        );
        break;
      default:
        input = <TextInput value={value} onChange={onChange} />;
    }
  }

  if (!input) return null;

  return (
    <div className="value-picker">
      {input}
      {error && (
        <span
          className="picker-error"
          role="alert"
          title={error}
          aria-label={error}
        >
          !
        </span>
      )}
    </div>
  );
}
