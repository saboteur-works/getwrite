import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import OrganizerPhoneGroups from "../components/WorkArea/Views/OrganizerView/OrganizerPhoneGroups";
import {
  buildOrganizerGridModel,
  buildOrganizerPhoneGroups,
  type OrganizerPhoneGroup,
} from "../components/WorkArea/Views/OrganizerView/organizerGridModel";
import { createTextResource } from "../src/lib/models/resource";
import { createFolderResource } from "../src/lib/models/resource-factory";
import type { OrganizerAxisValueList } from "../src/lib/models/organizer-grid-types";
import type { AnyResource } from "../src/lib/models/types";

const a = createTextResource({ name: "Alpha", plainText: "a" });
const b = createTextResource({ name: "Beta", plainText: "b" });
const c = createTextResource({ name: "Gamma", plainText: "c" });
const resources = { [a.id]: a, [b.id]: b, [c.id]: c };

function card(
  cardId: string,
  columnLabels: string[] = [],
  appearance = 0,
  alsoInOtherGroups = 0,
) {
  return { cardId, columnLabels, appearance, alsoInOtherGroups };
}

const groups: OrganizerPhoneGroup[] = [
  {
    rowKey: "draft",
    label: "Draft",
    kind: "value",
    cards: [card(a.id, ["Act 1", "Act 2"], 0, 1), card(b.id, ["Act 1"])],
  },
  { rowKey: "final", label: "Final", kind: "value", cards: [] },
  {
    rowKey: "other",
    label: "Other values",
    kind: "other",
    cards: [card(a.id, ["Act 2"], 1, 1)],
  },
  { rowKey: "none", label: "None", kind: "none", cards: [card(c.id)] },
];

describe("OrganizerPhoneGroups", () => {
  it("renders one labelled group per row value, including empty, Other and None", () => {
    render(<OrganizerPhoneGroups groups={groups} resourcesById={resources} />);
    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings.map((h: HTMLElement) => h.textContent)).toEqual([
      expect.stringContaining("Draft"),
      expect.stringContaining("Final"),
      expect.stringContaining("Other values"),
      expect.stringContaining("None"),
    ]);
    expect(screen.getAllByRole("group")).toHaveLength(4);
    expect(screen.getByText("No documents in Final")).toBeTruthy();
  });

  it("shows every card of the model (count assertion)", () => {
    render(<OrganizerPhoneGroups groups={groups} resourcesById={resources} />);
    const total = groups.reduce((n, g) => n + g.cards.length, 0);
    expect(screen.getAllByRole("listitem")).toHaveLength(total);
  });

  it("labels each card with its column values in text", () => {
    render(<OrganizerPhoneGroups groups={groups} resourcesById={resources} />);
    const draft = screen.getByRole("group", { name: /Draft/ });
    const items = within(draft).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Column: Act 1, Act 2");
    expect(items[1]).toHaveTextContent("Column: Act 1");
  });

  it("marks a card in several groups as the same document", () => {
    render(<OrganizerPhoneGroups groups={groups} resourcesById={resources} />);
    const draft = screen.getByRole("group", { name: /Draft/ });
    expect(within(draft).getAllByRole("listitem")[0]).toHaveTextContent(
      "Same document, also in 1 other group",
    );
    const other = screen.getByRole("group", { name: /Other values/ });
    expect(within(other).getByRole("listitem")).toHaveTextContent(
      "Same document, also in 1 other group",
    );
    const none = screen.getByRole("group", { name: /None/ });
    expect(within(none).getByRole("listitem")).not.toHaveTextContent(
      "Same document",
    );
  });

  it("has no role=grid anywhere", () => {
    const { container } = render(
      <OrganizerPhoneGroups groups={groups} resourcesById={resources} />,
    );
    expect(container.querySelector('[role="grid"]')).toBeNull();
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("renders a single plain list with no headings when rows are none", () => {
    const single: OrganizerPhoneGroup[] = [
      {
        rowKey: "all",
        label: "All",
        kind: "value",
        cards: [card(a.id), card(b.id)],
      },
    ];
    render(
      <OrganizerPhoneGroups
        groups={single}
        resourcesById={resources}
        rowsNone
      />,
    );
    expect(screen.queryAllByRole("heading")).toHaveLength(0);
    expect(screen.getAllByRole("list")).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("makes every control a button with a 44px minimum hit class and wires callbacks", () => {
    const onSelect = vi.fn();
    const onOpen = vi.fn();
    render(
      <OrganizerPhoneGroups
        groups={groups}
        resourcesById={resources}
        onSelect={onSelect}
        onOpen={onOpen}
      />,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
    for (const btn of buttons) {
      expect(btn.className).toMatch(/min-h-11/);
      expect(btn.className).toMatch(/min-w-11/);
    }
    fireEvent.click(screen.getAllByRole("button", { name: "Alpha" })[0]);
    expect(onSelect).toHaveBeenCalledWith(a.id);
    fireEvent.click(screen.getAllByRole("button", { name: /Open Beta/ })[0]);
    expect(onOpen).toHaveBeenCalledWith(b.id);
  });

  it("does not hide a card whose resource is missing", () => {
    render(<OrganizerPhoneGroups groups={groups} resourcesById={{}} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });
});

/** Chronological order (telling-and-date-order SR-20), through the grid model. */
describe("OrganizerPhoneGroups in chronological order", () => {
  const document = (name: string, storyDate?: string): AnyResource =>
    createTextResource({
      name,
      plainText: "",
      userMetadata: storyDate ? { storyDate } : {},
    });

  // Source order, with folders first as "This folder" lists them.
  const notes = createFolderResource({ name: "Notes" });
  const research = createFolderResource({ name: "Research" });
  const later = document("Later", "March 1848");
  const garbled = document("Garbled", "after the flood");
  const earlier = document("Earlier", "1847-03-12");
  const blank = document("Blank");
  const all = [notes, research, later, garbled, earlier, blank];
  const byId = Object.fromEntries(all.map((r) => [r.id, r]));

  const statusList: OrganizerAxisValueList = {
    axis: { kind: "status" },
    values: ["Draft", "Final"].map((v) => ({
      key: v,
      kind: "value",
      label: v,
      isDropTarget: true,
      value: v,
    })),
  };
  const statusOf = new Map([
    [later.id, "Draft"],
    [garbled.id, "Draft"],
    [earlier.id, "Draft"],
    [blank.id, "Final"],
    [notes.id, "Final"],
  ]);

  function build({
    byStatus = false,
    cap = null,
    chronological = true,
  }: {
    byStatus?: boolean;
    cap?: number | null;
    chronological?: boolean;
  } = {}): OrganizerPhoneGroup[] {
    return buildOrganizerPhoneGroups(
      buildOrganizerGridModel({
        cards: all.map((r) => ({
          id: r.id,
          kind: r.type === "folder" ? "folder" : "resource",
        })),
        rows: byStatus
          ? { axis: { kind: "status" }, list: statusList, values: statusOf }
          : { axis: "none", list: null, values: new Map() },
        columns: {
          axis: chronological
            ? { kind: "chronological", key: "storyDate" }
            : "as-written",
          list: null,
          values: new Map(all.map((r) => [r.id, r.userMetadata?.storyDate])),
        },
        cap,
      }),
    );
  }

  const titlesIn = (element: HTMLElement): (string | null)[] =>
    within(element)
      .getAllByRole("listitem")
      .map(
        (li: HTMLElement) => within(li).getAllByRole("button")[0].textContent,
      );

  const itemOf = (title: string): HTMLElement => {
    const item = screen.getByRole("button", { name: title }).closest("li");
    if (!item) throw new Error(`no list item for ${title}`);
    return item;
  };

  const show = (phoneGroups: OrganizerPhoneGroup[], rowsNone = true): void => {
    render(
      <OrganizerPhoneGroups
        groups={phoneGroups}
        resourcesById={byId}
        rowsNone={rowsNone}
      />,
    );
  };

  it("lists dated cards by date, then undated ones, then folders", () => {
    show(build());
    expect(titlesIn(screen.getByRole("list"))).toEqual([
      "Earlier",
      "Later",
      "Garbled",
      "Blank",
      "Notes",
      "Research",
    ]);
  });

  it("keeps that order within each row group", () => {
    show(build({ byStatus: true }), false);
    expect(titlesIn(screen.getByRole("group", { name: /Draft/ }))).toEqual([
      "Earlier",
      "Later",
      "Garbled",
    ]);
    expect(titlesIn(screen.getByRole("group", { name: /Final/ }))).toEqual([
      "Blank",
      "Notes",
    ]);
    expect(titlesIn(screen.getByRole("group", { name: /None/ }))).toEqual([
      "Research",
    ]);
  });

  it("says No date on each undated card only", () => {
    show(build());
    for (const title of ["Garbled", "Blank"]) {
      expect(within(itemOf(title)).getByText("No date")).toBeTruthy();
    }
    expect(screen.getAllByText("No date")).toHaveLength(2);
  });

  it("identifies each folder card as a folder", () => {
    show(build());
    for (const title of ["Notes", "Research"]) {
      expect(within(itemOf(title)).getByText("Folder")).toBeTruthy();
    }
    expect(screen.getAllByText("Folder")).toHaveLength(2);
    expect(screen.queryByText("folder file")).toBeNull();
  });

  it("identifies a folder card whose resource is missing", () => {
    render(
      <OrganizerPhoneGroups groups={build()} resourcesById={{}} rowsNone />,
    );
    expect(screen.getAllByText("Folder")).toHaveLength(2);
  });

  it("shows a date that is not understood as stored, with its mark", () => {
    show(build());
    expect(
      within(itemOf("Garbled")).getByText("after the flood, not understood"),
    ).toBeTruthy();
    expect(screen.getAllByText(/not understood/)).toHaveLength(1);
  });

  it("keeps the cards the cap keeps today, then orders them", () => {
    show(build({ cap: 4 }));
    // Notes, Research, Later and Garbled are the first four of the source.
    expect(titlesIn(screen.getByRole("list"))).toEqual([
      "Later",
      "Garbled",
      "Notes",
      "Research",
    ]);
  });

  it("adds no date or folder text in another order", () => {
    show(build({ chronological: false }));
    expect(titlesIn(screen.getByRole("list"))).toEqual(all.map((r) => r.name));
    expect(screen.queryByText("No date")).toBeNull();
    expect(screen.queryByText("Folder")).toBeNull();
    expect(screen.queryByText(/not understood/)).toBeNull();
  });
});
