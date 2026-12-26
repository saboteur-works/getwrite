import { test, expect, type Locator, type Page } from "@playwright/test";

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 412, height: 915 };

const ALL_NUMERIC =
  "Not understood. Write the month as a word, for example 12 March 1847.";

async function openStory(
  page: Page,
  story: string,
  globals = "",
): Promise<void> {
  const query = globals ? `&globals=${globals}` : "";
  await page.goto(
    `/iframe.html?id=querybuilder-filterchip--date-${story}${query}`,
  );
  await expect(page.getByRole("textbox").first()).toBeVisible();
}

function box(page: Page, name: string): Locator {
  return page.getByRole("textbox", { name, exact: true });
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

/** The element is wholly inside the viewport's width and clips nothing. */
async function expectFits(page: Page, target: Locator): Promise<void> {
  const bounds = await target.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
  const isClipped = await target.evaluate(
    (element) => element.scrollWidth > element.clientWidth + 1,
  );
  expect(isClipped).toBe(false);
}

/**
 * "is between" in a builder narrower than its two boxes side by side: the
 * boxes and their messages stay inside the condition (SR-16). 660px is the
 * builder at 1280x800 with both sidebars open.
 */
const NARROW = [
  { name: "a 660px builder", viewport: DESKTOP, width: 660 },
  { name: "a 480px builder", viewport: DESKTOP, width: 480 },
  { name: "phone width", viewport: PHONE, width: null },
];

async function expectWithin(inner: Locator, outer: Locator): Promise<void> {
  const a = await inner.boundingBox();
  const b = await outer.boundingBox();
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  expect(a!.x).toBeGreaterThanOrEqual(b!.x - 0.5);
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x + b!.width + 0.5);
}

for (const layout of NARROW) {
  test.describe(`query date range, ${layout.name}`, () => {
    test.use({ viewport: layout.viewport });

    test("keeps both boxes inside the condition", async ({ page }) => {
      await openStory(page, "between");
      const group = page.getByRole("group", { name: "Filter condition" });
      const container = group.locator("xpath=..");
      if (layout.width !== null) {
        await container.evaluate((element, width) => {
          element.style.width = `${width}px`;
          element.style.boxSizing = "border-box";
          element.style.overflow = "auto";
        }, layout.width);
      }
      const from = box(page, "Event date from");
      const to = box(page, "Event date to");
      await from.fill("12/03/1847");
      await to.fill("12/03/1848");
      await to.press("Enter");
      const messages = page.getByText(ALL_NUMERIC);
      await expect(messages).toHaveCount(2);

      await expectWithin(group, container);
      for (const target of [from, to, messages.first(), messages.last()]) {
        await expectWithin(target, group);
      }
      expect(
        await container.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        ),
      ).toBeLessThanOrEqual(0);
    });
  });
}

const LAYOUTS = [
  { name: "desktop", viewport: DESKTOP, globals: "" },
  { name: "phone width", viewport: PHONE, globals: "" },
  { name: "dark", viewport: DESKTOP, globals: "colorMode:dark" },
];

for (const layout of LAYOUTS) {
  test.describe(`query date boxes, ${layout.name}`, () => {
    test.use({ viewport: layout.viewport });

    test("a single condition takes a typed date on Enter", async ({ page }) => {
      await openStory(page, "single", layout.globals);
      const date = box(page, "Event date");
      await expect(page.getByText("Enter a date.")).toBeVisible();

      await date.pressSequentially("about 4 march 1847");
      await expect(page.getByTestId("stored-value")).toHaveText('""');
      await expect(
        page.getByText("Read as day: c. 4 March 1847. CE. Approximate."),
      ).toBeVisible();

      await date.press("Enter");
      await expect(page.getByTestId("stored-value")).toHaveText(
        '"c. 1847-03-04"',
      );
      await expect(date).toHaveValue("c. 4 March 1847");
      await expectFits(page, date);
    });

    test("both 'between' boxes take dates on leaving", async ({ page }) => {
      await openStory(page, "between", layout.globals);
      const from = box(page, "Event date from");
      const to = box(page, "Event date to");
      await expect(page.getByText("Enter a date.")).toHaveCount(2);

      await from.pressSequentially("480 BCE");
      await to.click();
      await to.pressSequentially("12/03/1847");
      await page.getByRole("button", { name: "Elsewhere" }).click();

      await expect(page.getByTestId("stored-value")).toContainText(
        '"to":"12/03/1847"',
      );
      await expect(from).toHaveValue("480 BCE");
      await expect(to).toHaveValue("12/03/1847");
      const message = page.getByText(ALL_NUMERIC);
      await expect(message).toBeVisible();
      await expectFits(page, from);
      await expectFits(page, to);
      await expectFits(page, message);
      await expectFits(page, page.getByRole("group"));
    });

    test("a bad stored value is shown with a legible message", async ({
      page,
    }) => {
      await openStory(page, "not-understood", layout.globals);
      await expect(box(page, "Event date")).toHaveValue("12/03/1847");
      const message = page.getByText(ALL_NUMERIC);
      await expect(message).toBeVisible();
      await expectFits(page, message);
      expect(await contrastOf(message)).toBeGreaterThanOrEqual(4.5);
      expect(await contrastOf(box(page, "Event date"))).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    test("a non-text stored value is shown as text", async ({ page }) => {
      await openStory(page, "not-text", layout.globals);
      await expect(box(page, "Event date")).toHaveValue("1847");
      await expect(page.getByText("Not understood.")).toBeVisible();
      await box(page, "Event date").focus();
      await page.getByRole("button", { name: "Elsewhere" }).click();
      await expect(page.getByTestId("stored-value")).toHaveText("1847");
    });
  });
}
