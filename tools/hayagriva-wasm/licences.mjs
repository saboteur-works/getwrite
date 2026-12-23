#!/usr/bin/env node
/**
 * Writes the notices of every Rust package compiled into the citation engine
 * to `frontend/public/licences/citations-engine-packages.txt`.
 *
 * Reads Cargo.lock through `cargo`, offline, for the wasm32 target; build-time
 * packages (build scripts, proc macros) are left out because their code is not
 * in the `.wasm`. Fails when a package ships no licence file, unless it is
 * listed in NO_FILE_NEEDED. `build.sh` runs this after each engine build; it
 * needs the rustup toolchain that built the engine, for the standard
 * library's own notices.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(
  HERE,
  "../../frontend/public/licences/citations-engine-packages.txt",
);
const TARGET = "wasm32-unknown-unknown";
/** This wrapper, and Hayagriva, whose texts are in citations-licences.txt. */
const COVERED_ELSEWHERE = new Set(["hayagriva-wasm", "hayagriva"]);
/** Packages with no licence file whose licence asks for no notice. */
const NO_FILE_NEEDED = new Map([["roman-numerals-rs", "0BSD OR CC0-1.0"]]);
/** Where a package offers a choice, the first of these it ships is used. */
const PREFERRED = ["LICENSE-MIT", "LICENSE-MIT.md", "LICENSE-BOOST", "LICENSE"];
/** Shipped as well as the licence itself, wherever a package has one. */
const ADDITIONAL = ["LICENSE-UNICODE", "NOTICE", "COPYRIGHT"];

/**
 * Third-party packages in the standard library's wasm32 build, as far as the
 * notices file rustc ships lists them. Some may be stripped from the engine at
 * link time; all are credited. No versions: rustc lists several of some
 * packages without saying which the library uses.
 */
const STANDARD_LIBRARY_PACKAGES = [
  "cfg-if",
  "dlmalloc",
  "gimli",
  "hashbrown",
  "memchr",
  "rustc-demangle",
];

const run = (command, args) =>
  execFileSync(command, args, {
    cwd: HERE,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "inherit"],
  });
const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n").trim();

function shippedPackages() {
  const metadata = JSON.parse(
    run("cargo", [
      "metadata",
      "--offline",
      "--locked",
      "--format-version=1",
      `--filter-platform=${TARGET}`,
    ]),
  );
  const byKey = new Map(
    metadata.packages.map((p) => [`${p.name} v${p.version}`, p]),
  );
  const tree = run("cargo", [
    "tree",
    "--offline",
    "--locked",
    `--target=${TARGET}`,
    "--edges=normal,no-proc-macro",
    "--prefix=none",
    "--format={p}",
  ]);
  const keys = new Set(
    tree
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split(" ").slice(0, 2).join(" ")),
  );
  return [...keys]
    .sort()
    .map((key) => byKey.get(key))
    .filter((p) => !COVERED_ELSEWHERE.has(p.name));
}

function noticesOf(pkg) {
  const dir = path.dirname(pkg.manifest_path);
  const files = new Set(readdirSync(dir));
  const main = PREFERRED.find((name) => files.has(name));
  if (main === undefined) {
    if (NO_FILE_NEEDED.get(pkg.name) === pkg.license) return [];
    throw new Error(
      `${pkg.name} ${pkg.version} (${pkg.license}) ships no known licence file`,
    );
  }
  return [main, ...ADDITIONAL.filter((name) => files.has(name))].map((name) =>
    read(path.join(dir, name)),
  );
}

const unescapeHtml = (text) =>
  text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

/** One package's MIT text, from the notices file rustc ships. */
function bundledNotice(html, name) {
  const heading = new RegExp(`<h3>[^<]*?(${name}-\\d[^<]*)</h3>`).exec(html);
  if (heading === null) throw new Error(`rustc lists no notice for ${name}`);
  const end = html.indexOf("<h3>", heading.index + 4);
  const entry = html.slice(heading.index, end === -1 ? undefined : end);
  const text =
    /<code>LICENSE-MIT(?:\.\w+)?<\/code><\/summary>\s*<pre>([\s\S]*?)<\/pre>/.exec(
      entry,
    );
  if (text === null) throw new Error(`rustc ships no MIT text for ${name}`);
  return {
    name: `${name} (standard library)`,
    text: unescapeHtml(text[1]).trim(),
  };
}

function standardLibrary() {
  const sysroot = run("rustup", ["run", "stable", "rustc", "--print=sysroot"]);
  const version = run("rustup", ["run", "stable", "rustc", "-vV"]);
  const hash = /commit-hash: (\w+)/.exec(version)[1];
  const release = /release: (\S+)/.exec(version)[1];
  const engine = readFileSync(
    path.resolve(
      HERE,
      "../../frontend/src/lib/citations/engine/hayagriva_wasm_bg.wasm",
    ),
  );
  if (!engine.includes(`/rustc/${hash}/`)) {
    throw new Error(`The engine was not built with this rustc (${hash})`);
  }
  const docs = path.join(sysroot.trim(), "share/doc/rust");
  const notices = readFileSync(
    path.join(docs, "COPYRIGHT-library.html"),
    "utf8",
  );
  const mit = read(path.join(docs, "licenses/MIT.txt")).replace(
    "Copyright (c) <year> <copyright holders>",
    "Copyright (c) The Rust Project Developers (see https://thanks.rust-lang.org)\nlibrary/core/src/unicode: Copyright (c) 1991-2024 Unicode, Inc., under the Unicode-3.0 licence in this file",
  );
  if (mit.includes("<year>")) throw new Error("Unexpected Rust MIT template");
  return {
    release,
    text: mit,
    bundled: STANDARD_LIBRARY_PACKAGES.map((name) =>
      bundledNotice(notices, name),
    ),
  };
}

const packages = shippedPackages();
const groups = new Map();
for (const pkg of packages) {
  for (const text of noticesOf(pkg)) {
    const names = groups.get(text) ?? [];
    groups.set(text, [...names, `${pkg.name} ${pkg.version}`]);
  }
}
const rust = standardLibrary();
for (const { name, text } of rust.bundled) {
  groups.set(text, [...(groups.get(text) ?? []), name]);
}
const lockHash = createHash("sha256")
  .update(readFileSync(path.join(HERE, "Cargo.lock")))
  .digest("hex");

const sections = [
  [
    "Packages compiled into the citation engine (hayagriva_wasm_bg.wasm).",
    "Hayagriva's own licence and NOTICE are in citations-licences.txt.",
    "Generated by tools/hayagriva-wasm/licences.mjs. Do not edit.",
    `Cargo.lock sha256: ${lockHash}`,
  ].join("\n"),
  [
    "==== Packages and the licences they declare ====",
    ...packages.map((p) => `${p.name} ${p.version}: ${p.license}`),
  ].join("\n"),
  `==== The Rust Standard Library ${rust.release} ====\n${rust.text}`,
  ...[...groups].map(
    ([text, names]) => `==== ${names.join(", ")} ====\n${text}`,
  ),
];
writeFileSync(OUT, `${sections.join("\n\n")}\n`);
console.log(`Wrote the notices of ${packages.length} packages to ${OUT}`);
