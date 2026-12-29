import React from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import { Provider } from "react-redux";
import MetadataSidebar from "../components/Sidebar/MetadataSidebar";
import AddFieldForm from "../components/Sidebar/AddFieldForm";
import {
  createTextResource,
  createImageResource,
  createAudioResource,
} from "../src/lib/models/resource";
import { makeStore } from "../src/store/store";
import {
  setResources,
  setSelectedResourceId,
  updateResource,
} from "../src/store/resourcesSlice";
import {
  renameMetadataFieldKey,
  setProject,
  setSelectedProjectId,
} from "../src/store/projectsSlice";
import { DEFAULT_METADATA_SCHEMA } from "../src/lib/models/default-metadata-schema";
import type {
  AnyResource,
  MetadataSchema,
  MetadataValue,
  ProjectFeatureFlags,
} from "../src/lib/models/types";
import { flushPendingEffects } from "./helpers/flushEffects";

/**
 * `render(...)`, then `flushPendingEffects()` — the pair nearly every test
 * in this file needs, since `MetadataSidebar` always mounts `TagsSection`/
 * `ProseDiagnosticsSection`'s own fetch-then-setState effects regardless of
 * what a given test asserts on. One shared helper instead of pasting the
 * flush as its own statement after every one of this file's ~35 standalone
 * `render()` calls.
 */
async function renderAndFlush(
  ui: React.ReactElement,
): Promise<ReturnType<typeof render>> {
  const result = render(ui);
  await flushPendingEffects();
  return result;
}

function setupMultiRefSidebar({
  fieldKey = "refs-field",
  fieldLabel = "Refs",
  refFolder,
  maxSelections,
  userMetadata = {},
  extraResources = [] as ReturnType<typeof createTextResource>[],
}: {
  fieldKey?: string;
  fieldLabel?: string;
  refFolder?: string;
  maxSelections?: number;
  userMetadata?: Record<string, MetadataValue>;
  extraResources?: ReturnType<typeof createTextResource>[];
} = {}) {
  const customSchema: MetadataSchema = {
    groups: [
      {
        id: "custom-group",
        label: "Custom Group",
        fields: [
          {
            key: fieldKey,
            label: fieldLabel,
            type: "multi-resource-ref",
            ...(refFolder !== undefined ? { refFolder } : {}),
            ...(maxSelections !== undefined ? { maxSelections } : {}),
          },
        ],
      },
    ],
  };
  const res = createTextResource({
    name: "Scene",
    plainText: "",
    userMetadata,
  });
  const testStore = makeStore();
  const projectId = "test-project-id";
  testStore.dispatch(
    setProject({
      id: projectId,
      rootPath: "/test",
      metadataSchema: customSchema,
    }),
  );
  testStore.dispatch(setSelectedProjectId(projectId));
  testStore.dispatch(setResources([res, ...extraResources]));
  testStore.dispatch(setSelectedResourceId(res.id));
  return { testStore, res, projectId };
}

describe("MetadataSidebar", () => {
  async function renderDates(
    userMetadata: Record<string, MetadataValue>,
    metadataSchema?: MetadataSchema,
  ) {
    const res = createTextResource({
      name: "Scene",
      plainText: "",
      userMetadata,
    });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({
        id: "p",
        rootPath: "/test",
        features: { timeline: true },
        metadataSchema,
      }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    // Stores what is committed, as the shell does.
    const onChangeField = vi.fn((key: string, value: MetadataValue) => {
      testStore.dispatch(
        updateResource({
          id: res.id,
          userMetadata: { ...userMetadata, [key]: value },
        }),
      );
    });
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar onChangeField={onChangeField} />
      </Provider>,
    );
    return { res, onChangeField };
  }

  const dateBox = (name: string): HTMLInputElement =>
    screen.getByRole("textbox", { name }) as HTMLInputElement;

  const VAGUE_END = "No end is worked out from a date vaguer than a day.";
  const WORKED_OUT = /^Worked out from the Duration:/;

  it("commits a typed Event Date on Enter, with the item id, and never per keystroke", async () => {
    const { res, onChangeField } = await renderDates({
      storyDate: "2024-06-01",
      storyDuration: 90,
    });
    const box = dateBox("Event Date");
    expect(box.value).toBe("1 June 2024");

    fireEvent.change(box, { target: { value: "15 July 2024" } });
    expect(onChangeField).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onChangeField).toHaveBeenCalledWith(
      "storyDate",
      "2024-07-15",
      res.id,
    );

    fireEvent.change(screen.getByLabelText("story-duration-quantity"), {
      target: { value: "120" },
    });
    expect(onChangeField).toHaveBeenCalledWith("storyDuration", 120);
  });

  it("shows the worked-out end under an empty Event End Date box", async () => {
    await renderDates({ storyDate: "2024-06-01T09:00", storyDuration: 120 });
    const box = dateBox("Event End Date");
    expect(box.value).toBe("");
    expect(box).toHaveAccessibleDescription(
      /Worked out from the Duration: 1 June 2024, 11:00\./,
    );
  });

  it.each([
    ["with a Duration", { storyDate: "March 1847", storyDuration: 60 }],
    ["without a Duration", { storyDate: "March 1847" }],
  ])(
    "says no end is worked out from a vague start, %s",
    async (_name, userMetadata) => {
      await renderDates(userMetadata);
      expect(dateBox("Event End Date")).toHaveAccessibleDescription(
        new RegExp(VAGUE_END),
      );
    },
  );

  it("shows neither line for kept start text", async () => {
    await renderDates({ storyDate: "one spring", storyDuration: 60 });
    expect(screen.queryByText(VAGUE_END)).not.toBeInTheDocument();
    expect(screen.queryByText(WORKED_OUT)).not.toBeInTheDocument();
  });

  it("stores a typed end, and returns to the worked-out one once emptied", async () => {
    const { res, onChangeField } = await renderDates({
      storyDate: "2024-06-01",
      storyDuration: 1440,
    });
    const box = dateBox("Event End Date");

    fireEvent.change(box, { target: { value: "5 June 2024" } });
    fireEvent.blur(box);
    expect(onChangeField).toHaveBeenLastCalledWith(
      "storyEndDate",
      "2024-06-05",
      res.id,
    );
    expect(box.value).toBe("5 June 2024");
    expect(screen.queryByText(WORKED_OUT)).not.toBeInTheDocument();

    fireEvent.change(box, { target: { value: "" } });
    fireEvent.blur(box);
    expect(onChangeField).toHaveBeenLastCalledWith("storyEndDate", "", res.id);
    expect(box.value).toBe("");
    expect(screen.getByText(WORKED_OUT)).toHaveTextContent("2 June 2024");
  });

  it("renders kept and non-string date values without failing", async () => {
    await renderDates({
      storyDate: "the 1800s",
      storyEndDate: 1850,
      storyDuration: 60,
    });
    expect(dateBox("Event Date").value).toBe("the 1800s");
    expect(dateBox("Event Date")).toHaveAccessibleDescription(
      /^Not understood\./,
    );
    expect(dateBox("Event End Date").value).toBe("1850");
    expect(screen.queryByText(WORKED_OUT)).not.toBeInTheDocument();
  });

  it("labels each box with the field's current label, custom fields included", async () => {
    const { res, onChangeField } = await renderDates(
      { born: 12 },
      {
        groups: [
          {
            id: "g",
            label: "Life",
            fields: [
              { key: "storyDate", label: "When it happened", type: "date" },
              { key: "born", label: "Born", type: "date" },
            ],
          },
        ],
      },
    );
    expect(dateBox("When it happened").value).toBe("");
    const born = dateBox("Born");
    expect(born.value).toBe("12");

    fireEvent.change(born, { target: { value: "c 1850" } });
    fireEvent.blur(born);
    expect(onChangeField).toHaveBeenCalledWith("born", "c. 1850", res.id);
  });

  it("renders synopsis input with initial value from userMetadata", async () => {
    const res = createTextResource({
      name: "Scene",
      plainText: "",
      userMetadata: { synopsis: "A duel at dawn." },
    });

    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", features: { synopsis: true } }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    const synopsis = screen.getByLabelText("synopsis") as HTMLTextAreaElement;
    expect(synopsis).toBeInTheDocument();
    expect(synopsis.value).toBe("A duel at dawn.");
  });

  it("calls onChangeField with key 'synopsis' when synopsis changes", async () => {
    const res = createTextResource({
      name: "Scene",
      plainText: "",
      userMetadata: { synopsis: "" },
    });
    const onChangeField = vi.fn();

    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", features: { synopsis: true } }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar onChangeField={onChangeField} />
      </Provider>,
    );

    const synopsis = screen.getByLabelText("synopsis") as HTMLTextAreaElement;
    fireEvent.change(synopsis, { target: { value: "A new synopsis." } });
    expect(onChangeField).toHaveBeenCalledWith("synopsis", "A new synopsis.");
  });

  it("renders schema group sections as collapsible headings", async () => {
    const res = createTextResource({ name: "Scene", plainText: "" });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({
        id: "p",
        rootPath: "/test",
        features: { timeline: true, synopsis: true, notes: true, pov: true },
      }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.getByRole("button", { name: /document/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /timeline/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /tags/i })).toBeInTheDocument();
  });

  it("collapses the Document section and hides synopsis and notes", async () => {
    const res = createTextResource({
      name: "Scene",
      plainText: "",
      userMetadata: { synopsis: "A duel at dawn." },
    });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({
        id: "p",
        rootPath: "/test",
        features: { synopsis: true, notes: true },
      }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(screen.getByLabelText("synopsis")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /document/i }));
    expect(screen.queryByLabelText("synopsis")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("notes")).not.toBeInTheDocument();
  });

  it("expands the Document section again when its header is clicked twice", async () => {
    const res = createTextResource({ name: "Scene", plainText: "" });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", features: { notes: true } }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    const docBtn = screen.getByRole("button", { name: /document/i });
    fireEvent.click(docBtn);
    expect(screen.queryByLabelText("notes")).not.toBeInTheDocument();
    fireEvent.click(docBtn);
    expect(screen.getByLabelText("notes")).toBeInTheDocument();
  });

  it("collapses the Timeline section and hides all three inputs", async () => {
    const res = createTextResource({
      name: "Scene",
      plainText: "",
      userMetadata: { storyDate: "2024-06-01", storyDuration: 90 },
    });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", features: { timeline: true } }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(screen.getByLabelText("Event Date")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /timeline/i }));
    expect(screen.queryByLabelText("Event Date")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("story-duration-quantity"),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Event End Date")).not.toBeInTheDocument();
  });

  it("calls onChangeField for notes and status", async () => {
    const res = createTextResource({
      name: "Notes",
      plainText: "",
      userMetadata: { notes: "", status: "draft" },
    });
    const onChangeField = vi.fn();

    const testStore = makeStore();
    const projectId = "test-project-id";
    testStore.dispatch(
      setProject({
        id: projectId,
        rootPath: "/test",
        statuses: ["draft", "review", "published"],
        features: { notes: true },
      }),
    );
    testStore.dispatch(setSelectedProjectId(projectId));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar onChangeField={onChangeField} />
      </Provider>,
    );

    const notes = screen.getByLabelText("notes") as HTMLTextAreaElement;
    expect(notes).toBeInTheDocument();

    const status = screen.getByLabelText("status") as HTMLSelectElement;
    expect(status).toBeInTheDocument();

    fireEvent.change(notes, { target: { value: "Updated notes" } });
    expect(onChangeField).toHaveBeenCalledWith("notes", "Updated notes");

    fireEvent.change(status, { target: { value: "review" } });
    expect(onChangeField).toHaveBeenCalledWith("status", "review");
  });

  describe("Status control (project statuses only, FR-4)", () => {
    async function renderStatus(
      statuses: string[] | undefined,
      userMetadata: Record<string, MetadataValue>,
    ) {
      const res = createTextResource({
        name: "Doc",
        plainText: "",
        userMetadata,
      });
      const onChangeField = vi.fn();
      const testStore = makeStore();
      testStore.dispatch(
        setProject({
          id: "p-eff",
          rootPath: "/test",
          ...(statuses ? { statuses } : {}),
        }),
      );
      testStore.dispatch(setSelectedProjectId("p-eff"));
      testStore.dispatch(setResources([res]));
      testStore.dispatch(setSelectedResourceId(res.id));
      await renderAndFlush(
        <Provider store={testStore}>
          <MetadataSidebar onChangeField={onChangeField} />
        </Provider>,
      );
      const status = screen.getByLabelText("status") as HTMLSelectElement;
      return { status, onChangeField };
    }

    const optionTexts = (el: HTMLSelectElement): string[] =>
      Array.from(el.options).map((o) => o.value);

    it("offers no statuses, not Draft/In review/Published, when none are configured", async () => {
      const { status } = await renderStatus(undefined, {});
      expect(optionTexts(status)).toEqual([""]);
    });

    it("offers only No status and shows the hint for an empty configured list", async () => {
      const { status } = await renderStatus([], {});
      expect(optionTexts(status)).toEqual([""]);
      const hint = screen.getByText(
        "No statuses yet. Add them in Project Settings, Metadata tab.",
      );
      expect(status.getAttribute("aria-describedby")).toBe(hint.id);
    });

    it("offers No status then the configured list unchanged", async () => {
      const { status } = await renderStatus(["Outline", "Final"], {});
      expect(optionTexts(status)).toEqual(["", "Outline", "Final"]);
    });

    it("shows No status, not the first listed status, and writes nothing on mount when no status is stored", async () => {
      const { status, onChangeField } = await renderStatus(
        ["Outline", "Final"],
        {},
      );
      expect(status.selectedOptions[0]?.textContent).toBe("No status");
      expect(status.value).toBe("");
      expect(onChangeField).not.toHaveBeenCalled();
    });

    it("marks a stored status not in the list and sends an empty string for No status", async () => {
      const { status, onChangeField } = await renderStatus(["Outline"], {
        status: "Published",
      });
      expect(status.value).toBe("Published");
      expect(status.selectedOptions[0]?.textContent).toBe(
        "Published (not in the current list)",
      );
      fireEvent.change(status, { target: { value: "" } });
      expect(onChangeField).toHaveBeenCalledWith("status", "");
    });

    it("stores a selected status as before", async () => {
      const { status, onChangeField } = await renderStatus(
        ["Outline", "Published"],
        {},
      );
      fireEvent.change(status, { target: { value: "Published" } });
      expect(onChangeField).toHaveBeenCalledWith("status", "Published");
    });
  });

  it("renders a custom text field when present in schema", async () => {
    const customSchema: MetadataSchema = {
      groups: [
        {
          id: "custom-group",
          label: "Custom Group",
          fields: [{ key: "my-field", label: "My Custom Field", type: "text" }],
        },
      ],
    };
    const res = createTextResource({ name: "Scene", plainText: "" });
    const testStore = makeStore();
    const projectId = "test-project-id";
    testStore.dispatch(
      setProject({
        id: projectId,
        rootPath: "/test",
        metadataSchema: customSchema,
      }),
    );
    testStore.dispatch(setSelectedProjectId(projectId));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.getByRole("button", { name: /custom group/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("my-field")).toBeInTheDocument();
    expect(screen.getByLabelText("my-field").className).toContain(
      "text-gw-label",
    );
  });

  it("calls onChangeField with custom field key for a custom text field", async () => {
    const customSchema: MetadataSchema = {
      groups: [
        {
          id: "custom-group",
          label: "Custom Group",
          fields: [{ key: "my-field", label: "My Custom Field", type: "text" }],
        },
      ],
    };
    const res = createTextResource({
      name: "Scene",
      plainText: "",
      userMetadata: { "my-field": "" },
    });
    const onChangeField = vi.fn();

    const testStore = makeStore();
    const projectId = "test-project-id";
    testStore.dispatch(
      setProject({
        id: projectId,
        rootPath: "/test",
        metadataSchema: customSchema,
      }),
    );
    testStore.dispatch(setSelectedProjectId(projectId));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar onChangeField={onChangeField} />
      </Provider>,
    );

    const input = screen.getByLabelText("my-field");
    fireEvent.change(input, { target: { value: "custom value" } });
    expect(onChangeField).toHaveBeenCalledWith("my-field", "custom value");
  });

  it("does not render a folder-scoped group when resource folderId does not match", async () => {
    const customSchema: MetadataSchema = {
      groups: [
        {
          id: "folder-group",
          label: "Folder Group",
          folderId: "folder-abc",
          fields: [
            { key: "folder-field", label: "Folder Field", type: "text" },
          ],
        },
      ],
    };
    const res = createTextResource({ name: "Scene", plainText: "" });
    // Resource has no folderId (root-level), so group should be skipped
    const testStore = makeStore();
    const projectId = "test-project-id";
    testStore.dispatch(
      setProject({
        id: projectId,
        rootPath: "/test",
        metadataSchema: customSchema,
      }),
    );
    testStore.dispatch(setSelectedProjectId(projectId));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.queryByRole("button", { name: /folder group/i }),
    ).not.toBeInTheDocument();
  });

  it("renders a folder-scoped group when resource folderId matches", async () => {
    const customSchema: MetadataSchema = {
      groups: [
        {
          id: "folder-group",
          label: "Folder Group",
          folderId: "folder-abc",
          fields: [
            { key: "folder-field", label: "Folder Field", type: "text" },
          ],
        },
      ],
    };
    const res = createTextResource({ name: "Scene", plainText: "" });
    const resWithFolder = { ...res, folderId: "folder-abc" };

    const testStore = makeStore();
    const projectId = "test-project-id";
    testStore.dispatch(
      setProject({
        id: projectId,
        rootPath: "/test",
        metadataSchema: customSchema,
      }),
    );
    testStore.dispatch(setSelectedProjectId(projectId));
    testStore.dispatch(setResources([resWithFolder as any]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.getByRole("button", { name: /folder group/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("folder-field")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Add field footer button (Task 11)
// ---------------------------------------------------------------------------

describe("MetadataSidebar — Add field footer button (Task 11)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function setupWithProject(schema?: MetadataSchema) {
    const testStore = makeStore();
    const projectId = "proj-add-field";
    testStore.dispatch(
      setProject({
        id: projectId,
        rootPath: "/projects/proj-add-field",
        metadataSchema: schema ?? DEFAULT_METADATA_SCHEMA,
      }),
    );
    testStore.dispatch(setSelectedProjectId(projectId));
    const res = createTextResource({ name: "Scene", plainText: "" });
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    return { testStore, projectId, res };
  }

  it("renders the 'Add field' button when a text resource is selected", async () => {
    const { testStore } = setupWithProject();
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(
      screen.getByRole("button", { name: "Add field" }),
    ).toBeInTheDocument();
  });

  it("dispatches addMetadataField with first group id and a generated key on click", async () => {
    const { testStore, projectId } = setupWithProject();

    const returnedSchema: MetadataSchema = {
      groups: [
        {
          id: DEFAULT_METADATA_SCHEMA.groups[0].id,
          label: DEFAULT_METADATA_SCHEMA.groups[0].label,
          fields: [
            ...DEFAULT_METADATA_SCHEMA.groups[0].fields,
            { key: "field-12345", label: "New Field", type: "text" },
          ],
        },
        DEFAULT_METADATA_SCHEMA.groups[1],
      ],
    };

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        try {
          const body = JSON.parse((init as RequestInit).body as string);
          if (body.action === "add-field") {
            return new Response(JSON.stringify({ schema: returnedSchema }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }
        } catch {
          // not a JSON body — fall through
        }
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });

    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    // Click opens the AddFieldForm inline mini-form (Task 20)
    fireEvent.click(screen.getByRole("button", { name: "Add field" }));

    // Fill in a name and submit the form
    const nameInput = screen.getByLabelText("field-name");
    fireEvent.change(nameInput, { target: { value: "new field" } });
    fireEvent.submit(nameInput.closest("form")!);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/project/metadata-schema",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining('"action":"add-field"'),
        }),
      );
    });

    const addFieldCall = fetchSpy.mock.calls.find(([, init]) => {
      try {
        const b = JSON.parse((init as RequestInit).body as string);
        return b.action === "add-field";
      } catch {
        return false;
      }
    });
    expect(addFieldCall).toBeDefined();
    const body = JSON.parse((addFieldCall![1] as RequestInit).body as string);
    expect(body.action).toBe("add-field");
    expect(body.projectId).toBe("proj-add-field");
    expect(body.groupId).toBe(DEFAULT_METADATA_SCHEMA.groups[0].id);
    expect(body.field.type).toBe("text");
    expect(body.field.label).toBe("New Field");
    expect(body.field.key).toBe("new-field");
    expect(body.field.locked).toBeUndefined();

    // After API resolves the new field should appear in the sidebar
    await waitFor(() => {
      expect(screen.getByLabelText("field-12345")).toBeInTheDocument();
    });

    void projectId;
  });

  it("is disabled when no project is selected", async () => {
    const testStore = makeStore();
    const res = createTextResource({ name: "Scene", plainText: "" });
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    const btn = screen.getByRole("button", {
      name: "Add field",
    }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// multi-resource-ref field wiring (Task 7)
// ---------------------------------------------------------------------------

describe("MetadataSidebar — a date being typed across a field key rename (D-63)", () => {
  it("commits it to the field's new key, not the old one", async () => {
    const schema = (key: string): MetadataSchema => ({
      groups: [
        {
          id: "g",
          label: "G",
          fields: [{ key, label: "Founded", type: "date" }],
        },
      ],
    });
    const res = createTextResource({ name: "Scene", plainText: "" });
    const store = makeStore();
    store.dispatch(
      setProject({
        id: "p",
        rootPath: "/test",
        metadataSchema: schema("founded"),
      } as Parameters<typeof setProject>[0]),
    );
    store.dispatch(setSelectedProjectId("p"));
    store.dispatch(setResources([res as AnyResource]));
    store.dispatch(setSelectedResourceId(res.id));
    const onChangeField = vi.fn();
    await renderAndFlush(
      <Provider store={store}>
        <MetadataSidebar onChangeField={onChangeField} />
      </Provider>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Founded" }), {
      target: { value: "4 March 1847" },
    });

    act(() => {
      store.dispatch(
        renameMetadataFieldKey.fulfilled(
          {
            projectId: "p",
            schema: schema("begun"),
            referencesFollowed: true,
            isOldKeyKept: false,
            referencesNotUpdated: [],
          },
          "request",
          {
            projectId: "p",
            groupId: "g",
            fieldKey: "founded",
            newKey: "begun",
          },
        ),
      );
    });

    expect(onChangeField.mock.calls).toEqual([["begun", "1847-03-04", res.id]]);
  });
});

describe("MetadataSidebar — multi-resource-ref field", () => {
  it("renders MultiResourceRefInput for a multi-resource-ref field", async () => {
    const { testStore } = setupMultiRefSidebar();
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(
      screen.getByLabelText("multi-resource-ref-input"),
    ).toBeInTheDocument();
  });

  it("loads an existing ResourceRef[] sidecar value as chips", async () => {
    const optionRes = createTextResource({ name: "Alice", plainText: "" });
    const { testStore } = setupMultiRefSidebar({
      userMetadata: { "refs-field": [{ id: optionRes.id, name: "Alice" }] },
      extraResources: [optionRes],
    });
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByRole("button", { name: "Alice" })).toBeInTheDocument();
  });

  it("calls onChangeField with ResourceRef[] when a ref is added via Enter", async () => {
    const optionRes = createTextResource({ name: "Alice", plainText: "" });
    const onChangeField = vi.fn();
    const { testStore } = setupMultiRefSidebar({ extraResources: [optionRes] });
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar onChangeField={onChangeField} />
      </Provider>,
    );

    const input = screen.getByLabelText("multi-resource-ref-input");
    fireEvent.change(input, { target: { value: "Alice" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChangeField).toHaveBeenCalledWith("refs-field", [
      { id: optionRes.id, name: "Alice" },
    ]);
  });

  it("renders without crashing when sidecar contains a ResourceRef missing the name field", async () => {
    // Malformed sidecar data: a ref object with no `name` property.
    // Previously this was silently tolerated by ResourceRefInput (via string join),
    // but MultiResourceRefInput calls r.name.toLowerCase() which would crash.
    // createTextResource validates via Zod, so we inject bad data via updateResource
    // after store setup to bypass schema validation — simulating a corrupt sidecar.
    const { testStore, res } = setupMultiRefSidebar();
    testStore.dispatch(
      updateResource({
        id: res.id,
        userMetadata: {
          "refs-field": [{ id: "uuid-bad" }] as unknown as MetadataValue,
        },
      }),
    );
    expect(() =>
      render(
        <Provider store={testStore}>
          <MetadataSidebar />
        </Provider>,
      ),
    ).not.toThrow();
    await flushPendingEffects();
    // Malformed ref is filtered out — input is present but no chip buttons
    expect(
      screen.getByLabelText("multi-resource-ref-input"),
    ).toBeInTheDocument();
    // Chips render as buttons with visible label text; none should be present
    expect(screen.queryByRole("button", { name: /uuid-bad/i })).toBeNull();
  });
});

describe("MetadataSidebar — media resource display", () => {
  it("shows image dimensions for an image resource with width and height", async () => {
    const res = createImageResource({
      name: "Cover Photo",
      width: 1920,
      height: 1080,
    });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByText(/1920/)).toBeInTheDocument();
    expect(screen.getByText(/1080/)).toBeInTheDocument();
  });

  it("shows EXIF fields when an image resource has exif data", async () => {
    const res = createImageResource({
      name: "Sunset",
      width: 800,
      height: 600,
      exif: { Make: "Canon", Model: "EOS R5" },
    });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByText("Canon")).toBeInTheDocument();
    expect(screen.getByText("EOS R5")).toBeInTheDocument();
  });

  it("shows duration and format for an audio resource", async () => {
    const res = createAudioResource({
      name: "Intro Music",
      durationSeconds: 83,
      format: "mp3",
    });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByText("MP3")).toBeInTheDocument();
    expect(screen.getByText("1m 23s")).toBeInTheDocument();
  });

  it("shows only format when audio has no duration", async () => {
    const res = createAudioResource({ name: "Track", format: "wav" });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByText("WAV")).toBeInTheDocument();
  });

  it("shows the editable schema metadata editor for image resources", async () => {
    const res = createImageResource({ name: "Banner", width: 100, height: 50 });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", features: { synopsis: true } }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    // Editable schema fields + add-field affordance are available, like text
    expect(screen.getByLabelText("synopsis")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add field" }),
    ).toBeInTheDocument();
    // The read-only image section still renders alongside the editor
    expect(screen.getByText(/100/)).toBeInTheDocument();
  });

  it("invokes onChangeField when editing a custom field on an image resource", async () => {
    const res = createImageResource({ name: "Banner" });
    const onChangeField = vi.fn();
    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", features: { synopsis: true } }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar onChangeField={onChangeField} />
      </Provider>,
    );
    const synopsis = screen.getByLabelText("synopsis") as HTMLTextAreaElement;
    fireEvent.change(synopsis, { target: { value: "A striking banner." } });
    expect(onChangeField).toHaveBeenCalledWith(
      "synopsis",
      "A striking banner.",
    );
  });

  it("shows the editable schema metadata editor for audio resources", async () => {
    const res = createAudioResource({ name: "Theme", format: "mp3" });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", features: { synopsis: true } }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByLabelText("synopsis")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add field" }),
    ).toBeInTheDocument();
    expect(screen.getByText("MP3")).toBeInTheDocument();
  });

  it("formats hours correctly for long audio tracks", async () => {
    const res = createAudioResource({
      name: "Audiobook",
      durationSeconds: 3723,
      format: "m4a",
    });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByText("1h 2m 3s")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Feature gating (Task 7)
// ---------------------------------------------------------------------------

describe("MetadataSidebar — feature gating (Task 7)", () => {
  async function renderSidebar(options: {
    features?: ProjectFeatureFlags;
    userMetadata?: Record<string, MetadataValue>;
  }) {
    const testStore = makeStore();
    const projectId = "gating-project";
    testStore.dispatch(
      setProject({
        id: projectId,
        rootPath: "/test",
        ...(options.features ? { features: options.features } : {}),
      }),
    );
    testStore.dispatch(setSelectedProjectId(projectId));
    const res = createTextResource({
      name: "Scene",
      plainText: "",
      userMetadata: options.userMetadata ?? {},
    });
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    const utils = render(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    await flushPendingEffects();
    return { testStore, res, projectId, ...utils };
  }

  it("hides synopsis, notes, and pov controls when their features are disabled", async () => {
    await renderSidebar({
      features: {},
      userMetadata: { synopsis: "kept", notes: "kept", pov: "kept" },
    });
    expect(screen.queryByLabelText("synopsis")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("notes")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("pov-input")).not.toBeInTheDocument();
    // status is not feature-gated and remains in the Document group.
    expect(screen.getByLabelText("status")).toBeInTheDocument();
  });

  it("renders synopsis, notes, and pov controls when their features are enabled", async () => {
    await renderSidebar({
      features: { synopsis: true, notes: true, pov: true },
      userMetadata: { synopsis: "A duel at dawn." },
    });
    expect(screen.getByLabelText("synopsis")).toBeInTheDocument();
    expect(screen.getByLabelText("notes")).toBeInTheDocument();
    expect(screen.getByLabelText("pov-input")).toBeInTheDocument();
  });

  it("hides the entire Timeline group when timeline is disabled", async () => {
    await renderSidebar({
      features: {},
      userMetadata: { storyDate: "2024-06-01", storyDuration: 90 },
    });
    expect(screen.queryByLabelText("Event Date")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("story-duration-quantity"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /timeline/i }),
    ).not.toBeInTheDocument();
  });

  it("renders the Timeline group when timeline is enabled", async () => {
    await renderSidebar({
      features: { timeline: true },
      userMetadata: { storyDate: "2024-06-01", storyDuration: 90 },
    });
    expect(
      screen.getByRole("button", { name: /timeline/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Event Date")).toBeInTheDocument();
  });

  it("gates each feature independently", async () => {
    await renderSidebar({
      features: { synopsis: true, notes: false },
      userMetadata: { synopsis: "shown", notes: "hidden" },
    });
    expect(screen.getByLabelText("synopsis")).toBeInTheDocument();
    expect(screen.queryByLabelText("notes")).not.toBeInTheDocument();
  });

  it("preserves a stored value across a disable -> enable cycle", async () => {
    const { testStore, projectId } = await renderSidebar({
      features: {},
      userMetadata: { synopsis: "Stored synopsis." },
    });
    // Disabled: control absent, but the value lives untouched in the sidecar.
    expect(screen.queryByLabelText("synopsis")).not.toBeInTheDocument();

    // Re-enable the feature without mutating the resource.
    act(() => {
      testStore.dispatch(
        setProject({
          id: projectId,
          rootPath: "/test",
          features: { synopsis: true },
        }),
      );
    });

    const synopsis = screen.getByLabelText("synopsis") as HTMLTextAreaElement;
    expect(synopsis).toBeInTheDocument();
    expect(synopsis.value).toBe("Stored synopsis.");
  });

  it("hides the Entity, Entities Mentioned, and Entity Mentions sections by default", async () => {
    await renderSidebar({ features: {} });
    expect(
      screen.queryByRole("button", { name: /^entity$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /entities mentioned/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /entity mentions/i }),
    ).not.toBeInTheDocument();
  });

  it("renders the Entity, Entities Mentioned, and Entity Mentions sections when the entities feature is enabled", async () => {
    await renderSidebar({ features: { entities: true } });
    expect(
      screen.getByRole("button", { name: /^entity$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /entities mentioned/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /entity mentions/i }),
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Word count goal section (Feature 61, Task 5)
// ---------------------------------------------------------------------------

describe("MetadataSidebar — Word count goal section (Task 5)", () => {
  it("renders the Word count goal section for a text resource", async () => {
    const res = createTextResource({ name: "Chapter One", plainText: "" });
    const testStore = makeStore();
    testStore.dispatch(setProject({ id: "p", rootPath: "/test" }));
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.getByRole("button", { name: /word count goal/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("word-count-goal-input")).toBeInTheDocument();
  });

  it("does not render the Word count goal section for an image resource", async () => {
    const res = createImageResource({ name: "Cover" });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.queryByRole("button", { name: /word count goal/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("word-count-goal-input"),
    ).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Prose diagnostics section (Feature 62, Task 6)
// ---------------------------------------------------------------------------

vi.mock("../src/lib/api/prose-diagnostics", () => ({
  getProseDiagnosticsOrThrow: vi
    .fn()
    .mockResolvedValue({
      dialogueRatio: 0,
      averageSentenceLength: 0,
      topRepeatedWords: [],
    }),
}));

describe("MetadataSidebar — Prose diagnostics section (Task 6)", () => {
  it("renders the Prose diagnostics section for a text resource", async () => {
    const res = createTextResource({ name: "Chapter One", plainText: "" });
    const testStore = makeStore();
    testStore.dispatch(setProject({ id: "p", rootPath: "/test" }));
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.getByRole("button", { name: /prose diagnostics/i }),
    ).toBeInTheDocument();
  });

  it("does not render the Prose diagnostics section for an image resource", async () => {
    const res = createImageResource({ name: "Cover" });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.queryByRole("button", { name: /prose diagnostics/i }),
    ).not.toBeInTheDocument();
  });

  it("does not render the Prose diagnostics section for an audio resource", async () => {
    const res = createAudioResource({ name: "Interview" });
    const testStore = makeStore();
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.queryByRole("button", { name: /prose diagnostics/i }),
    ).not.toBeInTheDocument();
  });

  it("does not render the Prose diagnostics section when nothing is selected (folder / empty selection)", async () => {
    const testStore = makeStore();
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );

    expect(
      screen.queryByRole("button", { name: /prose diagnostics/i }),
    ).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Subtype section (Feature 72, Task 11)
// ---------------------------------------------------------------------------

describe("MetadataSidebar — Subtype section (Task 11)", () => {
  function mountWith(res: AnyResource) {
    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", subtypes: ["Scene"] }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    return renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
  }

  it("renders the subtype control for text, image and audio resources", async () => {
    const makers: Array<() => AnyResource> = [
      () => createTextResource({ name: "T", plainText: "" }),
      () => createImageResource({ name: "I" }),
      () => createAudioResource({ name: "A" }),
    ];
    for (const make of makers) {
      const { unmount } = await mountWith(make());
      expect(
        screen.getByRole("combobox", { name: "Subtype" }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("places the section after Prose diagnostics and before the schema groups", async () => {
    await mountWith(createTextResource({ name: "T", plainText: "" }));
    const buttons: string[] = screen
      .getAllByRole("button")
      .map((b: HTMLElement): string => b.textContent ?? "");
    const prose = buttons.findIndex((t: string) =>
      /prose diagnostics/i.test(t),
    );
    const subtype = buttons.findIndex((t: string) =>
      /^subtype$/i.test(t.trim()),
    );
    const documentGroup = buttons.findIndex((t: string) => /document/i.test(t));
    expect(prose).toBeGreaterThanOrEqual(0);
    expect(subtype).toBeGreaterThan(prose);
    expect(documentGroup).toBeGreaterThan(subtype);
  });
});

// ---------------------------------------------------------------------------
// Sidebar field filtering by subtype (Feature 72, Task 12; FR-19..FR-23)
// ---------------------------------------------------------------------------

describe("MetadataSidebar — subtype field filtering (Task 12)", () => {
  const SCENE_FIELD = {
    key: "scene-field",
    label: "Scene Field",
    type: "text" as const,
    appliesTo: ["Scene"],
  };

  function schemaWith(
    groupOverrides: Record<string, unknown> = {},
    fields: MetadataSchema["groups"][number]["fields"] = [SCENE_FIELD],
  ): MetadataSchema {
    return {
      groups: [
        {
          id: "g",
          label: "Scoped Group",
          fields,
          ...groupOverrides,
        } as MetadataSchema["groups"][number],
      ],
    };
  }

  function okResponse(): Response {
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  function mountScoped(
    schema: MetadataSchema,
    resourceOverrides: Record<string, unknown> = {},
    projectOverrides: Record<string, unknown> = {},
  ) {
    const base = createTextResource({
      name: "R",
      plainText: "",
      userMetadata: { "scene-field": "kept value" },
    });
    const res = { ...base, ...resourceOverrides } as AnyResource;
    const testStore = makeStore();
    testStore.dispatch(
      setProject({
        id: "p",
        rootPath: "/test",
        metadataSchema: schema,
        subtypes: ["Scene", "Chapter"],
        ...projectOverrides,
      }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    return {
      testStore,
      res,
      ui: (
        <Provider store={testStore}>
          <MetadataSidebar />
        </Provider>
      ),
    };
  }

  function storedResource(
    store: ReturnType<typeof makeStore>,
    id: string,
  ): AnyResource {
    return store
      .getState()
      .resources.resources.find((r: AnyResource) => r.id === id) as AnyResource;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["Scene", "scene", " Scene "])(
    "renders a Scene-restricted field for subtype %j",
    async (subtype) => {
      const { ui } = mountScoped(schemaWith(), { resourceSubtype: subtype });
      await renderAndFlush(ui);
      expect(screen.getByLabelText("scene-field")).toBeInTheDocument();
    },
  );

  it("hides a Scene-restricted field for another subtype and for none", async () => {
    const other = mountScoped(schemaWith(), { resourceSubtype: "Chapter" });
    const first = await renderAndFlush(other.ui);
    expect(screen.queryByLabelText("scene-field")).not.toBeInTheDocument();
    first.unmount();

    const none = mountScoped(schemaWith());
    await renderAndFlush(none.ui);
    expect(screen.queryByLabelText("scene-field")).not.toBeInTheDocument();
  });

  it("renders unrestricted fields for every subtype and for none", async () => {
    const schema = schemaWith({}, [
      { key: "free", label: "Free", type: "text" },
      { key: "empty", label: "Empty", type: "text", appliesTo: [] },
    ]);
    for (const subtype of ["Chapter", undefined]) {
      const { ui } = mountScoped(
        schema,
        subtype ? { resourceSubtype: subtype } : {},
      );
      const { unmount } = await renderAndFlush(ui);
      expect(screen.getByLabelText("free")).toBeInTheDocument();
      expect(screen.getByLabelText("empty")).toBeInTheDocument();
      unmount();
    }
  });

  it("omits a group, title included, when all its fields are out of scope", async () => {
    const { ui } = mountScoped(schemaWith(), { resourceSubtype: "Chapter" });
    await renderAndFlush(ui);
    expect(
      screen.queryByRole("button", { name: /scoped group/i }),
    ).not.toBeInTheDocument();
  });

  it("keeps a group visible when only some of its fields are out of scope", async () => {
    const schema = schemaWith({}, [
      SCENE_FIELD,
      { key: "free", label: "Free", type: "text" },
    ]);
    const { ui } = mountScoped(schema, { resourceSubtype: "Chapter" });
    await renderAndFlush(ui);
    expect(
      screen.getByRole("button", { name: /scoped group/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("free")).toBeInTheDocument();
    expect(screen.queryByLabelText("scene-field")).not.toBeInTheDocument();
  });

  describe("all three checks must pass (FR-19)", () => {
    const fields = [
      { key: "synopsis", label: "Synopsis", type: "text" as const },
      { ...SCENE_FIELD },
    ];

    it("subtype check failing alone hides the field", async () => {
      const { ui } = mountScoped(
        schemaWith({ folderId: "f1" }, fields),
        { resourceSubtype: "Chapter", folderId: "f1" },
        { features: { synopsis: true } },
      );
      await renderAndFlush(ui);
      expect(screen.queryByLabelText("scene-field")).not.toBeInTheDocument();
      expect(screen.getByLabelText("synopsis")).toBeInTheDocument();
    });

    it("group folderId check failing alone hides the field", async () => {
      const { ui } = mountScoped(
        schemaWith({ folderId: "f1" }, fields),
        { resourceSubtype: "Scene", folderId: "other" },
        { features: { synopsis: true } },
      );
      await renderAndFlush(ui);
      expect(screen.queryByLabelText("scene-field")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("synopsis")).not.toBeInTheDocument();
    });

    it("feature-flag check failing alone hides the gated field only", async () => {
      const { ui } = mountScoped(
        schemaWith({ folderId: "f1" }, fields),
        { resourceSubtype: "Scene", folderId: "f1" },
        { features: { synopsis: false } },
      );
      await renderAndFlush(ui);
      expect(screen.queryByLabelText("synopsis")).not.toBeInTheDocument();
      expect(screen.getByLabelText("scene-field")).toBeInTheDocument();
    });

    it("renders the field when all three pass", async () => {
      const { ui } = mountScoped(
        schemaWith({ folderId: "f1" }, fields),
        { resourceSubtype: "Scene", folderId: "f1" },
        { features: { synopsis: true } },
      );
      await renderAndFlush(ui);
      expect(screen.getByLabelText("scene-field")).toBeInTheDocument();
      expect(screen.getByLabelText("synopsis")).toBeInTheDocument();
    });
  });

  it("FR-21: changing or clearing the subtype sends no userMetadata and the value returns", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => okResponse());
    const { ui, testStore, res } = mountScoped(schemaWith(), {
      resourceSubtype: "Scene",
    });
    await renderAndFlush(ui);
    expect(screen.getByLabelText("scene-field")).toHaveValue("kept value");

    await act(async () => {
      fireEvent.change(screen.getByRole("combobox", { name: "Subtype" }), {
        target: { value: "Chapter" },
      });
    });
    await waitFor(() =>
      expect(screen.queryByLabelText("scene-field")).not.toBeInTheDocument(),
    );
    await act(async () => {
      fireEvent.change(screen.getByRole("combobox", { name: "Subtype" }), {
        target: { value: "" },
      });
    });
    await waitFor(() =>
      expect(storedResource(testStore, res.id).resourceSubtype).toBeUndefined(),
    );
    expect(screen.queryByLabelText("scene-field")).not.toBeInTheDocument();

    const sidecarBodies = fetchSpy.mock.calls
      .filter(([url]) => String(url).includes("/sidecar"))
      .map(([, init]) => JSON.parse((init as RequestInit).body as string));
    expect(sidecarBodies).toHaveLength(2);
    for (const body of sidecarBodies) {
      expect(JSON.stringify(body)).not.toContain("userMetadata");
    }

    await act(async () => {
      fireEvent.change(screen.getByRole("combobox", { name: "Subtype" }), {
        target: { value: "Scene" },
      });
    });
    await waitFor(() =>
      expect(screen.getByLabelText("scene-field")).toHaveValue("kept value"),
    );
    expect(storedResource(testStore, res.id).userMetadata).toEqual({
      "scene-field": "kept value",
    });
  });

  it("FR-22: with no restrictions and no subtypes, DOM matches the unrestricted render and mounting writes nothing", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => okResponse());
    const plainFields = [
      { key: "a", label: "A", type: "text" as const },
      { key: "b", label: "B", type: "text" as const },
    ];
    const baseline = mountScoped(
      schemaWith({}, plainFields),
      {},
      { subtypes: [] },
    );
    const first = await renderAndFlush(baseline.ui);
    // React's generated ids (`_r_b5_`) differ between mounts; mask them.
    const maskIds = (html: string): string => html.replace(/_r_\w+_/g, "_id_");
    const baselineHtml = maskIds(first.container.innerHTML);
    first.unmount();

    const withEmptyScope = mountScoped(
      schemaWith({}, [{ ...plainFields[0], appliesTo: [] }, plainFields[1]]),
      { id: baseline.res.id },
      { subtypes: [] },
    );
    const second = await renderAndFlush(withEmptyScope.ui);
    expect(maskIds(second.container.innerHTML)).toBe(baselineHtml);

    // TagsSection issues POST-based tag reads on mount; nothing else may call
    // out, so no sidecar or project.json write can have happened.
    const urls = fetchSpy.mock.calls.map(([url]) => String(url));
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((url) => url !== "/api/project/tags")).toEqual([]);
    for (const [, init] of fetchSpy.mock.calls) {
      const body = JSON.parse((init as RequestInit).body as string);
      expect(["list", "assignments"]).toContain(body.action);
    }
  });

  it("FR-23: a subtype removed from the project list still sees its restricted fields; re-adding changes nothing else", async () => {
    const { ui, testStore } = mountScoped(
      schemaWith(),
      { resourceSubtype: "Scene" },
      { subtypes: ["Chapter"] },
    );
    const { container } = await renderAndFlush(ui);
    expect(screen.getByLabelText("scene-field")).toBeInTheDocument();
    const removedHtml = container.innerHTML;

    await act(async () => {
      testStore.dispatch(
        setProject({
          id: "p",
          rootPath: "/test",
          metadataSchema: schemaWith(),
          subtypes: ["Chapter", "Scene"],
        }),
      );
    });
    await flushPendingEffects();
    expect(screen.getByLabelText("scene-field")).toHaveValue("kept value");
    // Only the subtype control's own option list differs.
    const strip = (html: string): string =>
      html.replace(/<select[^>]*aria-label="Subtype"[\s\S]*?<\/select>/, "");
    expect(strip(container.innerHTML)).toBe(strip(removedHtml));
  });
});

// ---------------------------------------------------------------------------
// Deprecated custom fields (Feature 89, Task 8; FR-12)
// ---------------------------------------------------------------------------

describe("MetadataSidebar — deprecated custom fields (Feature 89, Task 8)", () => {
  const DEPRECATED_VALUE = "value on a deprecated field";

  function mountDeprecated(options: {
    groupOverrides?: Record<string, unknown>;
    deprecatedOverrides?: Record<string, unknown>;
    resourceOverrides?: Record<string, unknown>;
  }): React.ReactElement {
    const schema: MetadataSchema = {
      groups: [
        {
          id: "g",
          label: "Custom Group",
          fields: [
            { key: "live-field", label: "Live Field", type: "text" },
            {
              key: "old-field",
              label: "Old Field",
              type: "text",
              deprecated: true,
              ...options.deprecatedOverrides,
            },
          ],
          ...options.groupOverrides,
        } as MetadataSchema["groups"][number],
      ],
    };
    const base = createTextResource({
      name: "R",
      plainText: "",
      userMetadata: { "live-field": "live", "old-field": DEPRECATED_VALUE },
    });
    const res = { ...base, ...options.resourceOverrides } as AnyResource;
    const testStore = makeStore();
    testStore.dispatch(
      setProject({
        id: "p",
        rootPath: "/test",
        metadataSchema: schema,
        subtypes: ["Scene"],
      }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    return (
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>
    );
  }

  it("does not show a deprecated field that holds a value (the non-deprecated sibling is shown)", async () => {
    await renderAndFlush(mountDeprecated({}));
    expect(screen.getByLabelText("live-field")).toHaveValue("live");
    expect(screen.queryByLabelText("old-field")).not.toBeInTheDocument();
  });

  it("does not show a deprecated field in a folder-scoped group the resource matches", async () => {
    await renderAndFlush(
      mountDeprecated({
        groupOverrides: { folderId: "f1" },
        resourceOverrides: { folderId: "f1" },
      }),
    );
    expect(screen.getByLabelText("live-field")).toHaveValue("live");
    expect(screen.queryByLabelText("old-field")).not.toBeInTheDocument();
  });

  it("does not show a deprecated field restricted by appliesTo when the subtype matches", async () => {
    await renderAndFlush(
      mountDeprecated({
        deprecatedOverrides: { appliesTo: ["Scene"] },
        resourceOverrides: { resourceSubtype: "Scene" },
      }),
    );
    expect(screen.getByLabelText("live-field")).toHaveValue("live");
    expect(screen.queryByLabelText("old-field")).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Deprecated custom fields: restore and the "Add field" form (Feature 89, Task 9;
// FR-13, OQ-3 (b))
// ---------------------------------------------------------------------------

describe("MetadataSidebar — deprecated fields: restore (Feature 89, Task 9)", () => {
  it("shows the stored value again when the field is restored (deprecated removed)", async () => {
    const withFlag: MetadataSchema = {
      groups: [
        {
          id: "g",
          label: "Custom Group",
          fields: [
            { key: "live-field", label: "Live Field", type: "text" },
            {
              key: "old-field",
              label: "Old Field",
              type: "text",
              deprecated: true,
            },
          ],
        },
      ],
    };
    const restored: MetadataSchema = {
      groups: [
        {
          id: "g",
          label: "Custom Group",
          fields: [
            { key: "live-field", label: "Live Field", type: "text" },
            { key: "old-field", label: "Old Field", type: "text" },
          ],
        },
      ],
    };
    const res = createTextResource({
      name: "R",
      plainText: "",
      userMetadata: { "live-field": "live", "old-field": "kept value" },
    });
    const testStore = makeStore();
    testStore.dispatch(
      setProject({ id: "p", rootPath: "/test", metadataSchema: withFlag }),
    );
    testStore.dispatch(setSelectedProjectId("p"));
    testStore.dispatch(setResources([res]));
    testStore.dispatch(setSelectedResourceId(res.id));
    await renderAndFlush(
      <Provider store={testStore}>
        <MetadataSidebar />
      </Provider>,
    );
    expect(screen.getByLabelText("live-field")).toBeInTheDocument();
    expect(screen.queryByLabelText("old-field")).not.toBeInTheDocument();

    await act(async () => {
      testStore.dispatch(
        setProject({ id: "p", rootPath: "/test", metadataSchema: restored }),
      );
    });
    expect(screen.getByLabelText("old-field")).toHaveValue("kept value");
  });
});

describe("AddFieldForm — deprecated field (Feature 89, Task 9; OQ-3 (b))", () => {
  const schema: MetadataSchema = {
    groups: [
      {
        id: "custom-g",
        label: "Custom Group",
        fields: [
          { key: "live-field", label: "Live Field", type: "text" },
          {
            key: "old-field",
            label: "Old Field",
            type: "text",
            deprecated: true,
          },
        ],
      },
    ],
  };

  function mountForm() {
    const onCancel = vi.fn();
    const onFieldFocused = vi.fn();
    const onCreated = vi.fn();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response("{}", { status: 200 }));
    const testStore = makeStore();
    render(
      <Provider store={testStore}>
        <AddFieldForm
          schema={schema}
          selectedProjectId="p"
          onCancel={onCancel}
          onFieldFocused={onFieldFocused}
          onCreated={onCreated}
        />
      </Provider>,
    );
    return { onCancel, onFieldFocused, onCreated, fetchSpy };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("says the field exists and is deprecated (hidden from the sidebar) and offers only Close", () => {
    const { onCancel, onFieldFocused, onCreated, fetchSpy } = mountForm();
    const input = screen.getByLabelText("field-name");
    fireEvent.change(input, { target: { value: "Old Field" } });

    expect(
      screen.getByText(
        /old-field.*already exists and is deprecated.*hidden from the sidebar/i,
      ),
    ).toBeInTheDocument();
    const form = input.closest("form") as HTMLFormElement;
    const buttons: HTMLButtonElement[] = Array.from(
      form.getElementsByTagName("button"),
    );
    const names = buttons.map((b) => b.textContent);
    expect(names).toEqual(["Close"]);
    // The create-field inputs are not offered either.
    expect(screen.queryByLabelText("field-label")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("field-type")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("field-group")).not.toBeInTheDocument();

    // Submitting (Enter) neither routes, writes, nor creates a duplicate.
    fireEvent.submit(form);
    expect(onFieldFocused).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("does not offer the deprecated field as a suggestion or a 'Did you mean' route", () => {
    const { onFieldFocused } = mountForm();
    const input = screen.getByLabelText("field-name");

    fireEvent.change(input, { target: { value: "field" } });
    const options = screen
      .getAllByRole("option")
      .map((o: HTMLElement) => o.textContent);
    expect(options.some((t: string | null) => t?.includes("live-field"))).toBe(
      true,
    );
    expect(options.some((t: string | null) => t?.includes("old-field"))).toBe(
      false,
    );

    fireEvent.change(input, { target: { value: "old-fiel" } });
    expect(screen.queryByText("Did you mean")).not.toBeInTheDocument();
    expect(onFieldFocused).not.toHaveBeenCalled();
  });

  it("still routes a live field to onFieldFocused (unchanged)", () => {
    const { onFieldFocused } = mountForm();
    const input = screen.getByLabelText("field-name");
    fireEvent.change(input, { target: { value: "Live Field" } });
    expect(
      screen.getByText(/Already exists in Custom Group/),
    ).toBeInTheDocument();
    fireEvent.submit(input.closest("form")!);
    expect(onFieldFocused).toHaveBeenCalledWith("live-field");
  });
});
