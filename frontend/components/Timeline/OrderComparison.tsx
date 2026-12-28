import React from "react";
import "./timeline.css";
import {
  orderByTelling,
  type JumpDirection,
} from "../../src/lib/models/telling-order";
import { getGapsAsWritten } from "../../src/lib/models/telling-gap";
import { formatDisplayDate } from "../../src/lib/models/flexible-date-format";
import type { AnyResource, Folder } from "../../src/lib/models/types";
import FolderTreePicker from "../ResourceTree/FolderTreePicker";
import { listDescendantsSource } from "../WorkArea/Views/OrganizerView/organizerSource";
import useViewportTier from "../../src/lib/hooks/useViewportTier";
import OrderComparisonLists from "./OrderComparisonLists";
import OrderComparisonTable from "./OrderComparisonTable";

const DATE_FIELD = "storyDate";
const WHOLE_PROJECT = "Whole project";

/** The two forms the comparison can be shown in. */
const FORMS = [
  { id: "lists", label: "Lists" },
  { id: "table", label: "Table" },
] as const;

type Form = (typeof FORMS)[number]["id"];

/** One document of the comparison, with what both orders say about it. */
export interface ComparisonRow {
  id: string;
  name: string;
  /** Place as written, from 1, within the scope. */
  writtenPlace: number;
  /** Place in chronological order, or null for an undated document. */
  chronologicalPlace: number | null;
  /** The Event Date as shown, or null for an undated document. */
  date: string | null;
  /** The stored Event Date that is not understood, or null for none. */
  notUnderstood: string | null;
  /** The jump that arrives at this document, if the step to it is one. */
  jump: JumpDirection | null;
  /** The gap from the last dated document as written, in words. */
  gap: string | null;
  /** Named only when an undated document stands between the two. */
  measuredFromName: string | null;
}

/**
 * Both orders over the documents in scope, in As written order. Every place,
 * jump and gap is worked out over that list alone (SR-5).
 */
export function buildComparisonRows(
  documents: readonly AnyResource[],
): ComparisonRow[] {
  const names = new Map(
    documents.map((document) => [document.id, document.name ?? document.id]),
  );
  const gaps = new Map(
    getGapsAsWritten(
      documents.map((document) => ({
        id: document.id,
        eventDate: document.userMetadata?.[DATE_FIELD],
      })),
    ).map((entry) => [entry.id, entry]),
  );
  return orderByTelling(documents, DATE_FIELD).asWritten.map((entry) => {
    const { id } = entry.document;
    const measured = gaps.get(id);
    const isDated = entry.status === "dated";
    return {
      id,
      name: names.get(id) ?? id,
      writtenPlace: entry.writtenPlace,
      chronologicalPlace: isDated ? entry.chronologicalPlace : null,
      date: isDated ? formatDisplayDate(entry.date) : null,
      notUnderstood: isDated ? null : entry.notUnderstood,
      jump: isDated ? (entry.jump?.direction ?? null) : null,
      gap: measured?.gap?.text ?? null,
      measuredFromName: measured?.measuredFrom?.isNamed
        ? (names.get(measured.measuredFrom.id) ?? measured.measuredFrom.id)
        : null,
    };
  });
}

export interface OrderComparisonProps {
  /** Every document of the project, in As written order. */
  documents: readonly AnyResource[];
  /** The project's folders, for narrowing to one. */
  folders: Folder[];
  /** Called with a document's id when it is activated. */
  onSelect: (id: string) => void;
  className?: string;
}

/**
 * The order as written beside the chronological order, over the whole project
 * or one folder and its subfolders (telling-and-date-order SR-4 to SR-6), as
 * two lists or a table. At phone width it is the table only (SR-13). It only
 * reads: opening and narrowing write nothing (SR-19).
 */
export default function OrderComparison({
  documents,
  folders,
  onSelect,
  className = "",
}: OrderComparisonProps): JSX.Element {
  const headingId = React.useId();
  const [folderId, setFolderId] = React.useState<string | undefined>(undefined);
  const [chosenForm, setChosenForm] = React.useState<Form>("lists");
  const isPhone = useViewportTier() === "phone";
  const form: Form = isPhone ? "table" : chosenForm;

  // A folder deleted or merged away must not read as an empty one.
  const folder = folders.find((candidate) => candidate.id === folderId);
  const isFolderGone = folderId !== undefined && folder === undefined;
  const scopeId = folder?.id;

  const rows = React.useMemo(
    () =>
      buildComparisonRows(
        scopeId === undefined
          ? documents
          : listDescendantsSource(scopeId, [...folders, ...documents]).cards,
      ),
    [documents, folders, scopeId],
  );

  const scopeName = folder?.name ?? WHOLE_PROJECT;

  return (
    <section
      className={`timeline-comparison ${className}`}
      aria-labelledby={headingId}
    >
      <div className="timeline-comparison-header">
        <h2 id={headingId} className="timeline-comparison-heading">
          Order comparison
        </h2>
        {!isPhone && (
          <div
            className="timeline-comparison-forms"
            role="group"
            aria-label="Comparison shown as"
          >
            {FORMS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className="timeline-view-toggle"
                aria-pressed={form === id}
                onClick={() => setChosenForm(id)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="timeline-comparison-scope">
          <FolderTreePicker
            folders={folders}
            value={scopeId}
            onChange={setFolderId}
            rootLabel={WHOLE_PROJECT}
            aria-label={`Folder compared: ${scopeName}`}
          />
        </div>
      </div>
      {isFolderGone && (
        <p role="status" className="timeline-comparison-message">
          That folder is no longer in the project. Showing the whole project.
        </p>
      )}
      {rows.length === 0 ? (
        <p className="timeline-comparison-message">
          {folder
            ? "No documents in this folder."
            : "No documents in this project."}
        </p>
      ) : form === "lists" ? (
        <OrderComparisonLists rows={rows} onSelect={onSelect} />
      ) : (
        <OrderComparisonTable
          rows={rows}
          caption={`${scopeName}: documents in As written order`}
          onSelect={onSelect}
        />
      )}
    </section>
  );
}
