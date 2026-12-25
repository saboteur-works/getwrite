/**
 * Flexible dates, Task 1 (SR-1): every `frontend/src/lib/models/flexible-date*.ts`
 * file is shared by the web app, the native backends and the CLI, and reads
 * dates without `Date`. Files are matched by pattern, so later modules are
 * covered as they appear:
 *
 * - no React, JSX, JSON or Node built-in is reachable from any of them
 *   (type-only imports included);
 * - none of them names `Date`.
 *
 * The checks are exercised on synthetic sources so they can fail.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const FRONTEND_ROOT = path.resolve(__dirname, "../..");
const MODELS_DIR = path.join(FRONTEND_ROOT, "src/lib/models");

/** Absolute paths of the flexible date model files present now. */
function flexibleDateFiles(): string[] {
  return readdirSync(MODELS_DIR)
    .filter((name) => /^flexible-date.*\.ts$/.test(name))
    .sort()
    .map((name) => path.join(MODELS_DIR, name));
}

/** Every module a source text imports, re-exports or requires. */
function specifiers(source: string): string[] {
  return ts
    .preProcessFile(source, true, true)
    .importedFiles.map((file) => file.fileName);
}

/** Why a specifier may not be reachable, or null if it may. */
function forbiddenReason(specifier: string): string | null {
  if (/^react(-dom)?($|\/)/.test(specifier)) return "imports react";
  if (/\.(tsx|jsx)$/.test(specifier)) return "imports a JSX file";
  if (/\.json$/.test(specifier)) return "imports a JSON file";
  if (specifier.startsWith("node:") || builtinModules.includes(specifier))
    return "imports a node module";
  return null;
}

/** Whether a source text names `Date` in code, comments and strings aside. */
function isUsingDate(source: string): boolean {
  const file = ts.createSourceFile("x.ts", source, ts.ScriptTarget.ES2022);
  const visit = (node: ts.Node): boolean => {
    if (ts.isIdentifier(node) && node.text === "Date") return true;
    if (
      ts.isElementAccessExpression(node) &&
      ts.isStringLiteral(node.argumentExpression) &&
      node.argumentExpression.text === "Date"
    )
      return true;
    return ts.forEachChild(node, visit) ?? false;
  };
  return visit(file);
}

function resolveSpecifier(fromFile: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/"))
    base = path.join(FRONTEND_ROOT, specifier.slice(2));
  else if (specifier.startsWith("."))
    base = path.resolve(path.dirname(fromFile), specifier);
  else return null;
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

/** Forbidden imports reachable from a file. */
function offenders(entry: string): string[] {
  const seen = new Set<string>();
  const found: string[] = [];
  const queue: string[] = [entry];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const rel = path.relative(FRONTEND_ROOT, file);
    if (/\.(tsx|jsx|json)$/.test(file)) continue;
    for (const specifier of specifiers(readFileSync(file, "utf8"))) {
      const reason = forbiddenReason(specifier);
      if (reason) found.push(`${rel} ${reason}: ${specifier}`);
      const resolved = resolveSpecifier(file, specifier);
      if (resolved) queue.push(resolved);
    }
  }
  return found;
}

describe("checks (can fail)", () => {
  it("finds every kind of import, type-only ones included", () => {
    expect(
      specifiers(
        `import a from "./a";\nimport type { T } from "react";\nexport { b } from "./b";\nconst c = await import("node:fs");\nconst d = require("fs");`,
      ),
    ).toEqual(["./a", "react", "./b", "node:fs", "fs"]);
  });

  it("flags react, JSX, JSON and Node built-ins", () => {
    expect(forbiddenReason("react")).toBe("imports react");
    expect(forbiddenReason("react-dom/client")).toBe("imports react");
    expect(forbiddenReason("./A.tsx")).toBe("imports a JSX file");
    expect(forbiddenReason("./x.json")).toBe("imports a JSON file");
    expect(forbiddenReason("node:path")).toBe("imports a node module");
    expect(forbiddenReason("fs")).toBe("imports a node module");
    expect(forbiddenReason("./ordinary")).toBeNull();
  });

  it("flags Date in code but not in comments, strings or longer names", () => {
    expect(isUsingDate("const a = new Date();")).toBe(true);
    expect(isUsingDate("const a = Date.parse(x);")).toBe(true);
    expect(isUsingDate("let a: Date;")).toBe(true);
    expect(isUsingDate('const a = globalThis["Date"];')).toBe(true);
    expect(
      isUsingDate('// Date\n/** Date */ const FlexibleDate = "Date";'),
    ).toBe(false);
  });
});

describe("flexible date model files (SR-1)", () => {
  it("finds at least the reader", () => {
    expect(flexibleDateFiles().map((f) => path.basename(f))).toContain(
      "flexible-date.ts",
    );
  });

  it("reaches no react, JSX, JSON or Node built-in", () => {
    for (const file of flexibleDateFiles()) {
      expect(offenders(file), path.basename(file)).toEqual([]);
    }
  });

  it("names no Date", () => {
    for (const file of flexibleDateFiles()) {
      expect(isUsingDate(readFileSync(file, "utf8")), path.basename(file)).toBe(
        false,
      );
    }
  });
});
