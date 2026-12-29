/** @vitest-environment jsdom */
/**
 * Feature 109, Task 32 (FR-14, FR-15, FR-16, FR-19): the arrangements hook.
 * The transport is mocked; Redux, the availability model and the preference
 * module are real.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { makeStore } from "../src/store/store";
import {
  renameMetadataFieldKey,
  selectActiveProjectOrganizerArrangements,
  selectProject,
  setProject,
  setSelectedProjectId,
} from "../src/store/projectsSlice";
import { loadSavedQueries, clearQueries } from "../src/store/querySlice";
import type { SavedQuery } from "../src/lib/models/saved-queries";
import type {
  OrganizerArrangement,
  OrganizerAxis,
  OrganizerSource,
} from "../src/lib/models/organizer-grid-types";
import {
  organizerArrangementStorageKey,
  readLastOrganizerArrangementId,
  writeLastOrganizerArrangementId,
} from "../src/lib/organizer-arrangement-preference";
import {
  useOrganizerArrangements,
  type OrganizerPicks,
} from "../components/WorkArea/Views/OrganizerView/useOrganizerArrangements";
import { useOrganizerPicks } from "../components/WorkArea/Views/OrganizerView/useOrganizerPicks";

vi.mock("../src/lib/api/organizer-arrangements", () => ({
  addOrganizerArrangement: vi.fn(),
  renameOrganizerArrangement: vi.fn(),
  deleteOrganizerArrangement: vi.fn(),
}));
vi.mock("../src/store/query-transport-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../src/store/query-transport-service")
    >();
  return { ...actual, fetchSavedQueryList: vi.fn() };
});
import {
  addOrganizerArrangement,
  renameOrganizerArrangement,
  deleteOrganizerArrangement,
} from "../src/lib/api/organizer-arrangements";
import { fetchSavedQueryList } from "../src/store/query-transport-service";

const add = vi.mocked(addOrganizerArrangement);
const rename = vi.mocked(renameOrganizerArrangement);
const del = vi.mocked(deleteOrganizerArrangement);
const fetchList = vi.mocked(fetchSavedQueryList);

const INTERNAL_ID = "11111111-1111-4111-8111-111111111111";
const DIRECTORY_ID = "22222222-2222-4222-8222-222222222222";
const FOLDER_ID = "f-1";
const A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SMART_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const ARR_A: OrganizerArrangement = {
  id: A_ID,
  name: "By status",
  source: { kind: "folder", folderId: FOLDER_ID, scope: "children" },
  rows: { kind: "status" },
  columns: { kind: "subtype" },
};
const ARR_B: OrganizerArrangement = {
  id: B_ID,
  name: "Gone folder",
  source: { kind: "folder", folderId: "missing-folder", scope: "children" },
  rows: "none",
  columns: "order",
};
const ARR_SMART: OrganizerArrangement = {
  id: SMART_ID,
  name: "Smart",
  source: { kind: "smart-folder", queryId: "q1" },
  rows: "none",
  columns: "order",
};

const DEFAULT_PICKS: OrganizerPicks = {
  source: { kind: "folder", folderId: FOLDER_ID, scope: "children" },
  rows: "none",
  columns: "order",
};

type Store = ReturnType<typeof makeStore>;

function makeReadyStore(
  arrangements: OrganizerArrangement[] | undefined,
): Store {
  const store = makeStore();
  store.dispatch(
    setProject({
      id: INTERNAL_ID,
      name: "P",
      rootPath: `/test/workspace/${DIRECTORY_ID}`,
      folders: [{ id: FOLDER_ID, name: "F" }] as never,
      resources: [],
      ...(arrangements ? { organizerArrangements: arrangements } : {}),
    }),
  );
  store.dispatch(setSelectedProjectId(INTERNAL_ID));
  return store;
}

async function loadQueries(
  store: Store,
  queries: SavedQuery[] = [],
): Promise<void> {
  fetchList.mockResolvedValueOnce({ queries });
  await store.dispatch(loadSavedQueries({ projectId: INTERNAL_ID }));
}

async function failQueries(store: Store): Promise<void> {
  fetchList.mockRejectedValueOnce(new Error("boom"));
  await store.dispatch(loadSavedQueries({ projectId: INTERNAL_ID }));
}

function setup(
  store: Store,
  current: OrganizerPicks = DEFAULT_PICKS,
  onApply = vi.fn(),
  onSaved = vi.fn(),
) {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  const hook = renderHook(
    (props: { current: OrganizerPicks }) =>
      useOrganizerArrangements({
        current: props.current,
        defaultPicks: DEFAULT_PICKS,
        onApply,
        onSaved,
      }),
    { wrapper, initialProps: { current } },
  );
  return { ...hook, onApply, onSaved };
}

function remember(id: string): void {
  window.localStorage.setItem(organizerArrangementStorageKey(DIRECTORY_ID), id);
}

function storedList(store: Store): OrganizerArrangement[] {
  return selectActiveProjectOrganizerArrangements(store.getState());
}

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("list", () => {
  it("comes from selectActiveProjectOrganizerArrangements", async () => {
    const store = makeReadyStore([ARR_A, ARR_B]);
    await loadQueries(store);
    const { result } = setup(store);
    expect(result.current.arrangements).toBe(storedList(store));
    expect(result.current.arrangements.map((a) => a.id)).toEqual([A_ID, B_ID]);
  });

  it("is empty and nothing is applied when none are saved", async () => {
    const store = makeReadyStore(undefined);
    await loadQueries(store);
    const { result } = setup(store);
    expect(result.current.arrangements).toEqual([]);
    expect(result.current.appliedId).toBeNull();
  });
});

describe("write operations", () => {
  it("save calls the transport with the current picks and updates the list only after success", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    let resolveAdd: (v: { ok: true; id: string }) => void = () => {};
    add.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAdd = resolve;
      }),
    );
    const picks: OrganizerPicks = {
      source: { kind: "folder", folderId: FOLDER_ID, scope: "descendants" },
      rows: { kind: "subtype" },
      columns: "order",
    };
    const { result } = setup(store, picks);
    let outcome: Promise<unknown> = Promise.resolve();
    act(() => {
      outcome = result.current.save("  Mine  ");
    });
    expect(add).toHaveBeenCalledWith(DIRECTORY_ID, {
      name: "  Mine  ",
      ...picks,
    });
    expect(storedList(store)).toHaveLength(1);
    await act(async () => {
      resolveAdd({ ok: true, id: "new-id" });
      await outcome;
    });
    const list = storedList(store);
    expect(list).toHaveLength(2);
    expect(list[1]).toEqual({ id: "new-id", name: "Mine", ...picks });
    expect(result.current.appliedId).toBe("new-id");
    expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBe("new-id");
  });

  it("a refused save leaves the list and returns the message", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    add.mockResolvedValueOnce({
      ok: false,
      reason: "name-duplicate",
      message: "Name taken.",
    });
    const { result } = setup(store);
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.save("By status");
    });
    expect(outcome).toEqual({ ok: false, message: "Name taken." });
    expect(storedList(store)).toEqual([ARR_A]);
    expect(result.current.error).toBe("Name taken.");
  });

  it("a request failure and a throwing transport are text, never success", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    add.mockResolvedValueOnce({
      ok: false,
      reason: "request-failed",
      message: "Could not save the arrangement: the request failed.",
    });
    rename.mockRejectedValueOnce(new Error("Project is locked."));
    const { result } = setup(store);
    let first: unknown;
    let second: unknown;
    await act(async () => {
      first = await result.current.save("X");
      second = await result.current.rename(A_ID, "Y");
    });
    expect(first).toMatchObject({ ok: false });
    expect(second).toEqual({ ok: false, message: "Project is locked." });
    expect(storedList(store)).toEqual([ARR_A]);
  });

  it("rename updates the name only after success", async () => {
    const store = makeReadyStore([ARR_A, ARR_B]);
    await loadQueries(store);
    rename.mockResolvedValueOnce({ ok: true, id: B_ID });
    const { result } = setup(store);
    await act(async () => {
      await result.current.rename(B_ID, " Renamed ");
    });
    expect(rename).toHaveBeenCalledWith(DIRECTORY_ID, {
      id: B_ID,
      name: " Renamed ",
    });
    const list = storedList(store);
    expect(list[1]).toEqual({ ...ARR_B, name: "Renamed" });
    expect(list[0]).toEqual(ARR_A);
  });

  it("delete removes the arrangement after success and resets the applied one", async () => {
    const store = makeReadyStore([ARR_A, ARR_B]);
    await loadQueries(store);
    del.mockResolvedValueOnce({ ok: true, id: A_ID });
    const { result } = setup(store);
    await act(async () => {
      result.current.apply(A_ID);
    });
    expect(result.current.appliedId).toBe(A_ID);
    await act(async () => {
      await result.current.remove(A_ID);
    });
    expect(del).toHaveBeenCalledWith(DIRECTORY_ID, { id: A_ID });
    expect(storedList(store).map((a) => a.id)).toEqual([B_ID]);
    expect(result.current.appliedId).toBeNull();
  });

  it("a failed delete keeps the arrangement", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    del.mockResolvedValueOnce({
      ok: false,
      reason: "not-found",
      message: "Already gone.",
    });
    const { result } = setup(store);
    await act(async () => {
      await result.current.remove(A_ID);
    });
    expect(storedList(store)).toEqual([ARR_A]);
    expect(result.current.error).toBe("Already gone.");
  });

  it("an unavailable arrangement stays renameable and deletable", async () => {
    const store = makeReadyStore([ARR_B]);
    await loadQueries(store);
    rename.mockResolvedValueOnce({ ok: true, id: B_ID });
    del.mockResolvedValueOnce({ ok: true, id: B_ID });
    const { result } = setup(store);
    await act(async () => {
      await result.current.rename(B_ID, "New");
      await result.current.remove(B_ID);
    });
    expect(rename).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledTimes(1);
    expect(storedList(store)).toEqual([]);
  });
});

describe("apply", () => {
  it("passes only source, rows and columns to onApply", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await act(async () => {
      result.current.apply(A_ID);
    });
    expect(onApply).toHaveBeenCalledTimes(1);
    const picks = onApply.mock.calls[0][0];
    expect(Object.keys(picks).sort()).toEqual(["columns", "rows", "source"]);
    expect(picks).toEqual({
      source: ARR_A.source,
      rows: ARR_A.rows,
      columns: ARR_A.columns,
    });
    expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBe(A_ID);
  });

  it("apply(null) applies the default picks", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await act(async () => {
      result.current.apply(A_ID);
    });
    await act(async () => {
      result.current.apply(null);
    });
    expect(onApply).toHaveBeenLastCalledWith(DEFAULT_PICKS, false);
    expect(result.current.appliedId).toBeNull();
  });

  it("tells a saved arrangement's picks apart from the default's", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await act(async () => {
      result.current.apply(A_ID);
    });
    expect(onApply.mock.calls[0][1]).toBe(true);
  });

  it("reports the picks of a successful save, and nothing for a refused one", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onSaved } = setup(store);
    add.mockResolvedValueOnce({
      ok: false,
      reason: "name-duplicate",
      message: "Name taken.",
    });
    await act(async () => {
      await result.current.save("By status");
    });
    expect(onSaved).not.toHaveBeenCalled();
    add.mockResolvedValueOnce({ ok: true, id: B_ID });
    await act(async () => {
      await result.current.save("Mine");
    });
    expect(onSaved).toHaveBeenCalledWith(DEFAULT_PICKS);
  });

  it("does not count as-written outside This folder as a change once it reads as order", async () => {
    const odd: OrganizerArrangement = {
      ...ARR_A,
      source: { kind: "folder", folderId: FOLDER_ID, scope: "descendants" },
      rows: "none",
      columns: "as-written",
    };
    const store = makeReadyStore([odd]);
    await loadQueries(store);
    const { result, rerender } = setup(store);
    await act(async () => {
      result.current.apply(A_ID);
    });
    rerender({
      current: { source: odd.source, rows: "none", columns: "order" },
    });
    expect(result.current.isChanged).toBe(false);
    expect(storedList(store)).toEqual([odd]);
  });

  it("apply(null) clears the remembered arrangement for this project", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result } = setup(store);
    await act(async () => {
      result.current.apply(A_ID);
    });
    expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBe(A_ID);
    await act(async () => {
      result.current.apply(null);
    });
    expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBeNull();
    expect(
      window.localStorage.getItem(organizerArrangementStorageKey(DIRECTORY_ID)),
    ).toBeNull();
  });

  it("reopening after Default shows the default, with no remembered arrangement applied", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const first = setup(store);
    await act(async () => {
      first.result.current.apply(A_ID);
    });
    await act(async () => {
      first.result.current.apply(null);
    });
    first.unmount();
    const second = setup(store);
    await act(async () => {});
    expect(second.onApply).not.toHaveBeenCalled();
    expect(second.result.current.appliedId).toBeNull();
    expect(second.result.current.notice).toBeNull();
  });

  it("refuses an unavailable arrangement with its message and applies nothing", async () => {
    const store = makeReadyStore([ARR_B]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    let outcome: unknown;
    await act(async () => {
      outcome = result.current.apply(B_ID);
    });
    expect(onApply).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({ ok: false });
    expect(result.current.availability[B_ID]).toMatchObject({
      status: "unavailable",
      reason: "folder-missing",
    });
    expect(storedList(store)).toEqual([ARR_B]);
  });
});

describe("availability while inputs load", () => {
  it("is pending, never unavailable, before the saved-query list loads", () => {
    const store = makeReadyStore([ARR_B]);
    const { result, onApply } = setup(store);
    expect(result.current.availability[B_ID]).toEqual({ status: "pending" });
    act(() => {
      expect(result.current.apply(B_ID)).toMatchObject({ ok: false });
    });
    expect(onApply).not.toHaveBeenCalled();
  });

  it("becomes unavailable once the list has loaded", async () => {
    const store = makeReadyStore([ARR_B]);
    const { result } = setup(store);
    expect(result.current.availability[B_ID]?.status).toBe("pending");
    await act(async () => {
      await loadQueries(store);
    });
    expect(result.current.availability[B_ID]?.status).toBe("unavailable");
  });

  it("a failed saved-query list is failed for smart-folder arrangements, not unavailable", async () => {
    const store = makeReadyStore([ARR_A, ARR_SMART]);
    await failQueries(store);
    const { result } = setup(store);
    expect(result.current.availability[SMART_ID]).toMatchObject({
      status: "failed",
    });
    expect(result.current.availability[A_ID]).toEqual({ status: "available" });
  });
});

describe("changed since applied", () => {
  it("is false at open and true after a picker edit", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, rerender } = setup(store);
    expect(result.current.isChanged).toBe(false);
    rerender({ current: { ...DEFAULT_PICKS, rows: { kind: "subtype" } } });
    expect(result.current.isChanged).toBe(true);
    rerender({ current: DEFAULT_PICKS });
    expect(result.current.isChanged).toBe(false);
  });

  it("compares against the applied arrangement, regardless of key order", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, rerender } = setup(store);
    await act(async () => {
      result.current.apply(A_ID);
    });
    const same: OrganizerPicks = {
      columns: { kind: "subtype" } as OrganizerAxis,
      rows: { kind: "status" },
      source: {
        scope: "children",
        folderId: FOLDER_ID,
        kind: "folder",
      } as OrganizerSource,
    };
    rerender({ current: same });
    expect(result.current.isChanged).toBe(false);
    rerender({ current: { ...same, columns: "order" } });
    expect(result.current.isChanged).toBe(true);
  });
});

describe("remembered arrangement on open", () => {
  it("applies an available remembered id", async () => {
    remember(A_ID);
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await waitFor(() => expect(result.current.appliedId).toBe(A_ID));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(result.current.notice).toBeNull();
  });

  it("waits while pending, then falls back once the list has loaded", async () => {
    remember(B_ID);
    const store = makeReadyStore([ARR_B]);
    const { result, onApply } = setup(store);
    expect(result.current.notice).toBeNull();
    expect(onApply).not.toHaveBeenCalled();
    await act(async () => {
      await loadQueries(store);
    });
    await waitFor(() => expect(result.current.notice).not.toBeNull());
  });

  it("falls back with a message for an unavailable remembered id and rewrites nothing", async () => {
    remember(B_ID);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const removeItem = vi.spyOn(Storage.prototype, "removeItem");
    const store = makeReadyStore([ARR_B]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await waitFor(() => expect(result.current.notice).not.toBeNull());
    expect(result.current.notice).toMatch(/folder/i);
    expect(result.current.appliedId).toBeNull();
    expect(onApply).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
    expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBe(B_ID);
    expect(storedList(store)).toEqual([ARR_B]);
  });

  it("falls back with a message for a remembered id not in the list", async () => {
    remember("deleted-elsewhere");
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await waitFor(() => expect(result.current.notice).not.toBeNull());
    expect(onApply).not.toHaveBeenCalled();
    expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBe(
      "deleted-elsewhere",
    );
  });

  it("falls back with a message when storage is unreadable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await waitFor(() => expect(result.current.notice).not.toBeNull());
    expect(onApply).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it("falls back with a message for a malformed stored value and leaves it", async () => {
    remember("../../bad value");
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result } = setup(store);
    await waitFor(() => expect(result.current.notice).not.toBeNull());
    expect(
      window.localStorage.getItem(organizerArrangementStorageKey(DIRECTORY_ID)),
    ).toBe("../../bad value");
  });

  it("says nothing when nothing is remembered", async () => {
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    const { result, onApply } = setup(store);
    await act(async () => {});
    expect(result.current.notice).toBeNull();
    expect(onApply).not.toHaveBeenCalled();
    expect(result.current.appliedId).toBeNull();
  });

  it("with a failed query list does not fall back for a smart-folder arrangement, then applies once it loads", async () => {
    writeLastOrganizerArrangementId(DIRECTORY_ID, SMART_ID);
    const store = makeReadyStore([ARR_SMART]);
    await failQueries(store);
    const { result, onApply } = setup(store);
    await waitFor(() => expect(result.current.notice).not.toBeNull());
    expect(onApply).not.toHaveBeenCalled();
    expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBe(SMART_ID);
    await act(async () => {
      store.dispatch(clearQueries());
      await loadQueries(store, [
        { id: "q1", name: "Q", definition: {} } as unknown as SavedQuery,
      ]);
    });
    await waitFor(() => expect(result.current.appliedId).toBe(SMART_ID));
    expect(result.current.notice).toBeNull();
  });
});

describe("unrecognised arrangements (telling-and-date-order SR-27)", () => {
  const UNKNOWN_SMART = {
    ...ARR_SMART,
    pinned: { by: "later" },
  } as unknown as OrganizerArrangement;
  const UNKNOWN_SOURCE = {
    ...ARR_A,
    source: { kind: "collection" },
  } as unknown as OrganizerArrangement;

  it.each([
    ["an extra field", UNKNOWN_SMART],
    ["a new source kind", UNKNOWN_SOURCE],
  ])(
    "does not apply a remembered one with %s, and says why",
    async (_what, entry) => {
      remember(entry.id);
      const store = makeReadyStore([entry]);
      await loadQueries(store);
      const { result, onApply } = setup(store);
      await waitFor(() => expect(result.current.notice).not.toBeNull());
      expect(result.current.notice).toMatch(/does not recognise/);
      expect(result.current.appliedId).toBeNull();
      let outcome: unknown;
      act(() => {
        outcome = result.current.apply(entry.id);
      });
      expect(outcome).toMatchObject({ ok: false });
      expect(onApply).not.toHaveBeenCalled();
      expect(storedList(store)).toEqual([entry]);
    },
  );

  it("reports unrecognised, not a failed check, when the smart folders did not load", async () => {
    const store = makeReadyStore([UNKNOWN_SMART]);
    await failQueries(store);
    const { result } = setup(store);
    expect(result.current.availability[SMART_ID]).toMatchObject({
      status: "unavailable",
      reason: "unrecognised",
    });
  });

  it("keeps every field of the others through save, rename and delete", async () => {
    const store = makeReadyStore([UNKNOWN_SMART, ARR_A]);
    await loadQueries(store);
    const { result } = setup(store);
    add.mockResolvedValueOnce({ ok: true, id: B_ID });
    rename.mockResolvedValueOnce({ ok: true, id: SMART_ID });
    del.mockResolvedValueOnce({ ok: true, id: A_ID });
    await act(async () => {
      await result.current.save("N");
      await result.current.rename(SMART_ID, "Later");
      await result.current.remove(A_ID);
    });
    expect(storedList(store)[0]).toStrictEqual({
      ...UNKNOWN_SMART,
      name: "Later",
    });
  });
});

// ─── telling-and-date-order, Task 11: date orders that cannot apply ──────────

const DATE_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

interface DateSetup {
  /** `null` leaves the field out of the schema. */
  sceneDayType?: "date" | "text" | null;
  isTimelineEnabled?: boolean;
  arrangements?: OrganizerArrangement[];
}

function setDateProject(store: Store, setupOptions: DateSetup = {}): void {
  const {
    sceneDayType = "date",
    isTimelineEnabled = true,
    arrangements = [],
  } = setupOptions;
  store.dispatch(
    setProject({
      id: INTERNAL_ID,
      name: "P",
      rootPath: `/test/workspace/${DIRECTORY_ID}`,
      folders: [{ id: FOLDER_ID, name: "F" }] as never,
      resources: [],
      metadataSchema: {
        groups: [
          {
            id: "g",
            label: "G",
            fields: [
              { key: "storyDate", label: "Event Date", type: "date" },
              { key: "storyEndDate", label: "Event End Date", type: "date" },
              ...(sceneDayType === null
                ? []
                : [
                    { key: "sceneDay", label: "Scene day", type: sceneDayType },
                  ]),
            ],
          },
        ],
      },
      features: { timeline: isTimelineEnabled },
      organizerArrangements: arrangements,
    }),
  );
}

function makeDateStore(setupOptions: DateSetup = {}): Store {
  const store = makeStore();
  setDateProject(store, setupOptions);
  store.dispatch(setSelectedProjectId(INTERNAL_ID));
  return store;
}

const byDate = (key: string): OrganizerArrangement => ({
  id: DATE_ID,
  name: "By date",
  source: { kind: "folder", folderId: FOLDER_ID, scope: "descendants" },
  rows: { kind: "status" },
  columns: { kind: "chronological", key },
});

const LOSSES: Array<[string, string, DateSetup, RegExp]> = [
  ["a deleted field", "sceneDay", { sceneDayType: null }, /no longer exists/],
  [
    "a field changed to another type",
    "sceneDay",
    { sceneDayType: "text" },
    /no longer a date field/,
  ],
  [
    "Event Date with the Timeline fields off",
    "storyDate",
    { isTimelineEnabled: false },
    /ordered by Event Date, and the Timeline fields are off/,
  ],
  [
    "Event End Date with the Timeline fields off",
    "storyEndDate",
    { isTimelineEnabled: false },
    /ordered by Event End Date, and the Timeline fields are off/,
  ],
];

describe("saved date orders that cannot apply (telling-and-date-order SR-17)", () => {
  it.each(LOSSES)(
    "%s: refused with its text, renameable, deletable, stored unchanged",
    async (_what, key, loss, text) => {
      const entry = byDate(key);
      const store = makeDateStore({ ...loss, arrangements: [entry] });
      await loadQueries(store);
      const { result, onApply } = setup(store);
      expect(result.current.availability[DATE_ID]).toMatchObject({
        status: "unavailable",
        message: expect.stringMatching(text),
      });
      let outcome: unknown;
      act(() => {
        outcome = result.current.apply(DATE_ID);
      });
      expect(outcome).toMatchObject({ ok: false });
      expect(onApply).not.toHaveBeenCalled();
      expect(storedList(store)).toEqual([entry]);
      rename.mockResolvedValueOnce({ ok: true, id: DATE_ID });
      await act(async () => {
        await result.current.rename(DATE_ID, "Later");
      });
      expect(storedList(store)).toStrictEqual([{ ...entry, name: "Later" }]);
      del.mockResolvedValueOnce({ ok: true, id: DATE_ID });
      await act(async () => {
        await result.current.remove(DATE_ID);
      });
      expect(storedList(store)).toEqual([]);
    },
  );

  it.each(LOSSES)("%s: usable again when undone", async (_w, key, loss) => {
    const entry = byDate(key);
    const store = makeDateStore({ ...loss, arrangements: [entry] });
    await loadQueries(store);
    const { result, onApply } = setup(store);
    act(() => {
      setDateProject(store, { arrangements: [entry] });
    });
    expect(result.current.availability[DATE_ID]).toEqual({
      status: "available",
    });
    act(() => {
      result.current.apply(DATE_ID);
    });
    expect(onApply).toHaveBeenCalledWith(
      { source: entry.source, rows: entry.rows, columns: entry.columns },
      true,
    );
  });

  it.each(LOSSES)(
    "%s: a remembered one gives way to the whole default with a message",
    async (_what, key, loss, text) => {
      remember(DATE_ID);
      const store = makeDateStore({ ...loss, arrangements: [byDate(key)] });
      await loadQueries(store);
      const { result, onApply } = setup(store);
      await waitFor(() => expect(result.current.notice).not.toBeNull());
      expect(result.current.notice).toMatch(/Showing the default arrangement/);
      expect(result.current.notice).toMatch(text);
      expect(result.current.appliedId).toBeNull();
      expect(onApply).not.toHaveBeenCalled();
      expect(readLastOrganizerArrangementId(DIRECTORY_ID)).toBe(DATE_ID);
    },
  );

  it("reads a project with no stored schema as holding the default date fields", async () => {
    const store = makeStore();
    store.dispatch(
      setProject({
        id: INTERNAL_ID,
        name: "P",
        rootPath: `/test/workspace/${DIRECTORY_ID}`,
        folders: [{ id: FOLDER_ID, name: "F" }] as never,
        resources: [],
        features: { timeline: true },
        organizerArrangements: [byDate("storyDate")],
      }),
    );
    store.dispatch(setSelectedProjectId(INTERNAL_ID));
    await loadQueries(store);
    const { result } = setup(store);
    expect(result.current.availability[DATE_ID]).toEqual({
      status: "available",
    });
  });
});

describe("an open grid whose date order is lost (telling-and-date-order SR-18)", () => {
  function setupPicks(store: Store) {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    );
    return renderHook(() => useOrganizerPicks(FOLDER_ID), { wrapper });
  }

  const SOURCES: Array<["children" | "descendants", OrganizerAxis]> = [
    ["children", "order"],
    ["descendants", "order"],
  ];

  describe.each(LOSSES)("%s", (_what, key, loss) => {
    it.each(SOURCES)(
      "keeps the %s source and the rows, takes the default order, says nothing",
      async (scope, fallback) => {
        const store = makeDateStore();
        await loadQueries(store);
        const { result } = setupPicks(store);
        act(() => {
          result.current.chooseSource({
            kind: "folder",
            folderId: FOLDER_ID,
            scope,
          });
        });
        act(() => {
          result.current.setRowsAxis({ kind: "status" });
          result.current.setColumnsAxis({ kind: "chronological", key });
        });
        const source = result.current.effectiveSource;
        act(() => setDateProject(store, loss));
        expect(result.current.columnsAxis).toBe(fallback);
        expect(result.current.effectiveSource).toEqual(source);
        expect(result.current.rowsAxis).toEqual({ kind: "status" });
        expect(result.current.arrangementMessage).toBeNull();
        expect(result.current.arrangements.notice).toBeNull();
        // The default is unchosen: undoing does not bring the date order back.
        act(() => setDateProject(store));
        expect(result.current.columnsAxis).toBe(fallback);
      },
    );
  });

  it("leaves an applied arrangement stored as it was", async () => {
    const entry = byDate("storyDate");
    const store = makeDateStore({ arrangements: [entry] });
    await loadQueries(store);
    const { result } = setupPicks(store);
    act(() => result.current.selectArrangement(DATE_ID));
    expect(result.current.columnsAxis).toEqual(entry.columns);
    act(() =>
      setDateProject(store, {
        isTimelineEnabled: false,
        arrangements: [entry],
      }),
    );
    expect(result.current.columnsAxis).toBe("order");
    expect(result.current.effectiveSource).toEqual(entry.source);
    expect(result.current.rowsAxis).toEqual(entry.rows);
    expect(storedList(store)).toEqual([entry]);
  });

  it("keeps a custom date order when the Timeline fields are turned off", async () => {
    const store = makeDateStore();
    await loadQueries(store);
    const { result } = setupPicks(store);
    const columns: OrganizerAxis = { kind: "chronological", key: "sceneDay" };
    act(() => result.current.setColumnsAxis(columns));
    act(() => setDateProject(store, { isTimelineEnabled: false }));
    expect(result.current.columnsAxis).toEqual(columns);
  });

  it("does not read a project that is not loaded as a deleted field", () => {
    const store = makeDateStore();
    const { result } = setupPicks(store);
    const columns: OrganizerAxis = { kind: "chronological", key: "sceneDay" };
    act(() => result.current.setColumnsAxis(columns));
    act(() => {
      store.dispatch(setSelectedProjectId("not-loaded"));
    });
    expect(result.current.columnsAxis).toEqual(columns);
  });
});

describe("a renamed field key (D-63)", () => {
  const QUERY_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const byScene: OrganizerArrangement = {
    id: DATE_ID,
    name: "By scene day",
    source: { kind: "folder", folderId: FOLDER_ID, scope: "descendants" },
    rows: { kind: "status" },
    columns: { kind: "chronological", key: "sceneDay" },
  };
  const query: SavedQuery = {
    id: QUERY_ID,
    name: "Dated",
    definition: { op: "exists", field: "sceneDay" },
  };

  async function renameSceneDay(referencesFollowed: boolean) {
    const store = makeDateStore({ arrangements: [byScene] });
    store.dispatch(
      setProject({
        ...selectProject(store.getState(), INTERNAL_ID)!,
        organizerCardBody: { source: "field", fieldKey: "sceneDay" },
      }),
    );
    await loadQueries(store, [query]);
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    );
    const hook = renderHook(() => useOrganizerPicks(FOLDER_ID), { wrapper });
    act(() => hook.result.current.selectArrangement(DATE_ID));
    act(() =>
      hook.result.current.setRowsAxis({ kind: "field", key: "sceneDay" }),
    );
    const schema = structuredClone(
      selectProject(store.getState(), INTERNAL_ID)!.metadataSchema!,
    );
    schema.groups[0].fields[2].key = "story-day";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          schema,
          referencesFollowed,
          referencesNotUpdated: [],
        }),
        { status: 200 },
      ),
    );
    await act(async () => {
      await store.dispatch(
        renameMetadataFieldKey({
          projectId: INTERNAL_ID,
          groupId: "g",
          fieldKey: "sceneDay",
          newKey: "story-day",
        }),
      );
    });
    return { store, hook };
  }

  it("is followed by arrangements, card body, saved queries and the open grid", async () => {
    const { store, hook } = await renameSceneDay(true);
    const rows = { kind: "field", key: "story-day" };
    const columns = { kind: "chronological", key: "story-day" };
    expect(storedList(store)).toEqual([{ ...byScene, columns }]);
    expect(
      selectProject(store.getState(), INTERNAL_ID)!.organizerCardBody,
    ).toEqual({ source: "field", fieldKey: "story-day" });
    expect(store.getState().queries.savedQueries[QUERY_ID].definition).toEqual({
      op: "exists",
      field: "story-day",
    });
    expect(hook.result.current.rowsAxis).toEqual(rows);
    expect(hook.result.current.columnsAxis).toEqual(columns);
  });

  it("changes no reference when they did not resolve to the renamed field", async () => {
    const { store } = await renameSceneDay(false);
    expect(storedList(store)).toEqual([byScene]);
    expect(store.getState().queries.savedQueries[QUERY_ID]).toEqual(query);
  });
});

describe("source guard", () => {
  it("does not call crypto.randomUUID", async () => {
    const spy = vi.spyOn(globalThis.crypto, "randomUUID");
    const store = makeReadyStore([ARR_A]);
    await loadQueries(store);
    add.mockResolvedValueOnce({ ok: true, id: "n" });
    const { result } = setup(store);
    await act(async () => {
      await result.current.save("N");
    });
    expect(spy).not.toHaveBeenCalled();
  });
});
