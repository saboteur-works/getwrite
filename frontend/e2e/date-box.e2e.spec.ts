import { test, expect, type Locator, type Page } from "@playwright/test";

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 412, height: 915 };

async function openStory(
  page: Page,
  story: string,
  globals = "",
): Promise<Locator> {
  const query = globals ? `&globals=${globals}` : "";
  await page.goto(`/iframe.html?id=common-datebox--${story}${query}`);
  const box = page.getByRole("textbox");
  await expect(box).toBeVisible();
  return box;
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

test.describe("date box at desktop", () => {
  test.use({ viewport: DESKTOP });

  test("typing updates the read-back without committing", async ({ page }) => {
    const box = await openStory(page, "empty");
    await box.pressSequentially("4 March 1847");

    await expect(
      page.getByText("Read as day: 4 March 1847. CE."),
    ).toBeVisible();
    await expect(page.getByTestId("commit-count")).toHaveText("0");
  });

  test("Enter commits once and shows the display form", async ({ page }) => {
    const box = await openStory(page, "empty");
    await box.pressSequentially("about 4 march 1847");
    await box.press("Enter");

    await expect(page.getByTestId("stored-value")).toHaveText(
      '"c. 1847-03-04"',
    );
    await expect(box).toHaveValue("c. 4 March 1847");
    await page.getByRole("button", { name: "Elsewhere" }).click();
    await expect(page.getByTestId("commit-count")).toHaveText("1");
  });

  test("leaving the box commits", async ({ page }) => {
    const box = await openStory(page, "empty");
    await box.pressSequentially("the 1800s");
    await page.getByRole("button", { name: "Elsewhere" }).click();

    await expect(page.getByTestId("commit-count")).toHaveText("1");
    await expect(page.getByTestId("stored-value")).toHaveText('"the 1800s"');
    await expect(page.getByTestId("date-not-understood")).toBeVisible();
  });
});

test.describe("date box and its right-click menu", () => {
  test.use({
    viewport: DESKTOP,
    permissions: ["clipboard-read", "clipboard-write"],
  });

  test("pasting over selected text replaces it, uncommitted", async ({
    page,
  }) => {
    const box = await openStory(page, "empty");
    await box.pressSequentially("1847-03-12");
    await page.evaluate(() => navigator.clipboard.writeText("1850"));
    await box.selectText();
    await box.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Paste" }).click();

    await expect(box).toHaveValue("1850");
    await expect(box).toBeFocused();
    await expect(page.getByTestId("commit-count")).toHaveText("0");
    await box.press("Enter");
    await expect(page.getByTestId("stored-value")).toHaveText('"1850"');
    await expect(page.getByTestId("commit-count")).toHaveText("1");
  });

  test("cutting takes the selected text", async ({ page }) => {
    const box = await openStory(page, "empty");
    await box.pressSequentially("1847");
    await box.selectText();
    await box.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Cut" }).click();

    await expect(box).toHaveValue("");
    await expect(box).toBeFocused();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "1847",
    );
    await expect(page.getByTestId("commit-count")).toHaveText("0");
  });

  test("closing the menu, then leaving, commits once", async ({ page }) => {
    const box = await openStory(page, "empty");
    await box.pressSequentially("the 1800s");
    await box.click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("menu")).toBeHidden();
    await expect(box).toBeFocused();
    await expect(box).toHaveValue("the 1800s");
    await expect(page.getByTestId("commit-count")).toHaveText("0");
    await page.getByRole("button", { name: "Elsewhere" }).click();
    await expect(page.getByTestId("commit-count")).toHaveText("1");
    await expect(page.getByTestId("stored-value")).toHaveText('"the 1800s"');
  });
});

test.describe("date box on a phone", () => {
  test.use({ viewport: PHONE });

  for (const story of ["kept-text", "approximate-bce-decade", "with-note"]) {
    test(`${story} does not overflow sideways`, async ({ page }) => {
      const box = await openStory(page, story);

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const bounds = await box.boundingBox();
      expect(bounds).not.toBeNull();
      expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(
        PHONE.width,
      );
    });
  }
});

test.describe("date box in dark", () => {
  test.use({ viewport: DESKTOP });

  test("the read-back is legible", async ({ page }) => {
    await openStory(page, "day", "colorMode:dark");
    const readBack = page.getByText("Read as day: 12 March 1847. CE.");

    await expect(readBack).toBeVisible();
    expect(await contrastOf(readBack)).toBeGreaterThanOrEqual(4.5);
  });

  test("the message is legible and said in words with an icon", async ({
    page,
  }) => {
    await openStory(page, "kept-text", "colorMode:dark");
    const message = page.getByText(/^Not understood\./);

    await expect(message).toBeVisible();
    await expect(page.getByTestId("date-not-understood")).toBeVisible();
    expect(await contrastOf(message)).toBeGreaterThanOrEqual(4.5);
  });
});
