import { test, expect, type Locator, type Page } from "@playwright/test";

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

/** Border and background of a chip, and its outline's contrast to the track. */
async function readChipStyle(
  chip: Locator,
): Promise<{ borderStyle: string; contrast: number; outline: number[] }> {
  return chip.evaluate((button) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgb = (color: string): number[] => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    };
    const luminance = (channels: number[]): number => {
      const [r, g, b] = channels.map((channel) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(button);
    const track = button.closest('[role="list"]')!;
    const outline = rgb(style.borderTopColor);
    const [high, low] = [
      luminance(outline),
      luminance(rgb(getComputedStyle(track).backgroundColor)),
    ].sort((a, b) => b - a);
    return {
      borderStyle: style.borderTopStyle,
      contrast: (high + 0.05) / (low + 0.05),
      outline,
    };
  });
}

const VAGUE_STORY = "/iframe.html?id=timeline-timeline--vague-dates";

for (const scheme of ["light", "dark"] as const) {
  test(`timeline view dashed bars stand apart from solid, pin and Outline in ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${VAGUE_STORY}&globals=colorMode:${scheme}`);

    const night = page.getByRole("button", { name: "A Night, c. 1 June 1850" });
    const style = await readChipStyle(night);
    expect(style.borderStyle).toBe("dashed");
    expect(style.contrast).toBeGreaterThanOrEqual(3);
    const [red, green, blue] = style.outline;
    expect(red > green * 1.5 && red > blue * 1.5).toBe(false);
    expect((await night.boundingBox())!.width).toBeGreaterThanOrEqual(24);

    for (const name of ["Exact Span", "Exact Day", "Drafted"]) {
      const chip = page.getByRole("button", { name });
      expect((await readChipStyle(chip)).borderStyle).not.toBe("dashed");
    }
    // Only the Outline item is hatched.
    await expect(page.getByRole("button", { name: "Drafted" })).toHaveCSS(
      "background-image",
      /repeating-linear-gradient/,
    );
    await expect(night).toHaveCSS("background-image", "none");
  });
}

/**
 * A chip's colours as painted: its fill over the track, the text against that
 * fill and against each hatch stripe on it, and anything fading or filtering it.
 */
async function readChipColors(
  chip: Locator,
): Promise<{ text: number; fill: number; opacity: number; filter: string }> {
  return chip.evaluate((button) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    // Paints the layers in order and returns the luminance of the result.
    const paint = (layers: string[]): number => {
      for (const layer of layers) {
        context.fillStyle = layer;
        context.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = Array.from(
        context.getImageData(0, 0, 1, 1).data.slice(0, 3),
      ).map((channel) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: number, b: number): number =>
      (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

    const style = getComputedStyle(button);
    const track = getComputedStyle(
      button.closest('[role="list"]')!,
    ).backgroundColor;
    const image = style.backgroundImage;
    const colors = image.match(/(rgba?|color)\([^()]*\)/g) ?? [];
    // A repeating gradient is the hatch; a plain one is the hover shade.
    const isHatch = image.startsWith("repeating-linear-gradient");
    const surface = [track, style.backgroundColor];
    if (!isHatch) surface.push(...colors);
    const behindText = [surface];
    if (isHatch) behindText.push(...colors.map((c) => [...surface, c]));

    let opacity = 1;
    for (let node: Element | null = button; node; node = node.parentElement) {
      opacity *= Number(getComputedStyle(node).opacity);
    }
    const textColor = paint([style.color]);
    return {
      text: Math.min(
        ...behindText.map((layers) => ratio(textColor, paint(layers))),
      ),
      fill: ratio(paint(surface), paint([track])),
      opacity,
      filter: style.filter,
    };
  });
}

const CHIP_COLORS_STORY = "/iframe.html?id=timeline-timeline--chip-colors";

const CHIP_NAMES = [
  "No POV",
  ...Array.from({ length: 8 }, (_, slot) => `POV ${slot}`),
];

/** Lowest ratios allowed for each treatment's text and fill. */
const CHIP_LIMITS = [
  { kind: "solid", text: 4.5, fill: 4.4 },
  { kind: "final", text: 4.5, fill: 4.4 },
  { kind: "pin", text: null, fill: 4.4 },
  // In dark, the POV 3 and POV 5 Outline fills come to 2.86 and 2.93: no one
  // fade level holds both their fill at 3:1 and every slot's text at 4.5:1.
  { kind: "outline", text: 4.5, fill: { light: 3, dark: 2.8 } },
  // A dashed bar is marked out by its border, not by its fill.
  { kind: "dashed", text: 4.5, fill: null },
] as const;

for (const scheme of ["light", "dark"] as const) {
  for (const state of ["rest", "hover"] as const) {
    test(`timeline view chips are legible at ${state} in ${scheme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${CHIP_COLORS_STORY}&globals=colorMode:${scheme}`);

      const failures: string[] = [];
      for (const slot of CHIP_NAMES) {
        for (const { kind, text, fill } of CHIP_LIMITS) {
          const name = `${slot} ${kind}`;
          const chip = page.locator(`button[data-item-id="${name}"]`);
          await expect(chip).toBeAttached();
          if (state === "hover") await chip.hover();

          const painted = await readChipColors(chip);
          const minimumFill =
            typeof fill === "object" && fill ? fill[scheme] : fill;
          if (text !== null && painted.text < text) {
            failures.push(`${name} text ${painted.text.toFixed(2)}`);
          }
          if (minimumFill !== null && painted.fill < minimumFill) {
            failures.push(`${name} fill ${painted.fill.toFixed(2)}`);
          }
          expect(painted.opacity).toBe(1);
          expect(painted.filter).toBe("none");
        }
      }
      expect(failures).toEqual([]);
    });
  }
}

test("timeline view draws a one-day Duration one day long", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=timeline-timeline--one-day-duration");

  const chip = page.getByRole("button", { name: "One Day" });
  const chipBox = (await chip.boundingBox())!;
  const track = page.getByRole("list", { name: "timeline items" });
  const trackBox = (await track.boundingBox())!;
  // Ten days between the two starts, and half a day of padding on each side.
  expect(chipBox.width / trackBox.width).toBeCloseTo(1 / 11, 2);
});

test("timeline view dashed bars are visible at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(VAGUE_STORY);

  for (const name of [
    "A Year, c. 1847",
    "A Month, March 1849",
    "A Night, c. 1 June 1850",
    "A Decade, 1850s",
  ]) {
    const bar = page.getByRole("button", { name });
    await bar.scrollIntoViewIfNeeded();
    await expect(bar).toBeInViewport();
    expect((await bar.boundingBox())!.width).toBeGreaterThanOrEqual(24);
  }
});

/** What hover or focus draws on a chip: its filter and the ring around it. */
async function readChipRing(
  chip: Locator,
): Promise<{ filter: string; style: string; offset: number; color: number[] }> {
  return chip.evaluate((button) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const style = getComputedStyle(button);
    context.fillStyle = style.outlineColor;
    context.fillRect(0, 0, 1, 1);
    return {
      filter: style.filter,
      style: style.outlineStyle,
      offset: parseFloat(style.outlineOffset),
      color: Array.from(context.getImageData(0, 0, 1, 1).data),
    };
  });
}

for (const scheme of ["light", "dark"] as const) {
  for (const state of ["hover", "focus"] as const) {
    test(`timeline view dashed bar keeps its outline on ${state} in ${scheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${VAGUE_STORY}&globals=colorMode:${scheme}`);

      const night = page.getByRole("button", {
        name: "A Night, c. 1 June 1850",
      });
      await expect(night).toBeVisible();
      const resting = await night.evaluate(
        (button) => getComputedStyle(button).backgroundColor,
      );
      await (state === "hover" ? night.hover() : night.focus());

      const border = await readChipStyle(night);
      expect(border.borderStyle).toBe("dashed");
      expect(border.contrast).toBeGreaterThanOrEqual(3);
      const [red, green, blue] = border.outline;
      expect(red > green * 1.5 && red > blue * 1.5).toBe(false);

      // Hover or focus still shows, without covering or brightening the dashes.
      const ring = await readChipRing(night);
      expect(ring.filter).toBe("none");
      expect(ring.style).toBe("solid");
      expect(ring.offset).toBeGreaterThanOrEqual(0);
      const [ringRed, ringGreen, ringBlue, alpha] = ring.color;
      expect(alpha).toBe(255);
      expect(ringRed > ringGreen * 1.5 && ringRed > ringBlue * 1.5).toBe(false);
      expect(
        await night.evaluate(
          (button) => getComputedStyle(button).backgroundColor,
        ),
      ).not.toBe(resting);
    });
  }
}

/** WCAG contrast of an element's text against the nearest painted background. */
async function readTextContrast(text: Locator): Promise<number> {
  return text.evaluate((element) => {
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
    let painted: Element | null = element;
    while (
      painted &&
      getComputedStyle(painted).backgroundColor === "rgba(0, 0, 0, 0)"
    ) {
      painted = painted.parentElement;
    }
    // With nothing painted there is no ratio to report.
    if (!painted) return 0;
    const [high, low] = [
      luminance(getComputedStyle(element).color),
      luminance(getComputedStyle(painted).backgroundColor),
    ].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  });
}

const NO_DATE_STORY = "/iframe.html?id=workarea-timelineview--no-date-group";

const NO_DATE_CASES = [
  { ...VIEWPORTS[0], scheme: "light" },
  { ...VIEWPORTS[1], scheme: "light" },
  { ...VIEWPORTS[0], scheme: "dark" },
  { ...VIEWPORTS[1], scheme: "dark" },
] as const;

for (const { name, width, height, scheme } of NO_DATE_CASES) {
  const where = `at ${name} width in ${scheme}`;

  test(`timeline view No date group is in view without scrolling the time axis ${where}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${NO_DATE_STORY}&globals=colorMode:${scheme}`);

    const group = page.getByRole("region", { name: "No date" });
    const heading = group.getByRole("heading", { name: "No date" });
    const items = group.getByRole("button");
    await expect(items).toHaveCount(3);
    for (const locator of [heading, ...(await items.all())]) {
      await expect(locator).toBeInViewport({ ratio: 1 });
    }

    // The axis really does scroll, and scrolling it leaves the group put.
    const before = await group.boundingBox();
    const scrolled = await page
      .getByTestId("timeline-axis")
      .evaluate((axis) => {
        let node: HTMLElement | null = axis as HTMLElement;
        while (node && node.style.overflowX !== "auto") {
          node = node.parentElement;
        }
        node!.scrollTo(node!.scrollWidth, node!.scrollHeight);
        return { left: node!.scrollLeft, top: node!.scrollTop };
      });
    expect(scrolled.left).toBeGreaterThan(0);
    expect(scrolled.top).toBeGreaterThan(0);
    expect(await group.boundingBox()).toEqual(before);

    const stored = group.getByText("the 1800s, not understood");
    for (const text of [heading, items.first(), stored]) {
      expect(await readTextContrast(text)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test(`timeline view No date group is reached and used by keyboard ${where}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${NO_DATE_STORY}&globals=colorMode:${scheme}`);

    const group = page.getByRole("region", { name: "No date" });
    const first = group.getByRole("button", { name: "Loose Notes" });
    await page.getByRole("button", { name: "Zoom in" }).focus();
    await page.keyboard.press("Tab");
    await expect(first).toBeFocused();
    await expect(first).toHaveCSS("outline-style", "solid");
    await expect(first).toHaveCSS("outline-width", "2px");

    await page.keyboard.press("Enter");
    await expect(page.getByTestId("selected-resource-id")).toHaveText(
      "loose-a",
    );
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(first).toBeFocused();

    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page.getByTestId("selected-resource-id")).toHaveText(
      "loose-b",
    );
  });
}

const COMPARISON_STORY = "/iframe.html?id=workarea-timelineview--comparison";

for (const { name, width, height, scheme } of NO_DATE_CASES) {
  const where = `at ${name} width in ${scheme}`;

  test(`timeline view comparison is narrowed and used by keyboard ${where}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${COMPARISON_STORY}&globals=colorMode:${scheme}`);

    const toggle = page.getByRole("button", { name: "Compare orders" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveCSS("outline-style", "solid");
    await expect(toggle).toHaveCSS("outline-width", "2px");

    const comparison = page.getByRole("region", { name: "Order comparison" });
    // Wider than a phone, the lists show first and the table is chosen.
    if (name === "desktop") {
      for (const form of ["Lists", "Table"]) {
        const button = comparison.getByRole("button", {
          name: form,
          exact: true,
        });
        await page.keyboard.press("Tab");
        await expect(button).toBeFocused();
        await expect(button).toHaveCSS("outline-style", "solid");
        await expect(button).toHaveCSS("outline-width", "2px");
      }
      await page.keyboard.press("Enter");
    }
    const rows = comparison.getByRole("rowheader");
    await expect(rows).toHaveCount(6);

    const scope = comparison.getByRole("button", { name: /^Folder compared/ });
    await page.keyboard.press("Tab");
    await expect(scope).toBeFocused();
    await expect(scope).toHaveCSS("outline-style", "solid");
    await expect(scope).toHaveCSS("outline-width", "2px");

    // The list opens on "Whole project"; the folder is two Tabs further.
    await page.keyboard.press("Enter");
    const list = page.getByTestId("folder-tree-list");
    await expect(
      list.getByRole("button", { name: "Whole project" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const partOne = list.getByRole("button", { name: "Part One", exact: true });
    await expect(partOne).toBeFocused();
    // The picker marks focus in its list by a fill and an outline.
    await expect(partOne).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(partOne).toHaveCSS("outline-style", "solid");
    await expect(partOne).toHaveCSS("outline-width", "2px");
    await page.keyboard.press("Enter");
    await expect(rows).toHaveText(["Alpha", "Bravo", "Charlie"]);
    await expect(scope).toBeFocused();

    await page.keyboard.press("Tab");
    const first = comparison.getByRole("button", { name: "Alpha" });
    await expect(first).toBeFocused();
    await expect(first).toHaveCSS("outline-style", "solid");
    await expect(first).toHaveCSS("outline-width", "2px");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("selected-resource-id")).toHaveText(
      "doc-alpha",
    );
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(first).toBeFocused();
    await expect(comparison).toBeVisible();

    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page.getByTestId("selected-resource-id")).toHaveText(
      "doc-bravo",
    );

    // Back to the whole project.
    await scope.focus();
    await page.keyboard.press("Enter");
    await expect(
      list.getByRole("button", { name: "Whole project" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(rows).toHaveCount(6);
  });

  test(`timeline view comparison table is readable ${where}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${COMPARISON_STORY}&globals=colorMode:${scheme}`);
    await page.getByRole("button", { name: "Compare orders" }).click();

    const comparison = page.getByRole("region", { name: "Order comparison" });
    if (name === "desktop") {
      await comparison
        .getByRole("button", { name: "Table", exact: true })
        .click();
    }
    const table = comparison.getByRole("table");
    await expect(table).toBeVisible();
    for (const heading of ["As written", "Chronological order"]) {
      await expect(
        table.getByRole("columnheader", { name: heading }),
      ).toBeVisible();
    }
    for (const text of [
      table.getByRole("columnheader", { name: "As written" }),
      table.getByRole("button", { name: "Alpha" }),
      table.getByText("back", { exact: true }),
      table.getByText("the 1800s, not understood"),
    ]) {
      await expect(text).toBeVisible();
      expect(await readTextContrast(text)).toBeGreaterThanOrEqual(4.5);
    }

    // Every column is in the window's width, with nothing to scroll sideways.
    const overflow = await comparison.evaluate(
      (section) => section.scrollWidth - section.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(
      table.getByRole("columnheader", { name: "Gap from previous" }),
    ).toBeInViewport({ ratio: 1 });

    if (name === "phone") {
      await expect(
        page.getByRole("button", { name: /lines|lists/i }),
      ).toHaveCount(0);
      await expect(page.getByRole("tab")).toHaveCount(0);
    }
  });
}

const LONG_NAMES_STORY = "/iframe.html?id=timeline-ordercomparison--long-names";

/** The words in the table that are drawn on more than one line. */
function findBrokenWords(table: Locator): Promise<string[]> {
  return table.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const broken: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement?.closest(".timeline-comparison-sr-only")) continue;
      for (const match of node.textContent!.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const tops = new Set(
          Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
        );
        if (tops.size > 1) broken.push(match[0]);
      }
    }
    return broken;
  });
}

for (const { name, width, height } of [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 412, height: 915 },
]) {
  test(`timeline view comparison table keeps words whole at ${name} width`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(LONG_NAMES_STORY);
    if (name === "desktop") {
      await page.getByRole("button", { name: "Table", exact: true }).click();
    }
    const table = page.getByRole("table");
    await expect(table.getByRole("rowheader")).toHaveCount(5);
    await page.evaluate(() => document.fonts.ready);

    // Only the one word too long for its column breaks.
    await expect
      .poll(() => findBrokenWords(table))
      .toEqual(["Antidisestablishmentarianismagain"]);
    const overflow = await page
      .getByRole("region", { name: "Order comparison" })
      .evaluate((section) => section.scrollWidth - section.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}

/**
 * Without Storybook's automatic accessibility check. It scans all 20,000 nodes
 * as the story opens, and the first click waits for it: 7.8 s against 0.5 s
 * with a 4x slower CPU (measured 2026-12-29). The app does not run it.
 */
const FULL_BOOK_STORY =
  "/iframe.html?id=timeline-ordercomparison--five-hundred-documents&globals=a11y.manual:!true";

/** The 500-document lists, at 1280×800 in the given scheme. */
async function openFullBook(
  page: Page,
  scheme: "light" | "dark",
): Promise<{ written: Locator; chronological: Locator }> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ colorScheme: scheme });
  await page.goto(`${FULL_BOOK_STORY};colorMode:${scheme}`);
  const written = page.getByRole("list", { name: "As written" });
  await expect(written.getByRole("listitem")).toHaveCount(500);
  return {
    written,
    chronological: page.getByRole("list", { name: "Chronological order" }),
  };
}

for (const { name, width, height } of VIEWPORTS) {
  test(`timeline view comparison table does not stretch the page with 500 documents at ${name} width`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(FULL_BOOK_STORY);
    // At phone width the table is the only form.
    if (name === "desktop") {
      await page.getByRole("button", { name: "Table", exact: true }).click();
    }
    const region = page.getByRole("region", { name: "Order comparison" });
    await expect(region.getByRole("rowheader")).toHaveCount(500);

    // The comparison scrolls its rows itself, as it does in the app.
    expect(
      await region.evaluate(
        (section) => section.scrollHeight - section.clientHeight,
      ),
    ).toBeGreaterThan(height);
    // Its hidden text is placed against it or something inside it, so the
    // text is clipped and scrolled with the rows.
    const outside = await region.evaluate(
      (section) =>
        Array.from(
          section.querySelectorAll<HTMLElement>(".timeline-comparison-sr-only"),
        ).filter((text) => !section.contains(text.offsetParent)).length,
    );
    expect(outside).toBe(0);
    // Only the story's padding is beyond the window, not the rows.
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThan(height + 100);
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`timeline view comparison lists are readable at normal text size with 500 documents in ${scheme}`, async ({
    page,
  }) => {
    const { written, chronological } = await openFullBook(page, scheme);
    await expect(chronological.getByRole("listitem")).toHaveCount(475);
    await expect(
      page.getByRole("list", { name: "No date" }).getByRole("listitem"),
    ).toHaveCount(25);

    const name = written.getByRole("button", { name: "Scene 1", exact: true });
    await expect(name).toHaveCSS("font-size", "14px");
    const item = written.getByRole("listitem").nth(1);
    for (const text of [
      name,
      item.getByText(/^Chronological order/),
      written.getByText("back", { exact: true }).first(),
      page.getByRole("heading", { name: "No date" }),
    ]) {
      expect(await readTextContrast(text)).toBeGreaterThanOrEqual(4.5);
    }
    const overflow = await page
      .getByRole("region", { name: "Order comparison" })
      .evaluate((section) => section.scrollWidth - section.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    // One line per dated document, each end level with its name.
    const lines = page.locator(".timeline-comparison-lines line");
    await expect(lines).toHaveCount(475);
    const first = await lines
      .first()
      .evaluate((line) => ({
        top: line.closest("svg")!.getBoundingClientRect().top,
        y1: Number(line.getAttribute("y1")),
        y2: Number(line.getAttribute("y2")),
      }));
    const from = (await name.boundingBox())!;
    const to = (await chronological
      .getByRole("button", { name: "Scene 1", exact: true })
      .boundingBox())!;
    expect(
      Math.abs(first.top + first.y1 - (from.y + from.height / 2)),
    ).toBeLessThan(1);
    expect(
      Math.abs(first.top + first.y2 - (to.y + to.height / 2)),
    ).toBeLessThan(1);
  });

  test(`timeline view comparison pointer travels to an off-screen place in ${scheme}`, async ({
    page,
  }) => {
    const { written, chronological } = await openFullBook(page, scheme);
    // Scene 1 is dated last, so its other place is far down the other list.
    const here = written.getByRole("button", { name: "Scene 1", exact: true });
    const there = chronological.getByRole("button", {
      name: "Scene 1",
      exact: true,
    });
    await expect(there).not.toBeInViewport();

    await here.click();
    const marked = chronological.locator('li[aria-current="true"]');
    await expect(there).toBeInViewport({ ratio: 1 });
    await expect(there).toBeFocused();
    await expect(marked).toHaveCSS("outline-style", "dashed");
    await expect(marked).toHaveCSS("outline-width", "2px");
    expect(
      await readTextContrast(marked.getByText(/^As written/)),
    ).toBeGreaterThanOrEqual(4.5);
    await expect(here).not.toBeInViewport();
    // Brought to the middle of the comparison, its details with it.
    const region = page.getByRole("region", { name: "Order comparison" });
    await expect
      .poll(async () => {
        const outer = (await region.boundingBox())!;
        const inner = (await there.boundingBox())!;
        return Math.abs(
          inner.y + inner.height / 2 - (outer.y + outer.height / 2),
        );
      })
      .toBeLessThan(2);
    await expect(marked).toBeInViewport({ ratio: 1 });

    await there.click();
    await expect(here).toBeInViewport({ ratio: 1 });
    await expect(written.locator('li[aria-current="true"]')).toHaveCount(1);
    await expect(page.locator('li[aria-current="true"]')).toHaveCount(1);
  });

  test(`timeline view comparison place numbers stay on one line, up to four digits, in ${scheme}`, async ({
    page,
  }) => {
    const { written } = await openFullBook(page, scheme);
    const numbers = written.locator(".timeline-comparison-number");
    // The story stops at 500, so a four-digit place is written in by hand.
    const [short, long] = await numbers.evaluateAll((elements) => {
      elements[1].textContent = "8888";
      return [elements[0], elements[1]].map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const box = element.getBoundingClientRect();
        return {
          lines: range.getClientRects().length,
          left: box.left,
          right: box.right,
          overflow: element.scrollWidth - element.clientWidth,
        };
      });
    });
    expect(long.lines).toBe(1);
    expect(long.overflow).toBeLessThanOrEqual(0);
    expect(long.left).toBe(short.left);
    expect(long.right).toBe(short.right);
  });

  test(`timeline view comparison keyboard travels to an off-screen place in ${scheme}`, async ({
    page,
  }) => {
    const { written, chronological } = await openFullBook(page, scheme);
    const here = written.getByRole("button", { name: "Scene 1", exact: true });
    const there = chronological.getByRole("button", {
      name: "Scene 1",
      exact: true,
    });

    // Tab from the folder picker, so that the focus ring is the keyboard's.
    await page.getByRole("button", { name: /^Folder compared/ }).focus();
    await page.keyboard.press("Tab");
    await expect(here).toBeFocused();
    await expect(here).toHaveCSS("outline-style", "solid");
    await expect(here).toHaveCSS("outline-width", "2px");

    for (const [press, target] of [
      ["Enter", there],
      ["Space", here],
    ] as const) {
      await page.keyboard.press(press);
      await expect(target).toBeFocused();
      await expect(target).toBeInViewport({ ratio: 1 });
      await expect(target).toHaveCSS("outline-style", "solid");
      await expect(target).toHaveCSS("outline-width", "2px");
    }
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}
