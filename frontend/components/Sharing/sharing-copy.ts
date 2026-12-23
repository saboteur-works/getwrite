import type {
  GetSharingLimitsResult,
  SharingLimitKey,
} from "../../src/lib/desktop-bridge";

/**
 * All user-visible sharing strings (Feature 75), used verbatim from
 * `specs/features/home-network-sharing.md`. The owner reviewed this copy on
 * 2026-10-09 and changed two strings (the unencrypted-HTTP statement and the
 * interim exposure note); the rest was accepted as written.
 */

/** FR-20: shown to a device that is not paired. */
export const NOT_PAIRED_EXPLANATION =
  "This device is not paired. On your computer, open GetWrite, turn on sharing, and enter the code shown there.";

/** FR-19: the code does not match. */
export const PAIRING_CODE_WRONG =
  "That code is not right. Check the code on your computer and try again.";

/** FR-19: the code is expired, used up, or pairing is locked. */
export const PAIRING_CODE_UNUSABLE =
  "That code can no longer be used. Show a new code on your computer and try again.";

/** FR-19: the request failed or the reply was not understood; says nothing about the code. */
export const PAIRING_UNREACHABLE =
  "Could not reach GetWrite. Check your connection and try again.";

/** Pairing screen heading, field label and submit button. */
export const PAIRING_HEADING = "Pair this device";
export const PAIRING_CODE_LABEL = "Pairing code";
export const PAIRING_SUBMIT = "Pair";
export const PAIRING_SUBMITTING = "Pairing…";

// ---------------------------------------------------------------------------
// Desktop sharing controls (Task 20). Strings marked "spec" come from the
// spec, verbatim; strings marked "working copy" were this task's own wording.
// The owner reviewed both kinds on 2026-10-09 (see the note at the top).
// ---------------------------------------------------------------------------

/** FR-7(a), spec. */
export const SHARING_STATEMENT_UNENCRYPTED =
  "Sharing uses unencrypted HTTP. Enable it only on a network you trust.";

/** FR-7(b), spec. */
export const SHARING_STATEMENT_AVAILABILITY =
  "Your other devices can reach your projects only while GetWrite is running and this computer is awake, and the device is on the same network.";

/** FR-6, spec: shown instead of a blank address list. */
export const NO_NETWORK_ADDRESS = "No network address found.";

/** FR-6, task wording: the state text while sharing is in effect. */
export const SHARING_IS_ON = "Sharing is on";

/** Working copy. */
export const SHARING_HEADING = "Home network sharing";
/** Working copy. */
export const SHARING_SWITCH_LABEL = "Share my projects on this network";
/** Working copy. */
export const SHARING_IS_OFF = "Sharing is off";
/** Working copy: heading of the address list. */
export const SHARING_ADDRESSES_HEADING =
  "Open one of these on your other devices";
/** Working copy: shown once the setting is recorded and a restart is due. */
export const SHARING_RESTART_TO_APPLY =
  "Your sharing change is saved. Restart to apply it.";
/** Working copy: shown before the relaunch call is made (FR-4). */
export const SHARING_RESTARTING =
  "Restarting GetWrite now. This window will close and reopen.";
/** Working copy. */
export const SHARING_RESTART_BUTTON = "Restart now";
/** Working copy: FR-24, shown when hosted auth blocks sharing. */
export const SHARING_BLOCKED_BY_HOSTED_AUTH =
  "Sharing stays off because this install uses hosted sign-in. Sharing and hosted sign-in never run together.";
/** Working copy: a code cannot be made while sharing is not in effect. */
export const SHARING_WRONG_STATE =
  "A pairing code can be made only while sharing is on. Restart to apply your change first.";
/** Working copy: the status could not be read. */
export const SHARING_STATUS_ERROR = "Could not read the sharing settings.";
/** Working copy: the setting could not be recorded. */
export const SHARING_CHANGE_ERROR = "Could not change the sharing setting.";
/** Working copy: the relaunch call failed. */
export const SHARING_RESTART_ERROR = "Could not restart GetWrite.";
/** Working copy: generating a code failed. */
export const SHARING_CODE_ERROR = "Could not make a pairing code.";
/** Working copy. */
export const PAIRING_CODE_HEADING = "Pairing code";
/** Working copy. */
export const PAIRING_CODE_GENERATE = "Show a pairing code";
/** Working copy. */
export const PAIRING_CODE_GENERATE_NEW = "Generate a new code";
/** Working copy: prefix of the countdown, followed by m:ss. */
export const PAIRING_CODE_EXPIRES_IN = "Expires in";
/** Working copy: the expired state. */
export const PAIRING_CODE_EXPIRED =
  "This code has expired. Generate a new one to pair a device.";
/** Working copy: live-region announcements. */
export const PAIRING_CODE_ANNOUNCE_GENERATED = "Pairing code generated.";
export const PAIRING_CODE_ANNOUNCE_EXPIRED = "Pairing code expired.";

// ---------------------------------------------------------------------------
// Paired devices (Feature 76, Task 7). "Spec" strings are from
// `specs/features/paired-device-management.md` FR-22, verbatim. Everything
// marked "Working copy" is wording this task added, not in the spec, and is
// awaiting owner confirmation at the exercise stage.
// ---------------------------------------------------------------------------

/** Spec. */
export const PAIRED_DEVICES_HEADING = "Paired devices";
/** Spec. */
export const PAIRED_DEVICES_EMPTY = "No devices are paired.";
/** Spec. */
export const PAIRED_DEVICES_UNREADABLE =
  "The list of paired devices cannot be read, so every other device is refused until it is repaired.";
/**
 * The unreadable text shown while sharing is not running, when nothing is
 * being refused: off, or on and waiting for a restart (OQ-17, OQ-18, FR-22).
 */
export const PAIRED_DEVICES_UNREADABLE_SHARING_OFF =
  "The list of paired devices cannot be read. When sharing is turned on, every other device will be refused until it is repaired.";
/** Spec: the location sentence; the path comes from the app at runtime. */
export function pairedDeviceLocation(path: string): string {
  return `The file is in ${path}.`;
}
/** Spec: the row action. */
export const PAIRED_DEVICE_RENAME = "Rename";
/** Spec. */
export const PAIRED_DEVICE_RENAME_ERROR = "Could not rename this device.";
/** Spec. */
export const PAIRED_DEVICE_ALREADY_GONE = "This device was already removed.";

/** Working copy: the list read failed (neither empty nor unreadable). */
export const PAIRED_DEVICES_LOAD_ERROR =
  "Could not read the list of paired devices.";
/** Working copy: shown while the first read is in flight. */
export const PAIRED_DEVICES_LOADING = "Reading paired devices…";
/** Working copy: rename form buttons. */
export const PAIRED_DEVICE_SAVE = "Save";
export const PAIRED_DEVICE_CANCEL = "Cancel";
/** Working copy: visible label of the rename field. */
export const PAIRED_DEVICE_NAME_LABEL = "Device name";
/** Working copy: the paired date, as the row shows it. */
export function pairedDevicePairedOn(formattedDate: string): string {
  return `Paired ${formattedDate}`;
}
/** Working copy: accessible name of a row's rename button. */
export function pairedDeviceRenameLabel(name: string): string {
  return `${PAIRED_DEVICE_RENAME} ${name}`;
}
/** Working copy: the same, when another device has the same name. */
export function pairedDeviceRenameLabelWithDate(
  name: string,
  formattedDate: string,
): string {
  return `${PAIRED_DEVICE_RENAME} ${name}, paired ${formattedDate}`;
}
/** Working copy: validation reasons from the main process. */
export const PAIRED_DEVICE_NAME_NOT_TEXT = "That name is not valid text.";
export const PAIRED_DEVICE_NAME_EMPTY = "Enter a name for this device.";
export const PAIRED_DEVICE_NAME_TOO_LONG =
  "Use 64 characters or fewer for the name.";
export const PAIRED_DEVICE_NAME_CONTROL =
  "Remove control characters from the name.";
/** Working copy: live-region announcement after a successful rename. */
export function pairedDeviceRenamed(storedName: string): string {
  return `Device renamed to ${storedName}.`;
}

// ---------------------------------------------------------------------------
// Revoke (Feature 76, Task 8). "Spec" strings are the working copy in
// `specs/features/paired-device-management.md`, verbatim. The name is
// interpolated by functions, never by `String.replace`, so a name containing
// `{`, `}` or `$` is shown as typed.
// ---------------------------------------------------------------------------

/** Spec. */
export const PAIRED_DEVICE_REVOKE = "Revoke";
/** Spec: dialog title. */
export const PAIRED_DEVICE_REVOKE_TITLE = "Revoke this device?";
/** Spec: dialog description. */
export function pairedDeviceRevokeDescription(name: string): string {
  return `${name} will be refused from now on. It can pair again with a new code. Your other devices are not affected. Unsaved edits on that device will be lost.`;
}
/** Spec: dialog confirm button. */
export function pairedDeviceRevokeConfirm(name: string): string {
  return `Revoke ${name}`;
}
/** Spec: dialog cancel button. */
export function pairedDeviceRevokeKeep(name: string): string {
  return `Keep ${name}`;
}
/** Spec: announcement after a successful revoke. */
export function pairedDeviceRevoked(name: string): string {
  return `${name} was revoked.`;
}
/** Spec: corrupt, lock-not-acquired and write-failed. */
export const PAIRED_DEVICE_REVOKE_ERROR =
  "Could not revoke this device. It is still paired.";
/** Working copy: accessible name of a row's Revoke button. */
export function pairedDeviceRevokeLabel(name: string): string {
  return `${PAIRED_DEVICE_REVOKE} ${name}`;
}
/** Working copy: the same, when another device has the same name. */
export function pairedDeviceRevokeLabelWithDate(
  name: string,
  formattedDate: string,
): string {
  return `${PAIRED_DEVICE_REVOKE} ${name}, paired ${formattedDate}`;
}

// ---------------------------------------------------------------------------
// Paired device limits (Feature 77, Task 17). Both strings are Working copy:
// the spec (FR-23) requires the meaning, not these words. Neither names
// "devices", and neither is styled as an alert.
// ---------------------------------------------------------------------------

/** Working copy: shown on the Start page, in place of the unlock prompt. */
export const UNLOCK_AT_DESKTOP_MESSAGE =
  "This workspace is locked. It has to be unlocked on the computer where GetWrite is installed.";
/** Working copy: replaces the locked project card's "Unlock this workspace…" text. */
export const LOCKED_PROJECT_CARD_UNLOCK_AT_DESKTOP =
  "Unlock this workspace on the computer where GetWrite is installed to see this project's name and open it.";

/**
 * Working copy: shown on the Start page of a locked workspace when the limits
 * read failed, in place of the unlock prompt. Not styled as an alert.
 */
export const UNLOCK_CHECK_FAILED_MESSAGE =
  "This workspace is locked. This page could not check whether unlocking is allowed here.";
/** Working copy: the button beside {@link UNLOCK_CHECK_FAILED_MESSAGE}. */
export const UNLOCK_CHECK_RETRY_LABEL = "Try again";

// ---------------------------------------------------------------------------
// Paired device limits (Feature 77, Task 18). Both strings are Working copy:
// the spec (FR-24) requires a visible reason, not these words. Neither is
// styled as an alert.
// ---------------------------------------------------------------------------

/** Working copy: visible reason beside a disabled project Delete. */
export const PROJECT_DELETION_LIMITED_REASON =
  "Deleting a project has to be done on the computer where GetWrite is installed.";
/** Working copy: visible reason beside disabled permanent-delete controls (Trash purge, Empty trash, revision delete). */
export const PERMANENT_DELETION_LIMITED_REASON =
  "Deleting permanently has to be done on the computer where GetWrite is installed.";

// ---------------------------------------------------------------------------
// Paired device limits (Feature 77, Task 19). All Working copy: the spec
// (FR-22, FR-24) requires a visible reason per control, not these words.
// None names "devices" and none is styled as an alert.
// ---------------------------------------------------------------------------

/** Working copy: visible reason beside a disabled "Lock workspace". */
export const LOCK_LIMITED_REASON =
  "Locking the workspace has to be done on the computer where GetWrite is installed.";
/** Working copy: visible reason beside a disabled "Export an unencrypted copy". */
export const EXPORT_LIMITED_REASON =
  "Exporting an unencrypted copy has to be done on the computer where GetWrite is installed.";
/** Working copy: visible reason beside a disabled "Encrypt this project…" (existing workspace passphrase). */
export const ENCRYPT_LIMITED_REASON =
  "Encrypting a project has to be done on the computer where GetWrite is installed.";
/** Working copy: reason beside a disabled "Encrypt this project…" when it would create the workspace passphrase; distinct from the limit reasons. */
export const CREATION_AT_DESKTOP_REASON =
  "The passphrase for this workspace has to be created on the computer where GetWrite is installed.";

// ---------------------------------------------------------------------------
// Paired device limits (Feature 77, Task 20, FR-25). Working copy: the spec
// requires the writer be told the deletion did not happen and why, not these
// words. Plain text, not alert styling.
// ---------------------------------------------------------------------------

/** Working copy: leads the failure line in the delete dialog; the server's own message follows it. */
export const PROJECT_NOT_DELETED = "The project was not deleted.";
/** Working copy: the confirm button's label while the delete request is pending. */
export const PROJECT_DELETING_LABEL = "Deleting…";

/** Working copy: heading of the limit switches. */
export const LIMITS_HEADING = "What paired devices may do";
/** Working copy: how to read the switches. */
export const LIMITS_EXPLAINER =
  "A switch that is on stops paired devices from doing that. A change applies at once.";
/** Working copy: the limit names, used as the switches' accessible names. */
export const LIMIT_LABEL_PROJECT_DELETION = "Limit project deletion";
export const LIMIT_LABEL_UNLOCKING = "Limit unlocking";
export const LIMIT_LABEL_LOCKING = "Limit locking";
export const LIMIT_LABEL_ENCRYPTION_CHANGES = "Limit encryption changes";
export const LIMIT_LABEL_PERMANENT_DELETION = "Limit permanent deletion";

/**
 * FR-27: the three statements of the unlock warning are a requirement; the
 * wording is working copy.
 */
export const LIMITS_UNLOCK_WARNING_TYPED =
  "The passphrase is typed on the paired device.";
export const LIMITS_UNLOCK_WARNING_UNENCRYPTED =
  "It is sent over the unencrypted connection, where others on the network could record it.";
export const LIMITS_UNLOCK_WARNING_RECORDED =
  "A recorded passphrase also unlocks the files at rest, such as a stolen disk or backup.";

/** Working copy: confirmation shown when Limit unlocking is switched off. */
export const LIMITS_UNLOCK_CONFIRM_TITLE = "Turn off Limit unlocking?";
export const LIMITS_UNLOCK_CONFIRM = "Turn off Limit unlocking";
export const LIMITS_UNLOCK_KEEP = "Keep Limit unlocking on";

/** Working copy: the limits file cannot be read. */
export const LIMITS_UNREADABLE =
  "The file that holds these limits cannot be read, so every limit is on until it is repaired. A change here is refused while it cannot be read.";
/** Working copy: the read itself failed. */
export const LIMITS_LOAD_ERROR =
  "The limits could not be read. Close and reopen this window to try again.";
/** Working copy: a change was refused because the file cannot be read. */
export const LIMITS_CHANGE_REFUSED_UNREADABLE =
  "The change was not made: the limits file cannot be read, and it was left as it is.";
/** Working copy. */
export const LIMITS_CHANGE_LOCK_BUSY =
  "The change was not made because the limits file was in use. Try again.";
/** Working copy. */
export const LIMITS_CHANGE_FAILED = "The change could not be made.";
/** Working copy: announced after a re-read, from the stored state. */
export function limitNowState(label: string, isOn: boolean): string {
  return `${label} is now ${isOn ? "on" : "off"}.`;
}

// ---------------------------------------------------------------------------
// Paired device limits (Feature 77, Task 24, FR-28). Working copy: the spec
// requires text that reflects the actual limit state (App Settings) and the
// pointer wording given in OQ-10, not the summary's words. No alert styling.
// ---------------------------------------------------------------------------

/** Working copy (wording from FR-28/OQ-10): the fixed pointer at the sharing indicator. */
export const SHARING_LIMITS_POINTER =
  "What paired devices can do is set in App Settings.";
/** Working copy: the limits read failed, so nothing is claimed either way. */
const LIMITS_SUMMARY_UNKNOWN =
  "What paired devices can do could not be read, so it is not known here.";

/** What the limits summary is generated from: the latest read of the limits. */
export type LimitsReadState =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "read"; result: GetSharingLimitsResult };

/** Working copy: each limit as the action it stops, in switch order. */
const LIMIT_ACTIONS: ReadonlyArray<{ key: SharingLimitKey; action: string }> = [
  { key: "projectDeletion", action: "delete projects" },
  { key: "unlocking", action: "unlock" },
  { key: "locking", action: "lock" },
  { key: "encryptionChanges", action: "change encryption" },
  { key: "permanentDeletion", action: "permanently delete" },
];

function joinActions(actions: string[], conjunction: "and" | "or"): string {
  if (actions.length <= 1) return actions.join("");
  return `${actions.slice(0, -1).join(", ")} ${conjunction} ${actions[actions.length - 1]}`;
}

/**
 * Working copy. The App Settings summary of what a paired device may do,
 * generated from the effective limits (FR-28). An unreadable limits file reads
 * as every limit on, as the server treats it; a failed read says it could not
 * be read and claims nothing; `null` while the first read is in flight.
 */
export function summarizeLimits(state: LimitsReadState): string | null {
  if (state.status === "loading") return null;
  if (state.status === "failed") return LIMITS_SUMMARY_UNKNOWN;
  const { result } = state;
  const isStopped = (key: SharingLimitKey): boolean =>
    result.kind === "unreadable" || result.limits[key];
  const stopped = LIMIT_ACTIONS.filter((l) => isStopped(l.key)).map(
    (l) => l.action,
  );
  const allowed = LIMIT_ACTIONS.filter((l) => !isStopped(l.key)).map(
    (l) => l.action,
  );
  const canText = `Paired devices can ${joinActions(allowed, "and")}.`;
  if (stopped.length === 0) return canText;
  if (allowed.length === 0) {
    return `Paired devices cannot ${joinActions(stopped, "or")}.`;
  }
  return `${canText} They cannot ${joinActions(stopped, "or")}.`;
}
