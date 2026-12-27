import React from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  waitFor,
} from "@testing-library/react";
import { Provider } from "react-redux";
import SaveQueryDialog from "../components/QueryBuilder/SaveQueryDialog";
import AdvancedModeToggle from "../components/QueryBuilder/AdvancedModeToggle";
import QueryBuilder, {
  type QueryGroup,
} from "../components/QueryBuilder/QueryBuilder";
import type { FilterChipField } from "../components/QueryBuilder/FilterChip";
import { makeStore } from "../src/store/store";
import { setProject, setSelectedProjectId } from "../src/store/projectsSlice";
import type { QueryAST } from "../src/lib/models/query-ast";
import type { SavedQuery } from "../src/store/querySlice";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const DEFINITION: QueryAST = { op: "exists", field: "type" };

const EXISTING_QUERY: SavedQuery = {
  id: "aaaaaaaa-0000-0000-0000-000000000001",
  name: "Existing Query",
  definition: DEFINITION,
  view: { kind: "list" },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTestStore() {
  const s = makeStore();
  s.dispatch(setProject({ id: "proj-1", name: "Test", rootPath: "/tmp/proj" }));
  s.dispatch(setSelectedProjectId("proj-1"));
  return s;
}

interface RenderOptions {
  isOpen?: boolean;
  existingQuery?: SavedQuery;
  onClose?: () => void;
  onSaved?: (id: string) => void;
}

function renderDialog(opts: RenderOptions = {}) {
  const {
    isOpen = true,
    existingQuery,
    onClose = vi.fn(),
    onSaved = vi.fn(),
  } = opts;
  const store = makeTestStore();
  const result = render(
    <Provider store={store}>
      <SaveQueryDialog
        isOpen={isOpen}
        definition={DEFINITION}
        projectId="proj-1"
        onClose={onClose}
        onSaved={onSaved}
        existingQuery={existingQuery}
      />
    </Provider>,
  );
  return { store, onClose, onSaved, ...result };
}

function mockFetchSuccess(query: SavedQuery) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ query }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
}

function mockFetchError(message: string) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ error: message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }),
    );
}

afterEach(() => {
  vi.restoreAllMocks();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SaveQueryDialog — new query", () => {
  it("renders with empty name input", () => {
    renderDialog();
    const input = screen.getByLabelText("Name") as HTMLInputElement;
    expect(input.value).toBe("");
  });

  it("shows 'Save query' title", () => {
    renderDialog();
    expect(screen.getByText("Save query")).toBeTruthy();
  });

  it("save button is disabled when name is empty", () => {
    renderDialog();
    const saveBtn = screen.getByRole("button", { name: "Save" });
    expect(saveBtn).toHaveProperty("disabled", true);
  });

  it("save button becomes enabled after typing a name", () => {
    renderDialog();
    const input = screen.getByLabelText("Name");
    fireEvent.change(input, { target: { value: "My Query" } });
    const saveBtn = screen.getByRole("button", { name: "Save" });
    expect(saveBtn).toHaveProperty("disabled", false);
  });

  it("cancel button calls onClose", () => {
    const { onClose } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("submitting dispatches saveQuery and calls onSaved + onClose on success", async () => {
    const { onClose, onSaved } = renderDialog();

    const input = screen.getByLabelText("Name");
    fireEvent.change(input, { target: { value: "Draft chapters" } });

    let savedQueryArg: SavedQuery | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_, init) => {
      const body = JSON.parse((init as RequestInit).body as string) as {
        query: SavedQuery;
      };
      savedQueryArg = body.query;
      return new Response(JSON.stringify({ query: body.query }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    await act(async () => {
      fireEvent.submit(
        screen.getByRole("button", { name: "Save" }).closest("form")!,
      );
    });

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledOnce();
      expect(onClose).toHaveBeenCalledOnce();
    });

    expect(savedQueryArg?.name).toBe("Draft chapters");
    expect(savedQueryArg?.definition).toEqual(DEFINITION);
  });

  it("shows inline error when save fails", async () => {
    renderDialog();

    const input = screen.getByLabelText("Name");
    fireEvent.change(input, { target: { value: "Bad Query" } });

    mockFetchError("Disk full");

    await act(async () => {
      fireEvent.submit(
        screen.getByRole("button", { name: "Save" }).closest("form")!,
      );
    });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });
  });
});

describe("SaveQueryDialog — rename / overwrite", () => {
  it("pre-fills name from existingQuery", () => {
    renderDialog({ existingQuery: EXISTING_QUERY });
    const input = screen.getByLabelText("Name") as HTMLInputElement;
    expect(input.value).toBe("Existing Query");
  });

  it("pre-fills view kind from existingQuery", () => {
    renderDialog({ existingQuery: EXISTING_QUERY });
    const select = screen.getByLabelText(/default view/i) as HTMLSelectElement;
    expect(select.value).toBe("list");
  });

  it("shows 'Rename query' title", () => {
    renderDialog({ existingQuery: EXISTING_QUERY });
    expect(screen.getByText("Rename query")).toBeTruthy();
  });

  it("submitting uses the existing query id", async () => {
    const { onSaved } = renderDialog({ existingQuery: EXISTING_QUERY });

    const input = screen.getByLabelText("Name");
    fireEvent.change(input, { target: { value: "Renamed" } });

    let capturedId: string | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_, init) => {
      const body = JSON.parse((init as RequestInit).body as string) as {
        query: SavedQuery;
      };
      capturedId = body.query.id;
      return new Response(JSON.stringify({ query: body.query }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    await act(async () => {
      fireEvent.submit(
        screen.getByRole("button", { name: "Save" }).closest("form")!,
      );
    });

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(capturedId).toBe(EXISTING_QUERY.id);
  });
});

describe("SaveQueryDialog — bad date conditions (SR-16)", () => {
  function renderWith(definition: QueryAST) {
    return render(
      <Provider store={makeTestStore()}>
        <SaveQueryDialog
          isOpen
          definition={definition}
          projectId="proj-1"
          onClose={vi.fn()}
          existingQuery={{ ...EXISTING_QUERY, definition }}
        />
      </Provider>,
    );
  }

  it.each([
    ["", "Enter a date."],
    ["soon", "Not understood."],
  ])("refuses the value %j and says why", (value, message) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderWith({ op: "eq", field: "storyDate", value });

    expect(screen.getByRole("alert").textContent).toContain(message);
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toHaveProperty("disabled", true);
    fireEvent.submit(save.closest("form")!);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each<QueryAST>([
    { op: "eq", field: "storyDate", value: "1894" },
    { op: "eq", field: "createdAt", value: "" },
    { op: "gte", field: "storyDate", value: { amount: 7, unit: "days" } },
  ])("allows %j", (definition) => {
    renderWith(definition);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      false,
    );
  });
});

describe("QueryBuilder save — bad date conditions (SR-16)", () => {
  const FIELDS: FilterChipField[] = [
    { key: "storyDate", label: "Story date", type: "date" },
  ];

  function groupsWith(value: string): QueryGroup[] {
    return [
      {
        id: "g1",
        combinator: "and",
        chips: [{ id: "c1", field: FIELDS[0], operator: "is-on", value }],
      },
    ];
  }

  function save(): void {
    fireEvent.click(screen.getByRole("button", { name: "Save query" }));
  }

  it("says why, keeps the condition, and saves once corrected", () => {
    const onSaveRequest = vi.fn();
    const view = (value: string) => (
      <QueryBuilder
        groups={groupsWith(value)}
        globalCombinator="and"
        availableFields={FIELDS}
        onSaveRequest={onSaveRequest}
      />
    );
    const { rerender } = render(view(""));
    expect(screen.queryByRole("alert")).toBeNull();

    save();
    expect(onSaveRequest).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "Can't save. Story date: Enter a date.",
    );
    expect(
      screen.getByRole("group", { name: "Filter condition" }),
    ).toBeTruthy();

    rerender(view("1894"));
    expect(screen.queryByRole("alert")).toBeNull();
    save();
    expect(onSaveRequest).toHaveBeenCalledOnce();
  });

  function builder(groups: QueryGroup[], rawAst?: QueryAST) {
    return (
      <QueryBuilder
        groups={groups}
        globalCombinator="and"
        availableFields={FIELDS}
        isAdvanced={rawAst !== undefined}
        rawAst={rawAst}
        onSaveRequest={vi.fn()}
      />
    );
  }

  it("does not bring the alert back for a later empty condition", () => {
    const { rerender } = render(builder(groupsWith("")));
    save();
    rerender(builder(groupsWith("1894")));
    rerender(builder(groupsWith("")));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not carry the alert to another query", () => {
    const { rerender } = render(builder(groupsWith("")));
    save();
    const [other] = groupsWith("soon");
    rerender(builder([{ ...other, id: "g2" }]));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not carry the alert to another advanced query", () => {
    const first: QueryAST = { op: "lte", field: "storyDate", value: "" };
    const { rerender } = render(builder([], first));
    save();
    expect(screen.getByRole("alert")).toBeTruthy();
    rerender(builder([], { op: "lte", field: "storyDate", value: "soon" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the alert while the same query is still refused", () => {
    const [group] = groupsWith("");
    const { rerender } = render(builder([group]));
    save();
    rerender(
      builder([
        group,
        { ...groupsWith("1894")[0], id: "g2" },
        { ...group, id: "g3" },
      ]),
    );
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("checks the raw AST of an advanced query", () => {
    const onSaveRequest = vi.fn();
    render(
      <QueryBuilder
        groups={[]}
        globalCombinator="and"
        availableFields={FIELDS}
        isAdvanced
        rawAst={{ op: "lte", field: "storyDate", value: "soon" }}
        onSaveRequest={onSaveRequest}
      />,
    );
    save();
    expect(onSaveRequest).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Not understood.");
  });

  it("allows saving once the bad condition is removed", () => {
    const onSaveRequest = vi.fn();
    render(
      <QueryBuilder
        groups={[]}
        globalCombinator="and"
        availableFields={FIELDS}
        onSaveRequest={onSaveRequest}
      />,
    );
    save();
    expect(onSaveRequest).toHaveBeenCalledOnce();
  });
});

describe("AdvancedModeToggle — back to chip view", () => {
  const FIELDS: FilterChipField[] = [
    { key: "storyDate", label: "Story date", type: "date" },
    { key: "createdAt", label: "Created", type: "date" },
    { key: "wordCount", label: "Words", type: "number" },
  ];
  const date = { field: "storyDate", value: "1894" };
  const pair = (field: string, from: string | number, to: string | number) =>
    ({
      op: "and",
      children: [
        { op: "gte", field, value: from },
        { op: "lte", field, value: to },
      ],
    }) satisfies QueryAST;

  function restore(ast: QueryAST) {
    const onRestore = vi.fn();
    render(
      <AdvancedModeToggle
        initialJson={JSON.stringify(ast)}
        availableFields={FIELDS}
        onRestore={onRestore}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Back to chip view" }));
    return onRestore;
  }

  it.each<[string, string, QueryAST]>([
    ["ne", 'an "is not"', { op: "ne", ...date }],
    ["in", 'an "is one of"', { op: "in", field: "storyDate", value: ["1894"] }],
    ["a lone gte", 'an "on or after"', { op: "gte", ...date }],
    ["a lone lte", 'an "on or before"', { op: "lte", ...date }],
    ["a negation", "a negated", { op: "not", child: { op: "lt", ...date } }],
    [
      "a negated range",
      "a negated",
      { op: "not", child: pair("storyDate", "1200", "1300") },
    ],
  ])("says what stops %s going back", (_name, kind, ast) => {
    const onRestore = restore(ast);
    expect(onRestore).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      `Story date has ${kind} date condition, which chip view cannot show. Edit or remove it to go back to chip view.`,
    );
  });

  it.each<[string, QueryAST]>([
    [
      "a negated condition",
      { op: "not", child: { op: "eq", field: "wordCount", value: 1 } },
    ],
    ["a deleted field", { op: "exists", field: "gone" }],
  ])("keeps a query with %s instead of dropping it (D-52)", (_name, node) => {
    const onRestore = restore({
      op: "and",
      children: [node, { op: "eq", field: "wordCount", value: 2 }],
    });
    expect(onRestore).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "This query has a condition that chip view cannot show. Edit or remove it to go back to chip view.",
    );
  });

  it("names a true-or-false condition on a timestamp", () => {
    restore({ op: "eq", field: "createdAt", value: true });
    expect(screen.getByRole("alert").textContent).toContain(
      "Created has a true-or-false date condition",
    );
  });

  it("calls a number pair nested in a group too deep", () => {
    restore({
      op: "or",
      children: [
        {
          op: "and",
          children: [
            { op: "eq", field: "wordCount", value: 1 },
            pair("wordCount", 1, 9),
          ],
        },
        { op: "eq", field: "wordCount", value: 2 },
      ],
    });
    expect(screen.getByRole("alert").textContent).toContain("two levels");
  });

  it("restores a date range", () => {
    const onRestore = restore(pair("storyDate", "1200", "1300"));
    expect(onRestore).toHaveBeenCalledOnce();
  });
});

describe("SaveQueryDialog — not open", () => {
  it("does not render form content when isOpen is false", () => {
    renderDialog({ isOpen: false });
    expect(screen.queryByLabelText("Name")).toBeNull();
  });
});
