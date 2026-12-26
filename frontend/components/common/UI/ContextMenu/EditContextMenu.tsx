"use client";

import * as React from "react";
import { Scissors, Copy, Clipboard, TextSelect } from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "./ContextMenu";

type SavedSelection = {
  el: HTMLInputElement | HTMLTextAreaElement;
  start: number;
  end: number;
  readOnly: boolean;
  /** The text the selection belongs to. */
  value: string;
};

async function copyToClipboard(
  el: HTMLInputElement | HTMLTextAreaElement,
  start: number,
  end: number,
): Promise<void> {
  const text = el.value.slice(start, end);
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    el.focus();
    try {
      el.setSelectionRange(start, end);
    } catch {}
    document.execCommand("copy");
  }
}

async function pasteAtSelection(
  el: HTMLInputElement | HTMLTextAreaElement,
  start: number,
  end: number,
): Promise<void> {
  let text: string;
  try {
    text = await navigator.clipboard.readText();
  } catch {
    return;
  }
  if (!text) return;

  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  const next = el.value.slice(0, start) + text + el.value.slice(end);
  if (nativeSetter) {
    nativeSetter.call(el, next);
  } else {
    el.value = next;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  try {
    el.setSelectionRange(start + text.length, start + text.length);
  } catch {}
}

function captureSelection(target: EventTarget | null): SavedSelection | null {
  if (
    !(target instanceof HTMLInputElement) &&
    !(target instanceof HTMLTextAreaElement)
  ) {
    return null;
  }
  let start = 0;
  let end = 0;
  try {
    start = target.selectionStart ?? 0;
    end = target.selectionEnd ?? 0;
  } catch {
    // Some input types (e.g. number in Chrome) throw on selectionStart access.
  }
  return {
    el: target,
    start,
    end,
    readOnly: target.readOnly,
    value: target.value,
  };
}

function select({ el, start, end }: SavedSelection): void {
  try {
    el.setSelectionRange(start, end);
  } catch {
    // non-selectable input types
  }
}

function isTextField(
  target: EventTarget,
): target is HTMLInputElement | HTMLTextAreaElement {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
  );
}

/**
 * For a field that must not lose focus to its own menu. While `isHeld`, the
 * field's blur into the menu does not reach its handlers, and a chosen action
 * waits until the menu has gone: while it is open it traps focus, so the field
 * could not take it. If the field then cannot be focused, the blur is
 * delivered after all.
 */
function useHeldFocus(saved: SavedSelection | null, isHeld: boolean) {
  const contentRef = React.useRef<HTMLDivElement>(null);
  const blurredRef = React.useRef<HTMLElement | null>(null);
  const actionRef = React.useRef<(() => void) | null>(null);

  const perform = (action: () => void): void => {
    if (isHeld) actionRef.current = action;
    else action();
  };

  const handleBlurCapture = (e: React.FocusEvent): void => {
    if (!isHeld || !isTextField(e.target)) return;
    if (!contentRef.current?.contains(e.relatedTarget)) return;
    e.stopPropagation();
    blurredRef.current = e.target;
  };

  const handleCloseAutoFocus = (e: Event): void => {
    if (!isHeld) return;
    e.preventDefault();
    const action = actionRef.current;
    const blurred = blurredRef.current;
    actionRef.current = null;
    blurredRef.current = null;
    const el = blurred ?? saved?.el;
    if (!el?.isConnected) return;
    el.focus();
    // Offsets mean nothing once the text has changed under the menu.
    if (saved && saved.el.value === saved.value) {
      select(saved);
      action?.();
    }
    if (blurred && document.activeElement !== blurred) {
      blurred.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    }
  };

  return { contentRef, perform, handleBlurCapture, handleCloseAutoFocus };
}

export interface EditContextMenuProps {
  children: React.ReactNode;
  /**
   * Give this for a field that commits on blur. It is told when the menu opens
   * and closes; opening the menu then does not blur the field, and focus
   * returns to it when the menu closes.
   */
  onOpenChange?: (isOpen: boolean) => void;
}

export default function EditContextMenu({
  children,
  onOpenChange,
}: EditContextMenuProps) {
  const [saved, setSaved] = React.useState<SavedSelection | null>(null);
  const { contentRef, perform, handleBlurCapture, handleCloseAutoFocus } =
    useHeldFocus(saved, onOpenChange !== undefined);

  const handleContextMenu = (e: React.MouseEvent) => {
    setSaved(captureSelection(e.target));
    e.stopPropagation();
  };

  const restore = () => {
    if (!saved) return;
    saved.el.focus();
    try {
      saved.el.setSelectionRange(saved.start, saved.end);
    } catch {
      // non-selectable input types
    }
  };

  const hasSelection = !!saved && saved.end > saved.start;
  const isReadOnly = saved?.readOnly ?? false;

  return (
    <ContextMenu onOpenChange={onOpenChange}>
      <ContextMenuTrigger asChild>
        <span
          onContextMenu={handleContextMenu}
          onBlurCapture={handleBlurCapture}
          style={{ display: "contents" }}
        >
          {children}
        </span>
      </ContextMenuTrigger>
      <ContextMenuContent
        ref={contentRef}
        className="resource-context-menu"
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        <ContextMenuItem
          className="resource-context-menu-item"
          disabled={!hasSelection || isReadOnly}
          onSelect={() =>
            perform(() => {
              restore();
              document.execCommand("cut");
            })
          }
        >
          <Scissors size={14} className="resource-context-menu-item-icon" />
          Cut
        </ContextMenuItem>
        <ContextMenuItem
          className="resource-context-menu-item"
          disabled={!hasSelection}
          onSelect={() =>
            perform(() => {
              if (!saved) return;
              void copyToClipboard(saved.el, saved.start, saved.end);
            })
          }
        >
          <Copy size={14} className="resource-context-menu-item-icon" />
          Copy
        </ContextMenuItem>
        <ContextMenuItem
          className="resource-context-menu-item"
          disabled={isReadOnly}
          onSelect={() =>
            perform(() => {
              if (!saved) return;
              saved.el.focus();
              void pasteAtSelection(saved.el, saved.start, saved.end);
            })
          }
        >
          <Clipboard size={14} className="resource-context-menu-item-icon" />
          Paste
        </ContextMenuItem>
        <ContextMenuSeparator className="resource-context-menu-separator" />
        <ContextMenuItem
          className="resource-context-menu-item"
          disabled={!saved}
          onSelect={() =>
            perform(() => {
              if (!saved) return;
              saved.el.focus();
              saved.el.select();
            })
          }
        >
          <TextSelect size={14} className="resource-context-menu-item-icon" />
          Select All
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
