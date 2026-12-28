import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import OrderComparison, {
  type OrderComparisonProps,
} from "../../components/Timeline/OrderComparison";
import type { AnyResource, Folder } from "../../src/lib/models/types";

const PART_ONE = "a1b2c3d4-e5f6-4890-abcd-ef1234567890";
const CHAPTER = "b2c3d4e5-f6a7-4890-bcde-f12345678901";

const folder = (
  id: string,
  name: string,
  orderIndex: number,
  parentId: string | null = null,
): Folder =>
  ({
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    type: "folder",
    parentId,
    orderIndex,
    createdAt: "2026-01-01T00:00:00.000Z",
  }) as Folder;

const doc = (
  id: string,
  name: string,
  orderIndex: number,
  storyDate: string,
  folderId: string | null = null,
): AnyResource =>
  ({
    id,
    name,
    slug: id,
    type: "text",
    folderId,
    orderIndex,
    createdAt: "2026-01-01T00:00:00.000Z",
    userMetadata: { storyDate },
  }) as AnyResource;

const meta: Meta<typeof OrderComparison> = {
  title: "Timeline/OrderComparison",
  component: OrderComparison,
  args: {
    folders: [
      folder(PART_ONE, "Part One", 0),
      folder(CHAPTER, "Chapter", 1, PART_ONE),
    ],
    documents: [
      doc("alpha", "Alpha", 0, "1847-03-12", PART_ONE),
      doc("bravo", "Bravo", 0, "1847-03-14", CHAPTER),
      doc("charlie", "Charlie", 1, "", CHAPTER),
      doc("delta", "Delta", 2, "1847-03-10"),
      doc("echo", "Echo", 3, "the 1800s"),
      doc("foxtrot", "Foxtrot", 4, "c. 1850"),
    ],
    onSelect: (id: string) => console.log("Selected:", id),
  },
};

export default meta;

type Story = StoryObj<typeof OrderComparison>;

/** Jumps both ways, an undated document and a date that is not understood. */
export const Default: Story = {};

export const NoDocuments: Story = { args: { documents: [], folders: [] } };

/**
 * Names of ordinary length, and one single word too long for any column, in the
 * width the app's main area has at 1280px with both sidebars open (and the full
 * width of a phone, as in the app). Only the long word may break.
 */
export const LongNames: Story = {
  parameters: { layout: "fullscreen" },
  args: {
    folders: [],
    documents: [
      doc("childhood", "Childhood", 0, "1847-03-12"),
      doc("aftermath", "Aftermath", 1, "1847-03-10"),
      doc("interlude", "Interlude", 2, "the winter understood"),
      doc("epilogue", "Epilogue", 3, "1847-09-20"),
      doc("long", "Antidisestablishmentarianismagain", 4, "c. 1850"),
    ],
  },
  render: (args: OrderComparisonProps) => (
    <div
      className="flex h-screen flex-col bg-gw-editor"
      // The preview decorator pads every story by 16px a side; take it back,
      // so that on a phone the comparison is as wide as it is in the app.
      style={{ width: 630, maxWidth: "calc(100% + 32px)", margin: "0 -16px" }}
    >
      <OrderComparison {...args} />
    </div>
  ),
};

/**
 * A full book: 500 documents, one in twenty undated. "Scene 1" is dated last,
 * so its two places are far apart. The comparison scrolls inside its host, as
 * it does in the app.
 */
export const FiveHundredDocuments: Story = {
  args: {
    folders: [],
    documents: Array.from({ length: 500 }, (_, index) => {
      // Fixed arithmetic, so the story is the same on every run.
      const year = index === 0 ? 2300 : 1400 + ((index * 379) % 500);
      return doc(
        `scene-${index + 1}`,
        `Scene ${index + 1}`,
        index,
        index % 20 === 19 ? "" : String(year),
      );
    }),
  },
  render: (args: OrderComparisonProps) => (
    <div className="flex h-screen flex-col bg-gw-editor">
      <OrderComparison {...args} />
    </div>
  ),
};
