import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { Timeline } from "../../components/Timeline";
import { placeTimelineItems } from "../../components/Timeline/utils";
import type { TimelineItem, TimelineGroup } from "../../components/Timeline";

const makeItem = (
  id: string,
  label: string,
  startDate: string,
  overrides: Partial<TimelineItem> = {},
): TimelineItem => ({ id, label, startDate, ...overrides });

// Chips are queried by `role="button"`. They used to be `<button
// role="listitem">`, an unallowed role that replaced the button semantics; the
// button now sits inside a `role="listitem"` box and carries the name.

const VAGUE_LEGEND = "Approximate or broad date";

describe("Timeline", () => {
  it("renders a chip for each item", () => {
    const items: TimelineItem[] = [
      makeItem("1", "Chapter One", "2024-01-01"),
      makeItem("2", "Chapter Two", "2024-02-01"),
      makeItem("3", "Chapter Three", "2024-03-01"),
    ];
    render(<Timeline items={items} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("each chip has an aria-label matching its item label", () => {
    const items: TimelineItem[] = [
      makeItem("1", "Scene One", "2024-01-01"),
      makeItem("2", "Scene Two", "2024-02-15"),
    ];
    render(<Timeline items={items} />);
    expect(
      screen.getByRole("button", { name: "Scene One" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Scene Two" }),
    ).toBeInTheDocument();
  });

  it("calls item onClick with the item id when clicked", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const items: TimelineItem[] = [
      makeItem("abc", "Clickable Scene", "2024-04-01", { onClick }),
    ];
    render(<Timeline items={items} />);
    await user.click(screen.getByRole("button", { name: "Clickable Scene" }));
    expect(onClick).toHaveBeenCalledWith("abc");
  });

  it("renders group labels when groups are provided", () => {
    const groups: TimelineGroup[] = [
      { id: "g1", label: "Act One" },
      { id: "g2", label: "Act Two" },
    ];
    const items: TimelineItem[] = [
      makeItem("1", "Scene A", "2024-01-01", { groupId: "g1" }),
      makeItem("2", "Scene B", "2024-02-01", { groupId: "g2" }),
    ];
    render(<Timeline items={items} groups={groups} />);
    expect(screen.getByText("Act One")).toBeInTheDocument();
    expect(screen.getByText("Act Two")).toBeInTheDocument();
  });

  it("renders without crashing when items is empty", () => {
    const { container } = render(<Timeline items={[]} />);
    expect(container.firstChild).toBeTruthy();
  });

  it("renders axis tick labels", () => {
    const items: TimelineItem[] = [makeItem("1", "Scene", "2024-01-01")];
    render(<Timeline items={items} />);
    expect(screen.getAllByTestId("timeline-tick-label").length).toBeGreaterThan(
      0,
    );
  });

  const tickLabels = (): string[] =>
    screen
      .getAllByTestId("timeline-tick-label")
      .map((el: HTMLElement) => el.textContent ?? "");

  it("labels BCE data with the year and BCE", () => {
    render(
      <Timeline
        items={[
          makeItem("1", "Ides", "15 March 44 BCE"),
          makeItem("2", "Earlier", "200 BCE"),
        ]}
      />,
    );
    const labels = tickLabels();
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) expect(label).toMatch(/\d+ BCE$/);
  });

  it("labels millennia data by year", () => {
    render(
      <Timeline
        items={[makeItem("1", "Old", "3000 BCE"), makeItem("2", "New", "2000")]}
      />,
    );
    const labels = tickLabels();
    expect(labels.some((l) => l.endsWith("BCE"))).toBe(true);
    for (const label of labels) {
      expect(label).toMatch(/^\d+( BCE| CE)?$/);
    }
  });

  it("draws no tick labels when nothing is placed", () => {
    render(<Timeline items={[makeItem("1", "Kept", "someday")]} />);
    expect(screen.queryByTestId("timeline-tick-label")).not.toBeInTheDocument();
    expect(screen.getByText("1 date not understood")).toBeInTheDocument();
    expect(screen.getByText(/no dated scenes/i)).toBeInTheDocument();
  });

  it("puts items in equal positions in the given order in the DOM, in lanes of their own", async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        items={[
          makeItem("z", "First", "1847-03-04"),
          makeItem("a", "Second", "1847-03-04"),
          makeItem("m", "Third", "c. 1847-03-04"),
        ]}
      />,
    );
    const chips = screen.getAllByRole("button", {
      name: /^(First|Second|Third)\b/,
    });
    expect(chips.map((c: HTMLElement) => c.getAttribute("aria-label"))).toEqual(
      ["First", "Second", "Third, c. 4 March 1847"],
    );
    const tops = chips.map((c: HTMLElement) =>
      parseFloat(c.parentElement!.style.top),
    );
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);
    chips[0].focus();
    await user.tab();
    expect(chips[1]).toHaveFocus();
  });

  it("orders rows by the tree order of their first item", () => {
    render(
      <Timeline
        items={[
          makeItem("1", "Loose", "1847"),
          makeItem("2", "Filed", "1847", { groupId: "g1" }),
        ]}
        groups={[{ id: "g1", label: "Act One" }]}
      />,
    );
    expect(
      screen
        .getAllByRole("list")
        .map((l: HTMLElement) => l.getAttribute("aria-label")),
    ).toEqual(["timeline items", "Act One items"]);
  });

  it("keeps the left-out count under a POV filter", async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        items={[
          makeItem("1", "Seen", "1847", { metadata: { pov: "Mira" } }),
          makeItem("2", "Kept", "the 1800s", { metadata: { pov: "Callum" } }),
          makeItem("3", "Number", "", { startDate: 1847 }),
        ]}
        povNames={["Mira", "Callum"]}
      />,
    );
    expect(screen.getByText("2 dates not understood")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Callum" }));
    expect(screen.getByText("2 dates not understood")).toBeInTheDocument();
    expect(screen.getByText("0 SCENES")).toBeInTheDocument();
  });

  const gapLabels = (first: string, second: string) => {
    render(
      <Timeline
        items={[makeItem("1", "A", first), makeItem("2", "B", second)]}
      />,
    );
    return screen.queryAllByTestId("timeline-gap-label");
  };

  it("labels a gap between exact days", () => {
    expect(gapLabels("1847-03-01", "1847-04-01")).toHaveLength(1);
  });

  it("labels a gap between exact times", () => {
    expect(gapLabels("1847-03-01T09:00", "1847-03-01T21:00")).toHaveLength(1);
  });

  it.each([
    ["c. 1847-03-01", "1847-04-01"],
    ["1847-03-01", "June 1847"],
    ["1847", "1900"],
  ])("labels no gap between %s and %s", (first, second) => {
    expect(gapLabels(first, second)).toHaveLength(0);
  });

  it("renders zoom in and zoom out controls", () => {
    render(<Timeline items={[makeItem("1", "Scene", "2024-01-01")]} />);
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Zoom out" }),
    ).toBeInTheDocument();
  });

  it("zoom out button is disabled at minimum zoom (100%)", () => {
    render(
      <Timeline
        items={[makeItem("1", "Scene", "2024-01-01")]}
        config={{ initialZoom: 1 }}
      />,
    );
    const zoomOut = screen.getByRole("button", { name: "Zoom out" });
    expect(zoomOut).toBeDisabled();
  });

  it("zoom in button is disabled at maximum zoom", async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        items={[makeItem("1", "Scene", "2024-01-01")]}
        config={{ initialZoom: 10 }}
      />,
    );
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    expect(zoomIn).toBeDisabled();
  });

  it("clicking zoom in increments the zoom level", async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        items={[makeItem("1", "Scene", "2024-01-01")]}
        config={{ initialZoom: 1 }}
      />,
    );
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    await user.click(zoomIn);
    expect(screen.getByText("150%")).toBeInTheDocument();
  });

  it("items without a groupId render in an ungrouped row when groups are provided", () => {
    const groups: TimelineGroup[] = [{ id: "g1", label: "Characters" }];
    const items: TimelineItem[] = [
      makeItem("1", "Grouped", "2024-01-01", { groupId: "g1" }),
      makeItem("2", "Ungrouped", "2024-02-01"),
    ];
    render(<Timeline items={items} groups={groups} />);
    expect(screen.getByRole("button", { name: "Grouped" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ungrouped" }),
    ).toBeInTheDocument();
  });

  it("default zoom is 200%", () => {
    render(<Timeline items={[makeItem("1", "Scene", "2024-01-01")]} />);
    expect(screen.getByText("200%")).toBeInTheDocument();
  });

  it("clicking the zoom percentage label resets zoom to 200%", async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        items={[makeItem("1", "Scene", "2024-01-01")]}
        config={{ initialZoom: 1 }}
      />,
    );
    // Zoom in to 150%
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("150%")).toBeInTheDocument();
    // Click the percentage label to reset
    await user.click(screen.getByRole("button", { name: "Reset zoom" }));
    expect(screen.getByText("200%")).toBeInTheDocument();
  });

  it("back-to-back, non-overlapping scenes stay in a single lane", () => {
    // Scene One ends exactly when Scene Two starts (a stored end day includes
    // the whole day) — touching, not overlapping — so both should pack into
    // lane 0 and the row should stay at its single-lane minimum height.
    const items: TimelineItem[] = [
      makeItem("1", "Scene One", "2024-01-01", { endDate: "2024-01-09" }),
      makeItem("2", "Scene Two", "2024-01-10", { endDate: "2024-01-20" }),
    ];
    render(<Timeline items={items} />);
    const track = screen.getByRole("list", { name: "timeline items" });
    expect(track.style.height).toBe("56px");
  });

  it("genuinely overlapping scenes are pushed onto separate lanes", () => {
    // Scene Two starts before Scene One ends — a real date overlap — so a
    // second lane is required and the row grows taller.
    const items: TimelineItem[] = [
      makeItem("1", "Scene One", "2024-01-01", { endDate: "2024-01-10" }),
      makeItem("2", "Scene Two", "2024-01-05", { endDate: "2024-01-15" }),
    ];
    render(<Timeline items={items} />);
    const track = screen.getByRole("list", { name: "timeline items" });
    expect(track.style.height).toBe("96px");
  });

  it("POV filter pills render when povNames are passed", () => {
    render(
      <Timeline
        items={[makeItem("1", "Scene", "2024-01-01")]}
        povNames={["Mira", "Callum"]}
      />,
    );
    expect(screen.getByRole("button", { name: "ALL" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mira" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Callum" })).toBeInTheDocument();
  });

  const chip = (name: string | RegExp): HTMLElement =>
    screen.getByRole("button", { name });

  it.each([
    ["1880s", "1880s"],
    ["1847", "1847"],
    ["March 1847", "March 1847"],
    ["c. 1847-03-04", "c. 4 March 1847"],
    ["c. 1847-03-04T21:30", "c. 4 March 1847, 21:30"],
  ])("draws %s as a dashed bar named with its date", (stored, display) => {
    render(<Timeline items={[makeItem("1", "Scene", stored)]} />);
    const bar = chip(`Scene, ${display}`);
    expect(bar).toHaveClass("timeline-chip-vague");
    expect(bar).toHaveTextContent(`Scene, ${display}`);
  });

  it("keeps an approximate day with a Duration of 0 a dashed bar, not a pin", () => {
    render(
      <Timeline
        items={[
          makeItem("1", "Scene", "c. 1847-03-04", { durationMinutes: 0 }),
        ]}
      />,
    );
    const bar = chip("Scene, c. 4 March 1847");
    expect(bar).toHaveClass("timeline-chip-vague");
    expect(bar.parentElement!.style.width).not.toContain("pin-width");
    expect(bar.parentElement!.style.minWidth).toBe(
      "var(--timeline-item-vague-min-width)",
    );
  });

  it("dashes a bar whose end alone is vague", () => {
    render(
      <Timeline
        items={[makeItem("1", "Scene", "1847-03-04", { endDate: "June 1847" })]}
      />,
    );
    expect(chip("Scene, 4 March 1847")).toHaveClass("timeline-chip-vague");
  });

  it.each<[string, Partial<TimelineItem>]>([
    ["pin", {}],
    ["solid bar", { endDate: "1847-03-20" }],
    ["Outline item", { endDate: "1847-03-20", status: "Outline" }],
    ["item with an end that is not understood", { endDate: "someday" }],
  ])("does not dash an exact %s", (_kind, overrides) => {
    render(
      <Timeline items={[makeItem("1", "Scene", "1847-03-04", overrides)]} />,
    );
    expect(chip("Scene")).not.toHaveClass("timeline-chip-vague");
    expect(screen.queryByText(VAGUE_LEGEND)).not.toBeInTheDocument();
  });

  it("explains the dashed bar in the legend without any POV", () => {
    render(<Timeline items={[makeItem("1", "Scene", "1847")]} />);
    expect(screen.getByText(VAGUE_LEGEND)).toBeInTheDocument();
    expect(screen.queryByText("POV")).not.toBeInTheDocument();
    expect(screen.queryByText("Outline")).not.toBeInTheDocument();
  });

  it("gives a dashed bar's minimum width a lane of its own", () => {
    render(
      <Timeline
        items={[
          makeItem("1", "Around", "c. 1847-03-01", { durationMinutes: 0 }),
          // Bars, not pins: a pin sits lower in its lane than a bar does.
          makeItem("2", "Next", "1847-03-02", { endDate: "1847-03-02" }),
          makeItem("3", "Far", "1900-01-01", { endDate: "1910-01-01" }),
        ]}
      />,
    );
    const top = (name: string | RegExp): number =>
      parseFloat(chip(name).parentElement!.style.top);
    expect(top("Next")).toBeGreaterThan(top(/^Around/));
    expect(top("Far")).toBe(top(/^Around/));
  });

  it("ends a one-day Duration on the next day, one day long", () => {
    const [placed] = placeTimelineItems([
      makeItem("1", "Scene", "1847-03-04", { durationMinutes: 1440 }),
    ]).placed;
    expect(placed.extent.endDate).toMatchObject({ month: 3, day: 5 });
    expect(placed.extent.end - placed.extent.start).toBe(1440);
    expect(placed.extent.isVague).toBe(false);
  });
});

const ORDERING_RULE =
  "Dates are ordered by where their period starts. On equal starts the broader date comes first. Approximate marks do not move a date. BCE comes before CE. Equal dates in the same row follow As written.";

describe("Timeline: why is it here panel", () => {
  const chip = (name: string | RegExp): HTMLElement =>
    screen.getByRole("button", { name });

  const renderScene = (stored = "1847-03-04") => {
    const onClick = vi.fn();
    const view = render(
      <Timeline items={[makeItem("s", "Scene", stored, { onClick })]} />,
    );
    return { onClick, ...view };
  };

  it.each([
    ["1880s", "1880s", "1 January 1880", "decade"],
    ["480s BCE", "480s BCE", "1 January 489 BCE", "decade"],
    ["1847", "1847", "1 January 1847", "year"],
    ["March 1847", "March 1847", "1 March 1847", "month"],
    ["c. 1847-03-04", "c. 4 March 1847", "4 March 1847", "day"],
    [
      "c. 1847-03-04T21:30",
      "c. 4 March 1847, 21:30",
      "4 March 1847, 21:30",
      "minute",
    ],
    ["4 March 850 CE", "4 March 850 CE", "4 March 850 CE", "day"],
  ])(
    "says where %s is placed and why",
    async (stored, display, placedAt, unit) => {
      const user = userEvent.setup();
      renderScene(stored);
      await user.click(chip(/^Scene/));
      const panel = screen.getByRole("dialog", { name: "Scene" });
      expect(within(panel).getByText(display)).toBeInTheDocument();
      expect(
        within(panel).getByText(
          `Placed at ${placedAt}, the start of the ${unit}`,
        ),
      ).toBeInTheDocument();
      expect(within(panel).getByText(ORDERING_RULE)).toBeInTheDocument();
      expect(panel).toHaveAccessibleDescription(
        expect.stringContaining(`the start of the ${unit}`),
      );
    },
  );

  it.each([
    ["click", null],
    ["Enter", "{Enter}"],
    ["Space", " "],
  ])("selects and opens the focused panel on %s", async (_name, key) => {
    const user = userEvent.setup();
    const { onClick } = renderScene();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    if (key === null) await user.click(chip("Scene"));
    else {
      chip("Scene").focus();
      await user.keyboard(key);
    }
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledWith("s");
    expect(screen.getByRole("dialog", { name: "Scene" })).toHaveFocus();
  });

  it("opens for an item with no onClick", async () => {
    const user = userEvent.setup();
    render(<Timeline items={[makeItem("s", "Scene", "1847")]} />);
    await user.click(chip(/^Scene/));
    expect(screen.getByRole("dialog", { name: "Scene" })).toBeInTheDocument();
  });

  it("stays when the pointer leaves or goes elsewhere", async () => {
    const user = userEvent.setup();
    renderScene();
    await user.click(chip("Scene"));
    await user.unhover(chip("Scene"));
    await user.click(document.body);
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByRole("dialog", { name: "Scene" })).toBeInTheDocument();
  });

  it("closes with its button and returns focus to the item", async () => {
    const user = userEvent.setup();
    renderScene();
    await user.click(chip("Scene"));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(chip("Scene")).toHaveFocus());
  });

  it("closes on Escape, from outside it too, and returns focus", async () => {
    const user = userEvent.setup();
    renderScene();
    await user.click(chip("Scene"));
    screen.getByRole("button", { name: "Zoom in" }).focus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(chip("Scene")).toHaveFocus());
  });

  it("moves to the next item activated, and returns focus to that one", async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        items={[
          makeItem("1", "First", "1847-03-04"),
          makeItem("2", "Second", "1847-04-04"),
        ]}
      />,
    );
    await user.click(chip("First"));
    await user.click(chip("Second"));
    expect(screen.getByRole("dialog", { name: "Second" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(chip("Second")).toHaveFocus());
  });

  it("closes, and stays closed, when its item can no longer be placed", async () => {
    const user = userEvent.setup();
    const { rerender } = renderScene();
    await user.click(chip("Scene"));
    rerender(<Timeline items={[makeItem("s", "Scene", "someday")]} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    rerender(<Timeline items={[makeItem("s", "Scene", "1847-03-04")]} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

// jsdom has no layout or colour mixing: these pin which class and fill variable
// each status uses. The contrast itself is measured in e2e/timeline-view.
describe("Timeline chip colours", () => {
  const span = { endDate: "1847-03-20" };

  const renderOne = (overrides: Partial<TimelineItem>): HTMLElement => {
    render(
      <Timeline items={[makeItem("1", "Scene", "1847-03-04", overrides)]} />,
    );
    return screen.getByRole("button", { name: /^Scene/ });
  };

  const fill = (button: HTMLElement): string =>
    button.style.getPropertyValue("--timeline-chip-fill");

  it.each<[string, Partial<TimelineItem>]>([
    ["bar", span],
    ["Final bar", { ...span, status: "Final" }],
    ["pin", {}],
    ["Outline pin", { status: "Outline" }],
  ])("draws a solid %s from the fill variable", (_kind, overrides) => {
    const button = renderOne(overrides);
    expect(button).toHaveClass("timeline-chip-solid");
    expect(button).not.toHaveClass("timeline-chip-outline");
    expect(fill(button)).toBe("var(--timeline-item-bg)");
  });

  it("fills a chip with its item's colour when it has one", () => {
    const button = renderOne({ ...span, color: "var(--timeline-pov-2)" });
    expect(fill(button)).toBe("var(--timeline-pov-2)");
  });

  it.each(["Draft", "Outline", "In Progress"])(
    "draws a %s bar with the Outline class, not the solid one",
    (status) => {
      const button = renderOne({ ...span, status });
      expect(button).toHaveClass("timeline-chip-outline");
      expect(button).not.toHaveClass("timeline-chip-solid");
      expect(fill(button)).toBe("var(--timeline-item-bg)");
    },
  );

  it("hatches a dashed bar with an Outline status", () => {
    const button = renderOne({ endDate: "June 1847", status: "Outline" });
    expect(button).toHaveClass("timeline-chip-vague", "timeline-chip-hatched");
    expect(button).not.toHaveClass("timeline-chip-outline");
    expect(button.childElementCount).toBe(0);
  });

  it.each<[string, Partial<TimelineItem>]>([
    ["solid bar", span],
    ["Outline bar", { ...span, status: "Outline" }],
    ["dashed Outline bar", { endDate: "June 1847", status: "Outline" }],
    ["pin", {}],
  ])("sets no opacity or colour inline on a %s", (_kind, overrides) => {
    const button = renderOne(overrides);
    expect(button.style.opacity).toBe("");
    expect(button.style.color).toBe("");
    expect(button.style.backgroundColor).toBe("");
  });
});

describe("Timeline: No date group", () => {
  const group = (): HTMLElement =>
    screen.getByRole("region", { name: "No date" });
  const names = (): string[] =>
    within(group())
      .getAllByRole("button")
      .map((button: HTMLElement) => button.textContent ?? "");

  it("lists the undated documents in the order given", () => {
    render(
      <Timeline
        items={[]}
        undated={[
          { id: "b", label: "Zebra", notUnderstood: null },
          { id: "a", label: "Apple", notUnderstood: null },
        ]}
      />,
    );
    expect(names()).toEqual(["Zebra", "Apple"]);
  });

  it("shows stored text that is not understood, marked in words", () => {
    render(
      <Timeline
        items={[]}
        undated={[{ id: "k", label: "Kept", notUnderstood: "the 1800s" }]}
      />,
    );
    expect(
      within(group()).getByRole("button", {
        name: "Kept the 1800s, not understood",
      }),
    ).toBeInTheDocument();
  });

  it("is shown when empty, and says so", () => {
    render(<Timeline items={[]} undated={[]} />);
    expect(
      within(group()).getByText("No documents without a date"),
    ).toBeInTheDocument();
    expect(within(group()).queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("is left out when the caller supplies no undated list", () => {
    render(<Timeline items={[]} />);
    expect(
      screen.queryByRole("region", { name: "No date" }),
    ).not.toBeInTheDocument();
  });

  it("is outside the time axis's scroll container", () => {
    render(<Timeline items={[makeItem("1", "Scene", "1847")]} undated={[]} />);
    let node: HTMLElement | null = screen.getByTestId("timeline-axis");
    while (node && node.style.overflowX !== "auto") node = node.parentElement;
    expect(node).not.toBeNull();
    expect(node).not.toContainElement(group());
  });

  it("is unchanged by the point-of-view filter", async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        items={[
          makeItem("1", "Dated", "1847", { metadata: { pov: "Alice" } }),
          makeItem("2", "Other", "1848", { metadata: { pov: "Bob" } }),
        ]}
        povNames={["Alice", "Bob"]}
        undated={[{ id: "u", label: "Loose", notUnderstood: null }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Bob" }));
    expect(names()).toEqual(["Loose"]);
  });

  it("activates by click and by keyboard without opening the panel", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Timeline
        items={[]}
        undated={[{ id: "u", label: "Loose", notUnderstood: null, onClick }]}
      />,
    );
    const button = within(group()).getByRole("button", { name: "Loose" });
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick.mock.calls).toEqual([["u"], ["u"], ["u"]]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });
});
