import React from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Provider, useSelector } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import TimelineView from "../../components/WorkArea/Views/TimelineView";
import projectReducer from "../../src/store/projectsSlice";
import resourcesReducer from "../../src/store/resourcesSlice";
import revisionsReducer from "../../src/store/revisionsSlice";
import editorConfigReducer from "../../src/store/editorConfigSlice";
import type { StoredProject } from "../../src/store/projectsSlice";
import type { AnyResource, Folder } from "../../src/lib/models/types";

const FOLDER_A = "a1b2c3d4-e5f6-4890-abcd-ef1234567890";
const FOLDER_B = "b2c3d4e5-f6a7-4890-bcde-f12345678901";

const SCENE_1 = "c3d4e5f6-a7b8-4890-cdef-123456789012";
const SCENE_2 = "d4e5f6a7-b8c9-4890-def0-234567890123";
const SCENE_3 = "e5f6a7b8-c9d0-4890-ef01-345678901234";
const SCENE_4 = "f6a7b8c9-d0e1-4890-f012-456789012345";

function makeStore(resources: AnyResource[], folders: Folder[] = []) {
  return configureStore({
    reducer: {
      projects: projectReducer,
      resources: resourcesReducer,
      revisions: revisionsReducer,
      editorConfig: editorConfigReducer,
    },
    preloadedState: {
      projects: {
        selectedProjectId: "story-proj",
        projects: {
          "story-proj": {
            id: "story-proj",
            name: "The Clockwork King",
            rootPath: "/example",
            folders: [],
            resources: resources.map((r: any) => ({ id: r.id, name: r.name })),
          } as StoredProject,
        },
      },
      resources: {
        selectedResourceId: null,
        resources,
        folders,
        suppressNextViewAutoSwitch: false,
      },
    },
  });
}

const meta: Meta<typeof TimelineView> = {
  title: "WorkArea/TimelineView",
  component: TimelineView,
};

export default meta;

type Story = StoryObj<typeof TimelineView>;

const baseResource = (
  id: string,
  name: string,
  storyDate: string,
  folderId?: string,
): AnyResource =>
  ({
    id,
    slug: name.toLowerCase().replace(/\s/g, "-"),
    name,
    type: "text" as const,
    folderId: folderId ?? null,
    createdAt: new Date().toISOString(),
    orderIndex: 0,
    userMetadata: { storyDate },
  }) as AnyResource;

export const Default: Story = {
  render: () => {
    const store = makeStore(
      [
        baseResource(SCENE_1, "Prologue: The Storm", "2024-01-03", FOLDER_A),
        baseResource(SCENE_2, "Chapter 1: Arrival", "2024-01-10", FOLDER_A),
        baseResource(SCENE_3, "Chapter 2: The Market", "2024-01-18", FOLDER_B),
        baseResource(
          SCENE_4,
          "Chapter 3: Confrontation",
          "2024-02-02",
          FOLDER_B,
        ),
      ],
      [
        {
          id: FOLDER_A,
          slug: "act-one",
          name: "Act One",
          type: "folder" as const,
          createdAt: new Date().toISOString(),
        } as Folder,
        {
          id: FOLDER_B,
          slug: "act-two",
          name: "Act Two",
          type: "folder" as const,
          createdAt: new Date().toISOString(),
        } as Folder,
      ],
    );
    return (
      <Provider store={store}>
        <div className="p-4 bg-gw-editor min-h-screen">
          <TimelineView />
        </div>
      </Provider>
    );
  },
};

export const NoStoryDates: Story = {
  render: () => {
    const store = makeStore([
      {
        id: SCENE_1,
        slug: "ch1",
        name: "Chapter 1",
        type: "text" as const,
        folderId: null,
        createdAt: new Date().toISOString(),
        userMetadata: {},
      } as AnyResource,
      {
        id: SCENE_2,
        slug: "ch2",
        name: "Chapter 2",
        type: "text" as const,
        folderId: null,
        createdAt: new Date().toISOString(),
        userMetadata: {},
      } as AnyResource,
    ]);
    return (
      <Provider store={store}>
        <div className="p-4 bg-gw-editor min-h-screen">
          <TimelineView />
        </div>
      </Provider>
    );
  },
};

export const SingleItem: Story = {
  render: () => {
    const store = makeStore([
      baseResource(SCENE_1, "The Only Scene", "2024-06-21"),
    ]);
    return (
      <Provider store={store}>
        <div className="p-4 bg-gw-editor min-h-screen">
          <TimelineView />
        </div>
      </Provider>
    );
  },
};

/** A view over scenes with these dates, listed in tree order. */
function renderDates(dates: ReadonlyArray<readonly [string, string]>) {
  const store = makeStore(
    dates.map(([name, storyDate], index) => ({
      ...baseResource(`story-date-${index}`, name, storyDate),
      orderIndex: index,
    })),
  );
  return (
    <Provider store={store}>
      <div className="p-4 bg-gw-editor min-h-screen">
        <TimelineView />
      </div>
    </Provider>
  );
}

export const BceDates: Story = {
  render: () =>
    renderDates([
      ["Founding", "200 BCE"],
      ["Siege", "c. 146 BCE"],
      ["Ides", "15 March 44 BCE"],
    ]),
};

export const Millennia: Story = {
  render: () =>
    renderDates([
      ["First City", "3000 BCE"],
      ["Old Empire", "c. 500 BCE"],
      ["Conquest", "1066-10-14"],
      ["Far Future", "4000"],
    ]),
};

/** The store holds the equal dates in the reverse of their tree order. */
export const EqualPositions: Story = {
  render: () => {
    const scenes = ["Equal A", "Equal B", "Equal C"].map((name, index) => ({
      ...baseResource(`equal-${index}`, name, "1847-03-04"),
      orderIndex: index,
    }));
    const later = {
      ...baseResource("later", "Later", "1847-05-01"),
      orderIndex: 3,
    };
    const store = makeStore([later, ...scenes.reverse()]);
    return (
      <Provider store={store}>
        <div className="p-4 bg-gw-editor min-h-screen">
          <TimelineView />
        </div>
      </Provider>
    );
  },
};

export const LeftOutDates: Story = {
  render: () =>
    renderDates([
      ["Placed", "1847-03-04"],
      ["Kept Text", "the 1800s"],
      ["Numeric", "03/04/1850"],
    ]),
};

export const Interactive: Story = {
  render: () => {
    const store = makeStore(
      [
        baseResource(SCENE_1, "Prologue: The Storm", "2024-01-03", FOLDER_A),
        baseResource(SCENE_2, "Chapter 1: Arrival", "2024-01-10", FOLDER_A),
        baseResource(SCENE_3, "Chapter 2: The Market", "2024-01-18", FOLDER_B),
      ],
      [
        {
          id: FOLDER_A,
          slug: "act-one",
          name: "Act One",
          type: "folder" as const,
          createdAt: new Date().toISOString(),
        } as Folder,
        {
          id: FOLDER_B,
          slug: "act-two",
          name: "Act Two",
          type: "folder" as const,
          createdAt: new Date().toISOString(),
        } as Folder,
      ],
    );

    const Wrapper = () => {
      const selectedId = useSelector(
        (state: any) => state.resources.selectedResourceId,
      );
      return (
        <div className="p-4 bg-gw-editor min-h-screen">
          <TimelineView />
          <div
            data-testid="selected-resource-id"
            aria-hidden
            style={{ display: "none" }}
          >
            {selectedId ?? ""}
          </div>
        </div>
      );
    };

    return (
      <Provider store={store}>
        <Wrapper />
      </Provider>
    );
  },
};

/** Reads the selection out of the store, for the browser tests. */
function SelectedProbe() {
  const selectedId = useSelector(
    (state: { resources: { selectedResourceId: string | null } }) =>
      state.resources.selectedResourceId,
  );
  return (
    <div data-testid="selected-resource-id" aria-hidden className="hidden">
      {selectedId ?? ""}
    </div>
  );
}

/**
 * Folders, a subfolder, jumps both ways, an undated document and a date that is
 * not understood, for the order comparison.
 */
export const Comparison: Story = {
  render: () => {
    const folderOf = (
      id: string,
      name: string,
      orderIndex: number,
      parentId: string | null = null,
    ) =>
      ({
        id,
        slug: name.toLowerCase().replace(/\s/g, "-"),
        name,
        type: "folder" as const,
        parentId,
        orderIndex,
        createdAt: new Date().toISOString(),
      }) as Folder;
    const at = (
      id: string,
      name: string,
      orderIndex: number,
      storyDate: string,
      folderId?: string,
    ) => ({ ...baseResource(id, name, storyDate, folderId), orderIndex });
    const store = makeStore(
      [
        at("doc-alpha", "Alpha", 0, "1847-03-12", FOLDER_A),
        at("doc-bravo", "Bravo", 0, "1847-03-14", FOLDER_B),
        at("doc-charlie", "Charlie", 1, "", FOLDER_B),
        at("doc-delta", "Delta", 1, "1847-03-10"),
        at("doc-echo", "Echo", 2, "the 1800s"),
        at("doc-foxtrot", "Foxtrot", 3, "1847-03-13"),
      ],
      [
        folderOf(FOLDER_A, "Part One", 0),
        folderOf(FOLDER_B, "Chapter", 1, FOLDER_A),
      ],
    );
    return (
      <Provider store={store}>
        <div className="flex h-screen flex-col bg-gw-editor">
          <TimelineView />
          <SelectedProbe />
        </div>
      </Provider>
    );
  },
};

/**
 * A chart wider and taller than the window, with undated documents and one
 * date that is not understood, in a host of fixed height.
 */
export const NoDateGroup: Story = {
  render: () => {
    // Equal dates stack in one row, more than a phone-height window can hold.
    const dated = Array.from({ length: 40 }, (_, index) => ({
      ...baseResource(`dated-${index}`, `Dated ${index + 1}`, "1847-03-04"),
      orderIndex: index,
    }));
    const undated = [
      ["loose-a", "Loose Notes", ""],
      ["loose-b", "Kept Text", "the 1800s"],
      ["loose-c", "A Portrait", ""],
    ].map(([id, name, storyDate], index) => ({
      ...baseResource(id, name, storyDate),
      orderIndex: dated.length + index,
    }));
    const store = makeStore([...dated, ...undated]);
    return (
      <Provider store={store}>
        <div className="flex h-screen flex-col bg-gw-editor">
          <TimelineView />
          <SelectedProbe />
        </div>
      </Provider>
    );
  },
};
