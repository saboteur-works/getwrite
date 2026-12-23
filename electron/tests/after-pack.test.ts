/**
 * The electron-builder afterPack hook that removes dangling symlinks from the
 * packaged standalone server before the app is signed.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import {
  pruneDanglingSymlinks,
  removeImageLibrary,
  standaloneNodeModulesDir,
} from "../scripts/after-pack.cjs";

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "gw-after-pack-"));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("pruneDanglingSymlinks", () => {
  it("removes a symlink whose target does not exist and keeps one that resolves", async () => {
    const hoisted = path.join(dir, ".pnpm", "node_modules");
    fs.mkdirSync(path.join(dir, ".pnpm", "react@19", "node_modules", "react"), {
      recursive: true,
    });
    fs.mkdirSync(hoisted, { recursive: true });
    fs.symlinkSync(
      "../react@19/node_modules/react",
      path.join(hoisted, "react"),
    );
    fs.symlinkSync(
      "../scheduler@0.27.0/node_modules/scheduler",
      path.join(hoisted, "scheduler"),
    );

    const removed = await pruneDanglingSymlinks(dir);

    expect(removed).toEqual([path.join(hoisted, "scheduler")]);
    expect(fs.existsSync(path.join(hoisted, "react"))).toBe(true);
    expect(() => fs.lstatSync(path.join(hoisted, "scheduler"))).toThrow();
  });

  it("does not descend through a symlinked directory", async () => {
    const real = path.join(dir, "real");
    fs.mkdirSync(real);
    fs.symlinkSync("missing", path.join(real, "broken"));
    fs.mkdirSync(path.join(dir, "tree"));
    fs.symlinkSync(real, path.join(dir, "tree", "link-to-real"));

    const removed = await pruneDanglingSymlinks(path.join(dir, "tree"));

    expect(removed).toEqual([]);
    expect(fs.lstatSync(path.join(real, "broken")).isSymbolicLink()).toBe(true);
  });

  it("returns nothing when the directory does not exist", async () => {
    expect(await pruneDanglingSymlinks(path.join(dir, "absent"))).toEqual([]);
  });
});

describe("removeImageLibrary", () => {
  function addPackage(store: string, name: string, file: string): void {
    const lib = path.join(dir, ".pnpm", store, "node_modules", name, "lib");
    fs.mkdirSync(lib, { recursive: true });
    fs.writeFileSync(path.join(lib, file), "");
  }

  it("removes sharp's platform binaries and keeps every other package", async () => {
    addPackage(
      "@img+sharp-libvips-darwin-arm64@1.2.4",
      "@img/sharp-libvips-darwin-arm64",
      "libvips-cpp.8.17.3.dylib",
    );
    addPackage(
      "@img+sharp-darwin-arm64@0.34.5",
      "@img/sharp-darwin-arm64",
      "sharp-darwin-arm64.node",
    );
    addPackage("@img+colour@1.1.0", "@img/colour", "index.cjs");
    addPackage("sharp@0.34.5", "sharp", "libvips.js");

    const removed = await removeImageLibrary(dir);

    expect(removed.sort()).toEqual([
      path.join(dir, ".pnpm", "@img+sharp-darwin-arm64@0.34.5"),
      path.join(dir, ".pnpm", "@img+sharp-libvips-darwin-arm64@1.2.4"),
    ]);
    expect(fs.readdirSync(path.join(dir, ".pnpm")).sort()).toEqual([
      "@img+colour@1.1.0",
      "sharp@0.34.5",
    ]);
  });

  it.each(["libvips-42.dll", "libvips-cpp.8.dylib", "libvips-cpp.so.8.17.3"])(
    "fails when %s is left somewhere it does not know",
    async (file) => {
      addPackage("other@1.0.0", "other", file);
      await expect(removeImageLibrary(dir)).rejects.toThrow(file);
    },
  );

  it("removes nothing when the directory does not exist", async () => {
    expect(await removeImageLibrary(path.join(dir, "absent"))).toEqual([]);
  });
});

describe("standaloneNodeModulesDir", () => {
  const packager = { appInfo: { productFilename: "GetWrite" } };

  it("points inside the .app bundle on macOS", () => {
    expect(
      standaloneNodeModulesDir({
        appOutDir: "/out/mac",
        electronPlatformName: "darwin",
        packager,
      }),
    ).toBe(
      "/out/mac/GetWrite.app/Contents/Resources/frontend/.next/standalone/node_modules",
    );
  });

  it("points at resources/ on Windows and Linux", () => {
    expect(
      standaloneNodeModulesDir({
        appOutDir: "/out/linux",
        electronPlatformName: "linux",
        packager,
      }),
    ).toBe("/out/linux/resources/frontend/.next/standalone/node_modules");
  });
});
