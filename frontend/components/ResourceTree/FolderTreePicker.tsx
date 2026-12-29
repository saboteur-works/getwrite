"use client";

import { useRef, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Folder as FolderIcon,
  Home,
} from "lucide-react";
import type { Folder } from "../../src/lib/models/types";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "../common/UI/Popover/Popover";
import { cn } from "../common/UI/utils";
import { buildResourceTree, ROOT_ITEM_ID } from "./buildResourceTree";

interface FolderTreeNode {
  folder: Folder;
  children: FolderTreeNode[];
}

/**
 * Builds the nested folder hierarchy for the picker. Delegates parent
 * resolution to buildResourceTree so nesting matches the main ResourceTree —
 * folders parent via `parentId ?? folderId`, not `parentId` alone, and orphans
 * are re-parented to root. Children are ordered by orderIndex like the tree.
 */
export function buildFolderTree(folders: Folder[]): FolderTreeNode[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const data = buildResourceTree(folders);

  const toNodes = (ids: string[]): FolderTreeNode[] =>
    ids
      .map((id) => data[id])
      .filter((item) => item && byId.has(item.resourceId))
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((item) => ({
        folder: byId.get(item.resourceId)!,
        children: toNodes(item.children),
      }));

  return toNodes(data[ROOT_ITEM_ID].children);
}

/**
 * The keyboard focus ring of everything in the open list. Inset, so the list's
 * scroll box does not clip it; `gw-primary` follows the colour scheme and is
 * never red.
 */
const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gw-primary";

function getFolderName(
  folders: Folder[],
  id: string | undefined,
  rootLabel: string,
): string {
  if (!id) return rootLabel;
  return folders.find((f) => f.id === id)?.name ?? rootLabel;
}

interface TreeNodeProps {
  node: FolderTreeNode;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  depth: number;
}

function TreeNode({
  node,
  selectedId,
  onSelect,
  depth,
}: TreeNodeProps): JSX.Element {
  const [isExpanded, setIsExpanded] = useState(false);
  const hasChildren = node.children.length > 0;
  const isSelected = selectedId === node.folder.id;

  return (
    <div>
      {/* The chevron is a SIBLING of the select button, not nested inside it:
          a button may not contain another interactive control, which is why
          this was previously a `role="button"` span — labelled, but not
          keyboard-operable at all. The row is a flex container instead, so
          both controls are real buttons and both are reachable by Tab. */}
      <div
        className="flex items-center"
        style={{ paddingLeft: `${8 + depth * 16}px`, paddingRight: "8px" }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={`${isExpanded ? "Collapse" : "Expand"} ${node.folder.name}`}
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((v) => !v)}
            className={cn(
              "shrink-0 py-1.5 pr-1.5 text-gw-secondary hover:text-gw-primary focus-visible:text-gw-primary",
              FOCUS_RING,
            )}
          >
            {isExpanded ? (
              <ChevronDown size={12} strokeWidth={1.5} />
            ) : (
              <ChevronRight size={12} strokeWidth={1.5} />
            )}
          </button>
        ) : (
          <span className="shrink-0 w-3 mr-1.5" />
        )}
        <button
          type="button"
          onClick={() => onSelect(node.folder.id)}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-sm text-left transition-colors duration-100",
            "hover:bg-gw-chrome3 focus-visible:bg-gw-chrome3",
            FOCUS_RING,
            isSelected ? "text-gw-primary bg-gw-chrome3" : "text-gw-secondary",
          )}
          aria-pressed={isSelected}
        >
          <FolderIcon size={12} strokeWidth={1.5} className="shrink-0" />
          <span className="truncate">{node.folder.name}</span>
        </button>
      </div>
      {hasChildren && isExpanded && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.folder.id}
              node={child}
              selectedId={selectedId}
              onSelect={onSelect}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export interface FolderTreePickerProps {
  folders: Folder[];
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  className?: string;
  id?: string;
  /** Label shown for the no-selection root option (default "Project Root"). */
  rootLabel?: string;
  "aria-label"?: string;
}

export default function FolderTreePicker({
  folders,
  value,
  onChange,
  className,
  id,
  rootLabel = "Project Root",
  "aria-label": ariaLabel,
}: FolderTreePickerProps): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const tree = buildFolderTree(folders);
  const label = getFolderName(folders, value, rootLabel);

  const handleSelect = (id: string | undefined) => {
    onChange(id);
    setIsOpen(false);
  };

  // When nested inside a modal Dialog, react-remove-scroll blocks wheel events
  // outside the dialog's DOM subtree. Portaling the popover into the nearest
  // dialog ancestor keeps the list scrollable; otherwise it falls back to body.
  const handleOpenChange = (next: boolean) => {
    if (next) {
      setContainer(
        triggerRef.current?.closest<HTMLElement>('[role="dialog"]') ?? null,
      );
    }
    setIsOpen(next);
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          className={cn(
            "flex w-full items-center justify-between border border-gw-border bg-gw-chrome2 px-3 py-2 text-sm text-gw-primary outline-none transition-colors duration-150 hover:border-gw-border-md focus-visible:border-gw-border-md",
            className,
          )}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Home
              size={12}
              strokeWidth={1.5}
              className="shrink-0 text-gw-secondary"
            />
            <span className="truncate">{label}</span>
          </span>
          <ChevronDown
            size={12}
            strokeWidth={1.5}
            className={cn(
              "shrink-0 text-gw-secondary transition-transform duration-150",
              isOpen && "rotate-180",
            )}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        container={container ?? undefined}
        className="overflow-hidden border border-gw-border bg-gw-chrome2 shadow-lg"
        style={{ width: "var(--radix-popover-trigger-width)" }}
      >
        <div
          data-testid="folder-tree-list"
          style={{ maxHeight: "12rem", overflowY: "auto" }}
          className="py-1"
        >
          <button
            type="button"
            aria-pressed={!value}
            onClick={() => handleSelect(undefined)}
            className={cn(
              "flex w-full items-center gap-1.5 px-2 py-1.5 text-sm text-left transition-colors duration-100",
              "hover:bg-gw-chrome3 focus-visible:bg-gw-chrome3",
              FOCUS_RING,
              !value ? "text-gw-primary bg-gw-chrome3" : "text-gw-secondary",
            )}
          >
            <span className="shrink-0 w-3" />
            <Home size={12} strokeWidth={1.5} className="shrink-0" />
            <span>{rootLabel}</span>
          </button>
          {tree.length > 0 && (
            <div className="border-t border-gw-border mt-1 pt-1">
              {tree.map((node) => (
                <TreeNode
                  key={node.folder.id}
                  node={node}
                  selectedId={value}
                  onSelect={(id) => handleSelect(id)}
                  depth={0}
                />
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
