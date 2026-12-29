/**
 * @module delete-errors
 * Why a delete did not happen. A leaf module, so client transports can raise
 * and recognise these without importing the server-side cores.
 */

/** HTTP error code a delete route sends with a refusal. */
export const DELETE_REFUSED_CODE = "delete-refused";

/**
 * A delete that was refused before anything was deleted. The message is shown
 * to the writer as it is, so it names files by their path inside the project
 * only, never an absolute one.
 */
export class DeleteRefusedError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "DeleteRefusedError";
  }
}

/** A delete route's answer to a refusal. */
export function respondDeleteRefused(error: DeleteRefusedError): Response {
  return new Response(
    JSON.stringify({ error: error.message, code: DELETE_REFUSED_CODE }),
    { status: 409, headers: { "Content-Type": "application/json" } },
  );
}

/** The folder named for deletion does not exist. */
export class FolderToDeleteNotFoundError extends Error {
  constructor(folderId: string) {
    super(`Folder not found: ${folderId}`);
    this.name = "FolderToDeleteNotFoundError";
  }
}
