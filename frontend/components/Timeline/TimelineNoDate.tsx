import React from "react";
import type { TimelineUndatedItem } from "./types";

export interface TimelineNoDateProps {
  /** In As written order; empty when every document is dated. */
  items: readonly TimelineUndatedItem[];
}

/**
 * The documents with no place on the time axis (telling-and-date-order SR-3).
 * It sits outside the axis's scroll container, scrolls on its own, and is
 * drawn also when empty, so that "none" is said and not left blank.
 */
export default function TimelineNoDate({
  items,
}: TimelineNoDateProps): JSX.Element {
  const headingId = React.useId();

  return (
    <section className="timeline-no-date" aria-labelledby={headingId}>
      <h2 id={headingId} className="timeline-no-date-heading">
        No date
      </h2>
      {items.length === 0 ? (
        <p className="timeline-no-date-empty">No documents without a date</p>
      ) : (
        <ul className="timeline-no-date-list">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="timeline-no-date-item"
                onClick={() => item.onClick?.(item.id)}
              >
                <span>{item.label}</span>
                {item.notUnderstood !== null && (
                  <>
                    {" "}
                    <span className="timeline-no-date-stored">
                      {item.notUnderstood}, not understood
                    </span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
