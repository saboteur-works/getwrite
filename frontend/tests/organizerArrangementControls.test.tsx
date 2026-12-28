/** @vitest-environment jsdom */
/**
 * Feature 109, Task 31 (FR-14, FR-15, FR-19): the presentational arrangement
 * controls. Every callback is a spy; the component holds no list state.
 */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import OrganizerView from "../components/WorkArea/Views/OrganizerView/OrganizerView";
import { getArrangementAvailability } from "../components/WorkArea/Views/OrganizerView/organizerArrangementAvailability";
import { createTextResource } from "../src/lib/models/resource";
import { makeStore } from "../src/store/store";
import { setProject, setSelectedProjectId } from "../src/store/projectsSlice";
import {
  setFolders,
  setResources,
  setSelectedResourceId,
} from "../src/store/resourcesSlice";
import OrganizerArrangementControls, {
  type OrganizerArrangementControlsProps,
} from "../components/WorkArea/Views/OrganizerView/OrganizerArrangementControls";
import type {
  OrganizerArrangement,
  OrganizerArrangementAvailability,
} from "../src/lib/models/organizer-grid-types";

afterEach(cleanup);

const A: OrganizerArrangement = {
  id: "a-1",
  name: "By status",
  source: { kind: "folder", folderId: "f1", scope: "children" },
  rows: { kind: "status" },
  columns: "none",
};
const B: OrganizerArrangement = {
  id: "b-2",
  name: "Old query",
  source: { kind: "smart-folder", queryId: "q9" },
  rows: "none",
  columns: "order",
};

type User = ReturnType<typeof userEvent.setup>;

function setup(props: Partial<OrganizerArrangementControlsProps> = {}) {
  const callbacks = {
    onSelect: vi.fn(),
    onAdd: vi.fn().mockResolvedValue({ ok: true, id: "n" }),
    onRename: vi.fn().mockResolvedValue({ ok: true, id: "a-1" }),
    onDelete: vi.fn().mockResolvedValue({ ok: true, id: "a-1" }),
  };
  const availability: Record<string, OrganizerArrangementAvailability> = {
    "a-1": { status: "available" },
    "b-2": {
      status: "unavailable",
      reason: "query-missing",
      message: "The smart folder no longer exists.",
    },
  };
  const merged: OrganizerArrangementControlsProps = {
    arrangements: [A, B],
    selectedId: null,
    availability,
    isChangedSinceApplied: false,
    ...callbacks,
    ...props,
  };
  const user = userEvent.setup();
  const utils = render(<OrganizerArrangementControls {...merged} />);
  return { user, callbacks, merged, ...utils };
}

async function openList(user: User) {
  await user.click(screen.getByRole("button", { name: /^arrangements/i }));
}

async function openAddForm(user: User) {
  await openList(user);
  await user.click(
    screen.getByRole("button", { name: "Save current arrangement" }),
  );
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole("button", { name }) as HTMLButtonElement;
}

describe("OrganizerArrangementControls", () => {
  it("shows Default when none is applied and the applied name otherwise", () => {
    const { rerender, merged } = setup();
    expect(screen.getByText("Applied: Default")).toBeTruthy();
    rerender(<OrganizerArrangementControls {...merged} selectedId="a-1" />);
    expect(screen.getByText("Applied: By status")).toBeTruthy();
  });

  it("shows whether the grid has changed since", () => {
    const { rerender, merged } = setup();
    expect(screen.getByText("As applied")).toBeTruthy();
    rerender(
      <OrganizerArrangementControls {...merged} isChangedSinceApplied />,
    );
    expect(screen.getByText("Changed since applied")).toBeTruthy();
  });

  it("applies an arrangement in one click", async () => {
    const { user, callbacks } = setup();
    await openList(user);
    await user.click(button("Apply By status"));
    expect(callbacks.onSelect).toHaveBeenCalledTimes(1);
    expect(callbacks.onSelect).toHaveBeenCalledWith("a-1");
  });

  it("applies Default with null", async () => {
    const { user, callbacks } = setup({ selectedId: "a-1" });
    await openList(user);
    await user.click(button("Apply Default"));
    expect(callbacks.onSelect).toHaveBeenCalledWith(null);
  });

  it("shows the reason of an unavailable one, cannot apply it, can rename and delete it", async () => {
    const { user, callbacks } = setup();
    await openList(user);
    expect(
      screen.getByText(/The smart folder no longer exists\./),
    ).toBeTruthy();
    const apply = button("Apply Old query");
    expect(apply.disabled).toBe(true);
    await user.click(apply);
    expect(callbacks.onSelect).not.toHaveBeenCalled();
    expect(button("Rename Old query").disabled).toBe(false);
    expect(button("Delete Old query").disabled).toBe(false);
  });

  it("shows an unrecognised arrangement's reason in text, cannot apply it and renames it by name alone", async () => {
    const message =
      "This arrangement holds a setting this version of GetWrite does not recognise.";
    const unknown = {
      ...B,
      source: { kind: "collection" },
      pinned: true,
    } as unknown as OrganizerArrangement;
    const { user, callbacks } = setup({
      arrangements: [unknown],
      availability: {
        "b-2": { status: "unavailable", reason: "unrecognised", message },
      },
    });
    await openList(user);
    const apply = button("Apply Old query");
    expect(apply.disabled).toBe(true);
    expect(
      document.getElementById(apply.getAttribute("aria-describedby") ?? "")
        ?.textContent,
    ).toBe(`Unavailable: ${message}`);
    await user.click(button("Rename Old query"));
    await user.clear(screen.getByLabelText("Arrangement name"));
    await user.type(screen.getByLabelText("Arrangement name"), "Kept");
    await user.click(button("Save"));
    expect(callbacks.onRename).toHaveBeenCalledWith("b-2", "Kept");
    expect(button("Delete Old query").disabled).toBe(false);
  });

  it("does not call a pending arrangement unavailable", async () => {
    const { user } = setup({ availability: { "a-1": { status: "pending" } } });
    await openList(user);
    expect(screen.queryByText(/no longer exists/)).toBeNull();
  });

  it("shows a failed check as unavailable with its message, not as pending, and cannot apply it", async () => {
    const { user, callbacks } = setup({
      availability: {
        "a-1": { status: "available" },
        "b-2": {
          status: "failed",
          message: "Could not check this arrangement.",
        },
      },
    });
    await openList(user);
    expect(
      screen.getByText(
        /Unavailable \(could not be checked\): Could not check this arrangement\./,
      ),
    ).toBeTruthy();
    const apply = button("Apply Old query");
    expect(apply.disabled).toBe(true);
    expect(apply.getAttribute("aria-describedby")).toBeTruthy();
    await user.click(apply);
    expect(callbacks.onSelect).not.toHaveBeenCalled();
    expect(button("Rename Old query").disabled).toBe(false);
    expect(button("Delete Old query").disabled).toBe(false);
  });

  it("saves a trimmed name through onAdd and closes the form", async () => {
    const { user, callbacks } = setup();
    await openAddForm(user);
    await user.type(screen.getByLabelText("Arrangement name"), "  Plot  ");
    await user.click(button("Save"));
    expect(callbacks.onAdd).toHaveBeenCalledWith("Plot");
    expect(screen.queryByLabelText("Arrangement name")).toBeNull();
  });

  it.each([
    ["   ", /name is required/i],
    ["x".repeat(101), /100 characters or fewer/i],
    ["  BY STATUS ", /already uses that name/i],
  ])("refuses name %j with a message and calls nothing", async (name, msg) => {
    const { user, callbacks } = setup();
    await openAddForm(user);
    await user.type(screen.getByLabelText("Arrangement name"), name);
    await user.click(button("Save"));
    expect(screen.getByRole("alert").textContent).toMatch(msg);
    expect(callbacks.onAdd).not.toHaveBeenCalled();
  });

  it("allows renaming to a different case of its own name", async () => {
    const { user, callbacks } = setup();
    await openList(user);
    await user.click(button("Rename By status"));
    const input = screen.getByLabelText("Arrangement name") as HTMLInputElement;
    expect(input.value).toBe("By status");
    await user.clear(input);
    await user.type(input, "BY STATUS");
    await user.click(button("Save"));
    expect(callbacks.onRename).toHaveBeenCalledWith("a-1", "BY STATUS");
  });

  it("shows a failed save message, keeps the form and the list", async () => {
    const { user } = setup({
      onAdd: vi
        .fn()
        .mockResolvedValue({
          ok: false,
          reason: "limit-reached",
          message: "A project can hold at most 50 arrangements.",
        }),
    });
    await openAddForm(user);
    await user.type(screen.getByLabelText("Arrangement name"), "Plot");
    await user.click(button("Save"));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "at most 50",
    );
    expect(
      (screen.getByLabelText("Arrangement name") as HTMLInputElement).value,
    ).toBe("Plot");
    expect(button("Apply By status")).toBeTruthy();
    expect(button("Apply Old query")).toBeTruthy();
  });

  it("shows a failed rename message and a thrown transport error", async () => {
    const onRename = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        reason: "not-found",
        message: "That arrangement was not found.",
      })
      .mockRejectedValueOnce(new Error("network"));
    const { user } = setup({ onRename });
    await openList(user);
    await user.click(button("Rename By status"));
    await user.type(screen.getByLabelText("Arrangement name"), "2");
    await user.click(button("Save"));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "was not found",
    );
    await user.click(button("Save"));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /could not be saved/i,
    );
  });

  it("confirms a delete, then calls onDelete; cancel calls nothing", async () => {
    const { user, callbacks } = setup();
    await openList(user);
    await user.click(button("Delete By status"));
    await user.click(button("Cancel"));
    expect(callbacks.onDelete).not.toHaveBeenCalled();
    await user.click(button("Delete By status"));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(callbacks.onDelete).toHaveBeenCalledWith("a-1");
  });

  it("shows a failed delete message and leaves the list", async () => {
    const { user } = setup({
      onDelete: vi
        .fn()
        .mockResolvedValue({
          ok: false,
          reason: "not-found",
          message: "That arrangement was not found.",
        }),
    });
    await openList(user);
    await user.click(button("Delete By status"));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "was not found",
    );
    expect(button("Apply By status")).toBeTruthy();
  });

  it.each([
    ["a deleted field", "sceneDay", [], true, /no longer exists/],
    [
      "a retyped field",
      "sceneDay",
      [{ key: "sceneDay", type: "text" }],
      true,
      /no longer a date field/,
    ],
    [
      "Event Date with the Timeline fields off",
      "storyDate",
      [{ key: "storyDate", type: "date" }],
      false,
      /ordered by Event Date, and the Timeline fields are off/,
    ],
    [
      "Event End Date with the Timeline fields off",
      "storyEndDate",
      [{ key: "storyEndDate", type: "date" }],
      false,
      /ordered by Event End Date, and the Timeline fields are off/,
    ],
  ])(
    "gives the reason for %s in text, with rename and delete",
    async (_what, key, fields, isTimelineEnabled, text) => {
      const entry: OrganizerArrangement = {
        ...A,
        columns: { kind: "chronological", key },
      };
      const { user } = setup({
        arrangements: [entry],
        availability: {
          "a-1": getArrangementAvailability(entry, {
            folders: { state: "loaded", ids: ["f1"] },
            queries: { state: "loaded", ids: [] },
            schema: { state: "loaded", fields, isTimelineEnabled },
          }),
        },
      });
      await openList(user);
      const apply = button("Apply By status");
      expect(apply.disabled).toBe(true);
      expect(
        document.getElementById(apply.getAttribute("aria-describedby") ?? "")
          ?.textContent,
      ).toMatch(text);
      expect(button("Rename By status").disabled).toBe(false);
      expect(button("Delete By status").disabled).toBe(false);
    },
  );

  it("is operable by keyboard and wraps for narrow widths", async () => {
    const { user, callbacks, container } = setup();
    await user.tab();
    await user.keyboard("{Enter}");
    button("Apply By status").focus();
    await user.keyboard("{Enter}");
    expect(callbacks.onSelect).toHaveBeenCalledWith("a-1");
    expect(container.querySelector(".flex-wrap")).toBeTruthy();
  });
});

describe("the open Organizer grid when the Timeline fields are turned off (SR-18)", () => {
  const FOLDER = "11111111-1111-4111-8111-111111111111";
  const PROJECT = "22222222-2222-4222-8222-222222222222";

  const project = (isTimelineEnabled: boolean) => ({
    id: PROJECT,
    name: "P",
    rootPath: "/projects/p1",
    folders: [{ id: FOLDER, name: "Folder A" }] as never,
    resources: [],
    statuses: ["Draft"],
    metadataSchema: {
      groups: [
        {
          id: "g",
          label: "G",
          fields: [
            { key: "storyDate", label: "Event Date", type: "date" as const },
          ],
        },
      ],
    },
    features: { timeline: isTimelineEnabled },
  });

  function gridStore() {
    const store = makeStore();
    store.dispatch(setProject(project(true)));
    store.dispatch(setSelectedProjectId(PROJECT));
    store.dispatch(
      setFolders([
        {
          id: FOLDER,
          name: "Folder A",
          type: "folder",
          createdAt: new Date().toISOString(),
          userMetadata: {},
          folderId: null,
          orderIndex: 0,
        },
      ] as never),
    );
    store.dispatch(
      setResources([
        createTextResource({
          name: "Alpha",
          plainText: "Alpha",
          folderId: FOLDER,
          userMetadata: { status: "Draft" },
        }),
      ] as never),
    );
    store.dispatch(setSelectedResourceId(FOLDER));
    return store;
  }

  const select = (label: string) =>
    screen.getByLabelText(label) as HTMLSelectElement;

  it("keeps the source and the rows, shows Folders first and no message", () => {
    const store = gridStore();
    render(
      <Provider store={store}>
        <OrganizerView showBody={false} />
      </Provider>,
    );
    fireEvent.change(select("Rows"), { target: { value: "status" } });
    fireEvent.change(select("Columns"), {
      target: { value: "chronological:storyDate" },
    });
    expect(
      screen.getByRole("columnheader", {
        name: "Chronological order by Event Date",
      }),
    ).toBeTruthy();
    act(() => {
      store.dispatch(setProject(project(false)));
    });
    expect(select("Source").value).toBe("children");
    expect(select("Rows").value).toBe("status");
    expect(select("Columns").value).toBe("order");
    expect(
      screen.getByRole("columnheader", { name: "Folders first" }),
    ).toBeTruthy();
    expect(screen.getByText("Alpha")).toBeTruthy();
    expect(screen.queryByText(/Timeline fields/)).toBeNull();
    expect(screen.queryByText(/default arrangement/)).toBeNull();
  });
});
