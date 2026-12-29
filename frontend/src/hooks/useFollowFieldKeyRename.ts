/**
 * @module useFollowFieldKeyRename
 *
 * Tells a view that holds a metadata field's key of its own (a pick, a filter,
 * a copy of project config) about each "Rename key" of the open project, once.
 * A rename made before the view mounted is not reported: the view read its
 * state after it.
 */
import { useEffect, useRef } from "react";
import useAppSelector from "../store/hooks";
import type { FieldKeyRenameNotice } from "../store/projectsSlice";

/** @param follow - Called with each new rename of the selected project. */
export function useFollowFieldKeyRename(
  follow: (rename: FieldKeyRenameNotice) => void,
): void {
  const rename = useAppSelector((state) => state.projects.lastFieldKeyRename);
  const projectId = useAppSelector((state) => state.projects.selectedProjectId);
  const seen = useRef(rename?.sequence);
  const followRef = useRef(follow);
  followRef.current = follow;

  useEffect(() => {
    if (!rename || rename.sequence === seen.current) return;
    seen.current = rename.sequence;
    if (rename.projectId === projectId) followRef.current(rename);
  }, [rename, projectId]);
}
