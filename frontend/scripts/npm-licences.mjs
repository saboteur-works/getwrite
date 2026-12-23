#!/usr/bin/env node
/**
 * Writes the notices of the npm packages the app ships to
 * `public/licences/npm-packages.txt`. With `--check`, writes nothing and exits
 * 1 when that file is out of date.
 *
 * Next leaves licence files out of the standalone server and strips licence
 * comments from the bundles, so the notices have to be gathered here. The list
 * is everything reachable from this package's `dependencies`, plus the few
 * packages named below that reach the bundles another way. It is a superset of
 * what ships. Packages built for one platform are left out, so the file is the
 * same wherever it is generated; the only ones that ship are sharp's binaries
 * (see specs/research/npm-package-licences.md).
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FRONTEND = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const OUT = path.join(FRONTEND, "public/licences/npm-packages.txt");
/** Declared as dependencies, but only used to build or document the app. */
const NOT_SHIPPED = new Set(["typedoc"]);
/** Bundled in the Android app, but declared as development dependencies. */
const ANDROID_PACKAGES = ["@capacitor/core", "@capacitor/filesystem"];
/** Peer packages a bundled package loads when it finds them installed. */
const LOADED_PEERS = new Map([["debug", ["supports-color"]]]);
const NOTICE_FILE =
  /^(licen[sc]e|copying|notice|copyright|unlicense)([.-].*)?$/i;

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Finds an installed package the way Node does, from the package needing it. */
function findPackage(name, fromDir) {
  for (let dir = fromDir; ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, "node_modules", name);
    if (existsSync(path.join(candidate, "package.json"))) {
      return realpathSync(candidate);
    }
    if (dir === path.dirname(dir)) return null;
  }
}

function resolvePackage(name, fromDir) {
  const found = findPackage(name, fromDir);
  if (found === null) {
    throw new Error(`${name}, needed by ${fromDir}, is not installed`);
  }
  return found;
}

function noticesIn(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && NOTICE_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort(byCodePoint)
    .map((name) =>
      readFileSync(path.join(dir, name), "utf8")
        .replace(/^\uFEFF/, "")
        .replace(/\r\n/g, "\n")
        .trim(),
    );
}

const personName = (person) =>
  typeof person === "string" ? person : (person?.name ?? null);

function describe(dir, manifest) {
  const { name, version, license, licenses, author, repository } = manifest;
  const declared =
    (typeof license === "string" ? license : license?.type) ??
    licenses?.map((entry) => entry.type).join(" OR ");
  return {
    id: `${name} ${version}`,
    licence: declared ?? "not declared",
    author: personName(author),
    repository: typeof repository === "string" ? repository : repository?.url,
    notices: noticesIn(dir),
  };
}

function shippedPackages() {
  const root = readJson(path.join(FRONTEND, "package.json"));
  const seen = new Map();
  const queue = [...Object.keys(root.dependencies), ...ANDROID_PACKAGES]
    .filter((name) => !NOT_SHIPPED.has(name))
    .map((name) => resolvePackage(name, FRONTEND));
  while (queue.length > 0) {
    const dir = queue.pop();
    if (seen.has(dir)) continue;
    const manifest = readJson(path.join(dir, "package.json"));
    if (manifest.os !== undefined || manifest.cpu !== undefined) continue;
    seen.set(dir, describe(dir, manifest));
    const optional = Object.keys(manifest.optionalDependencies ?? {});
    const needed = Object.keys(manifest.dependencies ?? {}).filter(
      (name) => !optional.includes(name),
    );
    for (const name of needed) queue.push(resolvePackage(name, dir));
    for (const name of [
      ...optional,
      ...(LOADED_PEERS.get(manifest.name) ?? []),
    ]) {
      const found = findPackage(name, dir);
      if (found !== null) queue.push(found);
    }
  }
  // Packages Next carries inside itself, each with its own licence file.
  const compiled = path.join(resolvePackage("next", FRONTEND), "dist/compiled");
  for (const relative of readdirSync(compiled, { recursive: true })) {
    if (path.basename(relative) !== "package.json") continue;
    const dir = path.join(compiled, path.dirname(relative));
    const manifest = readJson(path.join(dir, "package.json"));
    const name = path.dirname(relative).split(path.sep).join("/");
    seen.set(dir, { ...describe(dir, manifest), id: `${name} (inside next)` });
  }
  const unique = new Map([...seen.values()].map((pkg) => [pkg.id, pkg]));
  return [...unique.values()].sort((a, b) => byCodePoint(a.id, b.id));
}

function render(packages) {
  const groups = new Map();
  for (const pkg of packages) {
    for (const text of pkg.notices) {
      groups.set(text, [...(groups.get(text) ?? []), pkg.id]);
    }
  }
  const without = packages.filter((pkg) => pkg.notices.length === 0);
  return `${[
    [
      "npm packages used by GetWrite, and their licences.",
      "Some packages listed here may not be in every version of the app.",
      "Generated by frontend/scripts/npm-licences.mjs. Do not edit.",
    ].join("\n"),
    [
      "==== Packages and the licences they declare ====",
      ...packages.map((pkg) => `${pkg.id}: ${pkg.licence}`),
    ].join("\n"),
    [
      "==== Packages that come with no licence file ====",
      "Listed with the licence, author and source their package.json gives.",
      ...without.map((pkg) =>
        [pkg.id, pkg.licence, pkg.author, pkg.repository]
          .filter(Boolean)
          .join(" | "),
      ),
    ].join("\n"),
    ...[...groups].map(([text, ids]) => `==== ${ids.join(", ")} ====\n${text}`),
  ].join("\n\n")}\n`;
}

const packages = shippedPackages();
const text = render(packages);
if (process.argv.includes("--check")) {
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== text) {
    console.error(
      "public/licences/npm-packages.txt is out of date. Run: pnpm licences:npm",
    );
    process.exit(1);
  }
} else {
  writeFileSync(OUT, text);
  console.log(`Wrote the notices of ${packages.length} packages`);
}
