import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createAudioResource,
  createFolderResource,
  createImageResource,
  createTextResource,
  getLocalResources,
  writeResourceToFile,
} from "../../src/lib/models/resource";
import {
  readSidecar,
  sidecarPathForProject,
} from "../../src/lib/models/sidecar";
import {
  buildResourceSidecarData,
  readResourceExcerpts,
} from "../../src/lib/models/resource-persistence";
import {
  getStorageAdapter,
  mkdir,
  setStorageAdapter,
  writeFile,
} from "../../src/lib/models/io";
import { createMemoryAdapter } from "../../src/lib/models/memoryAdapter";
import { createSourceResource } from "../../src/lib/models/resource-factory";
import { removeDirRetry } from "./helpers/fs-utils";

const folderId = "11111111-1111-4111-8111-111111111111";

describe("models/resource persistence regressions (T007)", () => {
  it("returns an empty collection when no meta directory exists", async () => {
    const missingProjectRoot = path.join(
      os.tmpdir(),
      "getwrite-missing-meta-root",
    );

    expect(await getLocalResources(missingProjectRoot)).toEqual([]);
  });

  it("writes text resource content and sidecar userMetadata without changing identity", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-resource-persist-"),
    );

    try {
      const resource = createTextResource({
        name: "Persisted Scene",
        folderId,
        plainText: "Draft body",
        tiptap: { type: "doc", content: [{ type: "paragraph" }] },
        userMetadata: { section: "intro" },
      });

      const written = await writeResourceToFile(projectRoot, resource);
      expect(written).toBe(resource);

      const plainTextPath = path.join(
        projectRoot,
        "resources",
        resource.id,
        "content.txt",
      );
      const tiptapPath = path.join(
        projectRoot,
        "resources",
        resource.id,
        "content.tiptap.json",
      );

      await expect(fs.readFile(plainTextPath, "utf8")).resolves.toBe(
        "Draft body",
      );
      await expect(fs.readFile(tiptapPath, "utf8")).resolves.toContain(
        '"type": "doc"',
      );

      const sidecar = await readSidecar(projectRoot, resource.id);
      expect(sidecar).toMatchObject({
        id: resource.id,
        name: "Persisted Scene",
        type: "text",
        folderId,
        slug: "persisted-scene",
      });

      const localResources = await getLocalResources(projectRoot);
      expect(localResources).toHaveLength(1);
      expect(localResources[0]).toMatchObject({
        id: resource.id,
        name: resource.name,
        type: resource.type,
        folderId,
      });
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  // Feature 99 FR-1 / FR-8: nothing in create, persist or load writes a status.
  it("FR-1: a persisted text resource's sidecar has no status anywhere", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-resource-nostatus-"),
    );

    try {
      const resource = createTextResource({
        name: "Unstatused",
        folderId,
        plainText: "Body",
      });
      await writeResourceToFile(projectRoot, resource);

      const sidecar = await readSidecar(projectRoot, resource.id);
      expect(sidecar).not.toBeNull();
      expect(Object.keys(sidecar?.userMetadata ?? {})).not.toContain("status");
      expect(Object.keys(sidecar ?? {})).not.toContain("status");
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("FR-8: reading local resources leaves a status-less sidecar byte-identical", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-resource-noload-write-"),
    );

    try {
      const resource = createTextResource({
        name: "Untouched",
        folderId,
        plainText: "Body",
        userMetadata: { section: "intro" },
      });
      await writeResourceToFile(projectRoot, resource);
      const sidecarFile = sidecarPathForProject(projectRoot, resource.id);
      const before = await fs.readFile(sidecarFile);

      await getLocalResources(projectRoot);

      const after = await fs.readFile(sidecarFile);
      expect(after.equals(before)).toBe(true);
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  // Regression: a resource carrying only `plainText` — which is every
  // project-type `defaultResources` entry, seeded by `project-creator.ts` as
  // `text: { plainText: template }` — used to have `{}` written to
  // `content.tiptap.json`. `{}` is not a valid TipTap document: it fails
  // `TipTapDocumentSchema`, so the transport reading it back discarded the
  // whole response, and the editor rendered the seeded template as blank.
  it("derives a valid TipTap document when a text resource supplies only plainText", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-resource-persist-plain-"),
    );

    try {
      const resource = createTextResource({
        name: "Character Profile",
        folderId,
        plainText: "# Character Name\n\n- Description",
      });

      await writeResourceToFile(projectRoot, resource);

      const tiptapPath = path.join(
        projectRoot,
        "resources",
        resource.id,
        "content.tiptap.json",
      );
      const written = JSON.parse(await fs.readFile(tiptapPath, "utf8"));

      expect(written).not.toEqual({});
      expect(written.type).toBe("doc");
      // One paragraph per line, so the template's own line breaks survive.
      expect(written.content).toHaveLength(3);
      expect(written.content[0]).toEqual({
        type: "paragraph",
        content: [{ type: "text", text: "# Character Name" }],
      });
      expect(written.content[1]).toEqual({ type: "paragraph", content: [] });
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("ignores ancillary meta files like backlinks.json", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-meta-filter-"),
    );

    try {
      const resource = createTextResource({
        name: "Real Resource",
        plainText: "content",
      });
      await writeResourceToFile(projectRoot, resource);

      // Drop non-sidecar files into meta/ — the loader must skip these
      // rather than feeding them through Zod validation, which would
      // throw because they lack the AnyResource shape.
      const metaDir = path.join(projectRoot, "meta");
      await fs.writeFile(
        path.join(metaDir, "backlinks.json"),
        JSON.stringify({ "some-id": ["other-id"] }),
        "utf8",
      );
      await fs.writeFile(
        path.join(metaDir, "redirects.json"),
        JSON.stringify({ alias: "target" }),
        "utf8",
      );

      const localResources = await getLocalResources(projectRoot);
      expect(localResources).toHaveLength(1);
      expect(localResources[0].id).toBe(resource.id);
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("persists folder resources under the folders directory using the slug path", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-folder-persist-"),
    );

    try {
      const folder = createFolderResource({
        name: "Reference Folder",
        special: true,
        metadataSource: {
          isMetadataSource: true,
          metadataInputType: "multiselect",
        },
      });

      await writeResourceToFile(projectRoot, folder);
      await new Promise((resolve) => setTimeout(resolve, 25));

      const folderRecordPath = path.join(
        projectRoot,
        "folders",
        folder.slug ?? folder.id,
        "folder.json",
      );
      const folderRecord = JSON.parse(
        await fs.readFile(folderRecordPath, "utf8"),
      ) as { id: string; name: string; type: string; special?: boolean };

      expect(folderRecord).toMatchObject({
        id: folder.id,
        name: "Reference Folder",
        type: "folder",
        special: true,
        metadataSource: {
          isMetadataSource: true,
          metadataInputType: "multiselect",
        },
      });
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("writes image binary to original.<ext> and records media metadata on the sidecar", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-image-persist-"),
    );

    try {
      const resource = createImageResource({
        name: "Cover Art",
        folderId,
        file: "original.png",
        width: 640,
        height: 480,
        exif: { Make: "Canon" },
      });
      const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

      const written = await writeResourceToFile(projectRoot, resource, {
        binary: bytes,
      });
      expect(written).toBe(resource);

      const binaryPath = path.join(
        projectRoot,
        "resources",
        resource.id,
        "original.png",
      );
      const stored = await fs.readFile(binaryPath);
      expect(new Uint8Array(stored)).toEqual(bytes);

      // No text content files are written for media resources.
      await expect(
        fs.readFile(
          path.join(projectRoot, "resources", resource.id, "content.txt"),
        ),
      ).rejects.toThrow();

      const sidecar = await readSidecar(projectRoot, resource.id);
      expect(sidecar).toMatchObject({
        id: resource.id,
        type: "image",
        file: "original.png",
        width: 640,
        height: 480,
        exif: { Make: "Canon" },
      });

      const localResources = await getLocalResources(projectRoot);
      expect(localResources).toHaveLength(1);
      expect(localResources[0]).toMatchObject({
        id: resource.id,
        type: "image",
        file: "original.png",
      });
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("writes audio binary and records duration/format on the sidecar", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-audio-persist-"),
    );

    try {
      const resource = createAudioResource({
        name: "Voice Note",
        file: "original.mp3",
        durationSeconds: 12.5,
        format: "mp3",
      });
      const bytes = new Uint8Array([73, 68, 51, 4]);

      await writeResourceToFile(projectRoot, resource, { binary: bytes });

      const binaryPath = path.join(
        projectRoot,
        "resources",
        resource.id,
        "original.mp3",
      );
      const stored = await fs.readFile(binaryPath);
      expect(new Uint8Array(stored)).toEqual(bytes);

      const sidecar = await readSidecar(projectRoot, resource.id);
      expect(sidecar).toMatchObject({
        id: resource.id,
        type: "audio",
        file: "original.mp3",
        durationSeconds: 12.5,
        format: "mp3",
      });
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("leaves the stored binary untouched on a metadata-only re-save", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-media-resave-"),
    );

    try {
      const resource = createImageResource({
        name: "Sketch",
        file: "original.webp",
        width: 100,
        height: 100,
      });
      const bytes = new Uint8Array([1, 2, 3, 4]);
      await writeResourceToFile(projectRoot, resource, { binary: bytes });

      // Re-save without binary (e.g. a metadata update) must not erase the file.
      await writeResourceToFile(projectRoot, resource);

      const stored = await fs.readFile(
        path.join(projectRoot, "resources", resource.id, "original.webp"),
      );
      expect(new Uint8Array(stored)).toEqual(bytes);
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("throws when binary is supplied for a media resource without a file name", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-media-nofile-"),
    );

    try {
      const resource = createImageResource({ name: "No File" });
      await expect(
        writeResourceToFile(projectRoot, resource, {
          binary: new Uint8Array([0]),
        }),
      ).rejects.toThrow(/missing 'file' name/);
    } finally {
      await removeDirRetry(projectRoot);
    }
  });
});

describe("readResourceExcerpts", () => {
  async function writeContent(
    root: string,
    id: string,
    content: string,
  ): Promise<void> {
    const dir = path.join(root, "resources", id);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "content.txt"), content, "utf8");
  }

  it("keeps the words either side of a hard break apart over a content.txt saved without it", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-excerpts-"),
    );
    try {
      await writeContent(projectRoot, "r1", "redblue");
      await fs.writeFile(
        path.join(projectRoot, "resources", "r1", "content.tiptap.json"),
        JSON.stringify({
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "red" },
                { type: "hardBreak" },
                { type: "text", text: "blue" },
              ],
            },
          ],
        }),
      );

      const excerpts = await readResourceExcerpts(projectRoot, ["r1"]);

      expect(excerpts.r1).toBe("red\nblue");
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("returns capped excerpts for resources with content and skips the rest", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-excerpts-"),
    );
    try {
      await writeContent(projectRoot, "r1", "The quick brown fox");
      await writeContent(projectRoot, "r2", "   "); // whitespace only → skipped
      // r3 has no content.txt at all → skipped

      const excerpts = await readResourceExcerpts(
        projectRoot,
        ["r1", "r2", "r3"],
        5,
      );

      // Capped to maxChars + 1 so the caller can still add an ellipsis.
      expect(excerpts.r1).toBe("The qu");
      expect(excerpts.r2).toBeUndefined();
      expect(excerpts.r3).toBeUndefined();
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("returns the full content when shorter than the cap", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-excerpts-"),
    );
    try {
      await writeContent(projectRoot, "r1", "short");
      const excerpts = await readResourceExcerpts(projectRoot, ["r1"], 200);
      expect(excerpts.r1).toBe("short");
    } finally {
      await removeDirRetry(projectRoot);
    }
  });

  it("strips leading whitespace before capping so the truncation signal survives", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-excerpts-"),
    );
    try {
      await writeContent(projectRoot, "r1", "\n\n\nThe quick brown fox");
      // Leading newlines are stripped, so the cap+1 chars are real content.
      const excerpts = await readResourceExcerpts(projectRoot, ["r1"], 5);
      expect(excerpts.r1).toBe("The qu");
    } finally {
      await removeDirRetry(projectRoot);
    }
  });
});

describe("resource persistence reads route through the active storage adapter", () => {
  const original = getStorageAdapter();

  afterEach(() => {
    setStorageAdapter(original);
  });

  it("getLocalResources + readResourceExcerpts resolve the ambient adapter, never disk", async () => {
    // A fresh in-memory adapter with no backing filesystem. The fixture is laid
    // down through the io wrappers (not writeResourceToFile, whose sidecar write
    // schedules a fire-and-forget indexer task); if either loader fell back to
    // node:fs it would read an empty real path and the assertions would fail.
    setStorageAdapter(createMemoryAdapter());
    const projectRoot = "/mem-project";

    const resource = createTextResource({
      name: "In-Memory Scene",
      plainText: "  the lighthouse keeper watched the storm roll in  ",
    });

    await mkdir(path.join(projectRoot, "meta"), { recursive: true });
    await writeFile(
      path.join(projectRoot, "meta", `resource-${resource.id}.meta.json`),
      JSON.stringify(resource),
    );
    await mkdir(path.join(projectRoot, "resources", resource.id), {
      recursive: true,
    });
    await writeFile(
      path.join(projectRoot, "resources", resource.id, "content.txt"),
      resource.plainText ?? "",
    );

    const loaded = await getLocalResources(projectRoot);
    expect(loaded.map((r) => r.id)).toContain(resource.id);

    const excerpts = await readResourceExcerpts(projectRoot, [resource.id], 10);
    // Trimmed to "the lighthouse ...", then capped to cap + 1 (11) chars.
    expect(excerpts[resource.id]).toBe("the lightho");
  });
});

describe("getLocalResources word count backfill (Feature 102 FR-28)", () => {
  const original = getStorageAdapter();
  afterEach(() => setStorageAdapter(original));

  it("derives a Source's wordCount from content.txt when its sidecar has none, as for text", async () => {
    setStorageAdapter(createMemoryAdapter());
    const projectRoot = "/mem-source-project";
    const source = createSourceResource({
      name: "Research",
      plainText: "one two three four",
    });
    const { wordCount: _omitted, ...withoutCount } = source;
    void _omitted;
    await mkdir(path.join(projectRoot, "meta"), { recursive: true });
    await writeFile(
      path.join(projectRoot, "meta", `resource-${source.id}.meta.json`),
      JSON.stringify(withoutCount),
    );
    await mkdir(path.join(projectRoot, "resources", source.id), {
      recursive: true,
    });
    await writeFile(
      path.join(projectRoot, "resources", source.id, "content.txt"),
      "one two three four",
    );

    const loaded = await getLocalResources(projectRoot);
    expect((loaded[0] as { wordCount?: number }).wordCount).toBe(4);
  });
});

describe("buildResourceSidecarData (Feature 73, Task 1)", () => {
  it("yields exactly the base key set for a text resource", () => {
    const resource = createTextResource({
      name: "Scene",
      folderId,
      plainText: "one two three",
    });
    const data = buildResourceSidecarData(resource);
    expect(Object.keys(data).sort()).toEqual(
      [
        "id",
        "name",
        "type",
        "createdAt",
        "orderIndex",
        "folderId",
        "slug",
        "userMetadata",
        "wordCount",
      ].sort(),
    );
    expect(data.wordCount).toBe(3);
  });

  it("yields the media keys for image and audio resources when set", () => {
    const image = createImageResource({
      name: "Pic",
      file: "original.png",
      width: 10,
      height: 20,
    });
    const imageData = buildResourceSidecarData(image);
    expect(imageData).toMatchObject({
      file: "original.png",
      width: 10,
      height: 20,
    });
    expect(imageData).not.toHaveProperty("wordCount");

    const audio = createAudioResource({
      name: "Clip",
      file: "original.mp3",
      durationSeconds: 5,
      format: "mp3",
    });
    expect(buildResourceSidecarData(audio)).toMatchObject({
      file: "original.mp3",
      durationSeconds: 5,
      format: "mp3",
    });
  });

  it("includes a trimmed resourceSubtype when the resource carries one", () => {
    const resource = {
      ...createTextResource({ name: "Scene", plainText: "" }),
      resourceSubtype: "  Scene ",
    };
    expect(buildResourceSidecarData(resource).resourceSubtype).toBe("Scene");
  });

  it("omits resourceSubtype when absent, empty, or blank", () => {
    const base = createTextResource({ name: "Scene", plainText: "" });
    expect(buildResourceSidecarData(base)).not.toHaveProperty(
      "resourceSubtype",
    );
    expect(
      buildResourceSidecarData({ ...base, resourceSubtype: "" }),
    ).not.toHaveProperty("resourceSubtype");
    expect(
      buildResourceSidecarData({ ...base, resourceSubtype: "   " }),
    ).not.toHaveProperty("resourceSubtype");
  });

  it("writeResourceToFile persists the builder output, subtype included", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "getwrite-sidecar-builder-"),
    );
    try {
      const withSubtype = {
        ...createTextResource({ name: "A", plainText: "x" }),
        resourceSubtype: "Scene",
      };
      await writeResourceToFile(projectRoot, withSubtype);
      const written = await readSidecar(projectRoot, withSubtype.id);
      expect(written?.resourceSubtype).toBe("Scene");

      const plain = createTextResource({ name: "B", plainText: "x" });
      await writeResourceToFile(projectRoot, plain);
      expect(await readSidecar(projectRoot, plain.id)).not.toHaveProperty(
        "resourceSubtype",
      );
    } finally {
      await removeDirRetry(projectRoot);
    }
  });
});
