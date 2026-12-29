import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

let fakeState: any = {
  projects: { selectedProjectId: null, projects: {} },
  resources: { resources: [], folders: [] },
};

const mockDispatch = vi.fn();

vi.mock("../src/store/hooks", () => ({
  __esModule: true,
  default: (selector: any) => selector(fakeState),
  useAppDispatch: () => mockDispatch,
}));

vi.mock("../src/store/resourcesSlice", () => ({
  setSelectedResourceId: (id: string) => ({
    type: "resources/setSelectedResourceId",
    payload: id,
  }),
}));

import TimelineView from "../components/WorkArea/Views/TimelineView";
import { createTextResource } from "../src/lib/models/resource";

beforeEach(() => {
  fakeState = {
    projects: {
      selectedProjectId: "proj1",
      projects: { proj1: { id: "proj1", name: "My Novel" } },
    },
    resources: { resources: [], folders: [] },
  };
});

// Chips are queried by `role="button"`, not `role="listitem"`. They used to be
// `<button role="listitem">` — an unallowed role that REPLACED the button
// semantics, so an activatable chip announced as a plain list item. The button
// now sits inside a `role="listitem"` box, and the name is on the button.

describe("TimelineView", () => {
  it("shows empty state when no resources have storyDate", () => {
    fakeState.resources.resources = [
      createTextResource({ name: "Undated Scene", plainText: "" }),
    ];
    render(<TimelineView />);
    expect(screen.getByText(/no dated scenes/i)).toBeInTheDocument();
  });

  it("renders item chips for resources with storyDate", () => {
    const res = createTextResource({
      name: "Opening Scene",
      plainText: "",
      userMetadata: { storyDate: "2024-01-15" },
    });
    fakeState.resources.resources = [res];
    render(<TimelineView />);
    expect(
      screen.getByRole("button", { name: "Opening Scene" }),
    ).toBeInTheDocument();
  });

  it("renders multiple items from multiple resources", () => {
    fakeState.resources.resources = [
      createTextResource({
        name: "Scene A",
        plainText: "",
        userMetadata: { storyDate: "2024-01-01" },
      }),
      createTextResource({
        name: "Scene B",
        plainText: "",
        userMetadata: { storyDate: "2024-02-01" },
      }),
      createTextResource({
        name: "Scene C",
        plainText: "",
        userMetadata: { storyDate: "2024-03-01" },
      }),
    ];
    render(<TimelineView />);
    expect(screen.getByRole("button", { name: "Scene A" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scene B" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scene C" })).toBeInTheDocument();
  });

  it("shows group labels for folders referenced by dated items", () => {
    const folderId = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
    fakeState.resources.folders = [
      { id: folderId, name: "Act One", type: "folder" },
    ];
    fakeState.resources.resources = [
      createTextResource({
        name: "Inciting Incident",
        plainText: "",
        folderId,
        userMetadata: { storyDate: "2024-01-10" },
      }),
    ];
    render(<TimelineView />);
    expect(screen.getByText("Act One")).toBeInTheDocument();
  });

  it("shows the scene count in the toolbar", () => {
    fakeState.resources.resources = [
      createTextResource({
        name: "Scene A",
        plainText: "",
        userMetadata: { storyDate: "2024-01-01" },
      }),
      createTextResource({
        name: "Scene B",
        plainText: "",
        userMetadata: { storyDate: "2024-02-01" },
      }),
    ];
    render(<TimelineView />);
    expect(screen.getByText(/2 SCENES/i)).toBeInTheDocument();
  });

  it("draws no chip for a resource without storyDate", () => {
    fakeState.resources.resources = [
      createTextResource({
        name: "Dated",
        plainText: "",
        userMetadata: { storyDate: "2024-06-01" },
      }),
      createTextResource({ name: "Undated", plainText: "" }),
    ];
    render(<TimelineView />);
    expect(screen.getByRole("button", { name: "Dated" })).toBeInTheDocument();
    expect(
      screen.getAllByRole("list", { name: "timeline items" }),
    ).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Undated" })).not.toHaveAttribute(
      "data-item-id",
    );
  });
});

describe("TimelineView — date positions (flexible dates)", () => {
  const dated = (
    name: string,
    userMetadata: Record<string, string | number>,
    orderIndex = 0,
  ) => ({
    ...createTextResource({ name, plainText: "", userMetadata }),
    orderIndex,
  });

  const chipNames = (): (string | null)[] =>
    screen
      .getAllByRole("listitem")
      .map((li: HTMLElement) =>
        li.querySelector("button")!.getAttribute("aria-label"),
      );

  it("orders equal positions by the resource tree, not the store", () => {
    fakeState.resources.resources = [
      dated("Third", { storyDate: "1847" }, 2),
      dated("First", { storyDate: "1847" }, 0),
      dated("Second", { storyDate: "c. 1847" }, 1),
    ];
    render(<TimelineView />);
    expect(chipNames()).toEqual([
      "First, 1847",
      "Second, c. 1847",
      "Third, 1847",
    ]);
  });

  it("ignores storyTime", () => {
    fakeState.resources.resources = [
      dated("Later in tree", { storyDate: "1847-03-04" }, 1),
      dated(
        "Earlier in tree",
        { storyDate: "1847-03-04", storyTime: "23:00" },
        0,
      ),
    ];
    render(<TimelineView />);
    expect(chipNames()).toEqual(["Earlier in tree", "Later in tree"]);
    expect(screen.queryByText(/dates? not understood/)).not.toBeInTheDocument();
  });

  it("counts kept and non-string dates when nothing is drawn", () => {
    fakeState.resources.resources = [
      dated("Kept", { storyDate: "the 1800s" }),
      dated("Number", { storyDate: 1847 }),
    ];
    render(<TimelineView />);
    expect(screen.getByText("2 dates not understood")).toBeInTheDocument();
    expect(screen.getByText(/no dated scenes/i)).toBeInTheDocument();
    expect(screen.getByText(/add an event date/i)).toBeInTheDocument();
  });

  it("opens with unexpected end and duration values", () => {
    fakeState.resources.resources = [
      dated("Odd", {
        storyDate: "1847-03-04",
        storyEndDate: "soon",
        storyDuration: "a while",
      }),
    ];
    render(<TimelineView />);
    expect(screen.getByRole("button", { name: "Odd" })).toBeInTheDocument();
  });
});

describe("TimelineView — POV / Notes feature gating (Task 9)", () => {
  /** Enable the given feature flags on the active project in fakeState. */
  function enableFeatures(features: Record<string, boolean>): void {
    fakeState.projects.projects.proj1.features = features;
  }

  it("renders POV pills and legend when POV is enabled and present", () => {
    enableFeatures({ pov: true });
    fakeState.resources.resources = [
      createTextResource({
        name: "Scene A",
        plainText: "",
        userMetadata: { storyDate: "2024-01-01", pov: "Alice" },
      }),
      createTextResource({
        name: "Scene B",
        plainText: "",
        userMetadata: { storyDate: "2024-02-01", pov: "Bob" },
      }),
    ];
    render(<TimelineView />);

    // "ALL" filter pill + one pill per POV, plus the legend header.
    expect(screen.getByRole("button", { name: "ALL" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Alice" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bob" })).toBeInTheDocument();
    expect(screen.getByText("POV")).toBeInTheDocument();
  });

  it("hides POV pills and legend when POV is disabled, even if resources carry POV", () => {
    enableFeatures({ pov: false });
    fakeState.resources.resources = [
      createTextResource({
        name: "Scene A",
        plainText: "",
        userMetadata: { storyDate: "2024-01-01", pov: "Alice" },
      }),
    ];
    render(<TimelineView />);

    // The scene still renders, but no POV affordances are present.
    expect(screen.getByRole("button", { name: "Scene A" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "ALL" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Alice" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("POV")).not.toBeInTheDocument();
  });

  it("closes the panel when the filter hides its item, keeping focus on the filter", async () => {
    enableFeatures({ pov: true });
    fakeState.resources.resources = [
      createTextResource({
        name: "Scene A",
        plainText: "",
        userMetadata: { storyDate: "2024-01-01", pov: "Alice" },
      }),
      createTextResource({
        name: "Scene B",
        plainText: "",
        userMetadata: { storyDate: "2024-02-01", pov: "Bob" },
      }),
    ];
    const user = userEvent.setup();
    render(<TimelineView />);
    await user.click(screen.getByRole("button", { name: /^Scene A/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const filter = screen.getByRole("button", { name: "Bob" });
    await user.click(filter);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(filter).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "ALL" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders a plain chronology when POV is enabled but absent (FR4)", () => {
    enableFeatures({ pov: true });
    fakeState.resources.resources = [
      createTextResource({
        name: "Scene A",
        plainText: "",
        userMetadata: { storyDate: "2024-01-01" },
      }),
    ];
    render(<TimelineView />);

    expect(screen.getByRole("button", { name: "Scene A" })).toBeInTheDocument();
    // No POV in the data → no pills, no legend.
    expect(
      screen.queryByRole("button", { name: "ALL" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("POV")).not.toBeInTheDocument();
  });

  it("renders without error when Notes is disabled and a resource has a notes value", () => {
    enableFeatures({ notes: false });
    const res = createTextResource({
      name: "Scene A",
      plainText: "",
      // Notes is the userMetadata field, not the legacy resource-level `notes`.
      userMetadata: {
        storyDate: "2024-01-01",
        notes: "A private authoring note.",
      },
    });
    fakeState.resources.resources = [res];

    expect(() => render(<TimelineView />)).not.toThrow();
    expect(screen.getByRole("button", { name: "Scene A" })).toBeInTheDocument();
  });
});

describe("TimelineView — No date group", () => {
  const ACT_ONE = "a1b2c3d4-e5f6-4890-abcd-ef1234567890";

  const doc = (
    name: string,
    orderIndex: number,
    userMetadata: Record<string, string> = {},
    overrides: { type?: string; folderId?: string } = {},
  ) => ({
    ...createTextResource({ name, plainText: "", userMetadata }),
    orderIndex,
    ...overrides,
  });

  const group = (): HTMLElement =>
    screen.getByRole("region", { name: "No date" });
  const names = (): string[] =>
    within(group())
      .queryAllByRole("button")
      .map((button: HTMLElement) => button.textContent ?? "");

  it("lists undated documents as written, not in store order", () => {
    fakeState.resources.folders = [
      { id: ACT_ONE, name: "Act One", type: "folder", orderIndex: 1 },
    ];
    fakeState.resources.resources = [
      doc("Last", 2),
      doc("In folder", 0, {}, { folderId: ACT_ONE }),
      doc("First", 0),
    ];
    render(<TimelineView />);
    expect(names()).toEqual(["First", "In folder", "Last"]);
  });

  it("lists every kind of document and no folder", () => {
    fakeState.resources.folders = [
      { id: ACT_ONE, name: "Act One", type: "folder", orderIndex: 4 },
    ];
    fakeState.resources.resources = [
      doc("A text", 0),
      doc("A source", 1, {}, { type: "source" }),
      doc("An image", 2, {}, { type: "image" }),
      doc("A recording", 3, {}, { type: "audio" }),
    ];
    render(<TimelineView />);
    expect(names()).toEqual(["A text", "A source", "An image", "A recording"]);
  });

  it("marks stored text not understood and keeps the count line", () => {
    fakeState.resources.resources = [
      doc("Kept", 0, { storyDate: "the 1800s" }),
      doc("Empty", 1, { storyDate: "" }),
      doc("Dated", 2, { storyDate: "1847" }),
    ];
    render(<TimelineView />);
    expect(names()).toEqual(["Kept the 1800s, not understood", "Empty"]);
    expect(screen.getByText("1 date not understood")).toBeInTheDocument();
  });

  it("is shown empty when every document is dated", () => {
    fakeState.resources.resources = [doc("Dated", 0, { storyDate: "1847" })];
    render(<TimelineView />);
    expect(
      within(group()).getByText("No documents without a date"),
    ).toBeInTheDocument();
  });

  it("is shown when no document is dated", () => {
    fakeState.resources.resources = [doc("Loose", 0)];
    render(<TimelineView />);
    expect(names()).toEqual(["Loose"]);
    expect(screen.getByText(/no dated scenes/i)).toBeInTheDocument();
  });

  it("is unchanged by the point-of-view filter", async () => {
    fakeState.projects.projects.proj1.features = { pov: true };
    fakeState.resources.resources = [
      doc("Scene A", 0, { storyDate: "1847", pov: "Alice" }),
      doc("Scene B", 1, { storyDate: "1848", pov: "Bob" }),
      doc("Loose Alice", 2, { pov: "Alice" }),
      doc("Loose none", 3),
    ];
    const user = userEvent.setup();
    render(<TimelineView />);
    await user.click(screen.getByRole("button", { name: "Bob" }));
    expect(names()).toEqual(["Loose Alice", "Loose none"]);
  });

  it.each(["click", "Enter", "Space"])(
    "selects on %s, telling the host first, with no panel and no write",
    async (method) => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const loose = doc("Loose", 0);
      fakeState.resources.resources = [loose];
      const onSelectItem = vi.fn();
      mockDispatch.mockClear();
      const user = userEvent.setup();
      render(<TimelineView onSelectItem={onSelectItem} />);
      const button = within(group()).getByRole("button", { name: "Loose" });
      if (method === "click") {
        await user.click(button);
      } else {
        button.focus();
        await user.keyboard(method === "Enter" ? "{Enter}" : " ");
      }
      expect(onSelectItem).toHaveBeenCalledWith(loose.id);
      expect(mockDispatch.mock.calls).toEqual([
        [{ type: "resources/setSelectedResourceId", payload: loose.id }],
      ]);
      expect(onSelectItem.mock.invocationCallOrder[0]).toBeLessThan(
        mockDispatch.mock.invocationCallOrder[0],
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    },
  );
});

describe("the Timeline's background token (D-60)", () => {
  const stylesDir = join(__dirname, "../styles");
  const read = (name: string): string =>
    readFileSync(join(stylesDir, name), "utf8");

  it("sets --timeline-bg to a color token that is defined", () => {
    const utilities = read("getwrite-utilities.css");
    const defined = `${utilities}\n${read("getwrite-theme.css")}`;
    const token = /--timeline-bg:\s*var\((--[\w-]+)\)/.exec(utilities)?.[1];
    expect(token).toBeDefined();
    expect(defined).toContain(`${token}:`);
  });
});

describe("TimelineView — order comparison", () => {
  const doc = (
    name: string,
    orderIndex: number,
    userMetadata: Record<string, string> = {},
  ) => ({
    ...createTextResource({ name, plainText: "", userMetadata }),
    orderIndex,
  });

  const toggle = (): HTMLElement =>
    screen.getByRole("button", { name: "Compare orders" });
  const rowNames = (): (string | null)[] =>
    within(screen.getByRole("table"))
      .getAllByRole("rowheader")
      .map((cell: HTMLElement) => cell.textContent);
  // The comparison opens on its lists; these cases read the table.
  const openTable = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(toggle());
    await user.click(screen.getByRole("button", { name: "Table" }));
  };

  it("is off at first, and replaces the chart while on", async () => {
    fakeState.resources.resources = [
      doc("Dated", 0, { storyDate: "1847" }),
      doc("Loose", 1),
    ];
    const user = userEvent.setup();
    render(<TimelineView />);
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await openTable(user);
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(rowNames()).toEqual(["Dated", "Loose"]);
    expect(screen.queryByTestId("timeline-axis")).not.toBeInTheDocument();

    await user.click(toggle());
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByTestId("timeline-axis")).toBeInTheDocument();
  });

  it("lists as written, whatever the point-of-view filter was", async () => {
    fakeState.projects.projects.proj1.features = { pov: true };
    fakeState.resources.resources = [
      doc("Second", 1, { storyDate: "1847", pov: "Bob" }),
      doc("First", 0, { storyDate: "1848", pov: "Alice" }),
    ];
    const user = userEvent.setup();
    render(<TimelineView />);
    await user.click(screen.getByRole("button", { name: "Bob" }));
    await openTable(user);
    expect(rowNames()).toEqual(["First", "Second"]);
  });

  it("selects only, keeps the comparison open and writes nothing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const scene = doc("Scene", 0, { storyDate: "1847" });
    fakeState.resources.resources = [scene];
    const onSelectItem = vi.fn();
    mockDispatch.mockClear();
    const user = userEvent.setup();
    render(<TimelineView onSelectItem={onSelectItem} />);
    await openTable(user);
    await user.click(screen.getByRole("button", { name: /^Folder compared/ }));
    await user.click(screen.getByRole("button", { name: "Whole project" }));
    expect(mockDispatch).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Scene" }));
    expect(onSelectItem).toHaveBeenCalledWith(scene.id);
    expect(mockDispatch.mock.calls).toEqual([
      [{ type: "resources/setSelectedResourceId", payload: scene.id }],
    ]);
    expect(onSelectItem.mock.invocationCallOrder[0]).toBeLessThan(
      mockDispatch.mock.invocationCallOrder[0],
    );
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
