/**
 * Integration tests for the multi-resource DOCX compile route.
 *
 * Requests are scoped by a server-validated `projectId`, resolved against
 * `GETWRITE_PROJECTS_DIR` (Task 2 of the 29-route tenant enforcement
 * feature) rather than a client-supplied `projectPath`.
 *
 * Runs in the node environment so Request/Response come from undici.
 */
// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { removeDirRetry } from "./helpers/fs-utils";

import { afterEach, describe, expect, it } from "vitest";
import JSZip from "jszip";

import { POST } from "../../app/api/compile/docx/route";
import { generateUUID } from "../../src/lib/models/uuid";
import type { JSONContent } from "@tiptap/core";

const tmpDirs: string[] = [];

afterEach(async () => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await removeDirRetry(dir);
  }
});

async function makeProjectsDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "gw-docx-compile-"));
  tmpDirs.push(dir);
  return dir;
}

async function withProjectsDir<T>(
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

async function writeResource(
  projectPath: string,
  id: string,
  doc: JSONContent,
  plainText: string,
): Promise<void> {
  const dir = path.join(projectPath, "resources", id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(
    path.join(dir, "content.tiptap.json"),
    JSON.stringify(doc),
    "utf8",
  );
  await fs.writeFile(path.join(dir, "content.txt"), plainText, "utf8");
}

function paragraphDoc(text: string): JSONContent {
  return {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  };
}

function compileRequest(body: unknown): Request {
  return new Request("http://localhost/api/compile/docx", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/compile/docx", () => {
  it("compiles a resource into a downloadable .docx", async () => {
    const projectsDir = await makeProjectsDir();
    const projectId = generateUUID();
    const projectPath = path.join(projectsDir, projectId);
    await writeResource(
      projectPath,
      "00000000-0000-4000-8000-000000000001",
      paragraphDoc("hello there"),
      "hello there",
    );

    const res = await withProjectsDir(projectsDir, () =>
      POST(
        compileRequest({
          projectId,
          resourceIds: ["00000000-0000-4000-8000-000000000001"],
          resources: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              name: "Chapter One",
              type: "text",
            },
          ],
          includeHeaders: true,
          projectName: "My Novel",
        }) as never,
      ),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("my-novel.docx");
    const buf = await res.arrayBuffer();
    expect(buf.byteLength).toBeGreaterThan(0);
  });

  it("starts a new line at a hard break with no added gap, over a content.txt saved without it", async () => {
    const projectsDir = await makeProjectsDir();
    const projectId = generateUUID();
    const id = "00000000-0000-4000-8000-000000000001";
    await writeResource(
      path.join(projectsDir, projectId),
      id,
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "roses are red" },
              { type: "hardBreak" },
              { type: "text", text: "violets are blue" },
            ],
          },
        ],
      },
      "roses are redviolets are blue",
    );

    const res = await withProjectsDir(projectsDir, () =>
      POST(
        compileRequest({
          projectId,
          resourceIds: [id],
          resources: [{ id, name: "Poem", type: "text" }],
          includeHeaders: false,
          projectName: "Poems",
        }) as never,
      ),
    );

    const zip = await JSZip.loadAsync(await res.arrayBuffer());
    const xml = (await zip.file("word/document.xml")?.async("string")) ?? "";
    const paragraphs = xml.match(/<w:p>[\s\S]*?<\/w:p>/g) ?? [];
    expect(paragraphs).toHaveLength(2);
    for (const paragraph of paragraphs) {
      expect(paragraph).toMatch(/w:after="0"/);
      expect(paragraph).toMatch(/w:before="0"/);
    }
    expect(paragraphs[0]).toContain("roses are red<");
    expect(paragraphs[1]).toContain("violets are blue<");
  });

  it("returns the uniform 400 when projectId is not a well-formed UUID", async () => {
    const projectsDir = await makeProjectsDir();

    const res = await withProjectsDir(projectsDir, () =>
      POST(
        compileRequest({
          projectId: "not-a-uuid",
          resourceIds: [],
          resources: [],
          includeHeaders: true,
          projectName: "Malicious",
        }) as never,
      ),
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("Invalid projectId");
  });
});
