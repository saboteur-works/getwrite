import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import FilterChip, {
  type FilterChipField,
  type FilterChipValue,
} from "../components/QueryBuilder/FilterChip";
import ValuePicker from "../components/QueryBuilder/ValuePicker";
import { groupsToAst } from "../components/QueryBuilder/ast-chip-bridge";
import {
  OPERATORS_BY_TYPE,
  valueForOperatorChange,
} from "../components/QueryBuilder/operator-utils";
import { buildFieldPickerFields } from "../components/QueryBuilder/FieldPicker";
import { filterResourceOptionsByScope } from "../components/Sidebar/folderScope";
import { DEFAULT_METADATA_SCHEMA } from "../src/lib/models/default-metadata-schema";
import type { MetadataSchema } from "../src/lib/models/types";

const FIELD_TEXT: FilterChipField = {
  key: "synopsis",
  label: "Synopsis",
  type: "text",
};
const FIELD_NUMBER: FilterChipField = {
  key: "wordCount",
  label: "Word Count",
  type: "number",
};
const FIELD_FOLDER: FilterChipField = {
  key: "folderId",
  label: "Folder",
  type: "resource-ref",
  isFolderField: true,
};
const FIELDS = [FIELD_TEXT, FIELD_NUMBER];

const SAVED_QUERIES = [
  { id: "q-1", name: "Act 2 Scenes" },
  { id: "q-2", name: "Draft Resources" },
];

// ─── Regular chip rendering ───────────────────────────────────────────────────

describe("FilterChip — regular chip", () => {
  it("renders a group role", () => {
    render(<FilterChip field={null} operator={null} value={null} />);
    expect(screen.getByRole("group")).toBeTruthy();
  });

  it("shows FieldPicker trigger when availableFields provided", () => {
    render(
      <FilterChip
        field={FIELD_TEXT}
        operator="is"
        value="hi"
        availableFields={FIELDS}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Field: Synopsis/i }),
    ).toBeTruthy();
  });

  it("shows operator select when field and operator set", () => {
    render(
      <FilterChip
        field={FIELD_TEXT}
        operator="is"
        value="hi"
        availableFields={FIELDS}
      />,
    );
    expect(screen.getByRole("combobox", { name: "Operator" })).toBeTruthy();
  });

  it("does not have filter-chip--ref class for a regular chip", () => {
    const { container } = render(
      <FilterChip field={FIELD_TEXT} operator="is" value="hi" />,
    );
    expect(container.firstChild).not.toHaveClass("filter-chip--ref");
  });
});

// ─── Ref chip rendering ───────────────────────────────────────────────────────

describe("FilterChip — ref chip variant", () => {
  it("has filter-chip--ref class when refId is set", () => {
    const { container } = render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        refId="q-1"
        refName="Act 2 Scenes"
        availableFields={FIELDS}
      />,
    );
    expect(container.firstChild).toHaveClass("filter-chip--ref");
  });

  it("shows @<refName> in the FieldPicker trigger", () => {
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        refId="q-1"
        refName="Act 2 Scenes"
        availableFields={FIELDS}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Saved query: @Act 2 Scenes/i }),
    ).toBeTruthy();
  });

  it("does not render an operator select for a ref chip", () => {
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        refId="q-1"
        refName="My Query"
        availableFields={FIELDS}
      />,
    );
    expect(screen.queryByRole("combobox", { name: "Operator" })).toBeNull();
  });

  it("still shows overflow menu when onDelete provided", () => {
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        refId="q-1"
        refName="My Query"
        availableFields={FIELDS}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Chip actions" })).toBeTruthy();
  });

  it("calls onDelete from overflow menu for ref chip", () => {
    const onDelete = vi.fn();
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        refId="q-1"
        refName="My Query"
        availableFields={FIELDS}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Chip actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("shows @<refId> as fallback when refName is empty", () => {
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        refId="q-1"
        refName=""
        availableFields={FIELDS}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Saved query: @/i }),
    ).toBeTruthy();
  });
});

// ─── Folder field autocomplete ────────────────────────────────────────────────

describe("FilterChip — folder field typeahead", () => {
  it("uses resolveFolderOptions instead of resolveResourceOptions for isFolderField", () => {
    const resolveFolderOptions = vi.fn().mockReturnValue([
      { id: "folder-1", name: "Act 1" },
      { id: "folder-2", name: "Act 2" },
    ]);
    const resolveResourceOptions = vi
      .fn()
      .mockReturnValue([{ id: "res-1", name: "Scene 1" }]);

    render(
      <FilterChip
        field={FIELD_FOLDER}
        operator="is"
        value={null}
        resolveResourceOptions={resolveResourceOptions}
        resolveFolderOptions={resolveFolderOptions}
      />,
    );

    expect(resolveFolderOptions).toHaveBeenCalled();
    expect(resolveResourceOptions).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText("search…")).toBeTruthy();
  });

  it("shows folder names in the typeahead suggestions", () => {
    const resolveFolderOptions = vi.fn().mockReturnValue([
      { id: "folder-1", name: "Act 1" },
      { id: "folder-2", name: "Act 2" },
    ]);

    render(
      <FilterChip
        field={FIELD_FOLDER}
        operator="is"
        value={null}
        resolveFolderOptions={resolveFolderOptions}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("search…"), {
      target: { value: "Act" },
    });

    expect(screen.getByText("Act 1")).toBeTruthy();
    expect(screen.getByText("Act 2")).toBeTruthy();
  });
});

// ─── FieldPicker saved queries integration ────────────────────────────────────

describe("FilterChip — saved queries in FieldPicker", () => {
  it("opens FieldPicker and shows saved queries section", () => {
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        availableFields={FIELDS}
        savedQueries={SAVED_QUERIES}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Select a field/i }));
    expect(screen.getByText("Saved queries")).toBeTruthy();
    expect(screen.getByText("@Act 2 Scenes")).toBeTruthy();
    expect(screen.getByText("@Draft Resources")).toBeTruthy();
  });

  it("calls onRefChange when a saved query is picked", () => {
    const onRefChange = vi.fn();
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        availableFields={FIELDS}
        savedQueries={SAVED_QUERIES}
        onRefChange={onRefChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Select a field/i }));
    fireEvent.click(screen.getByText("@Act 2 Scenes"));
    expect(onRefChange).toHaveBeenCalledWith("q-1", "Act 2 Scenes");
  });
});

// ─── Field picker sections and badges (metadata-query Task 14) ────────────────

describe("FilterChip — field picker keeps each field's source layer", () => {
  const schema: MetadataSchema = {
    groups: [
      ...DEFAULT_METADATA_SCHEMA.groups,
      {
        id: "characters",
        label: "Characters",
        folderId: "folder-characters",
        fields: [
          { key: "age", label: "Age", type: "number" },
          { key: "oldNote", label: "Old note", type: "text", deprecated: true },
        ],
      },
    ],
  };

  function openPicker(): HTMLElement {
    render(
      <FilterChip
        field={null}
        operator={null}
        value={null}
        availableFields={buildFieldPickerFields(schema, [], [], false, [
          "Scene",
        ])}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Select a field/i }));
    return screen.getByRole("listbox", { name: "Select a field" });
  }

  function rowFor(list: HTMLElement, label: string): HTMLElement {
    const row = Array.from(list.querySelectorAll('[role="option"]')).find(
      (el) =>
        el.querySelector(".field-picker__item-label")?.textContent === label,
    );
    if (!row) throw new Error(`No picker row labelled ${label}`);
    return row as HTMLElement;
  }

  it("badges built-in, project and system fields by their layer", () => {
    const list = openPicker();
    expect(rowFor(list, "Status")).toHaveTextContent("builtin");
    expect(rowFor(list, "Age")).toHaveTextContent("project");
    expect(rowFor(list, "Subtype")).toHaveTextContent("system");
  });

  it("groups the fields under Built-in, Project and System headings", () => {
    const list = openPicker();
    const headers = Array.from(
      list.querySelectorAll(".field-picker__section-header"),
    ).map((el) => el.textContent);
    expect(headers).toEqual(["Built-in", "Project", "System"]);
  });

  it("shows a folder-scoped field's scope and a deprecated field's badge", () => {
    const list = openPicker();
    expect(rowFor(list, "Age")).toHaveTextContent("Characters only");
    expect(rowFor(list, "Old note")).toHaveTextContent("deprecated");
  });
});

// ─── "in the last" default value (Feature 86 Task 22, FR-33) ──────────────────

describe("FilterChip — choosing 'in the last' on a date field (FR-33)", () => {
  const SEVEN_DAYS: FilterChipValue = { amount: 7, unit: "days" };
  const DATE_FIELDS: FilterChipField[] = [
    { key: "dt", label: "Due", type: "date" },
    { key: "createdAt", label: "Created", type: "date" },
    { key: "updatedAt", label: "Updated", type: "date" },
  ];

  function chooseOperator(
    field: FilterChipField,
    from: string,
    value: FilterChipValue,
    to: string,
  ): ReturnType<typeof vi.fn> {
    const onValueChange = vi.fn();
    render(
      <FilterChip
        field={field}
        operator={from}
        value={value}
        onOperatorChange={vi.fn()}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Operator" }), {
      target: { value: to },
    });
    return onValueChange;
  }

  function savedAst(field: FilterChipField, value: FilterChipValue): unknown {
    return groupsToAst(
      [
        {
          id: "g",
          combinator: "and",
          chips: [{ id: "c", field, operator: "in-the-last", value }],
        },
      ],
      "and",
    );
  }

  for (const field of DATE_FIELDS) {
    it(`sets {amount: 7, unit: "days"} on ${field.key} and saves it`, () => {
      const onValueChange = chooseOperator(field, "is-on", null, "in-the-last");
      expect(onValueChange).toHaveBeenCalledWith(SEVEN_DAYS);
      expect(savedAst(field, SEVEN_DAYS)).toEqual({
        op: "gte",
        field: field.key,
        value: SEVEN_DAYS,
      });
    });
  }

  it("replaces a stale value of another shape", () => {
    const onValueChange = chooseOperator(
      DATE_FIELDS[0],
      "is-before",
      "2026-03-01",
      "in-the-last",
    );
    expect(onValueChange).toHaveBeenCalledWith(SEVEN_DAYS);
  });

  it("keeps an existing relative-date value", () => {
    const kept = { amount: 3, unit: "weeks" } as const;
    expect(valueForOperatorChange("date", "in-the-last", kept)).toBe(kept);
  });

  // Task 25 changed this assertion (FR-28): it recorded the {amount, unit}
  // object being carried into "is on" as intended; Task 25 b resets it.
  it("changing away from 'in the last' to a value operator resets the value to empty", () => {
    const onValueChange = chooseOperator(
      DATE_FIELDS[0],
      "in-the-last",
      SEVEN_DAYS,
      "is-on",
    );
    expect(onValueChange).toHaveBeenCalledWith("");
  });

  it("changing away from 'in the last' to a no-value operator resets to null", () => {
    const onValueChange = chooseOperator(
      DATE_FIELDS[0],
      "in-the-last",
      SEVEN_DAYS,
      "is-empty",
    );
    expect(onValueChange).toHaveBeenCalledWith(null);
  });

  // Feature 86 Task 25 (FR-12, FR-9, FR-17).
  describe("amount input holds a whole number (Task 25 a)", () => {
    function typeAmount(
      raw: string,
      value: FilterChipValue = SEVEN_DAYS,
    ): ReturnType<typeof vi.fn> {
      const onValueChange = vi.fn();
      render(
        <FilterChip
          field={DATE_FIELDS[0]}
          operator="in-the-last"
          value={value}
          onOperatorChange={vi.fn()}
          onValueChange={onValueChange}
        />,
      );
      fireEvent.change(screen.getByRole("spinbutton", { name: "Amount" }), {
        target: { value: raw },
      });
      return onValueChange;
    }

    it("amount holds 1 after typing 1.5, and the saved AST carries a whole amount", () => {
      const onValueChange = typeAmount("1.5");
      expect(onValueChange).toHaveBeenCalledWith({ amount: 1, unit: "days" });
      const saved = onValueChange.mock.calls[0][0] as FilterChipValue;
      expect(savedAst(DATE_FIELDS[0], saved)).toEqual({
        op: "gte",
        field: "dt",
        value: { amount: 1, unit: "days" },
      });
    });

    it("amount holds 3 after typing 3.9", () => {
      expect(typeAmount("3.9")).toHaveBeenCalledWith({
        amount: 3,
        unit: "days",
      });
    });

    it("amount holds 1 after typing 0", () => {
      expect(typeAmount("0")).toHaveBeenCalledWith({ amount: 1, unit: "days" });
    });

    it("an empty entry is ignored and the previous amount stays", () => {
      expect(typeAmount("")).not.toHaveBeenCalled();
    });

    it("a whole number typed is kept as typed", () => {
      expect(typeAmount("12")).toHaveBeenCalledWith({
        amount: 12,
        unit: "days",
      });
    });
  });

  describe("leaving 'in the last' resets the value (Task 25 b, d)", () => {
    const NEXT_EMPTY: Array<[string, FilterChipValue]> = [
      ["is-before", ""],
      ["is-after", ""],
      ["is-on", ""],
      ["is-between", { from: "", to: "" }],
    ];
    for (const [next, empty] of NEXT_EMPTY) {
      it(`valueForOperatorChange to ${next} returns the empty value, not the amount object`, () => {
        expect(valueForOperatorChange("date", next, SEVEN_DAYS)).toEqual(empty);
      });

      it(`choosing ${next} from 'in the last' sets the empty value and the saved AST holds no object`, () => {
        const onValueChange = chooseOperator(
          DATE_FIELDS[0],
          "in-the-last",
          SEVEN_DAYS,
          next,
        );
        expect(onValueChange).toHaveBeenCalledWith(empty);
        const ast = groupsToAst(
          [
            {
              id: "g",
              combinator: "and",
              chips: [
                {
                  id: "c",
                  field: DATE_FIELDS[0],
                  operator: next,
                  value: empty,
                },
              ],
            },
          ],
          "and",
        );
        expect(JSON.stringify(ast)).not.toContain("amount");
      });
    }

    it("a switch between two non-relative date operators keeps the date string", () => {
      expect(valueForOperatorChange("date", "is-after", "2026-03-01")).toBe(
        "2026-03-01",
      );
      const onValueChange = chooseOperator(
        DATE_FIELDS[0],
        "is-before",
        "2026-03-01",
        "is-on",
      );
      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  it("an edited 'in the last' chip saves the same output form", () => {
    expect(savedAst(DATE_FIELDS[1], { amount: 2, unit: "months" })).toEqual({
      op: "gte",
      field: "createdAt",
      value: { amount: 2, unit: "months" },
    });
  });
});

// ─── Tags chip option source (Feature 86 D-19, FR-19/FR-20) ──────────────────
// The host (AppShell.tsx) hands the project's tags to buildFieldPickerFields,
// which sets `tagOptions` on the Tags field; the resource resolver is still
// passed, as in the app, and must not be consulted. Committing = clicking the offered suggestion (no Enter handler exists
// in FilterChip/ValuePicker, so Enter is not asserted).
describe("FilterChip — Tags chip in a project with tags alpha and beta", () => {
  const PROJECT_RESOURCES = [
    { id: "res-1", name: "Chapter One", folderId: undefined },
    { id: "res-2", name: "Scene Two", folderId: undefined },
    { id: "res-3", name: "Epilogue", folderId: undefined },
  ];
  const TAG_ALPHA = { id: "tag-alpha", name: "alpha" };
  const TAG_BETA = { id: "tag-beta", name: "beta" };

  function renderTagsChip(): { values: FilterChipValue[] } {
    const tagsField = buildFieldPickerFields(undefined, undefined, [
      TAG_ALPHA,
      TAG_BETA,
    ]).find((f) => f.key === "tags");
    if (!tagsField) throw new Error("tags field missing");
    const seen: FilterChipValue[] = [];
    function Harness(): JSX.Element {
      const [value, setValue] = React.useState<FilterChipValue>(null);
      return (
        <FilterChip
          field={tagsField as FilterChipField}
          operator="includes"
          value={value}
          resolveResourceOptions={(refFolder, includeSubfolders) =>
            filterResourceOptionsByScope(
              PROJECT_RESOURCES,
              [],
              refFolder,
              includeSubfolders,
            )
          }
          onValueChange={(v) => {
            seen.push(v);
            setValue(v);
          }}
        />
      );
    }
    render(<Harness />);
    return { values: seen };
  }

  function suggestionElements(): HTMLElement[] {
    return screen
      .queryAllByRole("option")
      .filter((o: HTMLElement) => o.closest("select") === null);
  }

  function typeAndListOptions(text: string): string[] {
    const input = document.querySelector<HTMLInputElement>(
      ".picker-typeahead__input",
    );
    if (!input) throw new Error("no typeahead input");
    fireEvent.change(input, { target: { value: text } });
    return suggestionElements().map((o: HTMLElement) => o.textContent ?? "");
  }

  it("lists the project's tags when typing 'a'", () => {
    renderTagsChip();
    const offered = typeAndListOptions("a");
    expect(offered).toEqual(expect.arrayContaining(["alpha", "beta"]));
  });

  it("offers no resource names in the value box", () => {
    renderTagsChip();
    const offered = typeAndListOptions("e");
    const resourceNames = PROJECT_RESOURCES.map((r) => r.name);
    expect(offered.filter((o) => resourceNames.includes(o))).toEqual([]);
  });

  it("stores an { id, name } tag reference after typing 'alpha' and choosing the offered suggestion", () => {
    const { values } = renderTagsChip();
    typeAndListOptions("alpha");
    const option = suggestionElements()[0];
    if (option) fireEvent.click(option);
    expect(values[values.length - 1]).toEqual(TAG_ALPHA);
  });
});

describe("Tags field operators and condition form (Feature 86 D-19)", () => {
  it("offers the same operators as before: those of multi-resource-ref", () => {
    const tags = buildFieldPickerFields().find((f) => f.key === "tags");
    expect(tags?.type).toBe("multi-resource-ref");
    const ids = OPERATORS_BY_TYPE[tags?.type ?? "text"].flatMap((e) =>
      e === "divider" ? [] : [e.value],
    );
    expect(ids).toEqual([
      "includes",
      "does-not-include",
      "includes-all-of",
      "includes-any-of",
      "includes-none-of",
      "is-empty",
      "has-any-value",
    ]);
  });

  it("a Tags condition built from a chosen tag stores an { id, name } reference", () => {
    const tagsField = buildFieldPickerFields(undefined, undefined, [
      { id: "tag-alpha", name: "alpha" },
    ]).find((f) => f.key === "tags") as FilterChipField;
    const onValueChange = vi.fn();
    render(
      <FilterChip
        field={tagsField}
        operator="includes"
        value={null}
        onValueChange={onValueChange}
      />,
    );
    const input = document.querySelector<HTMLInputElement>(
      ".picker-typeahead__input",
    );
    if (!input) throw new Error("no typeahead input");
    fireEvent.change(input, { target: { value: "alp" } });
    const option = screen
      .queryAllByRole("option")
      .find((o: HTMLElement) => o.textContent === "alpha");
    if (!option) throw new Error("tag not offered");
    fireEvent.click(option);
    expect(onValueChange).toHaveBeenCalledWith({
      id: "tag-alpha",
      name: "alpha",
    });
  });
});

// ─── Date boxes (flexible-dates Task 17, SR-16) ──────────────────────────────

const FIELD_EVENT: FilterChipField = {
  key: "storyDate",
  label: "Event date",
  type: "date",
};

/** A date chip that holds its own value and records each commit. */
function renderDateChip(
  operator: string,
  initial: FilterChipValue,
  field: FilterChipField = FIELD_EVENT,
): FilterChipValue[] {
  const commits: FilterChipValue[] = [];
  function Harness(): JSX.Element {
    const [value, setValue] = React.useState<FilterChipValue>(initial);
    return (
      <FilterChip
        field={field}
        operator={operator}
        value={value}
        onValueChange={(next) => {
          commits.push(next);
          setValue(next);
        }}
      />
    );
  }
  render(<Harness />);
  return commits;
}

function dateBox(name: string): HTMLInputElement {
  return screen.getByRole("textbox", { name }) as HTMLInputElement;
}

function typeInto(box: HTMLInputElement, text: string): void {
  fireEvent.change(box, { target: { value: text } });
}

describe("FilterChip — date boxes (SR-16)", () => {
  for (const operator of ["is-on", "is-before", "is-after"]) {
    it(`${operator} is one text box named after the field`, () => {
      renderDateChip(operator, "");
      expect(dateBox("Event date").type).toBe("text");
    });
  }

  it("commits on Enter, never on a keystroke, in the stored form", () => {
    const commits = renderDateChip("is-on", "");
    const box = dateBox("Event date");
    typeInto(box, "12 March 1847");
    expect(commits).toEqual([]);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(commits).toEqual(["1847-03-12"]);
    expect(box.value).toBe("12 March 1847");
  });

  it("commits when focus leaves", () => {
    const commits = renderDateChip("is-before", "");
    const box = dateBox("Event date");
    typeInto(box, "the 1800s");
    fireEvent.blur(box);
    expect(commits).toEqual(["the 1800s"]);
    expect(box.value).toBe("the 1800s");
  });

  it("says 'Enter a date.' for an empty box", () => {
    renderDateChip("is-on", null);
    expect(screen.getByText("Enter a date.")).toBeTruthy();
  });

  it("commits a box left holding only spaces as empty", () => {
    const commits = renderDateChip("is-on", "1847");
    const box = dateBox("Event date");
    typeInto(box, "   ");
    fireEvent.blur(box);
    expect(commits).toEqual([""]);
    expect(screen.getByText("Enter a date.")).toBeTruthy();
  });

  it("shows a bad stored value as text with its message and leaves it", () => {
    const commits = renderDateChip("is-on", "12/03/1847");
    const box = dateBox("Event date");
    expect(box.value).toBe("12/03/1847");
    expect(
      screen.getByText(
        "Not understood. Write the month as a word, for example 12 March 1847.",
      ),
    ).toBeTruthy();
    fireEvent.blur(box);
    expect(commits).toEqual([]);
  });

  it("shows a non-text stored value as text and leaves it", () => {
    const commits = renderDateChip("is-after", 1847);
    const box = dateBox("Event date");
    expect(box.value).toBe("1847");
    expect(screen.getByText("Not understood.")).toBeTruthy();
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.blur(box);
    expect(commits).toEqual([]);
  });

  it("names both 'is between' boxes and shows both stored values", () => {
    renderDateChip("is-between", { from: "1847-03-12", to: "1850" });
    expect(dateBox("Event date from").value).toBe("12 March 1847");
    expect(dateBox("Event date to").value).toBe("1850");
  });

  it("commits each 'is between' end without altering the other", () => {
    const commits = renderDateChip("is-between", { from: "", to: "bad" });
    typeInto(dateBox("Event date from"), "1847");
    fireEvent.blur(dateBox("Event date from"));
    expect(commits).toEqual([{ from: "1847", to: "bad" }]);
    typeInto(dateBox("Event date to"), "1850");
    fireEvent.keyDown(dateBox("Event date to"), { key: "Enter" });
    expect(commits[1]).toEqual({ from: "1847", to: "1850" });
  });

  it("gives each empty 'is between' end its own message", () => {
    renderDateChip("is-between", null);
    expect(screen.getAllByText("Enter a date.")).toHaveLength(2);
  });

  it("empties a range left over when the operator takes one date", () => {
    const onValueChange = vi.fn();
    render(
      <FilterChip
        field={FIELD_EVENT}
        operator="is-between"
        value={{ from: "1847", to: "1850" }}
        onOperatorChange={vi.fn()}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Operator" }), {
      target: { value: "is-on" },
    });
    expect(onValueChange).toHaveBeenCalledWith("");
  });

  for (const key of ["createdAt", "updatedAt"]) {
    const field: FilterChipField = { key, label: "Stamp", type: "date" };

    it(`${key} keeps its date picker`, () => {
      const commits = renderDateChip("is-on", "2026-03-01", field);
      const input = screen.getByLabelText("Date") as HTMLInputElement;
      expect(input.type).toBe("date");
      expect(screen.queryByRole("textbox")).toBeNull();
      fireEvent.change(input, { target: { value: "2026-03-02" } });
      expect(commits).toEqual(["2026-03-02"]);
    });

    it(`${key} keeps both 'is between' date pickers`, () => {
      renderDateChip("is-between", { from: "", to: "" }, field);
      for (const name of ["From date", "To date"]) {
        expect((screen.getByLabelText(name) as HTMLInputElement).type).toBe(
          "date",
        );
      }
    });
  }
});

describe("ValuePicker — date boxes (SR-16)", () => {
  it("uses a date box for a schema date field, committing on blur", () => {
    const onChange = vi.fn();
    render(
      <ValuePicker
        fieldType="date"
        fieldKey="storyDate"
        fieldLabel="Event date"
        operator="is-on"
        value=""
        onChange={onChange}
      />,
    );
    const box = dateBox("Event date");
    typeInto(box, "480 BCE");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(box);
    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("names both 'is between' boxes", () => {
    render(
      <ValuePicker
        fieldType="date"
        fieldKey="storyDate"
        fieldLabel="Event date"
        operator="is-between"
        value={{ from: "1847", to: "" }}
        onChange={vi.fn()}
      />,
    );
    expect(dateBox("Event date from").value).toBe("1847");
    expect(dateBox("Event date to").value).toBe("");
    expect(screen.getByText("Enter a date.")).toBeTruthy();
  });

  it("keeps the date picker for createdAt", () => {
    render(
      <ValuePicker
        fieldType="date"
        fieldKey="createdAt"
        operator="is-on"
        value="2026-03-01"
        onChange={vi.fn()}
      />,
    );
    expect((screen.getByLabelText("Date") as HTMLInputElement).type).toBe(
      "date",
    );
  });
});

// ─── Status chip (Feature 99 Task 9, RQ-6, FR-4, F-13) ────────────────────────

describe("FilterChip — Status chip value input", () => {
  function renderStatusChip(
    projectStatuses: string[] | undefined,
    value: FilterChipValue,
  ): void {
    const statusField = buildFieldPickerFields(undefined, projectStatuses).find(
      (f) => f.key === "status",
    );
    if (!statusField) throw new Error("status field missing");
    render(
      <FilterChip
        field={statusField as FilterChipField}
        operator="is"
        value={value}
      />,
    );
  }

  function valueSelect(): HTMLSelectElement {
    return screen.getByRole("combobox", { name: "Value" }) as HTMLSelectElement;
  }

  function valueOptions(): string[] {
    return Array.from(valueSelect().options).map((o) => o.textContent ?? "");
  }

  // Verification (Task 9): the chip renders its own select, not ValuePicker's
  // SelectPickerInput, so the off-list label is added in FilterChip itself.
  it("renders the status value as the chip's own select (not SelectPickerInput) listing the project's statuses in order", () => {
    renderStatusChip(["Outline", "Draft", "Final"], null);
    expect(valueSelect().className).toContain("filter-chip__select");
    expect(valueSelect().className).not.toContain("picker-select");
    expect(valueOptions()).toEqual(["select...", "Outline", "Draft", "Final"]);
  });

  it("with no statuses keeps the field offered with an empty value list and no hint", () => {
    for (const statuses of [[], undefined]) {
      renderStatusChip(statuses, null);
      expect(valueOptions()).toEqual(["select..."]);
      expect(screen.queryByText(/no statuses/i)).toBeNull();
      expect(screen.queryByText(/project settings/i)).toBeNull();
      cleanup();
    }
  });

  it("shows a saved off-list value as 'Published (unknown)' and keeps it selected", () => {
    renderStatusChip(["Outline", "Draft"], "Published");
    expect(valueOptions()).toEqual([
      "select...",
      "Published (unknown)",
      "Outline",
      "Draft",
    ]);
    expect(valueSelect().value).toBe("Published");
  });

  it("shows an off-list saved value as unknown when the project has no statuses", () => {
    renderStatusChip([], "Published");
    expect(valueOptions()).toEqual(["select...", "Published (unknown)"]);
  });
});
