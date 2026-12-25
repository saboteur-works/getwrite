import { test, expect, type Locator, type Page } from "@playwright/test";

test("metadata sidebar interactive tracks resource name", async ({ page }) => {
  await page.goto("/iframe.html?id=sidebar-metadatasidebar--interactive");

  const resourceNameProbe = page.locator(
    '[data-testid="current-resource-name"]',
  );
  const initialName = await resourceNameProbe.textContent();

  expect(initialName).toContain("Example");
});

test("metadata sidebar default displays resource metadata", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=sidebar-metadatasidebar--default");

  const resourceName = page.locator('[data-testid="resource-name"]');
  await expect(resourceName).toHaveText("Example Text Resource");
});

test("metadata sidebar interactive tracks changes", async ({ page }) => {
  await page.goto("/iframe.html?id=sidebar-metadatasidebar--interactive");

  const lastChangeProbe = page.locator('[data-testid="last-change"]');
  // The first text field, not merely the first input: switches (such as
  // Prose Diagnostics' "Highlight dialogue") are inputs too and cannot be
  // typed into.
  const firstInput = page
    .locator('input[type="text"], input:not([type]), textarea')
    .first();

  await expect(firstInput).toBeVisible();
  const currentValue = await firstInput.inputValue();
  await firstInput.fill(currentValue + " Modified");
  await firstInput.blur();

  await expect(lastChangeProbe).not.toBeEmpty({ timeout: 2000 });
});

const VAGUE_END = "No end is worked out from a date vaguer than a day.";

async function openDateStory(
  page: Page,
  story: string,
  globals = "",
): Promise<void> {
  const query = globals ? `&globals=${globals}` : "";
  await page.goto(`/iframe.html?id=sidebar-metadatasidebar--${story}${query}`);
  await expect(dateBox(page, "Event Date")).toBeVisible();
}

function dateBox(page: Page, name: string): Locator {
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

test("metadata sidebar date typing commits on Enter, not per keystroke", async ({
  page,
}) => {
  await openDateStory(page, "date-fields");
  const stored = page.getByTestId("stored-metadata");
  const box = dateBox(page, "Event Date");

  await box.fill("");
  await box.pressSequentially("4 march 1847");
  await expect(page.getByText("Read as day: 4 March 1847. CE.")).toBeVisible();
  await expect(stored).toContainText('"storyDate":"2024-06-01"');

  await box.press("Enter");
  await expect(stored).toContainText('"storyDate":"1847-03-04"');
  await expect(box).toHaveValue("4 March 1847");
});

test("metadata sidebar worked-out end gives way to a typed end and returns", async ({
  page,
}) => {
  await openDateStory(page, "date-fields");
  const end = dateBox(page, "Event End Date");
  const workedOut = page.getByText(
    "Worked out from the Duration: 2 June 2024.",
  );

  await expect(end).toHaveValue("");
  await expect(workedOut).toBeVisible();

  await end.fill("5 June 2024");
  await end.blur();
  await expect(page.getByTestId("stored-metadata")).toContainText(
    '"storyEndDate":"2024-06-05"',
  );
  await expect(workedOut).not.toBeAttached();

  await end.fill("");
  await end.blur();
  await expect(workedOut).toBeVisible();
});

for (const [size, viewport] of [
  ["desktop", { width: 1280, height: 800 }],
  ["phone width", { width: 412, height: 915 }],
] as const) {
  test.describe(`metadata sidebar date fields at ${size}`, () => {
    test.use({ viewport });

    for (const story of ["date-fields", "vague-start-date", "kept-date-text"]) {
      test(`${story}: boxes and lines fit`, async ({ page }) => {
        await openDateStory(page, story);

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
        for (const name of ["Event Date", "Event End Date"]) {
          const bounds = await dateBox(page, name).boundingBox();
          expect(bounds).not.toBeNull();
          expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(
            viewport.width,
          );
        }
      });
    }

    test("the vaguer-than-a-day line is visible and legible", async ({
      page,
    }) => {
      await openDateStory(page, "vague-start-date");
      const line = page.getByText(VAGUE_END);

      await expect(line).toBeVisible();
      expect(await contrastOf(line)).toBeGreaterThanOrEqual(4.5);
    });
  });
}

test("metadata sidebar date lines are legible in dark", async ({ page }) => {
  await openDateStory(page, "vague-start-date", "colorMode:dark");
  expect(await contrastOf(page.getByText(VAGUE_END))).toBeGreaterThanOrEqual(
    4.5,
  );

  await openDateStory(page, "date-fields", "colorMode:dark");
  expect(
    await contrastOf(page.getByText(/^Worked out from the Duration:/)),
  ).toBeGreaterThanOrEqual(4.5);
});

test("metadata sidebar synopsis input is visible and accepts input", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=sidebar-metadatasidebar--interactive");

  const synopsis = page.getByRole("textbox", { name: "synopsis" });
  await expect(synopsis).toBeVisible();

  await synopsis.fill("A duel at dawn resolves the tension.");
  await synopsis.blur();

  const lastChangeProbe = page.locator('[data-testid="last-change"]');
  await expect(lastChangeProbe).not.toBeEmpty({ timeout: 2000 });
});

test("metadata sidebar duration unit selector works", async ({ page }) => {
  await page.goto("/iframe.html?id=sidebar-metadatasidebar--interactive");

  const unitSelect = page.getByLabel("story-duration-unit");
  await expect(unitSelect).toBeVisible();
  await unitSelect.selectOption("hours");

  const quantityInput = page.getByLabel("story-duration-quantity");
  await quantityInput.fill("2");
  await quantityInput.blur();

  const lastChangeProbe = page.locator('[data-testid="last-change"]');
  await expect(lastChangeProbe).toHaveText("120", { timeout: 2000 });
});

test("collapse: clicking Document header hides synopsis and notes", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=sidebar-metadatasidebar--interactive-collapse",
  );

  const synopsisTextarea = page.getByRole("textbox", { name: "synopsis" });
  await expect(synopsisTextarea).toBeVisible();

  await page.getByRole("button", { name: /document/i }).click();
  await expect(synopsisTextarea).not.toBeAttached();
  await expect(page.getByRole("textbox", { name: "notes" })).not.toBeAttached();
});

test("collapse: clicking Document header again restores synopsis and notes", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=sidebar-metadatasidebar--interactive-collapse",
  );

  const docBtn = page.getByRole("button", { name: /document/i });
  const synopsisTextarea = page.getByRole("textbox", { name: "synopsis" });

  await docBtn.click();
  await expect(synopsisTextarea).not.toBeAttached();

  await docBtn.click();
  await expect(synopsisTextarea).toBeVisible();
});

test("collapse: clicking story timeline header hides all three timeline inputs", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=sidebar-metadatasidebar--interactive-collapse",
  );

  await expect(dateBox(page, "Event Date")).toBeVisible();
  await expect(
    page.getByLabel("story-duration-quantity", { exact: true }),
  ).toBeVisible();
  await expect(dateBox(page, "Event End Date")).toBeVisible();

  await page.getByRole("button", { name: /timeline/i }).click();

  await expect(dateBox(page, "Event Date")).not.toBeAttached();
  await expect(
    page.getByLabel("story-duration-quantity", { exact: true }),
  ).not.toBeAttached();
  await expect(dateBox(page, "Event End Date")).not.toBeAttached();
});

test("collapse: Document and Timeline sections collapse independently", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=sidebar-metadatasidebar--interactive-collapse",
  );

  // Collapse only the Document section
  await page.getByRole("button", { name: /document/i }).click();
  await expect(
    page.getByRole("textbox", { name: "synopsis" }),
  ).not.toBeAttached();

  // Timeline should still be visible
  await expect(dateBox(page, "Event Date")).toBeVisible();
});

test("all-expanded story shows Document and Timeline section headers", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=sidebar-metadatasidebar--all-expanded");

  await expect(page.getByRole("button", { name: /document/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /timeline/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /tags/i })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "synopsis" })).toBeVisible();
});
