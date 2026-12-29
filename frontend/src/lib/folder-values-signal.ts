/**
 * @module folder-values-signal
 *
 * Says that stored folder field values changed other than through the view
 * holding them (a field key rename), so a reader reads them again. A counter
 * with subscribers, for `useSyncExternalStore`; no React or Redux.
 */
let version = 0;
const listeners = new Set<() => void>();

export function notifyFolderValuesChanged(): void {
  version += 1;
  for (const listener of listeners) listener();
}

export function subscribeToFolderValues(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getFolderValuesVersion(): number {
  return version;
}
