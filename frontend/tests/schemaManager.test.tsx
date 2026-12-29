import React from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { Provider } from "react-redux";
import SchemaManager from "../components/SchemaManager/SchemaManager";
import MigrationPreview from "../components/SchemaManager/MigrationPreview";
import { Dialog } from "../components/common/UI/Dialog/Dialog";
import { makeStore } from "../src/store/store";
import { setProject, setSelectedProjectId } from "../src/store/projectsSlice";
import { setFolders } from "../src/store/resourcesSlice";
import { DEFAULT_METADATA_SCHEMA } from "../src/lib/models/default-metadata-schema";
import type { TypeMigrationEntry } from "../src/lib/models/metadata-schema";
import type {
  Folder,
  MetadataFieldType,
  MetadataSchema,
} from "../src/lib/models/types";

vi.mock("../src/lib/toast-service", () => {
  const toastService = {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
    dismissAll: vi.fn(),
  };
  return { toastService, default: toastService };
});
import { toastService } from "../src/lib/toast-service";

function makeFolder(id: string, name: string): Folder {
  return {
    id,
    type: "folder",
    name,
    slug: id,
    orderIndex: 0,
    createdAt: "2024-01-01T00:00:00.000Z",
    parentId: null,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

const CUSTOM_SCHEMA: MetadataSchema = {
  groups: [
    {
      id: "group-a",
      label: "Group A",
      fields: [
        { key: "field-one", label: "Field One", type: "text" },
        { key: "field-two", label: "Field Two", type: "number" },
      ],
    },
    {
      id: "group-b",
      label: "Group B",
      fields: [
        {
          key: "genre",
          label: "Genre",
          type: "select",
          options: ["Fantasy", "Sci-Fi"],
        },
      ],
    },
  ],
};

function setup(schema?: MetadataSchema) {
  const testStore = makeStore();
  testStore.dispatch(
    setProject({
      id: "proj-1",
      rootPath: "/projects/proj-1",
      metadataSchema: schema ?? CUSTOM_SCHEMA,
    }),
  );
  testStore.dispatch(setSelectedProjectId("proj-1"));

  const onClose = vi.fn();
  render(
    <Provider store={testStore}>
      <Dialog open onOpenChange={() => undefined}>
        <SchemaManager onClose={onClose} />
      </Dialog>
    </Provider>,
  );
  return { testStore, onClose };
}

function mockFetchOk(returnedSchema: MetadataSchema) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () =>
        new Response(JSON.stringify({ schema: returnedSchema }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe("SchemaManager — rendering", () => {
  it("renders all group labels", () => {
    setup();
    expect(screen.getByText("Group A")).toBeInTheDocument();
    expect(screen.getByText("Group B")).toBeInTheDocument();
  });

  it("renders all field labels", () => {
    setup();
    expect(screen.getByText("Field One")).toBeInTheDocument();
    expect(screen.getByText("Field Two")).toBeInTheDocument();
    expect(screen.getByText("Genre")).toBeInTheDocument();
  });

  it("renders a type badge for each field", () => {
    setup();
    expect(screen.getAllByText("Text").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Number").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Select").length).toBeGreaterThan(0);
  });

  it("renders options textarea for select fields", () => {
    setup();
    const textarea = screen.getByLabelText(
      "Options for Genre",
    ) as HTMLTextAreaElement;
    expect(textarea).toBeInTheDocument();
    expect(textarea.value).toBe("Fantasy\nSci-Fi");
  });

  it("shows empty-group message when schema has no groups", () => {
    setup({ groups: [] });
    expect(screen.getByText(/no groups yet/i)).toBeInTheDocument();
  });

  it("renders the built-in feature toggles co-located with the fields", () => {
    setup();
    expect(screen.getByText("Built-in features")).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: /timeline/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: /point of view/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: /synopsis/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: /notes/i }),
    ).toBeInTheDocument();
  });

  it("shows the Add Group button", () => {
    setup();
    expect(screen.getByLabelText("Add schema group")).toBeInTheDocument();
  });

  it("shows an Add field button for each group", () => {
    setup();
    expect(screen.getByLabelText("Add field to Group A")).toBeInTheDocument();
    expect(screen.getByLabelText("Add field to Group B")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Locked fields
// ---------------------------------------------------------------------------

describe("SchemaManager — locked fields", () => {
  it("locked fields have no remove button", () => {
    setup(DEFAULT_METADATA_SCHEMA);
    // status is the only remaining locked built-in field — no remove button for it
    expect(screen.queryByLabelText("Remove Status")).not.toBeInTheDocument();
  });

  it("unlocked built-in fields have a remove button", () => {
    setup(DEFAULT_METADATA_SCHEMA);
    // synopsis and notes are no longer locked, so they can be removed
    expect(screen.getByLabelText("Remove Synopsis")).toBeInTheDocument();
    expect(screen.getByLabelText("Remove Notes")).toBeInTheDocument();
  });

  it("locked fields show a built-in badge", () => {
    setup(DEFAULT_METADATA_SCHEMA);
    const badges = screen.getAllByText("built-in");
    expect(badges.length).toBeGreaterThan(0);
  });

  it("locked groups have no delete button", () => {
    setup(DEFAULT_METADATA_SCHEMA);
    // builtin-document group has locked fields → no delete button
    expect(
      screen.queryByLabelText("Delete Document group"),
    ).not.toBeInTheDocument();
  });

  it("custom groups (no locked fields) show a delete button", () => {
    setup();
    expect(screen.getByLabelText("Delete Group A group")).toBeInTheDocument();
    expect(screen.getByLabelText("Delete Group B group")).toBeInTheDocument();
  });

  it("unlocked fields show a delete button", () => {
    setup();
    expect(screen.getByLabelText("Remove Field One")).toBeInTheDocument();
    expect(screen.getByLabelText("Remove Field Two")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Delete field
// ---------------------------------------------------------------------------

describe("SchemaManager — delete field", () => {
  it("clicking delete on a field opens the deprecate-or-clear dialog", () => {
    setup();
    fireEvent.click(screen.getByLabelText("Remove Field One"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Remove field: Field One/i)).toBeInTheDocument();
  });

  it("cancelling the dialog closes it without dispatching", () => {
    setup();
    fireEvent.click(screen.getByLabelText("Remove Field One"));
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("confirming clear dispatches clearMetadataField", async () => {
    const updatedSchema: MetadataSchema = {
      groups: [
        {
          id: "group-a",
          label: "Group A",
          fields: [{ key: "field-two", label: "Field Two", type: "number" }],
        },
        CUSTOM_SCHEMA.groups[1],
      ],
    };
    const fetchSpy = mockFetchOk(updatedSchema);

    setup();
    fireEvent.click(screen.getByLabelText("Remove Field One"));
    // Select "clear" option then confirm
    fireEvent.click(screen.getByRole("radio", { name: /clear/i }));
    fireEvent.click(screen.getByRole("button", { name: /^clear$/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"clear-field"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "clear-field"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.fieldKey).toBe("field-one");
    expect(body.groupId).toBe("group-a");
  });
});

// ---------------------------------------------------------------------------
// Delete group
// ---------------------------------------------------------------------------

describe("SchemaManager — delete group", () => {
  it("clicking delete on a group opens a confirmation dialog", () => {
    setup();
    fireEvent.click(screen.getByLabelText("Delete Group A group"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/delete group "group a"\?/i)).toBeInTheDocument();
  });

  it("confirming group delete dispatches removeMetadataGroup", async () => {
    const updatedSchema: MetadataSchema = { groups: [CUSTOM_SCHEMA.groups[1]] };
    const fetchSpy = mockFetchOk(updatedSchema);

    setup();
    fireEvent.click(screen.getByLabelText("Delete Group A group"));
    fireEvent.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"remove-group"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "remove-group"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.groupId).toBe("group-a");
  });
});

// ---------------------------------------------------------------------------
// Move up / down (fields)
// ---------------------------------------------------------------------------

describe("SchemaManager — reorder fields", () => {
  it("dispatches reorderMetadataFields when move-up is clicked", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    // Field Two is at index 1 — clicking move-up swaps it to index 0
    fireEvent.click(screen.getByLabelText("Move Field Two up"));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"reorder-fields"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "reorder-fields"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.newKeyOrder).toEqual(["field-two", "field-one"]);
    expect(body.groupId).toBe("group-a");
  });

  it("first field move-up button is disabled", () => {
    setup();
    const btn = screen.getByLabelText("Move Field One up") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("last field move-down button is disabled", () => {
    setup();
    const btn = screen.getByLabelText(
      "Move Field Two down",
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Move up / down (groups)
// ---------------------------------------------------------------------------

describe("SchemaManager — reorder groups", () => {
  it("dispatches reorderMetadataGroups when group move-down is clicked", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    fireEvent.click(screen.getByLabelText("Move Group A group down"));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"reorder-groups"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "reorder-groups"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.newGroupIdOrder).toEqual(["group-b", "group-a"]);
  });

  it("first group move-up button is disabled", () => {
    setup();
    const btn = screen.getByLabelText(
      "Move Group A group up",
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("last group move-down button is disabled", () => {
    setup();
    const btn = screen.getByLabelText(
      "Move Group B group down",
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Inline label rename
// ---------------------------------------------------------------------------

describe("SchemaManager — inline label rename", () => {
  it("clicking a non-locked field label enters edit mode", () => {
    setup();
    fireEvent.click(screen.getByLabelText("Rename Field One"));
    expect(
      screen.getByLabelText("Edit label for field-one"),
    ).toBeInTheDocument();
  });

  it("committing a label edit dispatches renameMetadataField", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    fireEvent.click(screen.getByLabelText("Rename Field One"));
    const input = screen.getByLabelText("Edit label for field-one");
    fireEvent.change(input, { target: { value: "Renamed Field" } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"rename-field"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "rename-field"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.fieldKey).toBe("field-one");
    expect(body.newLabel).toBe("Renamed Field");
  });

  it("pressing Enter commits the label edit", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    fireEvent.click(screen.getByLabelText("Rename Field One"));
    const input = screen.getByLabelText("Edit label for field-one");
    fireEvent.change(input, { target: { value: "Via Enter" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"rename-field"'),
        }),
      );
    });
  });

  it("pressing Escape cancels without dispatching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    setup();

    fireEvent.click(screen.getByLabelText("Rename Field One"));
    const input = screen.getByLabelText("Edit label for field-one");
    fireEvent.change(input, { target: { value: "Should Not Save" } });
    fireEvent.keyDown(input, { key: "Escape" });

    // Input should unmount
    await waitFor(() => {
      expect(
        screen.queryByLabelText("Edit label for field-one"),
      ).not.toBeInTheDocument();
    });

    // fetch should not have been called with rename-field
    const renameCalls = fetchSpy.mock.calls.filter(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "rename-field"
        );
      } catch {
        return false;
      }
    });
    expect(renameCalls).toHaveLength(0);
  });

  it("empty label after trim does not dispatch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    setup();

    fireEvent.click(screen.getByLabelText("Rename Field One"));
    const input = screen.getByLabelText("Edit label for field-one");
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(
        screen.queryByLabelText("Edit label for field-one"),
      ).not.toBeInTheDocument();
    });

    const renameCalls = fetchSpy.mock.calls.filter(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "rename-field"
        );
      } catch {
        return false;
      }
    });
    expect(renameCalls).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Add Group
// ---------------------------------------------------------------------------

describe("SchemaManager — add group", () => {
  it("clicking Add Group dispatches addMetadataGroup", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    fireEvent.click(screen.getByLabelText("Add schema group"));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"add-group"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "add-group"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.group.label).toBe("New Group");
    expect(body.group.id).toMatch(/^group-\d+$/);
    expect(body.group.fields).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Add field within group
// ---------------------------------------------------------------------------

describe("SchemaManager — add field in group", () => {
  it("clicking 'Add field' within a group dispatches addMetadataField", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    fireEvent.click(screen.getByLabelText("Add field to Group A"));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"add-field"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "add-field"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.groupId).toBe("group-a");
    expect(body.field.type).toBe("text");
    expect(body.field.key).toMatch(/^field-\d+$/);
  });
});

// ---------------------------------------------------------------------------
// Options editing
// ---------------------------------------------------------------------------

describe("SchemaManager — options editing", () => {
  it("dispatches updateMetadataFieldOptions on textarea blur", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    const textarea = screen.getByLabelText("Options for Genre");
    fireEvent.change(textarea, {
      target: { value: "Fantasy\nSci-Fi\nHorror" },
    });
    fireEvent.blur(textarea);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"update-field-options"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "update-field-options"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.fieldKey).toBe("genre");
    expect(body.options).toEqual(["Fantasy", "Sci-Fi", "Horror"]);
  });
});

// ---------------------------------------------------------------------------
// Field key rename
// ---------------------------------------------------------------------------

describe("SchemaManager — field key rename", () => {
  it("renders the field key as a slug below the label", () => {
    setup();
    expect(screen.getByText("field-one")).toBeInTheDocument();
    expect(screen.getByText("field-two")).toBeInTheDocument();
  });

  it("non-locked fields show a 'rename key' button", () => {
    setup();
    expect(
      screen.getByLabelText("Rename key of Field One"),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Rename key of Field Two"),
    ).toBeInTheDocument();
  });

  it("locked fields do not show a 'rename key' button", () => {
    setup(DEFAULT_METADATA_SCHEMA);
    // status remains the only locked built-in field
    expect(
      screen.queryByLabelText("Rename key of Status"),
    ).not.toBeInTheDocument();
  });

  it("unlocked built-in fields show a 'rename key' button", () => {
    setup(DEFAULT_METADATA_SCHEMA);
    // synopsis and notes are no longer locked
    expect(screen.getByLabelText("Rename key of Synopsis")).toBeInTheDocument();
    expect(screen.getByLabelText("Rename key of Notes")).toBeInTheDocument();
  });

  it("clicking rename key enters key edit mode", () => {
    setup();
    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    expect(screen.getByLabelText("Edit key for field-one")).toBeInTheDocument();
  });

  it("entering an invalid slug shows an error", async () => {
    setup();
    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    const input = screen.getByLabelText("Edit key for field-one");
    fireEvent.change(input, { target: { value: "INVALID KEY!" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(
        screen.getByText(/lowercase letters, numbers, and hyphens/i),
      ).toBeInTheDocument();
    });
  });

  it("a valid slug opens the confirm dialog", async () => {
    setup();
    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    const input = screen.getByLabelText("Edit key for field-one");
    fireEvent.change(input, { target: { value: "new-key" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(
        screen.getByText(/rename key "field-one" to "new-key"/i),
      ).toBeInTheDocument();
    });
  });

  it("cancelling the confirm dialog does not dispatch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    setup();

    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    const input = screen.getByLabelText("Edit key for field-one");
    fireEvent.change(input, { target: { value: "new-key" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const renameKeyCalls = fetchSpy.mock.calls.filter(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "rename-key"
        );
      } catch {
        return false;
      }
    });
    expect(renameKeyCalls).toHaveLength(0);
  });

  it("confirming dispatches renameMetadataFieldKey with correct payload", async () => {
    const fetchSpy = mockFetchOk(CUSTOM_SCHEMA);
    setup();

    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    const input = screen.getByLabelText("Edit key for field-one");
    fireEvent.change(input, { target: { value: "new-key" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /^rename$/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"rename-key"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "rename-key"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.fieldKey).toBe("field-one");
    expect(body.newKey).toBe("new-key");
    expect(body.groupId).toBe("group-a");
  });

  it("says which saved items a key rename could not update (D-63)", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            schema: CUSTOM_SCHEMA,
            referencesFollowed: true,
            referencesNotUpdated: ["meta/queries/broken.query.json"],
          }),
          { status: 200 },
        ),
    );
    setup();

    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    const input = screen.getByLabelText("Edit key for field-one");
    fireEvent.change(input, { target: { value: "new-key" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: /^rename$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "meta/queries/broken.query.json",
    );
  });

  it("pressing Escape cancels key edit without opening confirm dialog", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    setup();

    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    const input = screen.getByLabelText("Edit key for field-one");
    fireEvent.change(input, { target: { value: "new-key" } });
    fireEvent.keyDown(input, { key: "Escape" });

    await waitFor(() => {
      expect(
        screen.queryByLabelText("Edit key for field-one"),
      ).not.toBeInTheDocument();
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const renameKeyCalls = fetchSpy.mock.calls.filter(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "rename-key"
        );
      } catch {
        return false;
      }
    });
    expect(renameKeyCalls).toHaveLength(0);
  });

  it("unchanged key (same as original) closes edit mode without dialog", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    setup();

    fireEvent.click(screen.getByLabelText("Rename key of Field One"));
    const input = screen.getByLabelText("Edit key for field-one");
    // value starts as "field-one" — press Enter without changing
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(
        screen.queryByLabelText("Edit key for field-one"),
      ).not.toBeInTheDocument();
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// multi-resource-ref in field-type dropdown (Task 8)
// ---------------------------------------------------------------------------

describe("SchemaManager — multi-resource-ref field type", () => {
  it("field-type dropdown includes 'Multi Ref' as an option", () => {
    setup();
    const select = screen.getByLabelText(
      "Field type for Field One",
    ) as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.text);
    expect(options).toContain("Multi Ref");
  });

  it("selecting multi-resource-ref opens migration preview and applies on confirm", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      const urlStr = typeof url === "string" ? url : (url as Request).url;
      if (urlStr.includes("fieldKey=")) {
        // GET: fetchFieldValues — return empty value list
        return new Response(JSON.stringify({ values: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      // POST: schema mutation — return schema unchanged
      return new Response(JSON.stringify({ schema: CUSTOM_SCHEMA }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    setup();

    const select = screen.getByLabelText(
      "Field type for Field One",
    ) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "multi-resource-ref" } });

    // Migration preview should open
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Apply migration/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Apply migration/i }));

    await waitFor(() => {
      const postCall = (
        vi.mocked(globalThis.fetch) as ReturnType<typeof vi.spyOn>
      ).mock.calls.find(([, init]: [unknown, unknown]) => {
        try {
          return (
            JSON.parse((init as RequestInit).body as string).action ===
            "change-field-type-with-migration"
          );
        } catch {
          return false;
        }
      });
      expect(postCall).toBeDefined();
      const body = JSON.parse((postCall![1] as RequestInit).body as string);
      expect(body.fieldKey).toBe("field-one");
      expect(body.newType).toBe("multi-resource-ref");
    });
  });
});

// ---------------------------------------------------------------------------
// Folder picker + Include Subfolders checkbox (Task 9)
// ---------------------------------------------------------------------------

const MULTI_REF_SCHEMA: MetadataSchema = {
  groups: [
    {
      id: "group-a",
      label: "Group A",
      fields: [
        { key: "refs-field", label: "Refs", type: "multi-resource-ref" },
      ],
    },
  ],
};

const MULTI_REF_SCHEMA_WITH_FOLDER: MetadataSchema = {
  groups: [
    {
      id: "group-a",
      label: "Group A",
      fields: [
        {
          key: "refs-field",
          label: "Refs",
          type: "multi-resource-ref",
          refFolder: "folder-1",
          includeSubfolders: false,
        },
      ],
    },
  ],
};

function setupWithFolders(schema: MetadataSchema, folders: Folder[] = []) {
  const testStore = makeStore();
  testStore.dispatch(
    setProject({
      id: "proj-1",
      rootPath: "/projects/proj-1",
      metadataSchema: schema,
    }),
  );
  testStore.dispatch(setSelectedProjectId("proj-1"));
  testStore.dispatch(setFolders(folders));
  const onClose = vi.fn();
  render(
    <Provider store={testStore}>
      <Dialog open onOpenChange={() => undefined}>
        <SchemaManager onClose={onClose} />
      </Dialog>
    </Provider>,
  );
  return { testStore, onClose };
}

describe("SchemaManager — folder picker (Task 9)", () => {
  it("folder picker appears for multi-resource-ref fields", () => {
    setupWithFolders(MULTI_REF_SCHEMA);
    expect(screen.getByLabelText("Ref folder for Refs")).toBeInTheDocument();
  });

  it("folder picker is populated with folders from state", () => {
    const folders = [
      makeFolder("folder-1", "Chapter 1"),
      makeFolder("folder-2", "Chapter 2"),
    ];
    setupWithFolders(MULTI_REF_SCHEMA, folders);
    // The picker is a Popover trigger; open it to reveal the folder tree.
    fireEvent.click(screen.getByLabelText("Ref folder for Refs"));
    expect(screen.getByText("Chapter 1")).toBeInTheDocument();
    expect(screen.getByText("Chapter 2")).toBeInTheDocument();
  });

  it("folder picker shows 'Any folder' as the no-selection option", () => {
    setupWithFolders(MULTI_REF_SCHEMA);
    // With no refFolder set, the trigger label reads "Any folder".
    expect(screen.getByText("Any folder")).toBeInTheDocument();
  });

  it("selecting a folder dispatches updateMetadataRefProperties", async () => {
    const folders = [makeFolder("folder-1", "Chapter 1")];
    const fetchSpy = mockFetchOk(MULTI_REF_SCHEMA);
    setupWithFolders(MULTI_REF_SCHEMA, folders);

    fireEvent.click(screen.getByLabelText("Ref folder for Refs"));
    fireEvent.click(screen.getByText("Chapter 1"));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          body: expect.stringContaining('"action":"update-ref-properties"'),
        }),
      );
    });

    const call = fetchSpy.mock.calls.find(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "update-ref-properties"
        );
      } catch {
        return false;
      }
    });
    const body = JSON.parse((call![1] as RequestInit).body as string);
    expect(body.fieldKey).toBe("refs-field");
    expect(body.refFolder).toBe("folder-1");
  });

  it("clearing the folder also clears includeSubfolders", async () => {
    const folders = [makeFolder("folder-1", "Chapter 1")];
    const fetchSpy = mockFetchOk(MULTI_REF_SCHEMA_WITH_FOLDER);
    setupWithFolders(MULTI_REF_SCHEMA_WITH_FOLDER, folders);

    // refFolder is set, so the trigger shows "Chapter 1"; open it and pick
    // the "Any folder" root option to clear the selection.
    fireEvent.click(screen.getByLabelText("Ref folder for Refs"));
    fireEvent.click(screen.getByText("Any folder"));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([, init]) => {
        try {
          return (
            JSON.parse((init as RequestInit).body as string).action ===
            "update-ref-properties"
          );
        } catch {
          return false;
        }
      });
      expect(call).toBeDefined();
      const body = JSON.parse((call![1] as RequestInit).body as string);
      expect(body.refFolder).toBeNull();
      expect(body.includeSubfolders).toBeNull();
    });
  });

  it("Include Subfolders checkbox is hidden when refFolder is not set", () => {
    setupWithFolders(MULTI_REF_SCHEMA);
    expect(
      screen.queryByLabelText("Include subfolders for Refs"),
    ).not.toBeInTheDocument();
  });

  it("Include Subfolders checkbox appears when refFolder is set", () => {
    const folders = [makeFolder("folder-1", "Chapter 1")];
    setupWithFolders(MULTI_REF_SCHEMA_WITH_FOLDER, folders);
    expect(
      screen.getByLabelText("Include subfolders for Refs"),
    ).toBeInTheDocument();
  });

  it("toggling Include Subfolders dispatches updateMetadataRefProperties", async () => {
    const folders = [makeFolder("folder-1", "Chapter 1")];
    const fetchSpy = mockFetchOk(MULTI_REF_SCHEMA_WITH_FOLDER);
    setupWithFolders(MULTI_REF_SCHEMA_WITH_FOLDER, folders);

    const checkbox = screen.getByLabelText(
      "Include subfolders for Refs",
    ) as HTMLInputElement;
    fireEvent.click(checkbox);

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([, init]) => {
        try {
          return (
            JSON.parse((init as RequestInit).body as string).action ===
            "update-ref-properties"
          );
        } catch {
          return false;
        }
      });
      expect(call).toBeDefined();
      const body = JSON.parse((call![1] as RequestInit).body as string);
      expect(body.fieldKey).toBe("refs-field");
      expect(body.includeSubfolders).toBe(true);
    });
  });
});

// ---------------------------------------------------------------------------
// maxSelections number input (Task 10)
// ---------------------------------------------------------------------------

describe("SchemaManager — maxSelections input (Task 10)", () => {
  it("Max selections input appears for multi-resource-ref fields", () => {
    setupWithFolders(MULTI_REF_SCHEMA);
    expect(
      screen.getByLabelText("Max selections for Refs"),
    ).toBeInTheDocument();
  });

  it("Max selections input shows existing maxSelections value", () => {
    const schema: MetadataSchema = {
      groups: [
        {
          id: "group-a",
          label: "Group A",
          fields: [
            {
              key: "refs-field",
              label: "Refs",
              type: "multi-resource-ref",
              maxSelections: 3,
            },
          ],
        },
      ],
    };
    setupWithFolders(schema);
    const input = screen.getByLabelText(
      "Max selections for Refs",
    ) as HTMLInputElement;
    expect(input.value).toBe("3");
  });

  it("entering a positive integer and blurring dispatches updateMetadataRefProperties", async () => {
    const fetchSpy = mockFetchOk(MULTI_REF_SCHEMA);
    setupWithFolders(MULTI_REF_SCHEMA);

    const input = screen.getByLabelText("Max selections for Refs");
    fireEvent.change(input, { target: { value: "5" } });
    fireEvent.blur(input);

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([, init]) => {
        try {
          return (
            JSON.parse((init as RequestInit).body as string).action ===
            "update-ref-properties"
          );
        } catch {
          return false;
        }
      });
      expect(call).toBeDefined();
      const body = JSON.parse((call![1] as RequestInit).body as string);
      expect(body.fieldKey).toBe("refs-field");
      expect(body.maxSelections).toBe(5);
    });
  });

  it("clearing the input dispatches with maxSelections: null", async () => {
    const schema: MetadataSchema = {
      groups: [
        {
          id: "group-a",
          label: "Group A",
          fields: [
            {
              key: "refs-field",
              label: "Refs",
              type: "multi-resource-ref",
              maxSelections: 3,
            },
          ],
        },
      ],
    };
    const fetchSpy = mockFetchOk(schema);
    setupWithFolders(schema);

    const input = screen.getByLabelText("Max selections for Refs");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([, init]) => {
        try {
          return (
            JSON.parse((init as RequestInit).body as string).action ===
            "update-ref-properties"
          );
        } catch {
          return false;
        }
      });
      expect(call).toBeDefined();
      const body = JSON.parse((call![1] as RequestInit).body as string);
      expect(body.maxSelections).toBeNull();
    });
  });

  it("entering 0 does not dispatch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    setupWithFolders(MULTI_REF_SCHEMA);

    const input = screen.getByLabelText("Max selections for Refs");
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.blur(input);

    await new Promise((r) => setTimeout(r, 50));
    const refPropCalls = fetchSpy.mock.calls.filter(([, init]) => {
      try {
        return (
          JSON.parse((init as RequestInit).body as string).action ===
          "update-ref-properties"
        );
      } catch {
        return false;
      }
    });
    expect(refPropCalls).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Subtype restriction control (Feature 72, Task 10; FR-14, FR-15, FR-16, FR-20)
// ---------------------------------------------------------------------------

function restrictionSchema(appliesTo?: string[]): MetadataSchema {
  return {
    groups: [
      ...DEFAULT_METADATA_SCHEMA.groups,
      {
        id: "custom-group",
        label: "Custom",
        fields: [
          {
            key: "tension",
            label: "Tension",
            type: "text",
            ...(appliesTo ? { appliesTo } : {}),
          },
          { key: "mood", label: "Mood", type: "text" },
        ],
      },
    ],
  };
}

function setupRestriction(options: {
  subtypes?: string[];
  appliesTo?: string[];
}) {
  const testStore = makeStore();
  testStore.dispatch(
    setProject({
      id: "proj-1",
      rootPath: "/projects/proj-1",
      metadataSchema: restrictionSchema(options.appliesTo),
      ...(options.subtypes ? { subtypes: options.subtypes } : {}),
    }),
  );
  testStore.dispatch(setSelectedProjectId("proj-1"));
  render(
    <Provider store={testStore}>
      <Dialog open onOpenChange={() => undefined}>
        <SchemaManager />
      </Dialog>
    </Provider>,
  );
  return { testStore };
}

function tensionGroup(): HTMLElement {
  const groups = screen.getAllByRole("group", { name: /applies to subtypes/i });
  const match = groups.find((g: HTMLElement) =>
    /tension/i.test(g.textContent ?? ""),
  );
  if (!match) throw new Error("no restriction group for Tension");
  return match;
}

function lastPostBody(spy: ReturnType<typeof mockFetchOk>): {
  action: string;
  fieldKey: string;
  appliesTo: string[];
} {
  const [, init] = spy.mock.calls[spy.mock.calls.length - 1] as [
    string,
    RequestInit,
  ];
  return JSON.parse(init.body as string);
}

describe("SchemaManager — subtype restriction control", () => {
  it("renders a fieldset with a legend and one checkbox per listed subtype, in list order", () => {
    setupRestriction({ subtypes: ["Scene", "Chapter", "Act"] });
    const group = tensionGroup();
    expect(group.tagName).toBe("FIELDSET");
    expect(group.querySelector("legend")).not.toBeNull();
    const boxes = within(group).getAllByRole("checkbox");
    expect(
      boxes.map((b: HTMLElement) => b.closest("label")?.textContent?.trim()),
    ).toEqual(["Scene", "Chapter", "Act"]);
    boxes.forEach((b: HTMLElement) => expect(b).not.toBeChecked());
  });

  it("renders the control on every custom field and on no built-in field", () => {
    setupRestriction({ subtypes: ["Scene"] });
    // Two custom fields (Tension, Mood); built-ins render none.
    expect(
      screen.getAllByRole("group", { name: /applies to subtypes/i }),
    ).toHaveLength(2);
  });

  it("checks the rows matching a stored restriction under the comparison key", () => {
    setupRestriction({ subtypes: ["Scene", "Chapter"], appliesTo: ["scene"] });
    const group = tensionGroup();
    expect(
      within(group).getByRole("checkbox", { name: "Scene" }),
    ).toBeChecked();
    expect(
      within(group).getByRole("checkbox", { name: "Chapter" }),
    ).not.toBeChecked();
    expect(within(group).queryByText(/not in the current list/i)).toBeNull();
  });

  it("toggling dispatches the thunk with the selection", async () => {
    const fetchSpy = mockFetchOk(restrictionSchema(["Chapter"]));
    setupRestriction({ subtypes: ["Scene", "Chapter", "Act"] });
    fireEvent.click(
      within(tensionGroup()).getByRole("checkbox", { name: "Chapter" }),
    );
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(lastPostBody(fetchSpy)).toMatchObject({
      action: "update-field-applies-to",
      fieldKey: "tension",
      appliesTo: ["Chapter"],
    });
  });

  it("sends the chosen order, not list order", async () => {
    const fetchSpy = mockFetchOk(restrictionSchema(["Act", "Scene"]));
    setupRestriction({ subtypes: ["Scene", "Act"], appliesTo: ["Act"] });
    fireEvent.click(
      within(tensionGroup()).getByRole("checkbox", { name: "Scene" }),
    );
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(lastPostBody(fetchSpy).appliesTo).toEqual(["Act", "Scene"]);
  });

  it("renders a stale stored label as a checked row marked not in the current list, and unchecking sends the rest", async () => {
    const fetchSpy = mockFetchOk(restrictionSchema(["Scene"]));
    setupRestriction({ subtypes: ["Scene"], appliesTo: ["Scene", "Epilogue"] });
    const stale = within(tensionGroup()).getByRole("checkbox", {
      name: "Epilogue (not in the current list)",
    });
    expect(stale).toBeChecked();
    fireEvent.click(stale);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(lastPostBody(fetchSpy).appliesTo).toEqual(["Scene"]);
  });

  it("lets a stale restriction be cleared when the project list is empty", async () => {
    const fetchSpy = mockFetchOk(restrictionSchema([]));
    setupRestriction({ appliesTo: ["Epilogue"] });
    const stale = within(tensionGroup()).getByRole("checkbox", {
      name: "Epilogue (not in the current list)",
    });
    expect(stale).toBeEnabled();
    fireEvent.click(stale);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(lastPostBody(fetchSpy).appliesTo).toEqual([]);
  });

  it("shows the hint with an empty list and no stored restriction", () => {
    setupRestriction({});
    const group = tensionGroup();
    expect(
      within(group).getByText(
        "No subtypes yet. Add them in the Subtypes section above, in this Metadata tab.",
      ),
    ).toBeInTheDocument();
    expect(within(group).queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("offers no control on a built-in field", () => {
    setupRestriction({ subtypes: ["Scene"] });
    for (const g of screen.getAllByRole("group", {
      name: /applies to subtypes/i,
    })) {
      expect(g.textContent).not.toMatch(/synopsis|point of view/i);
    }
    expect(
      screen.queryByRole("group", { name: /applies to subtypes.*synopsis/i }),
    ).toBeNull();
  });

  it("still lists every field irrespective of any restriction", () => {
    setupRestriction({ subtypes: ["Scene"], appliesTo: ["Scene"] });
    expect(screen.getByText("Tension")).toBeInTheDocument();
    expect(screen.getByText("Mood")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Field type for Synopsis"),
    ).toBeInTheDocument();
  });

  it("on a rejected write shows an error toast and reverts the displayed restriction", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(JSON.stringify({ error: "boom" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const { testStore } = setupRestriction({ subtypes: ["Scene", "Chapter"] });
    fireEvent.click(
      within(tensionGroup()).getByRole("checkbox", { name: "Scene" }),
    );
    await waitFor(() => expect(toastService.error).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        within(tensionGroup()).getByRole("checkbox", { name: "Scene" }),
      ).not.toBeChecked(),
    );
    const stored = testStore
      .getState()
      .projects.projects[
        "proj-1"
      ].metadataSchema?.groups.find((g) => g.id === "custom-group")
      ?.fields[0].appliesTo;
    expect(stored).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Rename group
// ---------------------------------------------------------------------------

describe("SchemaManager — rename group", () => {
  function startRename(label: string): HTMLInputElement {
    fireEvent.click(
      screen.getByRole("button", { name: `Rename ${label} group` }),
    );
    return screen.getByRole("textbox", {
      name: `Group name for ${label}`,
    }) as HTMLInputElement;
  }

  it("Enter saves the trimmed name with rename-group", async () => {
    setup();
    const renamed: MetadataSchema = {
      groups: [
        { ...CUSTOM_SCHEMA.groups[0], label: "Places" },
        CUSTOM_SCHEMA.groups[1],
      ],
    };
    const fetchSpy = mockFetchOk(renamed);

    const input = startRename("Group A");
    expect(input.value).toBe("Group A");
    fireEvent.change(input, { target: { value: "  Places  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    const body = JSON.parse(
      (fetchSpy.mock.calls[0]![1] as RequestInit).body as string,
    );
    expect(body).toMatchObject({
      action: "rename-group",
      groupId: "group-a",
      newLabel: "Places",
    });
    expect(await screen.findByText("Places")).toBeInTheDocument();
  });

  it.each([
    ["", "Group name must not be blank."],
    ["  group b ", "A group named “Group B” already exists."],
  ])(
    "refuses %j beside the field, keeps editing and sends nothing",
    (value, message) => {
      setup();
      const fetchSpy = vi.spyOn(globalThis, "fetch");

      const input = startRename("Group A");
      fireEvent.change(input, { target: { value } });
      fireEvent.keyDown(input, { key: "Enter" });

      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(message);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAttribute("aria-describedby", alert.id);
      expect(input).toBeInTheDocument();
      expect(fetchSpy).not.toHaveBeenCalled();
    },
  );

  it("Escape cancels without saving", () => {
    setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const input = startRename("Group A");
    fireEvent.change(input, { target: { value: "Something" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(
      screen.queryByRole("textbox", { name: /Group name for/ }),
    ).toBeNull();
    expect(screen.getByText("Group A")).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("offers rename on built-in groups too", () => {
    setup(DEFAULT_METADATA_SCHEMA);
    for (const group of DEFAULT_METADATA_SCHEMA.groups) {
      expect(
        screen.getByRole("button", { name: `Rename ${group.label} group` }),
      ).toBeInTheDocument();
    }
  });

  it("shows the server's refusal in a toast and keeps the old name", async () => {
    setup();
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            error: "Metadata schema operation failed",
            details: "Group name must not be blank.",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        ),
    );

    const input = startRename("Group A");
    fireEvent.change(input, { target: { value: "Places" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(toastService.error).toHaveBeenCalledWith(
        "Couldn't rename group",
        expect.any(String),
      ),
    );
    expect(screen.getByText("Group A")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Type change: replacement values (D-55)
// ---------------------------------------------------------------------------

describe("MigrationPreview — replacement values", () => {
  async function applyReplacement(
    newType: MetadataFieldType,
    typed: string,
  ): Promise<{
    migrations: Record<string, TypeMigrationEntry>;
    newOptions: string[];
  }> {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url) => {
        const body = String(url).includes("fieldKey=")
          ? { values: [{ canonicalKey: "old", count: 1, sample: "old" }] }
          : { schema: CUSTOM_SCHEMA };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });
    const onApplied = vi.fn();
    const store = makeStore();
    store.dispatch(
      setProject({
        id: "proj-1",
        rootPath: "/projects/proj-1",
        metadataSchema: CUSTOM_SCHEMA,
      }),
    );
    render(
      <Provider store={store}>
        <MigrationPreview
          fieldKey="field-one"
          fieldLabel="Field One"
          oldType="text"
          newType={newType}
          directoryId="dir-1"
          projectId="proj-1"
          groupId="group-a"
          onCancel={() => undefined}
          onApplied={onApplied}
        />
      </Provider>,
    );
    fireEvent.change(await screen.findByLabelText("Action for old"), {
      target: { value: "normalize" },
    });
    fireEvent.change(screen.getByLabelText("Normalize old to"), {
      target: { value: typed },
    });
    fireEvent.click(screen.getByRole("button", { name: /Apply migration/i }));
    await waitFor(() => expect(onApplied).toHaveBeenCalled());
    const post = fetchSpy.mock.calls.find(
      ([, init]) => init?.method === "POST",
    );
    return JSON.parse(String(post?.[1]?.body));
  }

  it.each<[MetadataFieldType, string]>([
    ["date", " the 1800s"],
    ["date", "some spring  "],
    ["text", "  indented "],
  ])("stores a %s replacement as typed (%j)", async (newType, typed) => {
    const body = await applyReplacement(newType, typed);
    expect(body.migrations.old).toEqual({
      action: "normalize",
      normalizedTo: typed,
    });
  });

  it.each<MetadataFieldType>(["date", "text"])(
    "treats a %s replacement of only spaces as empty",
    async (newType) => {
      const body = await applyReplacement(newType, "   ");
      expect(body.migrations.old.normalizedTo).toBe("");
    },
  );

  it("trims a select replacement so that it matches its option", async () => {
    const body = await applyReplacement("select", " Fantasy ");
    expect(body.newOptions).toEqual(["Fantasy"]);
    expect(body.migrations.old.normalizedTo).toBe("Fantasy");
  });

  it("trims a number replacement", async () => {
    const body = await applyReplacement("number", " 12 ");
    expect(body.migrations.old.normalizedTo).toBe("12");
  });
});
