/**
 * @module date-condition-validity
 * Finds query conditions on schema date fields whose value is empty or not
 * understood, so that such a query is not saved or applied
 * (`specs/features/flexible-dates/`, SR-16). It only reports: no condition is
 * removed or rewritten. `createdAt` and `updatedAt` are not checked, nor is
 * the amount and unit of "in the last".
 */
//Last Updated: 2026-12-25

import type { QueryAST } from "./models/query-ast";
import type { MetadataFieldType } from "./models/types";
import { describeDateValue } from "./models/flexible-date-feedback";
import { getIntrinsicField } from "./models/query-intrinsics";
import { isRelativeDateValue } from "../../components/QueryBuilder/operator-utils";
import type { QueryGroup } from "../../components/QueryBuilder/QueryBuilder";

/** The labels of the schema date fields, by field key. */
export type DateFields = ReadonlyMap<string, string>;

/** One queried value that stops a query being saved. */
export interface DateConditionProblem {
  /** The field's label. */
  label: string;
  /** `Enter a date.` or the not-understood message (SR-10). */
  message: string;
}

const EMPTY_MESSAGE = "Enter a date.";
const DATE_COMPARISONS = ["eq", "ne", "lt", "gt", "gte", "lte", "in"];

/** The schema date fields among `fields`; timestamps are left out. */
export function dateFieldsOf(
  fields: ReadonlyArray<{
    key: string;
    label: string;
    type: MetadataFieldType;
  }>,
): DateFields {
  return new Map(
    fields
      .filter((f) => f.type === "date" && !getIntrinsicField(f.key))
      .map((f) => [f.key, f.label]),
  );
}

/** Why one queried value cannot be compared, or null when it can. */
function explainValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim() === "") return EMPTY_MESSAGE;
  const feedback = describeDateValue(value, "query");
  if (!feedback) return EMPTY_MESSAGE;
  return feedback.isUnderstood ? null : feedback.message;
}

/**
 * Every bad date value in a query, in the order the conditions appear. A `ref`
 * node is not followed: the query it names was checked when it was saved.
 */
export function findDateConditionProblems(
  ast: QueryAST,
  dateFields: DateFields,
): DateConditionProblem[] {
  if (ast.op === "and" || ast.op === "or") {
    return ast.children.flatMap((c) =>
      findDateConditionProblems(c, dateFields),
    );
  }
  if (ast.op === "not") {
    return findDateConditionProblems(ast.child, dateFields);
  }
  if (!("field" in ast) || !("value" in ast)) return [];
  const label = dateFields.get(ast.field);
  if (label === undefined || !DATE_COMPARISONS.includes(ast.op)) return [];
  if (ast.op === "gte" && isRelativeDateValue(ast.value)) return [];
  const listed: unknown[] =
    ast.op === "in" && Array.isArray(ast.value) ? ast.value : [ast.value];
  if (listed.length === 0) return [{ label, message: EMPTY_MESSAGE }];
  return listed.flatMap((value) => {
    const message = explainValue(value);
    return message === null ? [] : [{ label, message }];
  });
}

/**
 * Give an "is between" date chip that holds no range two empty ends. The chip
 * bridge would otherwise write it as 0 to 0, which reads as two values the
 * writer never typed rather than as two empty boxes.
 */
export function withEmptyDateRanges(groups: QueryGroup[]): QueryGroup[] {
  return groups.map((group) => ({
    ...group,
    chips: group.chips.map((chip) => {
      const isRange =
        chip.value !== null &&
        typeof chip.value === "object" &&
        "from" in chip.value &&
        "to" in chip.value;
      return chip.field?.type === "date" &&
        chip.operator === "is-between" &&
        !isRange
        ? { ...chip, value: { from: "", to: "" } }
        : chip;
    }),
  }));
}

/** The line that says why a query cannot be saved, or null when it can. */
export function describeDateConditionProblems(
  problems: readonly DateConditionProblem[],
): string | null {
  if (problems.length === 0) return null;
  const lines = new Set(problems.map((p) => `${p.label}: ${p.message}`));
  return `Can't save. ${[...lines].join(" ")}`;
}
