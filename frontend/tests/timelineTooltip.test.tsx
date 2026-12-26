import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TimelineTooltip from "../components/Timeline/TimelineTooltip";
import type { TimelineItem } from "../components/Timeline/types";

function makeItem(overrides?: Partial<TimelineItem>): TimelineItem {
  return { id: "r1", label: "Scene A", startDate: "2024-01-01", ...overrides };
}

function renderTooltip(item: TimelineItem) {
  return render(
    <TimelineTooltip
      visible
      x={10}
      y={10}
      item={item}
      containerWidth={800}
      containerHeight={600}
    />,
  );
}

describe("TimelineTooltip — date row", () => {
  it("shows the display form, with the year and era and no invented time", () => {
    renderTooltip(makeItem({ startDate: "15 March 44 BCE" }));
    expect(screen.getByText("15 March 44 BCE")).toBeInTheDocument();
    expect(screen.queryByText(/00:00/)).not.toBeInTheDocument();
  });

  it("shows a stored ISO day in words", () => {
    renderTooltip(makeItem({ startDate: "1847-03-12" }));
    expect(screen.getByText("12 March 1847")).toBeInTheDocument();
  });
});

describe("TimelineTooltip — duration row", () => {
  function expectNoDurationRow(): void {
    expect(screen.queryByText("DURATION")).not.toBeInTheDocument();
    expect(screen.queryByText("Point event")).not.toBeInTheDocument();
  }

  it.each(["1880s", "1800s decade", "1847", "March 1847", "c. 12 March 1847"])(
    "has no Duration row for %s with no stored Duration",
    (startDate: string) => {
      renderTooltip(makeItem({ startDate }));
      expect(screen.getByText(startDate)).toBeInTheDocument();
      expectNoDurationRow();
    },
  );

  it("has no Duration row when only the end is vague", () => {
    renderTooltip(makeItem({ startDate: "1847-03-12", endDate: "1848" }));
    expectNoDurationRow();
  });

  it("shows the stored Duration of a vague date", () => {
    renderTooltip(
      makeItem({ startDate: "c. 12 March 1847", durationMinutes: 120 }),
    );
    expect(screen.getByText("DURATION")).toBeInTheDocument();
    expect(screen.getByText("2h")).toBeInTheDocument();
  });

  it("calls an exact day with no Duration a point event", () => {
    renderTooltip(makeItem({ startDate: "1847-03-12" }));
    expect(screen.getByText("Point event")).toBeInTheDocument();
  });
});

describe("TimelineTooltip — notes row", () => {
  it("renders a NOTES row with the value when the item has notes metadata", () => {
    renderTooltip(
      makeItem({ metadata: { notes: "A private authoring note." } }),
    );
    expect(screen.getByText("NOTES")).toBeInTheDocument();
    expect(screen.getByText("A private authoring note.")).toBeInTheDocument();
  });

  it("omits the NOTES row when the item has no notes", () => {
    renderTooltip(makeItem({ metadata: { pov: "Alice" } }));
    expect(screen.queryByText("NOTES")).not.toBeInTheDocument();
  });
});
