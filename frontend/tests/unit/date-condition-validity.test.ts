import { describe, it, expect } from "vitest";
import {
  dateFieldsOf,
  describeDateConditionProblems,
  findDateConditionProblems,
  withEmptyDateRanges,
} from "../../src/lib/date-condition-validity";
import { groupsToAst } from "../../components/QueryBuilder/ast-chip-bridge";
import type { QueryAST } from "../../src/lib/models/query-ast";
import type { QueryGroup } from "../../components/QueryBuilder/QueryBuilder";
import type { FilterChipValue } from "../../components/QueryBuilder/FilterChip";

const DATES = dateFieldsOf([
  { key: "storyDate", label: "Story date", type: "date" },
  { key: "title", label: "Title", type: "text" },
  { key: "createdAt", label: "Created At", type: "date" },
  { key: "updatedAt", label: "Updated At", type: "date" },
]);

function problems(ast: QueryAST): string[] {
  return findDateConditionProblems(ast, DATES).map((p) => p.message);
}

function dateGroups(operator: string, value: FilterChipValue): QueryGroup[] {
  return [
    {
      id: "g1",
      combinator: "and",
      chips: [
        {
          id: "c1",
          field: { key: "storyDate", label: "Story date", type: "date" },
          operator,
          value,
        },
      ],
    },
  ];
}

describe("findDateConditionProblems", () => {
  it.each([null, "", "   "])("asks for a date for %j", (value) => {
    expect(problems({ op: "eq", field: "storyDate", value })).toEqual([
      "Enter a date.",
    ]);
  });

  it("gives the query-box message for text that is not understood", () => {
    expect(
      problems({ op: "lt", field: "storyDate", value: "1/2/1894" }),
    ).toEqual([
      "Not understood. Write the month as a word, for example 12 March 1847.",
    ]);
  });

  it("refuses a value that is not text", () => {
    expect(problems({ op: "gt", field: "storyDate", value: 1894 })).toEqual([
      "Not understood.",
    ]);
  });

  it("finds bad values under and, or and not, at both range ends", () => {
    const ast: QueryAST = {
      op: "or",
      children: [
        { op: "not", child: { op: "ne", field: "storyDate", value: "soon" } },
        {
          op: "and",
          children: [
            { op: "gte", field: "storyDate", value: "1894" },
            { op: "lte", field: "storyDate", value: "" },
          ],
        },
      ],
    };
    expect(problems(ast)).toEqual(["Not understood.", "Enter a date."]);
  });

  it("checks every listed value of an in condition", () => {
    expect(
      problems({ op: "in", field: "storyDate", value: ["1894", "soon"] }),
    ).toEqual(["Not understood."]);
    expect(problems({ op: "in", field: "storyDate", value: [] })).toEqual([
      "Enter a date.",
    ]);
  });

  it("accepts understood dates", () => {
    expect(
      problems({ op: "eq", field: "storyDate", value: "the 1880s" }),
    ).toEqual([]);
  });

  it("leaves timestamps, other fields, exists and 'in the last' alone", () => {
    const ast: QueryAST = {
      op: "and",
      children: [
        { op: "eq", field: "createdAt", value: "" },
        { op: "lt", field: "updatedAt", value: "soon" },
        { op: "eq", field: "title", value: "" },
        { op: "exists", field: "storyDate" },
        { op: "gte", field: "storyDate", value: { amount: 7, unit: "days" } },
      ],
    };
    expect(problems(ast)).toEqual([]);
  });
});

describe("withEmptyDateRanges", () => {
  it.each([null, "1894"])(
    "keeps an unfilled is-between (%j) as two empty ends",
    (value) => {
      const ast = groupsToAst(
        withEmptyDateRanges(dateGroups("is-between", value)),
        "and",
      );
      expect(problems(ast as QueryAST)).toEqual([
        "Enter a date.",
        "Enter a date.",
      ]);
    },
  );

  it("leaves a filled range and other operators as they are", () => {
    const groups = dateGroups("is-between", { from: "1894", to: "1895" });
    expect(withEmptyDateRanges(groups)).toEqual(groups);
    const single = dateGroups("is-on", null);
    expect(withEmptyDateRanges(single)).toEqual(single);
  });
});

describe("describeDateConditionProblems", () => {
  it("names each field once per message", () => {
    const found = findDateConditionProblems(
      {
        op: "and",
        children: [
          { op: "gte", field: "storyDate", value: "" },
          { op: "lte", field: "storyDate", value: "" },
        ],
      },
      DATES,
    );
    expect(describeDateConditionProblems(found)).toBe(
      "Can't save. Story date: Enter a date.",
    );
  });

  it("is null when there is nothing wrong", () => {
    expect(describeDateConditionProblems([])).toBeNull();
  });
});
