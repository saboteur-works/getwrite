import { test, expect, type Locator, type Page } from "@playwright/test";

// flexible-dates, Task 16 (SR-8, SR-11). The story replaces `fetch` for the
// folder-metadata route and records each write it receives.

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 412, height: 915 };

async function openFolder(page: Page, globals = ""): Promise<Locator> {
  const query = globals ? `&globals=${globals}` : "";
  await page.goto(
    `/iframe.html?id=sidebar-foldermetadatasection--folder-view&viewMode=story${query}`,
  );
  const box = page.getByRole("textbox", { name: "Founded" });
  await expect(box).toHaveValue("12 March 1847");
  return box;
}

function writes(page: Page): Promise<unknown[]> {
  return page.evaluate(
    () =>
      (window as Window & { folderMetadataWrites?: unknown[] })
        .folderMetadataWrites ?? [],
  );
}

/** WCAG contrast of an element's text against the background behind it. */
async function contrastOf(target: Locator): Promise<number> {
  return target.evaluate((element) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no canvas context");
    const readRgba = (colour: string): number[] => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data);
    };
    let background = [255, 255, 255, 255];
    for (let node: Element | null = element; node; node = node.parentElement) {
      const rgba = readRgba(getComputedStyle(node).backgroundColor);
      if (rgba[3] === 255) {
        background = rgba;
        break;
      }
    }
    const luminance = (rgba: number[]): number => {
      const [r, g, b] = rgba.slice(0, 3).map((channel) => {
        const s = channel / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const text = luminance(readRgba(getComputedStyle(element).color));
    const behind = luminance(background);
    return (Math.max(text, behind) + 0.05) / (Math.min(text, behind) + 0.05);
  });
}

/** The box, its label and its read-back are inside the window and legible. */
async function expectFitsAndLegible(
  page: Page,
  box: Locator,
  width: number,
): Promise<void> {
  const label = page.getByText("Founded", { exact: true });
  const readBack = page.getByText("Read as day: 12 March 1847. CE.");
  for (const part of [label, box, readBack]) {
    await part.scrollIntoViewIfNeeded();
    await expect(part).toBeVisible();
    const bounds = await part.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(width);
  }
  expect(await contrastOf(label)).toBeGreaterThanOrEqual(4.5);
  expect(await contrastOf(readBack)).toBeGreaterThanOrEqual(4.5);
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("pressing Save straight from a focused box saves the typed value once", async ({
  page,
}) => {
  const box = await openFolder(page);
  const save = page.getByRole("button", { name: "Save folder metadata" });
  await expect(save).toBeDisabled();

  await box.fill("");
  await box.pressSequentially("4 March 1847");
  await expect(box).toBeFocused();
  // A real pointer press, with no blur or Enter first.
  await save.click();

  await expect(page.getByText("Saved.")).toBeVisible();
  await expect(box).toHaveValue("4 March 1847");
  await expect(save).toBeDisabled();
  expect(await writes(page)).toEqual([
    expect.objectContaining({
      metadata: { fieldValues: { founded: "1847-03-04" } },
    }),
  ]);
});

for (const [name, viewport, globals] of [
  ["desktop", DESKTOP, ""],
  ["phone width", PHONE, ""],
  ["dark", DESKTOP, "colorMode:dark"],
] as const) {
  test.describe(`folder date field at ${name}`, () => {
    test.use({ viewport });

    test("the section fits and is legible", async ({ page }) => {
      const box = await openFolder(page, globals);
      await expectFitsAndLegible(page, box, viewport.width);
    });
  });
}
