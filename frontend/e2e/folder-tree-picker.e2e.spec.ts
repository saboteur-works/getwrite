import { test, expect, type Locator } from "@playwright/test";

const STORY = "/iframe.html?id=resourcetree-foldertreepicker--in-dialog";

test("folder list scrolls via wheel inside a modal dialog", async ({
  page,
}) => {
  await page.goto(STORY);

  // Open the picker (trigger shows "Project Root" initially).
  await page.getByRole("button", { name: "resource-parent" }).click();

  const list = page.getByTestId("folder-tree-list");
  await expect(list).toBeVisible();

  // The list must actually overflow its 12rem cap, otherwise the test is moot.
  const isOverflowing = await list.evaluate(
    (el) => el.scrollHeight > el.clientHeight,
  );
  expect(isOverflowing).toBe(true);

  // Deterministic guard for the actual fix: react-remove-scroll (used by the
  // modal Dialog) only permits wheel scrolling for nodes inside the dialog
  // subtree. The bug was the popover portaling to document.body; the fix
  // portals it into the nearest [role="dialog"]. This assertion can't flake.
  const isInsideDialog = await list.evaluate(
    (el) => !!el.closest('[role="dialog"]'),
  );
  expect(isInsideDialog).toBe(true);

  // Then verify the user-observable outcome with a real wheel event (a
  // programmatic scrollBy would bypass react-remove-scroll entirely). Re-hover
  // and re-dispatch on each poll so a single event isn't raced against
  // hover/paint settling under load; it still fails if scrolling is blocked.
  const before = await list.evaluate((el) => el.scrollTop);

  await expect
    .poll(
      async () => {
        await list.hover();
        await page.mouse.wheel(0, 200);
        return list.evaluate((el) => el.scrollTop);
      },
      { timeout: 15000 },
    )
    .toBeGreaterThan(before);
});

/** A focused item's outline, and its contrast with what is behind it. */
function readFocusRing(
  item: Locator,
): Promise<{ style: string; width: string; contrast: number }> {
  return item.evaluate((element) => {
    // Painted to a canvas, so that any colour syntax reads as sRGB.
    const context = document.createElement("canvas").getContext("2d")!;
    const luminance = (color: string): number => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(
        context.getImageData(0, 0, 1, 1).data.slice(0, 3),
        (channel) => {
          const value = channel / 255;
          return value <= 0.04045
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4;
        },
      );
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let behind: Element | null = element;
    while (
      behind &&
      getComputedStyle(behind).backgroundColor === "rgba(0, 0, 0, 0)"
    ) {
      behind = behind.parentElement;
    }
    const styles = getComputedStyle(element);
    const [light, dark] = [
      luminance(styles.outlineColor),
      luminance(getComputedStyle(behind!).backgroundColor),
    ].sort((a, b) => b - a);
    return {
      style: styles.outlineStyle,
      width: styles.outlineWidth,
      contrast: (light + 0.05) / (dark + 0.05),
    };
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`keyboard focus is outlined on every item of the open list in ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    // Nested folders, so the list has chevrons as well as folder buttons.
    await page.goto(
      `/iframe.html?id=resourcetree-foldertreepicker--pre-selected&globals=colorMode:${scheme}`,
    );
    await page.locator('button[aria-haspopup="listbox"]').focus();
    await page.keyboard.press("Enter");
    const list = page.getByTestId("folder-tree-list");
    await expect(list.getByRole("button").first()).toBeFocused();

    // The root option, then the first folder's chevron and the folder itself.
    for (let step = 0; step < 3; step += 1) {
      const focused = list.locator("button:focus");
      await expect(focused).toHaveCount(1);
      await expect
        .poll(async () => (await readFocusRing(focused)).contrast)
        .toBeGreaterThanOrEqual(3);
      const ring = await readFocusRing(focused);
      expect(ring.style).toBe("solid");
      expect(ring.width).toBe("2px");
      await page.keyboard.press("Tab");
    }
  });
}

test("a pointer opens the list without drawing a focus outline", async ({
  page,
}) => {
  // Outside a dialog: a dialog focuses the trigger itself on opening, and the
  // browser then keeps `:focus-visible` on it through the click.
  await page.goto(
    "/iframe.html?id=resourcetree-foldertreepicker--pre-selected",
  );
  await page.locator('button[aria-haspopup="listbox"]').click();
  const first = page
    .getByTestId("folder-tree-list")
    .getByRole("button")
    .first();
  await expect(first).toBeVisible();
  await expect(first).not.toHaveCSS("outline-style", "solid");
});

const ROOT_LABEL_STORY =
  "/iframe.html?id=resourcetree-foldertreepicker--in-dialog-custom-root";

test("custom rootLabel picker opens and selects inside a modal dialog", async ({
  page,
}) => {
  await page.goto(ROOT_LABEL_STORY);

  const trigger = page.getByRole("button", { name: "ref-folder" });
  // With no selection the trigger shows the custom rootLabel, not "Project Root".
  await expect(trigger).toHaveText(/Any folder/);

  await trigger.click();
  const list = page.getByTestId("folder-tree-list");
  await expect(list).toBeVisible();

  // The no-selection option inside the popover also reads "Any folder".
  await expect(list.getByText("Any folder")).toBeVisible();

  // Selecting a folder closes the popover and updates the trigger label.
  await list.getByText("Chapter 3", { exact: true }).click();
  await expect(list).toBeHidden();
  await expect(trigger).toHaveText(/Chapter 3/);
});
