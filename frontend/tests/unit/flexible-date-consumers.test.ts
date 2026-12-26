/**
 * Flexible dates, Task 23 (SR-1): no consumer of date field values may read,
 * order or show one through `Date`. In the consumer files, every `new Date(…)`
 * with arguments, `Date(…)`, `Date.parse(…)` and date or time input `type` must
 * be listed below with the reason it never sees a date field's value: it works
 * on `createdAt`, `updatedAt`, another record time, or "now". `new Date()` and
 * `Date.now()` are "now" and are not listed.
 *
 * A new use fails here. Route the value through `flexible-date*.ts`, or, if it
 * is not a date field's value, add it to `ALLOWED` with its reason.
 *
 * The checks are exercised on synthetic sources so they can fail.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const FRONTEND_ROOT = path.resolve(__dirname, "../..");
const SOURCE_DIRS = ["app", "components", "src"];

/**
 * The consumers in the spec's evidence, plus the files that pass their values
 * on. Files that import the date reader or the date box are added by
 * `consumerFiles`.
 */
const LISTED = [
  "../cli/src/templates.ts",
  "components/Layout/AppShell.tsx",
  "components/Merge/MergeDialog.tsx",
  "components/QueryBuilder/FilterChip.tsx",
  "components/QueryBuilder/QueryBuilder.tsx",
  "components/QueryBuilder/SaveQueryDialog.tsx",
  "components/QueryBuilder/ValuePicker.tsx",
  "components/QueryBuilder/ast-chip-bridge.ts",
  "components/QueryBuilder/operator-utils.ts",
  "components/SchemaManager/MigrationPreview.tsx",
  "components/Sidebar/FolderMetadataSection.tsx",
  "components/Sidebar/MetadataSidebar.tsx",
  "components/Timeline/Timeline.tsx",
  "components/Timeline/TimelineAxis.tsx",
  "components/Timeline/TimelineRow.tsx",
  "components/WorkArea/Views/OrganizerView/OrganizerCard.tsx",
  "components/WorkArea/Views/OrganizerView/OrganizerGridView.tsx",
  "components/WorkArea/Views/OrganizerView/OrganizerView.tsx",
  "components/WorkArea/Views/TimelineView/TimelineView.tsx",
  "src/lib/goal-filter-draft.ts",
  "src/lib/models/folklore-variant-fields.ts",
  "src/lib/models/organizer-field-write-core.ts",
  "src/lib/models/query-evaluate-core.ts",
  "src/lib/models/resource-templates.ts",
  "src/lib/models/schemas.ts",
  "src/lib/models/scrivener/metadata-mapper.ts",
];

/** Imports that make a file a consumer. */
const DATE_IMPORT = /(\/flexible-date[\w-]*|\/DateBox)$/;

interface Use {
  /** The file, relative to `frontend/`. */
  file: string;
  /** The nearest named function or variable around the use. */
  within: string;
  /** The source of the call or attribute, on one line. */
  code: string;
}

interface Allowed extends Use {
  reason: string;
}

const TIMESTAMP = "createdAt and updatedAt only; date fields take DateBox";
const EVALUATOR_TIMESTAMP =
  "createdAt, updatedAt and fields not typed date; date fields are compiled apart";
const NOW = "arithmetic on now";

const ALLOWED: Allowed[] = [
  {
    file: "../cli/src/templates.ts",
    within: "main",
    code: "new Date(s)",
    reason: "the --since argument, a record time",
  },
  ...["leftTimestamp", "rightTimestamp"].map((within, index) => ({
    file: "components/Layout/AppShell.tsx",
    within,
    code: `Date.parse( ${index === 0 ? "left" : "right"}.updatedAt ?? ${index === 0 ? "left" : "right"}.createdAt ?? "", )`,
    reason: "updatedAt and createdAt",
  })),
  // The two ends of "is between", and the single value.
  ...Array.from({ length: 3 }, () => ({
    file: "components/QueryBuilder/FilterChip.tsx",
    within: "ValueInput",
    code: 'type="date"',
    reason: TIMESTAMP,
  })),
  ...["DateBetweenInput", "DateInput"].map((within) => ({
    file: "components/QueryBuilder/ValuePicker.tsx",
    within,
    code: 'type="date"',
    reason: TIMESTAMP,
  })),
  {
    file: "components/WorkArea/Views/OrganizerView/OrganizerCard.tsx",
    within: "OrganizerCard",
    code: "new Date(updated)",
    reason: "updatedAt",
  },
  {
    file: "src/lib/models/query-evaluate-core.ts",
    within: "createdAt",
    code: "new Date(0)",
    reason: "stands in for a missing createdAt",
  },
  ...[
    "new Date(now.getTime() - amount * MS_PER_DAY)",
    "new Date(now.getTime() - amount * 7 * MS_PER_DAY)",
    "new Date(now.getTime())",
  ].map((code) => ({
    file: "src/lib/models/query-evaluator.ts",
    within: code.endsWith("getTime())") ? "start" : "relativeSpanStart",
    code,
    reason: NOW,
  })),
  {
    file: "src/lib/models/query-evaluator.ts",
    within: "monthEnd",
    code: "new Date( start.getFullYear(), start.getMonth() + 1, 0, )",
    reason: NOW,
  },
  {
    file: "src/lib/models/query-evaluator.ts",
    within: "parsed",
    code: "new Date( Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), )",
    reason: EVALUATOR_TIMESTAMP,
  },
  {
    file: "src/lib/models/query-evaluator.ts",
    within: "parsed",
    code: "new Date(v)",
    reason: EVALUATOR_TIMESTAMP,
  },
  {
    file: "src/lib/models/query-evaluator.ts",
    within: "stampDay",
    code: "new Date( stamp.getFullYear(), stamp.getMonth(), stamp.getDate(), )",
    reason: EVALUATOR_TIMESTAMP,
  },
  {
    file: "src/lib/models/resource-templates.ts",
    within: "getTemplateChanges",
    code: "new Date(p.ts)",
    reason: "a template change's record time",
  },
  {
    file: "src/lib/models/schemas.ts",
    within: "IsoDateString",
    code: "Date.parse(s)",
    reason: "validates record times, not metadata values",
  },
];

/** Whether an input type attribute can be a date or time input. */
function hasDateInputType(node: ts.Node): boolean {
  if (ts.isStringLiteralLike(node))
    return ["date", "datetime-local", "time", "month", "week"].includes(
      node.text,
    );
  return ts.forEachChild(node, hasDateInputType) ?? false;
}

/** Whether a node reads a value as a date, or asks for a native date input. */
function isDateUse(node: ts.Node): boolean {
  if (ts.isNewExpression(node) || ts.isCallExpression(node)) {
    const callee = node.expression;
    if (ts.isIdentifier(callee) && callee.text === "Date")
      return ts.isCallExpression(node) || (node.arguments?.length ?? 0) > 0;
    return (
      ts.isPropertyAccessExpression(callee) &&
      ts.isIdentifier(callee.expression) &&
      callee.expression.text === "Date" &&
      callee.name.text === "parse"
    );
  }
  return (
    ts.isJsxAttribute(node) &&
    node.name.getText() === "type" &&
    node.initializer !== undefined &&
    hasDateInputType(node.initializer)
  );
}

/** The name a node gives to what is inside it, if it gives one. */
function givenName(node: ts.Node): string | undefined {
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isVariableDeclaration(node) ||
    ts.isPropertyAssignment(node)
  )
    return node.name?.getText();
  return undefined;
}

function findDateUses(file: string, source: string): Use[] {
  const parsed = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.ES2022,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found: Use[] = [];
  const visit = (node: ts.Node, within: string): void => {
    if (isDateUse(node)) {
      const code = node.getText().replace(/\s+/g, " ");
      found.push({ file, within, code });
    }
    const inner = givenName(node) ?? within;
    ts.forEachChild(node, (child) => visit(child, inner));
  };
  visit(parsed, "(module)");
  return found;
}

function read(file: string): string {
  return readFileSync(path.join(FRONTEND_ROOT, file), "utf8");
}

function importsDates(file: string): boolean {
  return ts
    .preProcessFile(read(file), true, true)
    .importedFiles.some((imported) => DATE_IMPORT.test(imported.fileName));
}

/** The listed consumers and every app file that imports the date modules. */
function consumerFiles(): string[] {
  const importers = SOURCE_DIRS.flatMap((dir) =>
    readdirSync(path.join(FRONTEND_ROOT, dir), {
      recursive: true,
      encoding: "utf8",
    })
      .filter((name) => /\.tsx?$/.test(name))
      .map((name) => path.posix.join(dir, name.split(path.sep).join("/")))
      .filter(importsDates),
  );
  return [...new Set([...LISTED, ...importers])].sort();
}

/** One comparable line per use, repeats kept. */
function describeUses(uses: readonly Use[]): string[] {
  return uses
    .map(({ file, within, code }) => `${file} | ${within} | ${code}`)
    .sort();
}

describe("the check (can fail)", () => {
  const codes = (source: string): string[] =>
    findDateUses("x.tsx", source).map((use) => use.code);

  it("flags reading a value as a date", () => {
    expect(codes("const a = Date.parse(value);")).toEqual([
      "Date.parse(value)",
    ]);
    expect(codes("const a = new Date(value);")).toEqual(["new Date(value)"]);
    expect(codes("const a = Date(value);")).toEqual(["Date(value)"]);
  });

  it("flags native date and time inputs, chosen by expression too", () => {
    expect(codes('const a = <input type="date" />;')).toEqual(['type="date"']);
    expect(codes('const a = <input type="datetime-local" />;')).toHaveLength(1);
    expect(
      codes('const a = <input type={d ? "date" : "text"} />;'),
    ).toHaveLength(1);
  });

  it("passes now, record types and other inputs", () => {
    expect(
      codes(
        'const a: Date = new Date(); Date.now(); // Date.parse(x)\nconst b = <input type="text" />; const c = { type: "date" };',
      ),
    ).toEqual([]);
  });

  it("names where a use is", () => {
    expect(
      describeUses(
        findDateUses("x.ts", "function f() { return new Date(v); }"),
      ),
    ).toEqual(["x.ts | f | new Date(v)"]);
  });
});

describe("date field consumers (SR-1)", () => {
  it("include the files that import the date modules", () => {
    expect(consumerFiles()).toEqual(
      expect.arrayContaining([
        "components/common/DateBox.tsx",
        "src/lib/models/query-evaluator.ts",
      ]),
    );
  });

  it("use Date and native date inputs only where listed", () => {
    const uses = consumerFiles().flatMap((file) =>
      findDateUses(file, read(file)),
    );
    expect(describeUses(uses)).toEqual(describeUses(ALLOWED));
  });
});
