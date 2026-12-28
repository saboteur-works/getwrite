import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import OrderComparison from "../../components/Timeline/OrderComparison";
import { createTextResource } from "../../src/lib/models/resource";
import type { AnyResource, Folder } from "../../src/lib/models/types";
import { runAxe } from "../a11y/helpers/axe";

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

async function narrowTo(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
): Promise<void> {
  await user.click(screen.getByRole("button", { name: /^Folder compared/ }));
  await user.click(screen.getByRole("button", { name }));
}

describe("OrderComparison table", () => {
  it("has FR-290's columns, headed As written and Chronological order", () => {
    renderComparison();
    expect(
      screen
        .getAllByRole("columnheader")
        .map((cell: HTMLElement) => cell.textContent),
    ).toEqual(HEADINGS);
  });

  it("has one row per document, as written, with places, jumps and gaps", () => {
    renderComparison();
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
    renderComparison([
      doc("One", 0, { storyDate: "1847-03-12" }),
      doc("Two", 1, { storyDate: "1847-03-14" }),
    ]);
    expect(tableRows()[1][4]).toBe("2 days later");
  });

  it("uses the gap's text for overlapping approximate dates", () => {
    renderComparison([
      doc("One", 0, { storyDate: "c. 1850" }),
      doc("Two", 1, { storyDate: "1850s" }),
    ]);
    expect(tableRows()[1][4]).toBe("same period");
  });

  it("ignores Event End Date and Duration", () => {
    renderComparison([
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
    renderComparison(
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
  });

  it.each(["click", "Enter", "Space"])("selects on %s", async (method) => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    renderComparison(DOCUMENTS, FOLDERS, onSelect);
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
    const { container } = renderComparison();
    await runAxe(container);
  });
});

describe("OrderComparison narrowing", () => {
  it("covers a folder and its subfolders, over that scope only", async () => {
    const user = userEvent.setup();
    renderComparison();
    await narrowTo(user, "Part One");
    expect(tableRows()).toEqual([
      ["1", "Alpha", "1", "12 March 1847", "None"],
      ["2", "Bravo", "2", "14 March 1847", "2 days later"],
      ["3", "Charlie", "No date", "None", "None"],
    ]);
  });

  it("returns to the whole project", async () => {
    const user = userEvent.setup();
    renderComparison();
    await narrowTo(user, "Part One");
    await narrowTo(user, "Whole project");
    expect(tableRows()).toHaveLength(DOCUMENTS.length);
  });

  it("says a folder is empty", async () => {
    const user = userEvent.setup();
    renderComparison();
    await narrowTo(user, "Empty Folder");
    expect(
      screen.getByText("No documents in this folder."),
    ).toBeInTheDocument();
  });

  it("says the narrowed folder is gone and shows the whole project", async () => {
    const user = userEvent.setup();
    const { rerender } = renderComparison();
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
