// Last Updated: 2026-03-11

/**
 * @module ResourceTree
 *
 * Renders the project's resource hierarchy as a drag-and-drop file/folder tree.
 *
 * The component reads all folders and resources from the Redux `resourcesSlice`,
 * transforms them into the flat-keyed map expected by `@headless-tree`, and
 * delegates rendering and interaction to `useTree`.  Drop events are translated
 * back into Redux dispatches so that in-memory state and on-disk order are kept
 * in sync via `persistReorder`.
 *
 * Features enabled on the tree:
 * - `syncDataLoaderFeature` — synchronous item/children loading
 * - `selectionFeature`     — single and multi-select with Shift/Ctrl
 * - `hotkeysCoreFeature`   — keyboard navigation
 * - `dragAndDropFeature`   — drag-to-reorder and drag-to-reparent
 * - `customClickBehavior`  — local override that mirrors selection state to Redux
 *
 * @example
 * ```tsx
 * <ResourceTree
 *   onResourceAction={(action, resourceId) => {
 *     if (action === "delete") handleDelete(resourceId);
 *   }}
 * />
 * ```
 */
import {
  hotkeysCoreFeature,
  selectionFeature,
  syncDataLoaderFeature,
  dragAndDropFeature,
  FeatureImplementation,
  ItemInstance,
} from "@headless-tree/core";
import { useTree } from "@headless-tree/react";
import useAppSelector, { useAppDispatch } from "../../src/store/hooks";
import {
  selectFoldersAndResources,
  updateResources,
  updateFolders,
  persistReorder,
  setSelectedResourceId,
} from "../../src/store/resourcesSlice";
import { selectActiveProjectDirectoryId } from "../../src/store/projectsSlice";
import ResourceContextMenu, {
  ResourceContextAction,
  type ResourceMergeItem,
} from "./ResourceContextMenu";
import ResourceRowMenu from "./ResourceRowMenu";
import MoveResourceModal from "./MoveResourceModal";
import { computeMovePayload, collectDescendantIds } from "./moveResource";
import type { Folder } from "../../src/lib/models/types";
import { useMemo, useEffect, useState } from "react";
import { openMergeDialog } from "../Merge/mergeOpenRequest";
import MergedMarkLabel from "../Merge/MergedMarkLabel";
import { useMergedMarkViews } from "../Merge/useMergedMarkState";
import { mergeEligibility } from "../../src/lib/models/merge-eligibility";
import { isMergedDocument } from "../../src/lib/models/split-eligibility";
import { MERGE_REFUSAL_MESSAGES } from "../../src/lib/models/merge-messages";
import { MERGED_MARK_SIDECAR_KEY } from "../../src/lib/models/merge-types";
import type { AnyResource } from "../../src/lib/models/types";
import { shallowEqual } from "react-redux";
import {
  ChevronDown,
  ChevronRight,
  FileTextIcon,
  ImageIcon,
  AudioIcon,
  FolderIcon,
} from "./ResourceTreeIcons";
import {
  buildResourceTree,
  ResourceItemData,
  ROOT_ITEM_ID,
} from "./buildResourceTree";
import { useResourceReorder } from "./useResourceReorder";
import {
  computeInboxSubtree,
  countInboxItems,
} from "../../src/lib/models/inbox-membership";

/** Horizontal pixel offset applied per nesting level when rendering tree items. */
const INDENTATION_WIDTH = 14;

/**
 * A `@headless-tree` feature plug-in that overrides the default click handler
 * so that:
 * - **Shift+click** extends the selection contiguously via `selectUpTo`.
 * - **Ctrl/Cmd+click** toggles individual items with `toggleSelect`.
 * - **Plain click** replaces the entire selection with the clicked item.
 *
 * The handler also focuses the clicked item and forwards the original event to
 * any previously registered `onClick` prop so that upstream features still
 * receive their callbacks.
 */
const customClickBehavior: FeatureImplementation = {
  itemInstance: {
    getProps: ({ tree, item, prev }) => ({
      ...prev?.(),
      onClick: (e: MouseEvent) => {
        if (e.shiftKey) {
          item.selectUpTo(e.ctrlKey || e.metaKey);
        } else if (e.ctrlKey || e.metaKey) {
          item.toggleSelect();
        } else {
          tree.setSelectedItems([item.getItemMeta().itemId]);
        }

        item.setFocused();
        // The library's own handler makes the same selection change again.
        // For Ctrl/Cmd that is a toggle, so running it undid the first one
        // (Feature 121, `experiments/task-2.md`); it runs for the others.
        const isToggleOnly = !e.shiftKey && (e.ctrlKey || e.metaKey);
        if (!isToggleOnly) prev?.()?.onClick?.(e);
        return {
          selectedItems: tree.getSelectedItems(),
          focusedItem: item.getItemMeta().itemId,
        };
      },
    }),
  },
};

/**
 * The selected rows in the order they were selected (Feature 121, FR-13: the
 * first is the merge target). A plain click starts a selection; Ctrl/Cmd adds
 * the row after the earlier ones; Shift gives the first selected row first and
 * the rest of the range in tree order; Ctrl+Shift adds the range's new rows
 * after the earlier ones. `selected` is the tree's selection after the click,
 * in tree order. Nothing here reorders rows that were already selected.
 */
function orderAfterClick(
  previous: readonly string[],
  selected: readonly string[],
  clickedId: string,
  modifiers: { shift: boolean; toggle: boolean },
): string[] {
  if (!modifiers.shift && !modifiers.toggle) return [clickedId];
  const kept = previous.filter((id) => selected.includes(id));
  if (modifiers.shift && !modifiers.toggle) {
    const first = kept[0] ?? clickedId;
    return [first, ...selected.filter((id) => id !== first)];
  }
  const added = selected.filter((id) => !kept.includes(id));
  const clickedFirst = added.includes(clickedId)
    ? [clickedId, ...added.filter((id) => id !== clickedId)]
    : added;
  return [...kept, ...clickedFirst];
}

/** Id of a merged row's hidden rule text, named by the row's `aria-describedby`. */
function mergedRuleId(resourceId: string): string {
  return `merged-rule-${resourceId}`;
}

/** Rows of `order` that are still selected, then any selected row not in it (tree order). */
function reconcileOrder(
  order: readonly string[],
  selected: readonly string[],
): string[] {
  return [
    ...order.filter((id) => selected.includes(id)),
    ...selected.filter((id) => !order.includes(id)),
  ];
}

/**
 * The stated reason the selection cannot be merged, or `null` when it can
 * (the one pure decision of FR-2, over what the client holds for each row).
 */
function mergeRefusalText(
  orderedIds: readonly string[],
  resources: readonly AnyResource[],
): string | null {
  const byId = new Map(resources.map((r) => [r.id, r]));
  const result = mergeEligibility(
    orderedIds.map((id) => {
      const r = byId.get(id) as unknown as Record<string, unknown> | undefined;
      return {
        id,
        inTrash: false,
        sidecar: r
          ? {
              type: r["type"],
              entityKind: r["entityKind"],
              [MERGED_MARK_SIDECAR_KEY]: r[MERGED_MARK_SIDECAR_KEY],
            }
          : null,
      };
    }),
  );
  return result.eligible ? null : MERGE_REFUSAL_MESSAGES[result.reason];
}

/**
 * Returns the appropriate icon element for a tree node based on resource type.
 *
 * - Folders receive a `FolderIcon`
 * - Text resources receive a `FileTextIcon`
 * - Image resources receive an `ImageIcon`
 * - Audio resources receive an `AudioIcon`
 */
function renderResourceIcon(item: ItemInstance<ResourceItemData>) {
  switch (item.getItemData().resourceType) {
    case "folder":
      return <FolderIcon />;
    case "text":
      return <FileTextIcon />;
    case "image":
      return <ImageIcon />;
    case "audio":
      return <AudioIcon />;
    default:
      return <FileTextIcon />;
  }
}

/**
 * Returns the expand/collapse chevron icon for a folder node.
 *
 * Renders `ChevronDown` when the folder is expanded and `ChevronRight`
 * when it is collapsed, giving the user a visual affordance for the
 * current state.
 */
function renderExpandableStateIcon(item: ItemInstance<ResourceItemData>) {
  return item.isExpanded() ? <ChevronDown /> : <ChevronRight />;
}

/**
 * Props accepted by the {@link ResourceTree} component.
 */
interface ResourceTreeProps {
  /**
   * Called when the user selects a context-menu action on a resource.
   *
   * @param action     - The action that was chosen (e.g. `"rename"`, `"delete"`).
   * @param resourceId - ID of the resource the action targets, if applicable.
   */
  onResourceAction?: (
    action: ResourceContextAction,
    resourceId?: string,
    resourceTitle?: string,
  ) => void;
  /**
   * When `true`, enables additional debug logging inside the component.
   * Intended for development use only.
   */
  debug?: boolean;
}

/**
 * Renders the full resource tree for the active project.
 *
 * Reads folders and resources from the Redux store, transforms them into the
 * `@headless-tree` data format, and mounts a keyboard- and mouse-accessible
 * tree with drag-and-drop reordering support.  Drop events are dispatched back
 * to the store and persisted to disk via `persistReorder`.
 *
 * @param props - See {@link ResourceTreeProps}.
 */
export default function ResourceTree({
  onResourceAction,
  debug,
}: ResourceTreeProps) {
  const dispatch = useAppDispatch();

  const currentProject = useAppSelector(
    (s) => s.projects.projects[s.projects.selectedProjectId ?? ""] ?? null,
  );

  const rawResources = useAppSelector(
    (s) => selectFoldersAndResources(s.resources),
    shallowEqual,
  );

  const selectedResourceId = useAppSelector(
    (s) => s.resources.selectedResourceId,
  );

  // Feature 106 FR-14: count of resources in the Inbox subtree, walked over
  // the store's folders and resources (no request). The id is the store
  // project's flat `inboxFolderId` (`StoredProject`), not `config.inboxFolderId`.
  // Zero (no badge) when unset, empty, or the folder data is malformed.
  const inboxFolderId = currentProject?.inboxFolderId;
  const inboxCount = useMemo(() => {
    if (!inboxFolderId) return 0;
    const computed = computeInboxSubtree(
      rawResources.filter((r) => r.type === "folder"),
      inboxFolderId,
    );
    return computed.ok ? countInboxItems(computed.subtree, rawResources) : 0;
  }, [rawResources, inboxFolderId]);

  // Feature 121 FR-16: each merged document's mark, resolved from its target
  // id (`useMergedMarkViews` reads once per distinct target and snapshot).
  const mergedEntries = useMemo(
    () =>
      rawResources
        .filter((r) =>
          isMergedDocument(r as unknown as Record<string, unknown>),
        )
        .map((r) => ({
          id: r.id,
          mark: (r as unknown as Record<string, unknown>)[
            MERGED_MARK_SIDECAR_KEY
          ],
        })),
    [rawResources],
  );
  const mergedMarkViews = useMergedMarkViews(mergedEntries);

  const isInboxRow = (item: ItemInstance<ResourceItemData>): boolean =>
    inboxCount > 0 && item.getId() === inboxFolderId;

  const transformedResourceData = useMemo(
    () => buildResourceTree(rawResources),
    [rawResources],
  );

  const onDrop = useResourceReorder({
    dispatch,
    currentProject,
    rawResources,
    transformedResourceData,
    rootItemId: ROOT_ITEM_ID,
  });

  // On-disk directory basename used for the reorder route URL segment — the
  // same source `useResourceReorder` uses (never `currentProject.id`).
  const projectDirectoryId = useAppSelector(selectActiveProjectDirectoryId);

  // The selected rows in the order they were selected; the first is the merge
  // target (Feature 121, FR-13). Reconciled with the tree's own selection at
  // render, so a change made some other way still gives a complete list.
  const [selectionOrder, setSelectionOrder] = useState<string[]>([]);

  // "Move to…" (touch reparenting) — replaces drag-and-drop on touch.
  const [moveTarget, setMoveTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const moveTargetItem = moveTarget
    ? rawResources.find((r) => r.id === moveTarget.id)
    : undefined;

  // Destinations offered in the picker: all folders, minus (when moving a
  // folder) the folder itself and its descendants so it can't nest in itself.
  const moveDestinationFolders = useMemo<Folder[]>(() => {
    const folders = rawResources.filter(
      (r): r is Folder => r.type === "folder",
    );
    if (!moveTarget || moveTargetItem?.type !== "folder") return folders;
    const excluded = collectDescendantIds(rawResources, moveTarget.id);
    return folders.filter((f) => f.id !== moveTarget.id && !excluded.has(f.id));
  }, [rawResources, moveTarget, moveTargetItem]);

  const handleMoveConfirm = (destParentId: string | undefined): void => {
    if (!moveTarget) return;
    const payload = computeMovePayload(
      rawResources,
      moveTarget.id,
      destParentId ?? null,
    );
    if (payload) {
      if (payload.folderOrder.length > 0) {
        dispatch(updateFolders(payload.folderOrder));
      }
      if (payload.resourceOrder.length > 0) {
        dispatch(updateResources(payload.resourceOrder));
      }
      if (currentProject && projectDirectoryId) {
        // What could not be saved is put back (the thunk has already shown its
        // message): the items it names, or all of them when it names none.
        const before = rawResources;
        void dispatch(
          persistReorder({
            projectId: projectDirectoryId,
            folderOrder: payload.folderOrder,
            resourceOrder: payload.resourceOrder,
          }),
        ).then((result) => {
          if (result.meta.requestStatus !== "rejected") return;
          const unsaved = (result.payload as { failedIds?: string[] })
            ?.failedIds;
          const original = (id: string) =>
            unsaved && !unsaved.includes(id)
              ? undefined
              : before.find((r) => r.id === id);
          dispatch(
            updateFolders(
              payload.folderOrder.flatMap(({ id }) => {
                const o = original(id) as Folder | undefined;
                return o
                  ? [
                      {
                        id,
                        orderIndex: o.orderIndex,
                        parentId: o.parentId,
                        folderId: o.folderId,
                      },
                    ]
                  : [];
              }),
            ),
          );
          dispatch(
            updateResources(
              payload.resourceOrder.flatMap(({ id }) => {
                const o = original(id);
                return o
                  ? [{ id, orderIndex: o.orderIndex, folderId: o.folderId }]
                  : [];
              }),
            ),
          );
        });
      }
    }
    setMoveTarget(null);
  };

  /**
   * Handles a primary (left) click on a tree item.
   *
   * Delegates to the `customClickBehavior` feature to determine the new
   * selection set, then mirrors the result to the Redux store via
   * `setSelectedResourceId` so that the rest of the app reacts to the change.
   *
   * @param e    - The originating mouse event.
   * @param item - The `@headless-tree` item instance that was clicked.
   */
  const handleClick = (
    e: React.MouseEvent,
    item: ItemInstance<ResourceItemData>,
  ) => {
    item.setFocused();

    const modificationData = item.getProps().onClick?.(e);
    const clickedId = item.getId();
    const selectedIds: string[] = (
      modificationData.selectedItems as ItemInstance<ResourceItemData>[]
    ).map((selected) => selected.getId());
    // A click always leaves the clicked row selected when it would otherwise
    // leave nothing (Ctrl-click on the only selected row).
    const kept = selectedIds.length === 0 ? [clickedId] : selectedIds;

    tree.setSelectedItems(kept);
    setSelectionOrder((previous) =>
      orderAfterClick(previous, kept, clickedId, {
        shift: e.shiftKey,
        toggle: e.ctrlKey || e.metaKey,
      }),
    );
    // The clicked row opens unless the click took it out of the selection.
    if (kept.includes(clickedId)) dispatch(setSelectedResourceId(clickedId));
  };

  const tree = useTree<ResourceItemData>({
    rootItemId: ROOT_ITEM_ID,
    getItemName: (item) => item.getItemData().name,
    isItemFolder: (item) => item.getItemData().isFolder,
    dataLoader: {
      getItem: (itemId) =>
        transformedResourceData[itemId] ?? {
          resourceId: itemId,
          name: "",
          children: [],
          isFolder: false,
          parentId: null,
          orderIndex: 0,
          resourceType: "text" as const,
        },
      getChildren: (itemId) =>
        transformedResourceData[itemId].children.sort((a, b) => {
          const aData = transformedResourceData[a];
          const bData = transformedResourceData[b];
          return (aData?.orderIndex ?? 0) - (bData?.orderIndex ?? 0);
        }),
    },
    indent: INDENTATION_WIDTH,
    onPrimaryAction: (item) => {
      dispatch(setSelectedResourceId(item.getId()));
    },
    onDrop,
    setDragImage: () => ({
      imgElement: document.getElementById("dragpreview")!,
      xOffset: -40,
      yOffset: -40,
    }),
    canReorder: true,
    features: [
      syncDataLoaderFeature,
      selectionFeature,
      hotkeysCoreFeature,
      customClickBehavior,
      dragAndDropFeature,
    ],
  });

  useEffect(() => {
    tree.rebuildTree();
  }, [transformedResourceData]);

  // The opened document is selected. A selection that already holds it (a
  // multi-selection made by Ctrl/Cmd or Shift clicks) is left as it is; any
  // other change of the opened document replaces the selection with it.
  useEffect(() => {
    const selected = tree.getSelectedItems().map((i) => i.getId());
    if (selectedResourceId === null) {
      tree.setSelectedItems([]);
    } else if (!selected.includes(selectedResourceId)) {
      tree.setSelectedItems([selectedResourceId]);
    }
  }, [selectedResourceId]);

  const selectedRowIds = tree.getSelectedItems().map((i) => i.getId());
  const orderedSelection = reconcileOrder(selectionOrder, selectedRowIds);
  const mergeItem: ResourceMergeItem = {
    reason:
      orderedSelection.length >= 2
        ? mergeRefusalText(orderedSelection, rawResources)
        : null,
    onMerge: () => {
      openMergeDialog(orderedSelection);
    },
  };

  const draggedItems = tree.getState().dnd?.draggedItems;
  return (
    <div
      {...tree.getContainerProps()}
      aria-label="Resource tree"
      className="flex flex-col items-start mb-8"
    >
      {tree.getItems().map((item) => (
        <ResourceContextMenu
          key={item.getId()}
          resourceId={item.getId()}
          resourceName={item.getItemName()}
          onAction={(action, resourceId) => {
            // "File to…" opens the same picker as "Move to…"; it is handled
            // here and never reaches the host's action callback.
            if (action === "file-to") {
              if (resourceId) {
                setMoveTarget({ id: resourceId, name: item.getItemName() });
              }
              return;
            }
            onResourceAction?.(action, resourceId, item.getItemName());
          }}
          merge={
            orderedSelection.length >= 2 && item.isSelected() ? mergeItem : null
          }
          onClose={() => {}}
        >
          <div
            style={{
              paddingLeft: `${item.getItemMeta().level * INDENTATION_WIDTH}px`,
            }}
            className={`resource-tree-item ${item.isSelected() ? "resource-tree-item--selected" : ""}`}
          >
            {/* The expand chevron and the row (kebab) menu are rendered
                INSIDE the treeitem, not as siblings of it. `role="tree"`
                allows only `treeitem`/`group` children, so a sibling
                <button> made the tree fail axe-core's
                `aria-required-children` ("Element has children which are
                not allowed: button[aria-controls]"). They cannot nest
                inside a <button>, so the treeitem itself is a <div>
                carrying the role from `item.getProps()`; keyboard
                navigation is bound by `tree.getContainerProps()` on the
                container, not by this element's tag. */}
            {/* No `key` here. This div is not a list child — the mapped
                child is the <ResourceContextMenu> above, which carries the
                key. A `key` written after a prop spread also forces the
                compiler off the static-children path, so React then
                validates these children as a plain array and warns that the
                chevron <button> below has no key of its own. */}
            <div
              {...item.getProps()}
              onClick={(e) => handleClick(e, item)}
              {...(isInboxRow(item)
                ? {
                    // The count joins the row's accessible name; the visible
                    // badge is aria-hidden so it is not read twice.
                    "aria-label": `${item.getItemName()}, ${inboxCount} ${inboxCount === 1 ? "item" : "items"}`,
                  }
                : {})}
              {...(mergedMarkViews.has(item.getId())
                ? { "aria-describedby": mergedRuleId(item.getId()) }
                : {})}
              className={`resource-tree-button ${item.isSelected() ? "resource-tree-button--selected" : ""} ${item.isFolder() ? "text-gw-label text-gw-secondary" : ""}`}
            >
              {item.isFolder() && (
                <button
                  type="button"
                  /* The chevron's only content is an aria-hidden icon, so
                     without this the button is announced as unlabelled. The
                     name states the action rather than the state; the
                     expanded/collapsed state is already carried by the
                     treeitem's own `aria-expanded` from `item.getProps()`. */
                  aria-label={`${item.isExpanded() ? "Collapse" : "Expand"} ${item.getItemName()}`}
                  className="resource-tree-icon-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (item.isExpanded()) item.collapse();
                    else item.expand();
                  }}
                >
                  {renderExpandableStateIcon(item)}
                </button>
              )}
              <div
                className={`resource-tree-item-row ${item.isDragTarget() ? "resource-tree-item-row--drag-target" : ""}`}
              >
                {renderResourceIcon(item)}
                <div className="truncate">{item.getItemName()}</div>
                {mergedMarkViews.has(item.getId()) ? (
                  <MergedMarkLabel
                    view={mergedMarkViews.get(item.getId())!}
                    ruleId={mergedRuleId(item.getId())}
                  />
                ) : null}
                {isInboxRow(item) ? (
                  <span
                    data-testid="inbox-count"
                    aria-hidden="true"
                    className="resource-tree-count"
                  >
                    {inboxCount}
                  </span>
                ) : null}
              </div>
              <ResourceRowMenu
                resourceId={item.getId()}
                resourceName={item.getItemName()}
                onAction={(action, resourceId) =>
                  onResourceAction?.(action, resourceId, item.getItemName())
                }
                onMove={(resourceId) =>
                  setMoveTarget({ id: resourceId, name: item.getItemName() })
                }
              />
            </div>
          </div>
        </ResourceContextMenu>
      ))}
      <div style={tree.getDragLineStyle()} className="dragline" />
      <div
        id="dragpreview"
        style={{
          // move the drag preview off-screen by default
          position: "absolute",
          left: "-9999px",
        }}
        className="resource-tree-drag-preview"
      >
        {draggedItems
          ?.slice(0, 3)
          .map((item) => item.getItemName())
          .join(", ")}
        {(draggedItems?.length ?? 0) > 3 &&
          ` and ${(draggedItems?.length ?? 0) - 3} more`}
      </div>
      {moveTarget ? (
        <MoveResourceModal
          open
          itemName={moveTarget.name}
          folders={moveDestinationFolders}
          currentParentId={
            moveTargetItem?.type === "folder"
              ? ((moveTargetItem as Folder).parentId ??
                moveTargetItem?.folderId ??
                undefined)
              : (moveTargetItem?.folderId ?? undefined)
          }
          onClose={() => setMoveTarget(null)}
          onConfirm={handleMoveConfirm}
        />
      ) : null}
    </div>
  );
}
