import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createMemoryAdapter } from "../../src/lib/models/memoryAdapter";
import { getStorageAdapter, setStorageAdapter } from "../../src/lib/models/io";
import type { TipTapDocument } from "../../src/lib/models/types";
import {
  persistResourceContent,
  tiptapToPlainText,
  plainTextToTiptap,
  loadResourceContent,
} from "../../src/lib/tiptap-utils";
import { generateUUID } from "../../src/lib/models/uuid";
import { workspaceEncryptionAdapter } from "../../src/lib/models/crypto/workspace-adapter";
import { writeProjectMarker } from "../../src/lib/models/crypto/project-marker";
import { ProjectLockedError } from "../../src/lib/models/crypto/adapter-selection";
import { TipTapDocumentSchema } from "../../src/lib/models/schemas";

describe("tiptap-utils (T015)", () => {
  beforeEach(() => {
    const mem = createMemoryAdapter();
    setStorageAdapter(mem);
  });

  describe("hard breaks", () => {
    const brokenDoc = (...tail: TipTapDocument["content"]): TipTapDocument => ({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "roses are red" },
            { type: "hardBreak" },
            { type: "text", text: "violets are blue" },
            ...tail,
          ],
        },
      ],
    });

    it("contributes a newline", () => {
      expect(tiptapToPlainText(brokenDoc())).toBe(
        "roses are red\nviolets are blue",
      );
    });

    it("is trimmed with the other trailing newlines", () => {
      expect(tiptapToPlainText(brokenDoc({ type: "hardBreak" }))).toBe(
        "roses are red\nviolets are blue",
      );
    });

    async function seed(doc: unknown, contentTxt: string) {
      const projectRoot = "/proj-" + generateUUID();
      const resourceId = generateUUID();
      const dir = `${projectRoot}/resources/${resourceId}`;
      const adapter = getStorageAdapter();
      await adapter.mkdir(dir, { recursive: true });
      await adapter.writeFile(
        `${dir}/content.tiptap.json`,
        JSON.stringify(doc),
        "utf8",
      );
      await adapter.writeFile(`${dir}/content.txt`, contentTxt, "utf8");
      return { projectRoot, resourceId, dir };
    }

    it("reads the document's text over a content.txt saved with the words joined, without rewriting it", async () => {
      const stale = "roses are redviolets are blue";
      const { projectRoot, resourceId, dir } = await seed(brokenDoc(), stale);

      const loaded = await loadResourceContent(projectRoot, resourceId);

      expect(loaded.plainText).toBe("roses are red\nviolets are blue");
      expect(
        await getStorageAdapter().readFile(`${dir}/content.txt`, "utf8"),
      ).toBe(stale);
    });

    it("keeps content.txt for a document with no break, and for a stored {}", async () => {
      const plain = await seed(
        {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "doc" }] },
          ],
        },
        "as stored",
      );
      const legacy = await seed({}, "as stored");

      for (const { projectRoot, resourceId } of [plain, legacy]) {
        const loaded = await loadResourceContent(projectRoot, resourceId);
        expect(loaded.plainText).toBe("as stored");
      }
    });
  });

  it("converts tiptap doc to plain text and back", () => {
    const doc: TipTapDocument = {
      type: "doc",
      content: [
        { type: "heading", content: [{ type: "text", text: "Title" }] },
        { type: "paragraph", content: [{ type: "text", text: "First line" }] },
        { type: "paragraph", content: [{ type: "text", text: "Second line" }] },
      ],
    };

    const plain = tiptapToPlainText(doc);
    expect(plain).toContain("Title");
    expect(plain).toContain("First line");

    const round = plainTextToTiptap(plain);
    expect(round.type).toBe("doc");
    expect(round.content.length).toBeGreaterThan(0);
  });

  it("extracts text from table cells in word-count (T015-table)", () => {
    const doc: TipTapDocument = {
      type: "doc",
      content: [
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableHeader",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Name" }],
                    },
                  ],
                },
                {
                  type: "tableHeader",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Role" }],
                    },
                  ],
                },
              ],
            },
            {
              type: "tableRow",
              content: [
                {
                  type: "tableCell",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Gandalf" }],
                    },
                  ],
                },
                {
                  type: "tableCell",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Wizard" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const plain = tiptapToPlainText(doc);
    expect(plain).toContain("Name");
    expect(plain).toContain("Role");
    expect(plain).toContain("Gandalf");
    expect(plain).toContain("Wizard");
  });

  it("persists both tiptap and plain text forms to disk and can load them", async () => {
    const projectRoot = "/proj-" + generateUUID();
    const resourceId = generateUUID();
    const doc: TipTapDocument = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "hello world" }] },
      ],
    };

    await persistResourceContent(projectRoot, resourceId, doc);

    const loaded = await loadResourceContent(projectRoot, resourceId);
    expect(loaded.plainText).toBe("hello world");
    expect(loaded.tiptap).toBeDefined();
  });

  describe("loadResourceContent — locked-access fail-closed", () => {
    const previousAdapter = getStorageAdapter();

    afterEach(() => {
      setStorageAdapter(previousAdapter);
    });

    it("rejects with ProjectLockedError instead of degrading to an empty result", async () => {
      const base = createMemoryAdapter();
      setStorageAdapter(base);

      const tenantRoot = "/ws-locked";
      const projectId = generateUUID();
      const projectRoot = `${tenantRoot}/${projectId}`;
      const resourceId = generateUUID();
      const doc: TipTapDocument = {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "hello world" }],
          },
        ],
      };

      // Persist content while the project is still (nominally) reachable,
      // then mark it as an opted-in encrypted project — the on-disk state a
      // real locked project is in.
      await persistResourceContent(projectRoot, resourceId, doc);
      await writeProjectMarker(projectRoot, base);

      // No keyring at all — the "workspace is locked" case `adapterFor`
      // must fail closed on, exercised through the real routed adapter
      // rather than a hand-thrown stand-in.
      const routed = workspaceEncryptionAdapter(base, tenantRoot, null);
      setStorageAdapter(routed);

      await expect(
        loadResourceContent(projectRoot, resourceId),
      ).rejects.toBeInstanceOf(ProjectLockedError);
    });
  });
});

/**
 * Zod strips undeclared keys rather than rejecting them, so a field missing
 * from `TipTapNodeSchema` is silently dropped from the parsed result. While
 * `text` and `marks` were undeclared, parsing a document discarded all of its
 * prose and formatting — and ProseMirror rejects a text node with no `text` as
 * `Invalid text node in JSON`.
 */
describe("TipTapDocumentSchema preserves node content", () => {
  it("keeps text and marks through a parse rather than stripping them", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { id: "p1", textAlign: null },
          content: [
            { type: "text", marks: [{ type: "bold" }], text: "Paragraph one." },
          ],
        },
      ],
    };

    // `TipTapDocumentSchema` is declared `z.ZodTypeAny` (it is recursive), so
    // `parse` widens to `unknown`; assert against the document type.
    const parsed = TipTapDocumentSchema.parse(doc) as TipTapDocument;
    const textNode = parsed.content[0].content?.[0];

    expect(parsed).toEqual(doc);
    expect(textNode?.text).toBe("Paragraph one.");
    expect(textNode?.marks).toEqual([{ type: "bold" }]);
  });

  it("still rejects an empty object, which is not a document", () => {
    expect(TipTapDocumentSchema.safeParse({}).success).toBe(false);
  });
});
