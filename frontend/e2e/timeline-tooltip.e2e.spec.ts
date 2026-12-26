import { test, expect, type Locator, type Page } from "@playwright/test";

const STORY = "/iframe.html?id=workarea-timelineview--bce-dates";

const SCHEMES = [
  { name: "light", query: "" },
  { name: "dark", query: "&globals=colorMode:dark" },
] as const;

/** Opens the BCE story at desktop size and hovers a vague item. */
async function hoverVagueItem(page: Page, query: string): Promise<Locator> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${STORY}${query}`);
  await page.getByRole("button", { name: /Siege/ }).hover();
  const tooltip = page.getByTestId("timeline-tooltip");
  await expect(tooltip).toHaveCSS("opacity", "1");
  return tooltip;
}

/** The lowest WCAG contrast of the tooltip's text against its background. */
async function readLowestContrast(tooltip: Locator): Promise<number> {
  return tooltip.evaluate((element) => {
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
    const ratios = Array.from(element.querySelectorAll("*"))
      .filter(
        (child) => child.childElementCount === 0 && child.textContent?.trim(),
      )
      .map((child) => {
        const text = luminance(getComputedStyle(child).color);
        const [high, low] = [text, background].sort((a, b) => b - a);
        return (high + 0.05) / (low + 0.05);
      });
    return Math.min(...ratios);
  });
}

for (const scheme of SCHEMES) {
  test(`timeline tooltip shows on hover, unclipped, in ${scheme.name}`, async ({
    page,
  }) => {
    const tooltip = await hoverVagueItem(page, scheme.query);

    await expect(tooltip).toContainText("c. 146 BCE");
    await expect(tooltip).not.toContainText("DURATION");
    await expect(tooltip).not.toContainText("00:00");
    await expect(tooltip).toBeInViewport({ ratio: 1 });

    // The timeline root hides its overflow, so the tooltip must be inside it.
    const box = (await tooltip.boundingBox())!;
    const root = (await page.locator(".timeline-root").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(root.x);
    expect(box.y).toBeGreaterThanOrEqual(root.y);
    expect(box.x + box.width).toBeLessThanOrEqual(root.x + root.width);
    expect(box.y + box.height).toBeLessThanOrEqual(root.y + root.height);
  });

  test(`timeline tooltip text is legible in ${scheme.name}`, async ({
    page,
  }) => {
    const tooltip = await hoverVagueItem(page, scheme.query);

    expect(await readLowestContrast(tooltip)).toBeGreaterThanOrEqual(4.5);
  });
}
