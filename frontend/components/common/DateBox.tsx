"use client";

/**
 * @module DateBox
 * The one text box for a date, in the sidebars and in query conditions
 * (`specs/features/flexible-dates/`, SR-8 to SR-11).
 */
//Last Updated: 2026-12-25

import React from "react";
import { Info, TriangleAlert } from "lucide-react";
import { parseFlexibleDate } from "../../src/lib/models/flexible-date";
import {
  describeDateValue,
  type DateBoxPlace,
  type DateFeedback,
} from "../../src/lib/models/flexible-date-feedback";
import {
  formatDisplayDate,
  toStoredDateValue,
} from "../../src/lib/models/flexible-date-format";
import { registerSaveFlusher } from "../../src/lib/pending-saves";
import { useEscapeClosesPopup } from "../QueryBuilder/FieldPicker";
import Input from "./UI/Input/Input";

export interface DateBoxProps {
  /** The field's current label: the visible label and the accessible name. */
  label: string;
  /** The stored value, as it is. A value that is not a string is kept text. */
  value: unknown;
  /**
   * Identifies the item and field the box edits. It must differ for every
   * pair that `onCommit` can write to.
   */
  targetKey: string;
  /**
   * Stores a value for the target named by `targetKey`: the stored form of an
   * understood date, the typed text otherwise, or `""` to clear. It must name
   * that item and field itself, never "the current selection", because it can
   * be called after the box has moved to another target. It must be
   * synchronous (a save is started and passed to `trackSave`, not awaited), and
   * must update `value` at once, or the box shows the old value again.
   */
  onCommit: (value: string) => void;
  /** Where the box is, which decides what the message says. */
  place: DateBoxPlace;
  /** An extra line under the box, read as part of its description. */
  note?: string;
  /** Hides the label from sight; it stays the accessible name. */
  isLabelHidden?: boolean;
  /** Layout classes for the wrapper. */
  className?: string;
}

/** Text typed and not yet committed. */
interface Draft {
  text: string;
  /** What the box showed when typing began. */
  baseline: string;
  targetKey: string;
  onCommit: (value: string) => void;
}

/** A stored value as the box shows it. */
function showStoredValue(value: unknown): string {
  if (value === undefined || value === null) return "";
  const date = parseFlexibleDate(value);
  if (date) return formatDisplayDate(date);
  if (typeof value === "string") return value;
  return JSON.stringify(value) ?? "";
}

/** A query condition needs a date, so an empty query box says so (SR-16). */
function describeBox(
  value: unknown,
  shownText: string,
  place: DateBoxPlace,
): DateFeedback | null {
  if (place === "query" && shownText === "") {
    return { isUnderstood: false, message: "Enter a date." };
  }
  return describeDateValue(value, place);
}

/**
 * Holds what is typed until Enter, focus leaving, a change of target, unmount,
 * a window close or a page unload, and then commits it to the target it was
 * typed for. Never on a keystroke.
 */
function useDraft(targetKey: string, onCommit: (value: string) => void) {
  const [draft, setDraft] = React.useState<Draft | null>(null);
  // Read by the commit, which can run before a render catches up.
  const pendingRef = React.useRef<Draft | null>(null);

  const discard = React.useCallback((): void => {
    pendingRef.current = null;
    setDraft(null);
  }, []);

  const commit = React.useCallback((): void => {
    const pending = pendingRef.current;
    if (!pending) return;
    discard();
    if (pending.text === pending.baseline) return;
    pending.onCommit(toStoredDateValue(pending.text));
  }, [discard]);

  const type = (text: string, shownText: string): void => {
    const next: Draft = {
      text,
      baseline: pendingRef.current?.baseline ?? shownText,
      targetKey,
      onCommit,
    };
    pendingRef.current = next;
    setDraft(next);
  };

  // While the target stays, use its newest callback; once it changes, commit
  // through the last callback the old target had.
  React.useLayoutEffect(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    if (pending.targetKey === targetKey) pending.onCommit = onCommit;
    else commit();
  });

  React.useEffect(() => () => commit(), [commit]);

  // Desktop window close or quit.
  React.useEffect(() => registerSaveFlusher("queued", commit), [commit]);

  // Tab close or reload. The page is not held: no preventDefault.
  React.useEffect(() => {
    window.addEventListener("beforeunload", commit);
    return () => window.removeEventListener("beforeunload", commit);
  }, [commit]);

  const shownDraft = draft?.targetKey === targetKey ? draft : null;
  return { draft: shownDraft, type, commit, discard };
}

/** The read-back or message. The live region stays, so that it announces. */
function DateMessage({
  id,
  feedback,
}: {
  id: string;
  feedback: DateFeedback | null;
}): JSX.Element {
  const Icon = feedback?.isUnderstood ? Info : TriangleAlert;
  return (
    <div
      id={id}
      aria-live="polite"
      aria-atomic="true"
      className="text-xs leading-relaxed text-gw-secondary"
    >
      {feedback ? (
        <p className="mt-1 flex items-start gap-1.5">
          <Icon
            size={12}
            aria-hidden="true"
            className="mt-1 shrink-0"
            data-testid={
              feedback.isUnderstood ? "date-understood" : "date-not-understood"
            }
          />
          <span className="min-w-0 break-words">{feedback.message}</span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * One labelled text box for a date, with a read-back below it.
 *
 * Text is committed on Enter and when focus leaves, never on a keystroke.
 * Focus going to the box's own edit menu is not leaving.
 * Escape restores the stored value. An unchanged box commits nothing.
 *
 * @example
 * <DateBox
 *   label="Event Date"
 *   value={item.userMetadata?.storyDate}
 *   targetKey={`${item.id}:storyDate`}
 *   onCommit={(value) => save(item.id, "storyDate", value)}
 *   place="sidebar"
 * />
 */
export default function DateBox({
  label,
  value,
  targetKey,
  onCommit,
  place,
  note,
  isLabelHidden = false,
  className = "",
}: DateBoxProps): JSX.Element {
  const id = React.useId();
  const messageId = `${id}-message`;
  const noteId = `${id}-note`;
  const { draft, type, commit, discard } = useDraft(targetKey, onCommit);

  const storedText = showStoredValue(value);
  const text = draft?.text ?? storedText;
  const isChanged = draft !== null && draft.text !== draft.baseline;
  // An unchanged box is judged by the stored value: a number is not a date.
  const feedback = describeBox(isChanged ? draft.text : value, text, place);

  // With the edit menu open, Escape closes the menu and keeps the draft.
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  useEscapeClosesPopup(isChanged && !isMenuOpen, discard);

  return (
    <div className={`min-w-0 ${className}`}>
      <label
        htmlFor={id}
        className={
          isLabelHidden
            ? "sr-only"
            : "mb-1 block font-mono text-gw-micro font-medium uppercase leading-[1.65] tracking-label text-gw-secondary"
        }
      >
        {label}
      </label>
      <Input
        id={id}
        value={text}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        aria-describedby={note ? `${messageId} ${noteId}` : messageId}
        className="w-full min-w-0 text-gw-label"
        onChange={(event) => type(event.target.value, storedText)}
        onBlur={commit}
        onEditMenuOpenChange={setIsMenuOpen}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) commit();
        }}
      />
      <DateMessage id={messageId} feedback={feedback} />
      {note ? (
        <p id={noteId} className="mt-1 text-xs text-gw-secondary">
          {note}
        </p>
      ) : null}
    </div>
  );
}
