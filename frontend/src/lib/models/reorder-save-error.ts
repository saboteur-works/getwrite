/**
 * @module reorder-save-error
 * The refusal a reorder raises when some of it could not be saved. A leaf
 * module, so client transports can raise and recognise it without importing
 * the server-side cores.
 */

/**
 * Thrown after a reorder's saves when one or more folders or resources could
 * not be saved. The others were saved; `failedIds` names the ones that were
 * not (note_51c813c1, D-64).
 */
export class ReorderSaveError extends Error {
  readonly failedIds: string[];
  /** A message about the saved part of the move, for the writer. */
  notice?: string;

  constructor(failedIds: string[]) {
    super(`Could not save the new order for ${failedIds.length} item(s).`);
    this.name = "ReorderSaveError";
    this.failedIds = failedIds;
  }
}
