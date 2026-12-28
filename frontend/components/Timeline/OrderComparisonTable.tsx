import React from "react";
import type { ComparisonRow } from "./OrderComparison";

export interface OrderComparisonTableProps {
  /** In As written order. */
  rows: readonly ComparisonRow[];
  /** Says what the table covers, for assistive technology. */
  caption: string;
  /** Called with a document's id when its name is activated. */
  onSelect: (id: string) => void;
}

/** A cell with nothing to say, so that it is not read as blank. */
function NoValue(): JSX.Element {
  return (
    <>
      <span aria-hidden="true">–</span>
      <span className="timeline-comparison-sr-only">None</span>
    </>
  );
}

function DateCell({ row }: { row: ComparisonRow }): JSX.Element {
  if (row.date !== null) return <>{row.date}</>;
  if (row.notUnderstood !== null) {
    return <>{row.notUnderstood}, not understood</>;
  }
  return <NoValue />;
}

function GapCell({ row }: { row: ComparisonRow }): JSX.Element {
  if (row.gap === null) return <NoValue />;
  if (row.measuredFromName === null) return <>{row.gap}</>;
  return (
    <>
      {row.gap}, from {row.measuredFromName}
    </>
  );
}

/**
 * The comparison as a table, one row per document in As written order
 * (telling-and-date-order SR-9). Jumps are written out beside the
 * chronological place, so nothing rests on colour or on lines.
 */
export default function OrderComparisonTable({
  rows,
  caption,
  onSelect,
}: OrderComparisonTableProps): JSX.Element {
  return (
    <table className="timeline-comparison-table">
      <caption className="timeline-comparison-sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">As written</th>
          <th scope="col">Document</th>
          <th scope="col">Chronological order</th>
          <th scope="col">Date</th>
          <th scope="col">Gap from previous</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>{row.writtenPlace}</td>
            <th scope="row">
              <button
                type="button"
                className="timeline-comparison-name"
                onClick={() => onSelect(row.id)}
              >
                {row.name}
              </button>
            </th>
            <td>
              {row.chronologicalPlace ?? "No date"}
              {row.jump !== null && (
                <>
                  {" "}
                  <span className="timeline-comparison-jump">{row.jump}</span>
                </>
              )}
            </td>
            <td>
              <DateCell row={row} />
            </td>
            <td>
              <GapCell row={row} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
