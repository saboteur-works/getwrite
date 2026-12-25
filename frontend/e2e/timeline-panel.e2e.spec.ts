import { test, expect, type Locator, type Page } from "@playwright/test";

const STORY = "/iframe.html?id=timeline-timeline--why-is-it-here";

const DESKTOP = { width: 1280, height: 800 } as const;
const PHONE = { width: 412, height: 915 } as const;

/** Opens the story and returns one of its items. */
async function openStory(
  page: Page,
  viewport: { width: number; height: number },
  query = "",
): Promise<Locator> {
  await page.setViewportSize(viewport);
  await page.goto(`${STORY}${query}`);
  const item = page.getByRole("button", { name: /^A Night/ });
  await expect(item).toBeAttached();
  return item;
}

/** The panel for the night item, open with its content and the selection. */
async function expectNightPanel(page: Page): Promise<Locator> {
  const panel = page.getByRole("dialog", { name: "A Night" });
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  await expect(panel).toContainText("c. 1 June 1850, 21:30");
  await expect(panel).toContainText(
    "Placed at 1 June 1850, 21:30, the start of the minute",
  );
  await expect(panel).toContainText("BCE comes before CE.");
  await expect(page.getByTestId("selected-resource-id")).toHaveText("time");
  return panel;
}

/** The lowest WCAG contrast of the panel's text against its background. */
async function readLowestContrast(panel: Locator): Promise<number> {
  return panel.evaluate((element) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const luminance = (color: string): number => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(
        context.getImageData(0, 0, 1, 1).data.slice(0, 3),
      ).map((channel) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const background = luminance(getComputedStyle(element).backgroundColor);
    const ratios = Array.from(element.querySelectorAll("h2, p, button")).map(
      (child) => {
        const text = luminance(getComputedStyle(child).color);
        const [high, low] = [text, background].sort((a, b) => b - a);
        return (high + 0.05) / (low + 0.05);
      },
    );
    return Math.min(...ratios);
  });
}

for (const key of ["Enter", "Space"]) {
  test(`timeline panel opens on ${key} and Escape returns focus`, async ({
    page,
  }) => {
    const item = await openStory(page, DESKTOP);
    await item.focus();
    await page.keyboard.press(key);
    const panel = await expectNightPanel(page);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(item).toBeFocused();
  });
}

test("timeline panel opens on click, stays, and its button returns focus", async ({
  page,
}) => {
  const item = await openStory(page, DESKTOP);
  await item.click();
  const panel = await expectNightPanel(page);

  await page.mouse.move(0, 0);
  await page.mouse.click(5, 5);
  await expect(panel).toBeVisible();

  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toBeHidden();
  await expect(item).toBeFocused();
});

test.describe("timeline panel by touch", () => {
  test.use({ hasTouch: true });

  test("opens on tap and fits a 412 wide viewport", async ({ page }) => {
    const item = await openStory(page, PHONE);
    await item.tap();
    const panel = await expectNightPanel(page);
    await expect(panel).toBeInViewport({ ratio: 1 });

    const sideways = await panel.evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    );
    expect(sideways).toBeLessThanOrEqual(0);
    // The stacked tooltip that a tap would leave behind is dismissed.
    await expect(page.getByTestId("timeline-tooltip")).toHaveCSS(
      "opacity",
      "0",
    );

    await panel.getByRole("button", { name: "Close" }).tap();
    await expect(panel).toBeHidden();
    await expect(item).toBeFocused();
  });
});

const SCHEMES = [
  { name: "light", query: "" },
  { name: "dark", query: "&globals=colorMode:dark" },
] as const;

for (const scheme of SCHEMES) {
  test(`timeline panel is legible at desktop size in ${scheme.name}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme.name });
    const item = await openStory(page, DESKTOP, scheme.query);
    await item.click();
    const panel = await expectNightPanel(page);

    await expect(panel).toBeInViewport({ ratio: 1 });
    expect(await readLowestContrast(panel)).toBeGreaterThanOrEqual(4.5);
  });
}
