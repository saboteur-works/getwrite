/**
 * Unit tests for POST /api/resource (resource creation, 29-route tenant
 * enforcement, Batch F).
 *
 * Exercises the actual route `POST` handler against a `projectId`-scoped
 * `GETWRITE_PROJECTS_DIR`, per the pattern established in `tags-api.test.ts`.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateUUID } from "../../src/lib/models/uuid";
import { removeDirRetry } from "./helpers/fs-utils";
import { ProjectLockedError } from "../../src/lib/models/crypto/adapter-selection";
import * as resourceCrudCore from "../../src/lib/models/resource-crud-core";
import { SOURCE_NOT_EXCLUDED_MESSAGES } from "../../src/lib/models/saved-defaults-core";

const tmpDirs: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await removeDirRetry(dir);
  }
});

async function makeTmpProjectsDir(): Promise<{
  projectsDir: string;
  projectId: string;
  projectPath: string;
}> {
  const projectsDir = await fs.mkdtemp(
    path.join(os.tmpdir(), "gw-resource-route-"),
  );
  tmpDirs.push(projectsDir);
  const projectId = generateUUID();
  const projectPath = path.join(projectsDir, projectId);
  await fs.mkdir(projectPath, { recursive: true });
  // Create refuses a directory with no project.json (note_15ea8496).
  await fs.writeFile(
    path.join(projectPath, "project.json"),
    JSON.stringify({
      id: projectId,
      name: "Test",
      createdAt: "2026-01-01T00:00:00.000Z",
    }),
  );
  return { projectsDir, projectId, projectPath };
}

async function withProjectsDirEnv<T>(
  projectsDir: string,
  fn: () => Promise<T>,
): Promise<T> {
  const originalEnv = process.env.GETWRITE_PROJECTS_DIR;
  process.env.GETWRITE_PROJECTS_DIR = projectsDir;
  try {
    return await fn();
  } finally {
    process.env.GETWRITE_PROJECTS_DIR = originalEnv;
  }
}

describe("POST /api/resource/[resource-id] delete refusals", () => {
  it("answers 409 with a message naming project.json when it cannot be read", async () => {
    const { projectsDir, projectId, projectPath } = await makeTmpProjectsDir();
    await withProjectsDirEnv(projectsDir, async () => {
      await fs.writeFile(path.join(projectPath, "project.json"), "{broken");
      const resourceId = generateUUID();
      const { POST } =
        await import("../../app/api/resource/[resource-id]/route");

      const res = await POST(
        new Request(`http://localhost/api/resource/${resourceId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", projectId }),
        }) as never,
        { params: Promise.resolve({ "resource-id": resourceId }) },
      );

      expect(res.status).toBe(409);
      const text = await res.text();
      expect(JSON.parse(text)).toMatchObject({
        code: "delete-refused",
        error: expect.stringContaining("project.json") as string,
      });
      expect(text).not.toContain(projectsDir);
    });
  });
});

describe("createResourceCore — blank create regression (Feature 73, Task 1)", () => {
  it("persists no resourceSubtype key even when the request carries one", async () => {
    const { projectsDir, projectId, projectPath } = await makeTmpProjectsDir();
    await withProjectsDirEnv(projectsDir, async () => {
      const resource = await resourceCrudCore.createResourceCore(projectId, {
        name: "Stray",
        type: "text",
        text: { plainText: "body" },
        resourceSubtype: "Scene",
      } as never);
      const sidecar = JSON.parse(
        await fs.readFile(
          path.join(projectPath, "meta", `resource-${resource.id}.meta.json`),
          "utf8",
        ),
      ) as Record<string, unknown>;
      expect(sidecar).not.toHaveProperty("resourceSubtype");
      expect(sidecar.name).toBe("Stray");
    });
  });
});

describe("POST /api/resource (projectId-based)", () => {
  it("resolves projectId to the on-disk project and persists the resource", async () => {
    const { projectsDir, projectId, projectPath } = await makeTmpProjectsDir();
    await withProjectsDirEnv(projectsDir, async () => {
      const { POST } = await import("../../app/api/resource/route");
      const res = await POST(
        new Request("http://localhost/api/resource", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            resourceData: {
              name: "New Scene",
              type: "text",
              text: { plainText: "Once upon a time" },
            },
          }),
        }) as never,
      );

      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        success: boolean;
        resource: { id: string };
      };
      expect(body.success).toBe(true);

      const sidecarPath = path.join(
        projectPath,
        "meta",
        `resource-${body.resource.id}.meta.json`,
      );
      await expect(fs.stat(sidecarPath)).resolves.toBeDefined();
    });
  });

  it.each([
    { type: "image", image: { file: "../x.png" } },
    { type: "audio", audio: { file: "a/b.mp3" } },
  ])(
    "refuses a media file name that is not a bare file name (%#), writing nothing",
    async (media) => {
      const { projectsDir, projectId, projectPath } =
        await makeTmpProjectsDir();
      await withProjectsDirEnv(projectsDir, async () => {
        const { POST } = await import("../../app/api/resource/route");
        const res = await POST(
          new Request("http://localhost/api/resource", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              projectId,
              resourceData: { name: "Media", ...media },
            }),
          }) as never,
        );

        expect(res.status).toBe(400);
        await expect(
          fs.readdir(path.join(projectPath, "meta")),
        ).rejects.toThrow();
      });
    },
  );

  it("returns the uniform 400 when projectId is not a well-formed UUID", async () => {
    const { projectsDir } = await makeTmpProjectsDir();
    await withProjectsDirEnv(projectsDir, async () => {
      const { POST } = await import("../../app/api/resource/route");
      const res = await POST(
        new Request("http://localhost/api/resource", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: "../../etc/passwd",
            resourceData: { name: "Scene", type: "text" },
          }),
        }) as never,
      );

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toBe("Invalid projectId");
    });
  });

  it("returns 404 and writes nothing when no project exists for a well-formed projectId (note_15ea8496)", async () => {
    const { projectsDir } = await makeTmpProjectsDir();
    const missingProjectId = generateUUID();
    await withProjectsDirEnv(projectsDir, async () => {
      const { POST } = await import("../../app/api/resource/route");
      const res = await POST(
        new Request("http://localhost/api/resource", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: missingProjectId,
            resourceData: { name: "Probe", type: "folder" },
          }),
        }) as never,
      );

      expect(res.status).toBe(404);
      await expect(
        fs.stat(path.join(projectsDir, missingProjectId)),
      ).rejects.toMatchObject({ code: "ENOENT" });
    });
  });

  it("maps a ProjectLockedError from createResourceCore to 401 instead of the route's fixed 500 shape (Feature 54, Task 16)", async () => {
    const { projectsDir, projectId } = await makeTmpProjectsDir();
    await withProjectsDirEnv(projectsDir, async () => {
      vi.spyOn(resourceCrudCore, "createResourceCore").mockRejectedValue(
        new ProjectLockedError(projectId),
      );

      const { POST } = await import("../../app/api/resource/route");
      const res = await POST(
        new Request("http://localhost/api/resource", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            resourceData: {
              name: "New Scene",
              type: "text",
              text: { plainText: "Once upon a time" },
            },
          }),
        }) as never,
      );

      expect(res.status).toBe(401);
    });
  });
});

describe("POST /api/resource Source seeding notice (Feature 102, Task 29, FR-27)", () => {
  const post = async (projectId: string): Promise<Response> => {
    const { POST } = await import("../../app/api/resource/route");
    return POST(
      new Request("http://localhost/api/resource", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          resourceData: {
            name: "Interview",
            type: "source",
            text: { plainText: "words" },
          },
        }),
      }) as never,
    );
  };

  it("seeds the Source and carries no notice when there is room", async () => {
    const { projectsDir, projectId, projectPath } = await makeTmpProjectsDir();
    await withProjectsDirEnv(projectsDir, async () => {
      const res = await post(projectId);
      const body = (await res.json()) as {
        resource: { id: string };
        notice?: string;
      };
      expect(res.status).toBe(200);
      expect(body.notice).toBeUndefined();
      const project = JSON.parse(
        await fs.readFile(path.join(projectPath, "project.json"), "utf8"),
      ) as { config: { compileDefaults: { excludedResourceIds: string[] } } };
      expect(project.config.compileDefaults.excludedResourceIds).toEqual([
        body.resource.id,
      ]);
    });
  });

  it("at the 5000-id cap returns 200 with the resource and a visible notice", async () => {
    const { projectsDir, projectId, projectPath } = await makeTmpProjectsDir();
    await fs.writeFile(
      path.join(projectPath, "project.json"),
      JSON.stringify({
        id: projectId,
        name: "Test",
        createdAt: "2026-01-01T00:00:00.000Z",
        config: {
          compileDefaults: {
            excludedResourceIds: Array.from({ length: 5000 }, () =>
              generateUUID(),
            ),
          },
        },
      }),
    );
    await withProjectsDirEnv(projectsDir, async () => {
      const res = await post(projectId);
      const body = (await res.json()) as {
        success: boolean;
        resource: { id: string; type: string };
        notice?: string;
      };
      expect(res.status).toBe(200);
      expect(body.resource.type).toBe("source");
      expect(body.notice).toBe(SOURCE_NOT_EXCLUDED_MESSAGES.atCap);
    });
  });
});
