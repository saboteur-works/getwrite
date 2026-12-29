import { test, expect, type Locator, type Page } from "@playwright/test";

/**
 * The text field's own right-click menu (D-56). jsdom implements no editing
 * commands, so what Cut, Paste and Select All do to a field is only visible in
 * a browser. Date boxes are covered in `date-box.e2e.spec.ts`.
 */

const FIELDS = [
  {
    name: "resource search box",
    story: "layout-searchbar--default",
    state: null,
  },
  {
    name: "textarea",
    story: "foundations-textarea--controlled",
    state: "textarea-state",
  },
] as const;

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

async function choose(page: Page, box: Locator, item: string): Promise<void> {
  await box.click({ button: "right" });
  await page.getByRole("menuitem", { name: item }).click();
  await expect(page.getByRole("menu")).toBeHidden();
}

const clipboard = (page: Page): Promise<string> =>
  page.evaluate(() => navigator.clipboard.readText());

for (const field of FIELDS) {
  test.describe(`edit menu on the ${field.name}`, () => {
    async function open(page: Page, text: string): Promise<Locator> {
      await page.goto(`/iframe.html?id=${field.story}`);
      const box = page.getByRole("textbox");
      await box.pressSequentially(text);
      return box;
    }

    /** The field's value, and the React state where the story shows it. */
    async function expectText(
      page: Page,
      box: Locator,
      text: string,
    ): Promise<void> {
      await expect(box).toHaveValue(text);
      if (field.state)
        await expect(page.getByTestId(field.state)).toHaveText(text);
    }

    test("Cut removes the selected text", async ({ page }) => {
      const box = await open(page, "tide table");
      await box.selectText();
      await choose(page, box, "Cut");

      await expectText(page, box, "");
      await expect(box).toBeFocused();
      expect(await clipboard(page)).toBe("tide table");
      // A controlled field puts its old text back if React never heard.
      await box.pressSequentially("x");
      await expectText(page, box, "x");
    });

    test("Copy leaves the text and the selection", async ({ page }) => {
      const box = await open(page, "tide table");
      await box.selectText();
      await choose(page, box, "Copy");

      await expectText(page, box, "tide table");
      await expect(box).toBeFocused();
      await expect.poll(() => clipboard(page)).toBe("tide table");
    });

    test("Paste inserts at the cursor", async ({ page }) => {
      const box = await open(page, "tide");
      await page.evaluate(() => navigator.clipboard.writeText(" table"));
      await choose(page, box, "Paste");

      await expectText(page, box, "tide table");
      await expect(box).toBeFocused();
      await box.pressSequentially("s");
      await expectText(page, box, "tide tables");
    });

    test("Select All selects the text", async ({ page }) => {
      const box = await open(page, "tide table");
      await choose(page, box, "Select All");

      await expect(box).toBeFocused();
      await page.keyboard.type("x");
      await expectText(page, box, "x");
    });
  });
}
