import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import OrderComparison from "../../components/Timeline/OrderComparison";
import { createTextResource } from "../../src/lib/models/resource";
import type { AnyResource, Folder } from "../../src/lib/models/types";
import { runAxe } from "../a11y/helpers/axe";

let mockTier: "phone" | "tablet" | "desktop" = "desktop";
vi.mock("../../src/lib/hooks/useViewportTier", () => ({
  default: () => mockTier,
}));

const scrollIntoView = vi.fn();

beforeEach(() => {
  mockTier = "desktop";
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  Reflect.deleteProperty(window, "matchMedia");
  document.documentElement.classList.remove("gw-reduced-motion");
});

const PART_ONE = "a1b2c3d4-e5f6-4890-abcd-ef1234567890";
const CHAPTER = "b2c3d4e5-f6a7-4890-bcde-f12345678901";
const EMPTY = "c3d4e5f6-a7b8-4890-cdef-123456789012";

function folder(
  id: string,
  name: string,
  orderIndex: number,
  parentId: string | null = null,
): Folder {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    type: "folder",
    parentId,
    orderIndex,
    createdAt: "2026-01-01T00:00:00.000Z",
  } as Folder;
}

function doc(
  name: string,
  orderIndex: number,
  userMetadata: Record<string, string | number> = {},
  folderId: string | null = null,
): AnyResource {
  return {
    ...createTextResource({ name, plainText: "", userMetadata }),
    orderIndex,
    folderId,
  } as AnyResource;
}

const FOLDERS = [
  folder(PART_ONE, "Part One", 0),
  folder(CHAPTER, "Chapter", 1, PART_ONE),
  folder(EMPTY, "Empty Folder", 9),
];

/** In As written order: Part One (Alpha, then Chapter), then the root. */
const DOCUMENTS = [
  doc("Alpha", 0, { storyDate: "1847-03-12" }, PART_ONE),
  doc("Bravo", 0, { storyDate: "1847-03-14" }, CHAPTER),
  doc("Charlie", 1, {}, CHAPTER),
  doc("Delta", 2, { storyDate: "1847-03-10" }),
  doc("Echo", 3, { storyDate: "the 1800s" }),
  doc("Foxtrot", 4, { storyDate: "1847-03-13" }),
];

const HEADINGS = [
  "As written",
  "Document",
  "Chronological order",
  "Date",
  "Gap from previous",
];

/** A cell's words as assistive technology gets them. */
function cellText(cell: Element): string {
  const copy = cell.cloneNode(true) as Element;
  copy.querySelectorAll("[aria-hidden]").forEach((node) => node.remove());
  return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** The body rows as the text of each cell. */
function tableRows(): string[][] {
  const [, ...rows] = within(screen.getByRole("table")).getAllByRole("row");
  return rows.map((row: HTMLElement) =>
    Array.from(row.querySelectorAll("th, td"), cellText),
  );
}

function renderComparison(
  documents: AnyResource[] = DOCUMENTS,
  folders: Folder[] = FOLDERS,
  onSelect: (id: string) => void = () => {},
) {
  return render(
    <OrderComparison
      documents={documents}
      folders={folders}
      onSelect={onSelect}
    />,
  );
}

/** The comparison with its table showing. */
function renderTable(...args: Parameters<typeof renderComparison>) {
  const result = renderComparison(...args);
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  return result;
}

type ListName = "As written" | "Chronological order" | "No date";

function listOf(name: ListName): HTMLElement {
  return screen.getByRole("list", { name });
}

/** Each item's words, element by element, as assistive technology gets them. */
function listItems(name: ListName): string[][] {
  return within(listOf(name))
    .queryAllByRole("listitem")
    .map((item: HTMLElement) =>
      Array.from(item.querySelectorAll("*"))
        .filter((node) => node.children.length === 0)
        .map(cellText),
    );
}

function placeButton(list: ListName, name: string): HTMLElement {
  return within(listOf(list)).getByRole("button", { name });
}

/** The ids the lines join, in the order drawn. */
function lineIds(container: HTMLElement): (string | null)[] {
  return Array.from(container.querySelectorAll("line"), (line) =>
    line.getAttribute("data-line-id"),
  );
}

async function narrowTo(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
): Promise<void> {
  await user.click(screen.getByRole("button", { name: /^Folder compared/ }));
  await user.click(screen.getByRole("button", { name }));
}

describe("OrderComparison table", () => {
  it("has FR-297's columns, headed As written and Chronological order", () => {
    renderTable();
    expect(
      screen
        .getAllByRole("columnheader")
        .map((cell: HTMLElement) => cell.textContent),
    ).toEqual(HEADINGS);
  });

  it("has one row per document, as written, with places, jumps and gaps", () => {
    renderTable();
    expect(tableRows()).toEqual([
      ["1", "Alpha", "2", "12 March 1847", "None"],
      ["2", "Bravo", "4 ahead", "14 March 1847", "2 days later"],
      ["3", "Charlie", "No date", "None", "None"],
      ["4", "Delta", "1 back", "10 March 1847", "4 days earlier, from Bravo"],
      ["5", "Echo", "No date", "the 1800s, not understood", "None"],
      ["6", "Foxtrot", "3 ahead", "13 March 1847", "3 days later, from Delta"],
    ]);
  });

  it("names the measured-from document only after an undated one", () => {
    renderTable([
      doc("One", 0, { storyDate: "1847-03-12" }),
      doc("Two", 1, { storyDate: "1847-03-14" }),
    ]);
    expect(tableRows()[1][4]).toBe("2 days later");
  });

  it("uses the gap's text for overlapping approximate dates", () => {
    renderTable([
      doc("One", 0, { storyDate: "c. 1850" }),
      doc("Two", 1, { storyDate: "1850s" }),
    ]);
    expect(tableRows()[1][4]).toBe("about the same period");
  });

  it("ignores Event End Date and Duration", () => {
    renderTable([
      doc("One", 0, {
        storyDate: "1847-03-12",
        storyEndDate: "1900",
        storyDuration: 999999,
      }),
      doc("Two", 1, { storyDate: "1847-03-14", storyEndDate: "1800" }),
    ]);
    expect(tableRows()).toEqual([
      ["1", "One", "1", "12 March 1847", "None"],
      ["2", "Two", "2", "14 March 1847", "2 days later"],
    ]);
  });

  it("lists documents of every kind", () => {
    renderTable(
      ["text", "source", "image", "audio"].map(
        (type, index) => ({ ...doc(`A ${type}`, index), type }) as AnyResource,
      ),
    );
    expect(tableRows().map((row) => row[1])).toEqual([
      "A text",
      "A source",
      "A image",
      "A audio",
    ]);
  });

  it("says there are no documents rather than showing a bare table", () => {
    renderComparison([], []);
    expect(
      screen.getByText("No documents in this project."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it.each(["click", "Enter", "Space"])("selects on %s", async (method) => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    renderTable(DOCUMENTS, FOLDERS, onSelect);
    const button = screen.getByRole("button", { name: "Delta" });
    if (method === "click") {
      await user.click(button);
    } else {
      button.focus();
      await user.keyboard(method === "Enter" ? "{Enter}" : " ");
    }
    expect(onSelect.mock.calls).toEqual([[DOCUMENTS[3].id]]);
  });

  it("has no axe violations", async () => {
    const { container } = renderTable();
    await runAxe(container);
  });
});

describe("OrderComparison lists", () => {
  it("shows the two lists first, with places, jumps in text and gaps", () => {
    renderComparison();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lists" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(listItems("As written")[1]).toEqual([
      "2",
      "Bravo",
      "ahead",
      "Chronological order 4",
      "14 March 1847",
      "Gap from previous: 2 days later",
    ]);
    expect(listItems("Chronological order").map((item) => item[1])).toEqual([
      "Delta",
      "Alpha",
      "Foxtrot",
      "Bravo",
    ]);
    expect(listItems("Chronological order")[0]).toEqual([
      "1",
      "Delta",
      "back",
      "As written 4",
      "10 March 1847",
    ]);
  });

  it("lists undated documents under No date, stored text marked", () => {
    renderComparison();
    expect(listItems("No date")).toEqual([
      ["Charlie", "As written 3"],
      ["Echo", "As written 5", "the 1800s, not understood"],
    ]);
    expect(listItems("As written")[4]).toEqual([
      "5",
      "Echo",
      "Chronological order: No date",
      "the 1800s, not understood",
    ]);
  });

  it("gives the same information as the table", () => {
    renderTable();
    const rows = tableRows().map(([written, name, chron, date, gap]) => {
      const [place, jump] = chron === "No date" ? [null] : chron.split(" ");
      return {
        written,
        name,
        place,
        jump: jump ? [jump] : [],
        date: date === "None" ? [] : [date],
        gap: gap === "None" ? [] : [`Gap from previous: ${gap}`],
      };
    });
    fireEvent.click(screen.getByRole("button", { name: "Lists" }));

    expect(listItems("As written")).toEqual(
      rows.map((row) => [
        row.written,
        row.name,
        ...row.jump,
        row.place === null
          ? "Chronological order: No date"
          : `Chronological order ${row.place}`,
        ...row.date,
        ...row.gap,
      ]),
    );
    expect(listItems("Chronological order")).toEqual(
      rows
        .filter((row) => row.place !== null)
        .sort((a, b) => Number(a.place) - Number(b.place))
        .map((row) => [
          row.place,
          row.name,
          ...row.jump,
          `As written ${row.written}`,
          ...row.date,
        ]),
    );
    expect(listItems("No date")).toEqual(
      rows
        .filter((row) => row.place === null)
        .map((row) => [row.name, `As written ${row.written}`, ...row.date]),
    );
  });

  it("describes each place's button with that place's text", () => {
    renderComparison();
    expect(placeButton("As written", "Delta")).toHaveAccessibleDescription(
      /back.*Chronological order 1.*10 March 1847/,
    );
  });

  it("draws one line per dated document and none for an undated one", () => {
    const { container } = renderComparison();
    expect(lineIds(container)).toEqual(
      [0, 1, 3, 5].map((index) => DOCUMENTS[index].id),
    );
    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("shows the No date group when it is empty", () => {
    renderComparison([doc("One", 0, { storyDate: "1847" })]);
    expect(
      screen.getByRole("heading", { name: "No date" }),
    ).toBeInTheDocument();
    expect(listItems("No date")).toEqual([]);
    expect(screen.getByText("Every document has a date.")).toBeInTheDocument();
  });

  it("says that no document is dated rather than showing a bare list", () => {
    const { container } = renderComparison([doc("One", 0)]);
    expect(screen.getByText("No document is dated.")).toBeInTheDocument();
    expect(lineIds(container)).toEqual([]);
  });

  it("follows the folder narrowing", async () => {
    const user = userEvent.setup();
    const { container } = renderComparison();
    await narrowTo(user, "Part One");
    expect(listItems("As written").map((item) => item[1])).toEqual([
      "Alpha",
      "Bravo",
      "Charlie",
    ]);
    expect(lineIds(container)).toHaveLength(2);
  });

  it.each(["click", "Enter", "Space"])(
    "on %s selects, marks the other place and brings it into view",
    async (method) => {
      const onSelect = vi.fn();
      const user = userEvent.setup();
      const { container } = renderComparison(DOCUMENTS, FOLDERS, onSelect);
      const written = placeButton("As written", "Delta");
      const chronological = placeButton("Chronological order", "Delta");
      if (method === "click") {
        await user.click(written);
      } else {
        written.focus();
        await user.keyboard(method === "Enter" ? "{Enter}" : " ");
      }

      expect(onSelect.mock.calls).toEqual([[DOCUMENTS[3].id]]);
      expect(chronological.closest("li")).toHaveAttribute(
        "aria-current",
        "true",
      );
      expect(container.querySelectorAll("[aria-current]")).toHaveLength(1);
      expect(chronological).toHaveFocus();
      expect(scrollIntoView.mock.contexts).toEqual([chronological]);
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        // Centred, so the details under the name are not cut off by an edge.
        block: "center",
        inline: "nearest",
      });
      expect(
        container.querySelector(`line[data-line-id="${DOCUMENTS[3].id}"]`),
      ).toHaveAttribute("data-marked", "true");
      expect(container.querySelectorAll("line[data-marked]")).toHaveLength(1);
    },
  );

  it("leads back from the chronological place", async () => {
    const user = userEvent.setup();
    renderComparison();
    await user.click(placeButton("Chronological order", "Delta"));
    const written = placeButton("As written", "Delta");
    expect(written).toHaveFocus();
    expect(written.closest("li")).toHaveAttribute("aria-current", "true");
  });

  it("leads between an undated document's place and No date", async () => {
    const user = userEvent.setup();
    renderComparison();
    await user.click(placeButton("As written", "Charlie"));
    expect(placeButton("No date", "Charlie")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(placeButton("As written", "Charlie")).toHaveFocus();
  });

  it.each(["the system", "the app"])(
    "does not animate the scroll when %s asks for reduced motion",
    async (source) => {
      if (source === "the app") {
        document.documentElement.classList.add("gw-reduced-motion");
      } else {
        window.matchMedia = ((query: string) => ({
          matches: query === "(prefers-reduced-motion: reduce)",
        })) as unknown as typeof window.matchMedia;
      }
      const user = userEvent.setup();
      renderComparison();
      await user.click(placeButton("As written", "Delta"));
      expect(scrollIntoView).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: "auto" }),
      );
    },
  );

  it("offers the lists on a tablet", () => {
    mockTier = "tablet";
    renderComparison();
    expect(listOf("As written")).toBeInTheDocument();
  });

  it("shows the table only, and offers no lines, at phone width", () => {
    mockTier = "phone";
    const { container } = renderComparison();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(container.querySelector("line")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /^(Lists|Table)$/ }),
    ).not.toBeInTheDocument();
  });

  it("puts all of 500 documents in the accessibility tree", () => {
    const many = Array.from({ length: 500 }, (_, index) =>
      doc(
        `Scene ${index + 1}`,
        index,
        index % 5 === 0 ? {} : { storyDate: String(2300 - index) },
      ),
    );
    const { container } = renderComparison(many, []);
    const count = (name: ListName): number =>
      within(listOf(name)).getAllByRole("button").length;
    expect(count("As written")).toBe(500);
    expect(count("Chronological order")).toBe(400);
    expect(count("No date")).toBe(100);
    expect(lineIds(container)).toHaveLength(400);
    fireEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(tableRows()).toHaveLength(500);
  }, 60_000);

  it("has no axe violations", async () => {
    const { container } = renderComparison();
    await runAxe(container);
  });
});

describe("OrderComparison narrowing", () => {
  it("covers a folder and its subfolders, over that scope only", async () => {
    const user = userEvent.setup();
    renderTable();
    await narrowTo(user, "Part One");
    expect(tableRows()).toEqual([
      ["1", "Alpha", "1", "12 March 1847", "None"],
      ["2", "Bravo", "2", "14 March 1847", "2 days later"],
      ["3", "Charlie", "No date", "None", "None"],
    ]);
  });

  it("returns to the whole project", async () => {
    const user = userEvent.setup();
    renderTable();
    await narrowTo(user, "Part One");
    await narrowTo(user, "Whole project");
    expect(tableRows()).toHaveLength(DOCUMENTS.length);
  });

  it("says a folder is empty", async () => {
    const user = userEvent.setup();
    renderTable();
    await narrowTo(user, "Empty Folder");
    expect(
      screen.getByText("No documents in this folder."),
    ).toBeInTheDocument();
  });

  it("says the narrowed folder is gone and shows the whole project", async () => {
    const user = userEvent.setup();
    const { rerender } = renderTable();
    await narrowTo(user, "Empty Folder");
    rerender(
      <OrderComparison
        documents={DOCUMENTS}
        folders={FOLDERS.slice(0, 2)}
        onSelect={() => {}}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "That folder is no longer in the project. Showing the whole project.",
    );
    expect(tableRows()).toHaveLength(DOCUMENTS.length);
  });
});
