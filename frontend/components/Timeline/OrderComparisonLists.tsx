import React from "react";
import type { ComparisonRow } from "./OrderComparison";

export interface OrderComparisonListsProps {
  /** In As written order. */
  rows: readonly ComparisonRow[];
  /** Called with a document's id when either of its places is activated. */
  onSelect: (id: string) => void;
}

/**
 * A document's two places. The chronological side holds the "No date" group,
 * so an undated document has a place on both sides too.
 */
type Side = "written" | "chronological";

interface Mark {
  id: string;
  side: Side;
}

/** A line's ends, in pixels from the top of the two lists. */
interface Line {
  id: string;
  from: number;
  to: number;
}

type Register = (
  side: Side,
  id: string,
  button: HTMLButtonElement | null,
) => void;

/** The app's own setting or the system's; either one stops the animation. */
function getScrollBehavior(): ScrollBehavior {
  const isReducedInApp =
    document.documentElement.classList.contains("gw-reduced-motion");
  const isReducedBySystem = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  return isReducedInApp || isReducedBySystem ? "auto" : "smooth";
}

/** What a place says besides its own number and the document's name. */
function getDetails(row: ComparisonRow, side: Side): string[] {
  const stored =
    row.notUnderstood === null ? null : `${row.notUnderstood}, not understood`;
  const date = row.date ?? stored;
  if (side === "chronological") {
    const written = `As written ${row.writtenPlace}`;
    return date === null ? [written] : [written, date];
  }
  const details = [
    row.chronologicalPlace === null
      ? "Chronological order: No date"
      : `Chronological order ${row.chronologicalPlace}`,
  ];
  if (date !== null) details.push(date);
  if (row.gap !== null) {
    const from =
      row.measuredFromName === null ? "" : `, from ${row.measuredFromName}`;
    details.push(`Gap from previous: ${row.gap}${from}`);
  }
  return details;
}

interface PlaceProps {
  row: ComparisonRow;
  side: Side;
  isMarked: boolean;
  onActivate: (id: string, side: Side) => void;
  register: Register;
}

/** One document's place in one of the lists. */
const Place = React.memo(function Place({
  row,
  side,
  isMarked,
  onActivate,
  register,
}: PlaceProps): JSX.Element {
  const jumpId = React.useId();
  const detailId = React.useId();
  const number = side === "written" ? row.writtenPlace : row.chronologicalPlace;

  return (
    <li
      className="timeline-comparison-place"
      aria-current={isMarked ? "true" : undefined}
    >
      {number !== null && (
        <span className="timeline-comparison-number">{number}</span>
      )}
      <div className="timeline-comparison-place-body">
        <button
          type="button"
          ref={(button) => register(side, row.id, button)}
          className="timeline-comparison-name"
          aria-describedby={
            row.jump === null ? detailId : `${jumpId} ${detailId}`
          }
          onClick={() => onActivate(row.id, side)}
        >
          {row.name}
        </button>
        {row.jump !== null && (
          <>
            {" "}
            <span id={jumpId} className="timeline-comparison-jump">
              {row.jump}
            </span>
          </>
        )}
        <div id={detailId} className="timeline-comparison-details">
          {getDetails(row, side).map((detail) => (
            <div key={detail}>{detail}</div>
          ))}
        </div>
      </div>
    </li>
  );
});

/**
 * The order as written beside the chronological order, each dated document's
 * two places joined by a line (telling-and-date-order SR-6, SR-8, SR-28). The
 * lines are decoration: every place says in text what its line shows. Each
 * list holds every document, however many there are.
 */
export default function OrderComparisonLists({
  rows,
  onSelect,
}: OrderComparisonListsProps): JSX.Element {
  const writtenId = React.useId();
  const chronologicalId = React.useId();
  const noDateId = React.useId();
  const listsRef = React.useRef<HTMLDivElement>(null);
  const buttons = React.useRef(new Map<string, HTMLButtonElement>());
  const [mark, setMark] = React.useState<Mark | null>(null);
  const [lines, setLines] = React.useState<Line[]>([]);

  const chronological = React.useMemo(
    () =>
      rows
        .filter((row) => row.chronologicalPlace !== null)
        .sort((a, b) => a.chronologicalPlace! - b.chronologicalPlace!),
    [rows],
  );
  const undated = React.useMemo(
    () => rows.filter((row) => row.chronologicalPlace === null),
    [rows],
  );

  const register = React.useCallback<Register>((side, id, button) => {
    const key = `${side}:${id}`;
    if (button) buttons.current.set(key, button);
    else buttons.current.delete(key);
  }, []);

  // Selects, then leads to the other place: marked, focused and in view.
  const activate = React.useCallback(
    (id: string, side: Side) => {
      onSelect(id);
      const other: Side = side === "written" ? "chronological" : "written";
      setMark({ id, side: other });
      const target = buttons.current.get(`${other}:${id}`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView?.({
        behavior: getScrollBehavior(),
        // Centred: at the nearest edge, its details would be cut off.
        block: "center",
        inline: "nearest",
      });
    },
    [onSelect],
  );

  // Names wrap, so where each line ends is read from the layout.
  React.useLayoutEffect(() => {
    const lists = listsRef.current;
    if (!lists) return;
    const measure = (): void => {
      const top = lists.getBoundingClientRect().top;
      const middle = (side: Side, id: string): number | null => {
        const box = buttons.current
          .get(`${side}:${id}`)
          ?.getBoundingClientRect();
        return box ? box.top + box.height / 2 - top : null;
      };
      setLines(
        rows.flatMap((row) => {
          if (row.chronologicalPlace === null) return [];
          const from = middle("written", row.id);
          const to = middle("chronological", row.id);
          return from === null || to === null ? [] : [{ id: row.id, from, to }];
        }),
      );
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(lists);
    return () => observer.disconnect();
  }, [rows]);

  const renderPlace = (row: ComparisonRow, side: Side): JSX.Element => (
    <Place
      key={row.id}
      row={row}
      side={side}
      isMarked={mark?.id === row.id && mark.side === side}
      onActivate={activate}
      register={register}
    />
  );

  return (
    <div ref={listsRef} className="timeline-comparison-lists">
      <div>
        <h3 id={writtenId} className="timeline-comparison-list-heading">
          As written
        </h3>
        <ol className="timeline-comparison-list" aria-labelledby={writtenId}>
          {rows.map((row) => renderPlace(row, "written"))}
        </ol>
      </div>
      <div>
        <h3 id={chronologicalId} className="timeline-comparison-list-heading">
          Chronological order
        </h3>
        <ol
          className="timeline-comparison-list"
          aria-labelledby={chronologicalId}
        >
          {chronological.map((row) => renderPlace(row, "chronological"))}
        </ol>
        {chronological.length === 0 && (
          <p className="timeline-comparison-message">No document is dated.</p>
        )}
        <h4 id={noDateId} className="timeline-comparison-list-heading">
          No date
        </h4>
        <ul className="timeline-comparison-list" aria-labelledby={noDateId}>
          {undated.map((row) => renderPlace(row, "chronological"))}
        </ul>
        {undated.length === 0 && (
          <p className="timeline-comparison-message">
            Every document has a date.
          </p>
        )}
      </div>
      <svg
        className="timeline-comparison-lines"
        aria-hidden="true"
        focusable="false"
      >
        {lines.map((line) => (
          <line
            key={line.id}
            data-line-id={line.id}
            data-marked={mark?.id === line.id ? "true" : undefined}
            x1="0"
            x2="100%"
            y1={line.from}
            y2={line.to}
          />
        ))}
      </svg>
    </div>
  );
}
