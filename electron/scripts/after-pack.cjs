// electron-builder afterPack hook (electron-builder.yml `afterPack`). Runs after
// the app is copied and before it is signed.
//
// Next's standalone output can carry a hoisted pnpm symlink whose target was
// never traced into it (e.g. .pnpm/node_modules/scheduler ->
// scheduler@0.27.0, absent). Nothing resolves it at runtime, but
// @electron/osx-sign stats every file it walks and fails the signed build
// with ENOENT on it. This removes such links from the packaged copy only;
// frontend/.next/standalone is left as built.
//
// It also removes sharp's platform binaries, libvips among them. Next copies
// them into every standalone server, but image optimization is off
// (`images.unoptimized` in frontend/next.config.mjs), so nothing loads them,
// and libvips is LGPL-3.0 (specs/research/npm-package-licences.md).
//
// Last, it checks that the packaged server holds the files it needs and nothing
// else: Next's standalone output also carries a developer's own projects/.
const fs = require("fs/promises");
const path = require("path");

/**
 * The bundled standalone server's node_modules inside the packaged app.
 * @param {{ appOutDir: string, electronPlatformName: string, packager: { appInfo: { productFilename: string } } }} context
 * @returns {string}
 */
function standaloneNodeModulesDir(context) {
  const resources =
    context.electronPlatformName === "darwin"
      ? path.join(
          context.appOutDir,
          `${context.packager.appInfo.productFilename}.app`,
          "Contents",
          "Resources",
        )
      : path.join(context.appOutDir, "resources");
  return path.join(
    resources,
    "frontend",
    ".next",
    "standalone",
    "node_modules",
  );
}

/**
 * Remove every symlink under `root` whose target does not exist. Does not
 * follow symlinked directories. A missing `root` yields no removals.
 * @param {string} root
 * @returns {Promise<string[]>} the removed link paths
 */
async function pruneDanglingSymlinks(root) {
  /** @type {string[]} */
  const removed = [];
  /** @param {string} dir */
  async function walk(dir) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      const entryPath = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        try {
          await fs.stat(entryPath);
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
          await fs.unlink(entryPath);
          removed.push(entryPath);
        }
      } else if (entry.isDirectory()) {
        await walk(entryPath);
      }
    }
  }
  await walk(root);
  return removed;
}

/**
 * Remove sharp's platform packages (`@img/sharp-*`) from a pnpm-layout
 * node_modules. Links to them are left dangling for `pruneDanglingSymlinks`.
 * Throws if a compiled libvips file remains, so a change in Next's layout stops the
 * build instead of shipping it. A missing `root` yields no removals.
 * @param {string} root
 * @returns {Promise<string[]>} the removed directories
 */
async function removeImageLibrary(root) {
  const store = path.join(root, ".pnpm");
  let names;
  try {
    names = await fs.readdir(store);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const removed = names
    .filter((name) => name.startsWith("@img+sharp-"))
    .map((name) => path.join(store, name));
  for (const dir of removed) await fs.rm(dir, { recursive: true });
  // Its compiled files only: sharp's own lib/libvips.js is Apache-2.0.
  const left = (await fs.readdir(root, { recursive: true })).filter((entry) =>
    /^libvips.*\.(dylib|dll|so)(\.|$)/.test(path.basename(entry)),
  );
  if (left.length > 0) {
    throw new Error(`libvips is still in the packaged app: ${left.join(", ")}`);
  }
  return removed;
}

/**
 * What the packaged standalone server may hold, by directory: the same list as
 * the first `extraResources` filter in electron-builder.yml. Every entry must
 * be there. The citation style files are read from disk by
 * frontend/src/lib/citations/style-loader.ts.
 * @type {Record<string, string[]>}
 */
const SERVER_FILES = {
  ".": ["frontend", "node_modules"],
  frontend: [
    ".next",
    "node_modules",
    "package.json",
    "public",
    "server.js",
    "src",
  ],
  "frontend/src": ["lib"],
  "frontend/src/lib": ["citations"],
  "frontend/src/lib/citations": ["assets"],
  "frontend/src/lib/citations/assets": [
    "chicago-notes-bibliography.csl",
    "locales-en-US.xml",
  ],
};

/**
 * Throws if the packaged server is missing a file it needs or holds one it does
 * not. Names at most the entry, never what is inside it.
 * @param {string} root The packaged standalone directory.
 * @returns {Promise<void>}
 */
async function checkServerFiles(root) {
  /** @type {string[]} */
  const problems = [];
  for (const [dir, expected] of Object.entries(SERVER_FILES)) {
    /** @type {string[]} */
    let found;
    try {
      found = await fs.readdir(path.join(root, dir));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      found = [];
    }
    for (const name of found) {
      if (!expected.includes(name)) {
        problems.push(`not needed: ${path.posix.join(dir, name)}`);
      }
    }
    for (const name of expected) {
      if (!found.includes(name)) {
        problems.push(`missing: ${path.posix.join(dir, name)}`);
      }
    }
  }
  // Next's build traces name the files of a developer's projects.
  const server = path.join(root, "frontend", ".next");
  for (const name of await fs.readdir(server, { recursive: true })) {
    if (name.endsWith(".nft.json")) {
      problems.push(`not needed: frontend/.next/${name}`);
    }
  }
  if (problems.length > 0) {
    throw new Error(
      `The packaged server does not hold the right files (${problems.join("; ")})`,
    );
  }
}

/** @param {Parameters<typeof standaloneNodeModulesDir>[0]} context */
async function afterPack(context) {
  const root = standaloneNodeModulesDir(context);
  for (const dir of await removeImageLibrary(root)) {
    console.log(
      `  • removed unused image library  ${path.relative(root, dir)}`,
    );
  }
  const removed = await pruneDanglingSymlinks(root);
  for (const link of removed) {
    console.log(`  • removed dangling symlink  ${path.relative(root, link)}`);
  }
  await checkServerFiles(path.dirname(root));
}

module.exports = afterPack;
module.exports.checkServerFiles = checkServerFiles;
module.exports.removeImageLibrary = removeImageLibrary;
module.exports.pruneDanglingSymlinks = pruneDanglingSymlinks;
module.exports.standaloneNodeModulesDir = standaloneNodeModulesDir;
