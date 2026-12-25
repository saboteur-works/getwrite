import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  PROJECT_FILENAME,
  loadProject,
  loadProjectConfig,
} from "../../src/lib/models/project-config";
import {
  getSchema,
  migrateProjectOnLoad,
} from "../../src/lib/models/metadata-schema";
import { withFileLock } from "../../src/lib/models/file-lock";
import { acquireLock } from "../../src/lib/models/locks";
import { loadProjectFromDisk } from "../../src/lib/models/project-loader";
import { generateUUID } from "../../src/lib/models/uuid";
import type {
  MetadataSchema,
  MetadataValue,
  Project,
  ProjectConfig,
} from "../../src/lib/models/types";

// ─── fixtures ───────────────────────────────────────────────────────────────

/** The built-in schema exactly as older projects persisted it (pre-unlock). */
function oldLockedSchema(): MetadataSchema {
  return {
    groups: [
      {
        id: "builtin-document",
        label: "Document",
        fields: [
          { key: "synopsis", label: "Synopsis", type: "text", locked: true },
          { key: "notes", label: "Notes", type: "text", locked: true },
          { key: "status", label: "Status", type: "select", locked: true },
          {
            key: "pov",
            label: "Point of View",
            type: "resource-ref",
            locked: true,
            multiple: false,
          },
        ],
      },
      {
        id: "builtin-story-timeline",
        label: "Story Timeline",
        fields: [
          { key: "storyDate", label: "Story Date", type: "date", locked: true },
          {
            key: "storyDuration",
            label: "Duration (minutes)",
            type: "number",
            locked: true,
          },
          {
            key: "storyEndDate",
            label: "Story End Date",
            type: "date",
            locked: true,
          },
        ],
      },
    ],
  };
}

/** Already-migrated built-in schema (unlocked, "Timeline" label). */
function migratedSchema(): MetadataSchema {
  return {
    groups: [
      {
        id: "builtin-document",
        label: "Document",
        fields: [
          { key: "synopsis", label: "Synopsis", type: "text" },
          { key: "notes", label: "Notes", type: "text" },
          { key: "status", label: "Status", type: "select", locked: true },
          {
            key: "pov",
            label: "Point of View",
            type: "resource-ref",
            multiple: false,
          },
        ],
      },
      {
        id: "builtin-story-timeline",
        label: "Timeline",
        fields: [
          { key: "storyDate", label: "Event Date", type: "date" },
          { key: "storyDuration", label: "Duration (minutes)", type: "number" },
          { key: "storyEndDate", label: "Event End Date", type: "date" },
        ],
      },
    ],
  };
}

// ─── helpers ────────────────────────────────────────────────────────────────

async function makeProject(config?: ProjectConfig): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "gw-loadmigr-"));
  const project: Project = {
    id: generateUUID(),
    name: "load-migration-test",
    createdAt: new Date().toISOString(),
    ...(config ? { config } : {}),
  };
  await fs.writeFile(
    path.join(dir, PROJECT_FILENAME),
    JSON.stringify(project, null, 2),
    "utf8",
  );
  return dir;
}

async function writeSidecarFile(
  dir: string,
  id: string,
  data: Record<string, MetadataValue>,
): Promise<void> {
  const metaDir = path.join(dir, "meta");
  await fs.mkdir(metaDir, { recursive: true });
  await fs.writeFile(
    path.join(metaDir, `resource-${id}.meta.json`),
    JSON.stringify(data, null, 2),
    "utf8",
  );
}

async function readConfig(dir: string): Promise<ProjectConfig> {
  const raw = await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8");
  return (JSON.parse(raw) as Project).config!;
}

async function readProjectRaw(dir: string): Promise<unknown> {
  return JSON.parse(
    await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8"),
  );
}

async function readSidecarRaw(
  dir: string,
  id: string,
): Promise<Record<string, MetadataValue>> {
  const raw = await fs.readFile(
    path.join(dir, "meta", `resource-${id}.meta.json`),
    "utf8",
  );
  return JSON.parse(raw) as Record<string, MetadataValue>;
}

function findField(schema: MetadataSchema, groupId: string, key: string) {
  return schema.groups
    .find((g) => g.id === groupId)
    ?.fields.find((f) => f.key === key);
}

// ─── schema unlock + group rename ─────────────────────────────────────────────

describe("migrateProjectOnLoad — schema unlock + rename", () => {
  it("strips locked from the six built-in fields", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await migrateProjectOnLoad(dir);
    const schema = (await readConfig(dir)).metadataSchema!;
    for (const key of ["synopsis", "notes", "pov"]) {
      expect(
        findField(schema, "builtin-document", key)?.locked,
      ).toBeUndefined();
    }
    for (const key of ["storyDate", "storyDuration", "storyEndDate"]) {
      expect(
        findField(schema, "builtin-story-timeline", key)?.locked,
      ).toBeUndefined();
    }
  });

  it("leaves the status field locked", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await migrateProjectOnLoad(dir);
    const schema = (await readConfig(dir)).metadataSchema!;
    expect(findField(schema, "builtin-document", "status")?.locked).toBe(true);
  });

  it("renames the builtin-story-timeline group label to Timeline (id unchanged)", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await migrateProjectOnLoad(dir);
    const schema = (await readConfig(dir)).metadataSchema!;
    const group = schema.groups.find((g) => g.id === "builtin-story-timeline");
    expect(group?.label).toBe("Timeline");
    expect(group?.id).toBe("builtin-story-timeline");
  });

  it("does not materialize a default schema for a project without one", async () => {
    const dir = await makeProject({ editorConfig: {} });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).metadataSchema).toBeUndefined();
  });
});

// ─── value preservation ───────────────────────────────────────────────────────

describe("migrateProjectOnLoad — value preservation", () => {
  it("leaves every sidecar value untouched", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    const id = generateUUID();
    await writeSidecarFile(dir, id, {
      id,
      type: "text",
      userMetadata: {
        storyDate: "2024-04-05",
        storyDuration: 4320,
        synopsis: "A duel at dawn.",
        custom: "keep me",
      },
    });

    await migrateProjectOnLoad(dir);

    const sidecar = await readSidecarRaw(dir, id);
    const meta = sidecar.userMetadata as Record<string, MetadataValue>;
    expect(meta.storyDate).toBe("2024-04-05");
    expect(meta.storyDuration).toBe(4320);
    expect(meta.synopsis).toBe("A duel at dawn.");
    expect(meta.custom).toBe("keep me");
  });
});

// ─── feature seeding ──────────────────────────────────────────────────────────

describe("migrateProjectOnLoad — feature seeding", () => {
  it("seeds timeline when any story-timeline value exists", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: { storyDate: "2024-04-05" },
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).features?.timeline).toBe(true);
  });

  it("seeds pov, synopsis, and notes when their values exist", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: {
        pov: { id: "r1", name: "Hero" },
        synopsis: "Something happens.",
        notes: "A note.",
      },
    });
    await migrateProjectOnLoad(dir);
    const features = (await readConfig(dir)).features!;
    expect(features.pov).toBe(true);
    expect(features.synopsis).toBe(true);
    expect(features.notes).toBe(true);
  });

  it("only seeds features that actually have data", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: { storyDate: "2024-04-05" },
    });
    await migrateProjectOnLoad(dir);
    const features = (await readConfig(dir)).features!;
    expect(features.timeline).toBe(true);
    expect(features.pov).toBeUndefined();
    expect(features.synopsis).toBeUndefined();
    expect(features.notes).toBeUndefined();
  });

  it("treats an empty-string value as no data", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: { notes: "   " },
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).features?.notes).toBeUndefined();
  });

  it("ignores a top-level resource `notes` field (not a metadata value)", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await writeSidecarFile(dir, generateUUID(), {
      notes: "this is the resource-level notes field",
      userMetadata: {},
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).features?.notes).toBeUndefined();
  });

  it("seeds an empty features map for a project with no relevant data", async () => {
    const dir = await makeProject({ editorConfig: {} });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: { custom: "value" },
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).features).toEqual({});
  });

  it("seeds features even when no metadata schema is persisted", async () => {
    const dir = await makeProject({ editorConfig: {} });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: { pov: { id: "r1", name: "Hero" } },
    });
    await migrateProjectOnLoad(dir);
    const config = await readConfig(dir);
    expect(config.metadataSchema).toBeUndefined();
    expect(config.features?.pov).toBe(true);
  });
});

// ─── idempotency / metadataRevision ───────────────────────────────────────────

describe("migrateProjectOnLoad — idempotency", () => {
  it("makes no further changes on a second load", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: { storyDate: "2024-04-05" },
    });

    await migrateProjectOnLoad(dir);
    const snapshot1 = await readProjectRaw(dir);

    await migrateProjectOnLoad(dir);
    const snapshot2 = await readProjectRaw(dir);

    expect(snapshot2).toEqual(snapshot1);
  });

  it("bumps metadataRevision exactly once across repeated loads", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });

    await migrateProjectOnLoad(dir);
    const rev1 = (await readConfig(dir)).metadataRevision;

    await migrateProjectOnLoad(dir);
    const rev2 = (await readConfig(dir)).metadataRevision;

    expect(rev1).toBe(1);
    expect(rev2).toBe(1);
  });

  it("does not write or bump metadataRevision when nothing needs migrating", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: migratedSchema(),
      features: {},
      metadataRevision: 5,
      eventDateLabelsRenamed: true,
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).metadataRevision).toBe(5);
  });
});

// ─── timeline fields/view split (seed + backfill) ─────────────────────────────

describe("migrateProjectOnLoad — timeline view split", () => {
  it("seeds timelineView from story data alongside the timeline fields", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    await writeSidecarFile(dir, generateUUID(), {
      userMetadata: { storyDate: "2024-04-05" },
    });
    await migrateProjectOnLoad(dir);
    const features = (await readConfig(dir)).features!;
    expect(features.timeline).toBe(true);
    expect(features.timelineView).toBe(true);
  });

  it("backfills timelineView=true for an existing timeline-on project (pre-split)", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: migratedSchema(),
      features: { timeline: true },
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).features?.timelineView).toBe(true);
  });

  it("does not backfill timelineView when the timeline fields are off", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: migratedSchema(),
      features: { synopsis: true },
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).features?.timelineView).toBeUndefined();
  });

  it("never overrides an explicitly-disabled timelineView", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: migratedSchema(),
      features: { timeline: true, timelineView: false },
    });
    await migrateProjectOnLoad(dir);
    expect((await readConfig(dir)).features?.timelineView).toBe(false);
  });

  it("is idempotent: a second load makes no further changes after the backfill", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: migratedSchema(),
      features: { timeline: true },
    });
    await migrateProjectOnLoad(dir);
    const snap1 = await readProjectRaw(dir);
    await migrateProjectOnLoad(dir);
    const snap2 = await readProjectRaw(dir);
    expect(snap2).toEqual(snap1);
  });
});

// ─── loadProjectFromDisk integration ──────────────────────────────────────────

describe("loadProjectFromDisk runs the load-time migration", () => {
  it("returns a migrated project (unlocked schema, renamed group, seeded features) and preserves resources", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    const id = generateUUID();
    await writeSidecarFile(dir, id, {
      id,
      name: "Scene One",
      type: "text",
      slug: "scene-one",
      orderIndex: 0,
      folderId: null,
      userMetadata: { synopsis: "Opening scene." },
    });
    await fs.mkdir(path.join(dir, "resources", id), { recursive: true });
    await fs.writeFile(
      path.join(dir, "resources", id, "content.txt"),
      "Body text.",
      "utf8",
    );

    const loaded = await loadProjectFromDisk(dir);

    const schema = loaded.project.config!.metadataSchema!;
    expect(
      findField(schema, "builtin-document", "synopsis")?.locked,
    ).toBeUndefined();
    expect(
      schema.groups.find((g) => g.id === "builtin-story-timeline")?.label,
    ).toBe("Timeline");
    expect(loaded.project.config!.features?.synopsis).toBe(true);

    expect(loaded.resources).toHaveLength(1);
    const resource = loaded.resources[0] as unknown as {
      userMetadata?: Record<string, MetadataValue>;
      plaintext: string;
    };
    expect(resource.userMetadata?.synopsis).toBe("Opening scene.");
    expect(resource.plaintext).toBe("Body text.");
  });
});

// ─── FR8: load-path migration is value-preserving + idempotent ────────────────

describe("loadProjectFromDisk — FR8 migration safety + idempotency", () => {
  it("preserves stored values and stays idempotent across two full loads", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    const id = generateUUID();
    await writeSidecarFile(dir, id, {
      id,
      name: "Scene One",
      type: "text",
      slug: "scene-one",
      orderIndex: 0,
      folderId: null,
      userMetadata: {
        storyDate: "2024-04-05",
        pov: { id: "r9", name: "Hero" },
        synopsis: "A duel.",
        custom: "keep me",
      },
    });
    await fs.mkdir(path.join(dir, "resources", id), { recursive: true });
    await fs.writeFile(
      path.join(dir, "resources", id, "content.txt"),
      "Body text.",
      "utf8",
    );

    await loadProjectFromDisk(dir);
    const afterFirst = await readProjectRaw(dir);

    await loadProjectFromDisk(dir);
    const afterSecond = await readProjectRaw(dir);

    // A second load through the public entry point makes no further changes.
    expect(afterSecond).toEqual(afterFirst);

    const config = (afterSecond as { config: ProjectConfig }).config;
    // Migrated exactly once; opt-ins seeded from the data that exists.
    expect(config.metadataRevision).toBe(1);
    expect(config.features?.timeline).toBe(true);
    expect(config.features?.pov).toBe(true);
    expect(config.features?.synopsis).toBe(true);
    expect(config.features?.notes).toBeUndefined();

    // Every stored value survives the round trip untouched.
    const sidecar = await readSidecarRaw(dir, id);
    const meta = sidecar.userMetadata as Record<string, MetadataValue>;
    expect(meta.storyDate).toBe("2024-04-05");
    expect(meta.synopsis).toBe("A duel.");
    expect(meta.custom).toBe("keep me");
    expect((meta.pov as { name: string }).name).toBe("Hero");
  });
});

// ─── per-file lock (Feature 92, Task 13) ─────────────────────────────────────

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 25));

/** Holds the project.json file lock until `release()` is called. */
function holdFileLock(dir: string): {
  held: Promise<void>;
  release: () => void;
} {
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  let signal!: () => void;
  const held = new Promise<void>((r) => {
    signal = r;
  });
  void withFileLock(path.join(dir, PROJECT_FILENAME), async () => {
    signal();
    await gate;
  });
  return { held, release };
}

async function patchConfig(
  dir: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const p = path.join(dir, PROJECT_FILENAME);
  const proj = JSON.parse(await fs.readFile(p, "utf8")) as Project;
  proj.config = { ...proj.config, ...patch } as ProjectConfig;
  await fs.writeFile(p, JSON.stringify(proj, null, 2), "utf8");
}

describe("migrateProjectOnLoad — project.json file lock", () => {
  it("does not write while the project.json file lock is held", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    const before = await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8");
    const { held, release } = holdFileLock(dir);
    await held;
    const run = migrateProjectOnLoad(dir);
    await tick();
    expect(await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8")).toBe(
      before,
    );
    release();
    await run;
    expect((await readConfig(dir)).metadataRevision).toBe(1);
  });

  it("keeps a change made between the deciding read and the locked read", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    const outer = await acquireLock(dir);
    const run = migrateProjectOnLoad(dir);
    await tick(); // first read done; now waiting on the project lock
    await patchConfig(dir, { fontSize: "19px" });
    outer();
    await run;
    const config = (await readConfig(dir)) as ProjectConfig & {
      fontSize?: string;
    };
    expect(config.fontSize).toBe("19px");
    expect(
      findField(config.metadataSchema!, "builtin-document", "synopsis")?.locked,
    ).toBeUndefined();
  });

  it("writes nothing when no migration is needed", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: migratedSchema(),
      features: {},
      eventDateLabelsRenamed: true,
    });
    const before = await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8");
    await migrateProjectOnLoad(dir);
    expect(await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8")).toBe(
      before,
    );
  });
});

describe("getSchema — migration write under the file lock", () => {
  it("does not write while the project.json file lock is held", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    const before = await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8");
    const { held, release } = holdFileLock(dir);
    await held;
    const run = getSchema(dir);
    await tick();
    expect(await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8")).toBe(
      before,
    );
    release();
    await run;
    expect((await readConfig(dir)).metadataRevision).toBe(1);
  });

  it("keeps a change made between the deciding read and the locked read", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLockedSchema(),
    });
    const outer = await acquireLock(dir);
    const run = getSchema(dir);
    await tick();
    await patchConfig(dir, { fontSize: "19px" });
    outer();
    await run;
    expect(
      ((await readConfig(dir)) as ProjectConfig & { fontSize?: string })
        .fontSize,
    ).toBe("19px");
  });

  it("writes nothing when the schema needs no migration", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: migratedSchema(),
      eventDateLabelsRenamed: true,
    });
    const before = await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8");
    await getSchema(dir);
    expect(await fs.readFile(path.join(dir, PROJECT_FILENAME), "utf8")).toBe(
      before,
    );
  });
});

// ─── one-time "Event Date" rename (flexible-dates SR-24) ─────────────────────

/** A current schema still carrying the old default date labels. */
function oldLabelSchema(
  dateLabel = "Story Date",
  endLabel = "Story End Date",
): MetadataSchema {
  const schema = migratedSchema();
  const timeline = schema.groups[1];
  timeline.fields[0].label = dateLabel;
  timeline.fields[2].label = endLabel;
  return schema;
}

function dateLabels(schema: MetadataSchema): (string | undefined)[] {
  return ["storyDate", "storyEndDate"].map(
    (key) => findField(schema, "builtin-story-timeline", key)?.label,
  );
}

const loaders: [string, (dir: string) => Promise<unknown>][] = [
  ["migrateProjectOnLoad", migrateProjectOnLoad],
  ["getSchema", getSchema],
];

describe.each(loaders)("%s: Event Date label rename", (_name, load) => {
  it("renames the exact old labels and records that it ran", async () => {
    const dir = await makeProject({
      editorConfig: {},
      features: {},
      metadataSchema: oldLabelSchema(),
    });
    await load(dir);
    const config = await readConfig(dir);
    expect(dateLabels(config.metadataSchema!)).toEqual([
      "Event Date",
      "Event End Date",
    ]);
    expect(config.eventDateLabelsRenamed).toBe(true);
  });

  it("changes no key, value or other label", async () => {
    const schema = oldLabelSchema("story date", "Story End Date ");
    schema.groups[0].fields[0].label = "Story Date";
    schema.groups[1].fields[1].label = "Story End Date";
    const dir = await makeProject({
      editorConfig: {},
      features: {},
      metadataSchema: schema,
    });
    const id = generateUUID();
    await writeSidecarFile(dir, id, {
      userMetadata: { storyDate: "Story Date" },
    });
    await load(dir);
    const config = await readConfig(dir);
    expect(config.metadataSchema).toEqual(schema);
    expect(config.eventDateLabelsRenamed).toBe(true);
    expect((await readSidecarRaw(dir, id)).userMetadata).toEqual({
      storyDate: "Story Date",
    });
  });

  it("keeps a later rename back to the old labels", async () => {
    const dir = await makeProject({
      editorConfig: {},
      features: {},
      metadataSchema: oldLabelSchema(),
    });
    await load(dir);
    const config = await readConfig(dir);
    await patchConfig(dir, { metadataSchema: oldLabelSchema() });
    await load(dir);
    const after = await readConfig(dir);
    expect(dateLabels(after.metadataSchema!)).toEqual([
      "Story Date",
      "Story End Date",
    ]);
    expect(after.metadataRevision).toBe(config.metadataRevision);
  });

  it("records nothing for a schema-less project, so a later label is renamed", async () => {
    const dir = await makeProject({ editorConfig: {}, features: {} });
    await load(dir);
    expect((await readConfig(dir)).eventDateLabelsRenamed).toBeUndefined();

    // An older build writes a schema carrying the old labels.
    await patchConfig(dir, { metadataSchema: oldLabelSchema() });
    await load(dir);
    expect(dateLabels((await readConfig(dir)).metadataSchema!)).toEqual([
      "Event Date",
      "Event End Date",
    ]);
  });
});

describe("Event Date rename record", () => {
  it("survives project normalisation", async () => {
    const dir = await makeProject({
      editorConfig: {},
      metadataSchema: oldLabelSchema(),
    });
    await migrateProjectOnLoad(dir);
    expect((await loadProject(dir)).config?.eventDateLabelsRenamed).toBe(true);
    expect((await loadProjectConfig(dir)).eventDateLabelsRenamed).toBe(true);
  });

  it("is not added by normalisation when absent", async () => {
    const dir = await makeProject({ editorConfig: {} });
    expect(await loadProjectConfig(dir)).not.toHaveProperty(
      "eventDateLabelsRenamed",
    );
  });
});
