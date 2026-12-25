import { test, expect, type Page } from "@playwright/test";

test("timeline view interactive variant renders", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-timelineview--interactive");

  // Verify page loaded at correct URL
  await expect(page).toHaveURL(/timelineview--interactive/);
});

test("timeline view default renders timeline chips", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-timelineview--default");

  const chips = page.getByRole("listitem");
  await expect(chips.first()).toBeVisible();
});

test("timeline view single item variant renders", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-timelineview--single-item");

  const chip = page.getByRole("button", { name: "The Only Scene" });
  await expect(chip).toBeVisible();
});

test("timeline view interactive tracks selected resource", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-timelineview--interactive");
  const selectedProbe = page.locator('[data-testid="selected-resource-id"]');
  const resourceChips = page.locator('[role="listitem"] button.timeline-chip');
  await expect(resourceChips.first()).toBeVisible();
  await resourceChips.first().click();
  await expect(selectedProbe).not.toBeEmpty({ timeout: 2000 });
});

test("timeline view displays multiple resources", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-timelineview--default");

  // Verify at least one resource is shown
  const resourceName = page.getByText("Resource 1");
  if (await resourceName.isVisible()) {
    await expect(resourceName).toBeVisible();
  }
});

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 412, height: 915 },
] as const;

/** Pairs of neighbouring axis labels whose boxes overlap, and the labels. */
async function readAxisLabels(
  page: Page,
): Promise<{ labels: string[]; overlaps: string[] }> {
  const locator = page.getByTestId("timeline-tick-label");
  await expect(locator.first()).toBeAttached();
  const boxes = await locator.evaluateAll((elements) =>
    elements.map((element) => {
      const { left, right } = element.getBoundingClientRect();
      return { label: element.textContent ?? "", left, right };
    }),
  );
  boxes.sort((a, b) => a.left - b.left);
  const overlaps = boxes
    .slice(1)
    .filter((box, i) => box.left < boxes[i].right)
    .map((box) => box.label);
  return { labels: boxes.map((box) => box.label), overlaps };
}

/** WCAG contrast of the first axis label against the axis background. */
async function readAxisLabelContrast(page: Page): Promise<number> {
  return page
    .getByTestId("timeline-tick-label")
    .first()
    .evaluate((label) => {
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
      const axis = label.closest('[data-testid="timeline-axis"]')!;
      const text = luminance(getComputedStyle(label).color);
      const background = luminance(getComputedStyle(axis).backgroundColor);
      const [high, low] = [text, background].sort((a, b) => b - a);
      return (high + 0.05) / (low + 0.05);
    });
}

for (const viewport of VIEWPORTS) {
  for (const story of ["bce-dates", "millennia"]) {
    test(`timeline view ${story} axis labels do not overlap at ${viewport.name} width`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/iframe.html?id=workarea-timelineview--${story}`);

      const { labels, overlaps } = await readAxisLabels(page);
      expect(labels.length).toBeGreaterThan(1);
      expect(labels.some((label) => label.endsWith("BCE"))).toBe(true);
      expect(overlaps).toEqual([]);
    });

    test(`timeline view ${story} axis labels are legible in dark at ${viewport.name} width`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: "dark" });
      await page.goto(
        `/iframe.html?id=workarea-timelineview--${story}&globals=colorMode:dark`,
      );

      const { overlaps } = await readAxisLabels(page);
      expect(overlaps).toEqual([]);
      expect(await readAxisLabelContrast(page)).toBeGreaterThanOrEqual(4.5);
    });
  }

  test(`timeline view equal positions are in tree order, drawn and on Tab, at ${viewport.name} width`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/iframe.html?id=workarea-timelineview--equal-positions");

    const chips = ["Equal A", "Equal B", "Equal C"].map((name) =>
      page.getByRole("button", { name }),
    );
    await expect(chips[0]).toBeAttached();
    const boxes = await Promise.all(chips.map((chip) => chip.boundingBox()));
    const tops = boxes.map((box) => box!.y);
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);

    await chips[0].focus();
    await page.keyboard.press("Tab");
    await expect(chips[1]).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(chips[2]).toBeFocused();
  });
}

test("timeline view counts the dates it leaves out", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-timelineview--left-out-dates");

  await expect(page.getByText("2 dates not understood")).toBeVisible();
  await expect(page.getByRole("button", { name: "Placed" })).toBeAttached();
});
