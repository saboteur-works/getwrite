import { readFile, writeFile, mkdir } from "./models/io";
import { TipTapDocument } from "./models";
import {
  hardBreakText,
  tiptapToPlainText,
  plainTextToTiptap,
} from "./tiptap-text";
import { isLockedAccessError } from "./models/locked-access";
export { tiptapToPlainText, plainTextToTiptap };

/**
 * Persist both TipTap JSON and plain text forms for a resource.
 * Writes to: <projectRoot>/resources/<resourceId>/content.tiptap.json
 * and      <projectRoot>/resources/<resourceId>/content.txt
 */
export async function persistResourceContent(
  projectRoot: string,
  resourceId: string,
  doc: TipTapDocument,
): Promise<void> {
  const base = `${projectRoot}/resources/${resourceId}`;
  await mkdir(base, { recursive: true });
  const tiptapPath = `${base}/content.tiptap.json`;
  const plainPath = `${base}/content.txt`;
  await writeFile(tiptapPath, JSON.stringify(doc, null, 2), "utf8");
  const plain = tiptapToPlainText(doc);
  await writeFile(plainPath, plain, "utf8");
  // Enqueue background indexing without creating a static dependency cycle.
  // Use dynamic import so module graphs remain acyclic at load time.
  try {
    setImmediate(() => {
      import("./models/indexer-queue")
        .then((m) => m.enqueueIndex(projectRoot, resourceId))
        .catch(() => {
          /* ignore enqueue errors */
        });
    });
  } catch {
    // ignore
  }
}

/**
 * For readers of `content.txt` alone: the text to use in its place when the
 * stored document holds a hard break (see `hardBreakText`), else `undefined`.
 * Reads only. A document that is missing gives `undefined`; one that cannot be
 * read or parsed also does, with a warning, so the caller keeps `content.txt`.
 *
 * @throws A locked-access error when the project is locked or keyless.
 */
export async function readHardBreakText(
  resourceDir: string,
): Promise<string | undefined> {
  try {
    const raw = await readFile(`${resourceDir}/content.tiptap.json`, "utf8");
    // Skips the parse for the usual document, which has no break.
    if (!raw.includes('"hardBreak"')) return undefined;
    return hardBreakText(JSON.parse(raw));
  } catch (err) {
    if (isLockedAccessError(err)) throw err;
    if ((err as { code?: unknown }).code !== "ENOENT") {
      console.warn(
        `[content] document in ${resourceDir} unreadable: using content.txt`,
      );
    }
    return undefined;
  }
}

/**
 * Load TipTap JSON and plain text if present. Returns object with both fields.
 * The plain text is `content.txt`, or is derived from the document when that
 * file is missing or the document holds a hard break. Nothing is rewritten.
 */
export async function loadResourceContent(
  projectRoot: string,
  resourceId: string,
): Promise<{ tiptap?: TipTapDocument; plainText?: string }> {
  const base = `${projectRoot}/resources/${resourceId}`;
  const tiptapPath = `${base}/content.tiptap.json`;
  const plainPath = `${base}/content.txt`;
  const result: { tiptap?: TipTapDocument; plainText?: string } = {};
  try {
    const raw = await readFile(tiptapPath, "utf8");
    result.tiptap = JSON.parse(raw) as TipTapDocument;
  } catch (err) {
    // A locked-access failure (encrypted project: workspace locked, or the
    // keyring holds no key for it) is not "content missing" — degrading to
    // the empty-result fallback here would let a caller believe the resource
    // has no content instead of learning it cannot be read right now.
    if (isLockedAccessError(err)) throw err;
    // ignore
  }
  try {
    result.plainText = await readFile(plainPath, "utf8");
  } catch (err) {
    if (isLockedAccessError(err)) throw err;
    // if plain missing but tiptap present, derive
    if (result.tiptap) result.plainText = tiptapToPlainText(result.tiptap);
  }
  result.plainText = hardBreakText(result.tiptap) ?? result.plainText;
  return result;
}

export default {
  tiptapToPlainText,
  plainTextToTiptap,
  persistResourceContent,
  loadResourceContent,
};
