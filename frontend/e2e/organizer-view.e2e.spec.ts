import { test, expect } from "@playwright/test";

test("organizer view interactive variant tracks body toggle", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=workarea-organizerview--interactive");

  const showBodyProbe = page.locator('[data-testid="show-body"]');
  const initialState = await showBodyProbe.textContent();

  const toggleButton = page
    .getByRole("button", { name: /show|hide|toggle/i })
    .first();
  if (await toggleButton.isVisible()) {
    await toggleButton.click();

    const newState = await showBodyProbe.textContent();
    expect(newState).not.toEqual(initialState);
  }
});

test("organizer view displays resource cards", async ({ page }) => {
  // This story selects a folder with three children, so OrganizerView renders
  // a card per child instead of its "select a folder" empty state.
  await page.goto(
    "/iframe.html?id=workarea-organizerview--with-selected-folder",
  );

  await expect(page.getByRole("article")).toHaveCount(3);
});

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 412, height: 915 };

for (const [name, viewport, globals] of [
  ["desktop", DESKTOP, ""],
  ["phone width", PHONE, ""],
  ["dark", DESKTOP, "colorMode:dark"],
] as const) {
  test(`chooses an order by keyboard and names the date field (${name})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(
      `/iframe.html?id=workarea-organizerview--with-date-fields&globals=${globals}`,
    );
    const source = page.getByRole("combobox", { name: "Source" });
    const columns = page.getByRole("combobox", { name: "Columns" });
    await expect(columns).toHaveValue("order");

    // Source, Rows, then Columns.
    await source.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(columns).toBeFocused();

    // Type-ahead chooses in a closed select without opening its popup.
    await page.keyboard.type("As written");
    await expect(columns).toHaveValue("as-written");
    // Let the type-ahead buffer expire before typing the next name.
    await page.waitForTimeout(1500);
    await page.keyboard.type("Chronological order by Event Date");
    await expect(columns).toHaveValue("chronological:storyDate");
    await expect(columns).toBeFocused();
    await expect(columns.locator("option:checked")).toHaveText(
      "Chronological order by Event Date",
    );
    await expect(columns).toBeVisible();
    if (viewport.width === DESKTOP.width) {
      await expect(
        page.getByRole("columnheader", {
          name: "Chronological order by Event Date",
        }),
      ).toBeVisible();
    }
  });
}

test("reorders cards in As written by keyboard with visible focus (desktop, dark)", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.goto(
    "/iframe.html?id=workarea-organizerview--with-date-fields&globals=colorMode:dark",
  );
  const columns = page.getByRole("combobox", { name: "Columns" });
  await columns.focus();
  await page.keyboard.type("As written");
  await expect(columns).toHaveValue("as-written");

  const titles = page.getByRole("heading", { level: 3 });
  await expect(titles).toHaveText(["Scene 1", "Scene 2", "Scene 3"]);

  const handle = page
    .getByRole("article", { name: "Scene 1" })
    .getByRole("button", { name: "Drag to reorder" });
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("status").filter({ hasText: /Picked up Scene 1/ }),
  ).toBeAttached();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("status").filter({ hasText: /Scene 1 is over/ }),
  ).toBeAttached();
  await page.keyboard.press("Space");

  await expect(titles).toHaveText(["Scene 2", "Scene 1", "Scene 3"]);
  // Focus returns to the moved card's handle, and it is drawn.
  await expect(handle).toBeFocused();
  await expect(handle).not.toHaveCSS("outline-style", "none");
});

test("heads the No date column and the folder group in text (desktop, dark)", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.goto(
    "/iframe.html?id=workarea-organizergrid--chronological-order&globals=colorMode:dark",
  );
  const headings = page.getByRole("columnheader");
  await expect(headings).toHaveText([
    "Rows",
    "Chronological order by Event Date",
    "No date",
    "Folders",
  ]);
  for (const name of ["No date", "Folders"]) {
    await expect(page.getByRole("columnheader", { name })).toBeVisible();
  }
  // Dated cards by date, then each other column in the order given.
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "The Lighthouse Keeper",
    "The Crossing",
    "Letters Home",
    "Unsorted Fragments",
    "Research",
  ]);
  await expect(
    page.getByText("the winter after the flood, not understood"),
  ).toBeVisible();

  const dated = page.getByRole("gridcell", { name: /^All, Chronological/ });
  await dated.focus();
  await page.keyboard.press("ArrowRight");
  const noDate = page.getByRole("gridcell", { name: "All, No date, 2 cards" });
  await expect(noDate).toBeFocused();
  // The focus ring is drawn as a box shadow.
  await expect(noDate).not.toHaveCSS("box-shadow", "none");
});

test("drags in chronological order by keyboard: nothing within a row, the status alone across rows (desktop, dark)", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  // The static Storybook has no API: answer the one field write and keep it.
  const writes: unknown[] = [];
  await page.route("**/api/project/organizer-field", async (route) => {
    const body = route.request().postDataJSON() as {
      input: { resourceId: string };
    };
    writes.push(body.input);
    await route.fulfill({
      json: { ok: true, resourceId: body.input.resourceId },
    });
  });
  await page.goto(
    "/iframe.html?id=workarea-organizerview--with-date-fields&globals=colorMode:dark",
  );
  const rows = page.getByRole("combobox", { name: "Rows" });
  await rows.focus();
  await page.keyboard.type("Status");
  await expect(rows.locator("option:checked")).toHaveText("Status");
  const columns = page.getByRole("combobox", { name: "Columns" });
  await columns.focus();
  await page.keyboard.type("Chronological order by Event Date");
  await expect(columns).toHaveValue("chronological:storyDate");

  const handle = page
    .getByRole("article", { name: "Scene 1" })
    .getByRole("button", { name: "Drag to reorder" });
  const announced = (text: RegExp) =>
    page.getByRole("status").filter({ hasText: text });
  const dragOneCell = async (arrow: string, over: RegExp) => {
    await handle.focus();
    await page.keyboard.press("Space");
    await expect(announced(/Scene 1 is over/)).toBeAttached();
    await page.keyboard.press(arrow);
    await expect(announced(over)).toBeAttached();
    await page.keyboard.press("Space");
  };

  // Within the row, out of "No date": nothing is written and the grid says why.
  await dragOneCell("ArrowLeft", /Scene 1 is over row None/);
  await expect(
    announced(/^A chronological order comes from dates/),
  ).toBeVisible();
  await expect(handle).toBeFocused();
  await expect(handle).not.toHaveCSS("outline-style", "none");
  expect(writes).toEqual([]);

  // Into the row above: the status alone is written.
  await dragOneCell("ArrowUp", /Scene 1 is over row Final/);
  await expect(
    page
      .getByRole("gridcell", { name: "Final, No date, 1 card" })
      .getByRole("article", { name: "Scene 1" }),
  ).toBeVisible();
  await expect(handle).toBeFocused();
  await expect(handle).not.toHaveCSS("outline-style", "none");
  expect(writes).toEqual([
    {
      resourceId: "org-res-0",
      changes: [{ target: { kind: "status" }, op: "set", value: "Final" }],
    },
  ]);
});

test("organizer view default shows empty state", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-organizerview--default");

  // OrganizerView shows a prompt when no folder is selected in the Redux store.
  // The global mock store has selectedResourceId: null, so no folder is active.
  await expect(
    page.getByText("Select a folder to view its contents."),
  ).toBeVisible();
});
