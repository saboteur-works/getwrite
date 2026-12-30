import { TipTapDocument, TipTapNode } from "./models";

/**
 * Offsets into the result are used across the app. Code that walks a document
 * to make or resolve one must count what this counts: every text character,
 * one `\n` for a `hardBreak` and one after each paragraph or heading.
 */
function extractTextFromNode(node: TipTapNode): string {
  if (node.type === "hardBreak") return "\n";
  let out = "";
  if ((node as any).text) out += (node as any).text;
  if (node.content) {
    for (const c of node.content) out += extractTextFromNode(c);
  }
  if (node.type === "paragraph" || node.type === "heading") out += "\n";
  return out;
}

/** Convert a TipTap document to plain text. Safe to use in client components. */
export function tiptapToPlainText(doc: TipTapDocument): string {
  return doc.content.map(extractTextFromNode).join("").replace(/\n+$/g, "");
}

function holdsHardBreak(node: TipTapNode): boolean {
  return node.type === "hardBreak" || (node.content ?? []).some(holdsHardBreak);
}

/**
 * The text of a stored document that holds a `hardBreak`, else `undefined`.
 * A `content.txt` saved while a break added nothing has the words either side
 * of it joined, so readers use this in its place when it is defined. Anything
 * that is not a document (a legacy `{}`) is `undefined`.
 */
export function hardBreakText(stored: unknown): string | undefined {
  const doc = stored as Partial<TipTapDocument> | null | undefined;
  if (doc?.type !== "doc" || !Array.isArray(doc.content)) return undefined;
  if (!doc.content.some(holdsHardBreak)) return undefined;
  return tiptapToPlainText(doc as TipTapDocument);
}

/** Convert plain text into a minimal TipTap document (one paragraph per line). Safe to use in client components. */
export function plainTextToTiptap(plain: string): TipTapDocument {
  const lines = plain.split(/\r?\n/);
  const content: TipTapNode[] = lines.map((l) => ({
    type: "paragraph",
    content: l === "" ? [] : [{ type: "text", text: l }],
  }));
  return { type: "doc", content };
}
