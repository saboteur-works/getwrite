import { test, expect, type Locator, type Page } from "@playwright/test";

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

/**
 * The drag handle of a card in the grid. Scoped to the cell: for a moment after
 * a drop, the drop animation's copy of the card is on the page too.
 */
function cellCardHandle(page: Page, title: string): Locator {
  return page
    .getByRole("gridcell")
    .getByRole("article", { name: title })
    .getByRole("button", { name: "Drag to reorder" });
}

/**
 * While a card is dragged: reads how far the dragged copy (drawn after the
 * grid's card) is from the grid's card, in card widths and heights. Relative
 * to the card, not the window, because a key press may scroll the grid.
 */
async function dragOffset(
  page: Page,
  title: string,
): Promise<() => Promise<{ x: number; y: number }>> {
  const cards = page.getByRole("article", { name: title });
  await expect(cards).toHaveCount(2);
  return async () => {
    const card = (await cards.first().boundingBox())!;
    const copy = (await cards.last().boundingBox())!;
    return {
      x: (copy.x - card.x) / card.width,
      y: (copy.y - card.y) / card.height,
    };
  };
}

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 412, height: 915 };

/**
 * Lifts a card by its focused handle, and returns once `pickedUp` is announced
 * and the next key will be heard.
 */
async function liftByKeyboard(page: Page, pickedUp: Locator): Promise<void> {
  await page.keyboard.press("Space");
  await expect(pickedUp).toBeAttached();
  // dnd-kit's KeyboardSensor adds its keydown listener in a `setTimeout` after
  // the lift, so a key sent as soon as the announcement appears can be lost.
  await page.waitForTimeout(100);
}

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

  const handle = cellCardHandle(page, "Scene 1");
  await handle.focus();
  // "Picked up" is replaced by this at once, so this is what says it started.
  await liftByKeyboard(
    page,
    page.getByRole("status").filter({ hasText: /Scene 1 is over the list/ }),
  );
  // One column: the announcement reads the same after the arrow key, so wait
  // for the dragged copy to move down.
  const offset = await dragOffset(page, "Scene 1");
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await offset()).y).toBeGreaterThan(0.5);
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

/** The status text that contains `text`. */
function announced(page: Page, text: RegExp): Locator {
  return page.getByRole("status").filter({ hasText: text });
}

/**
 * The date-fields story with Status rows and chronological columns. Returns the
 * field writes it sends, as they arrive.
 */
async function openStatusByDate(page: Page): Promise<unknown[]> {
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
  return writes;
}

/** Lifts "Scene 1", which starts in row None, by its handle. */
async function pickUpSceneOne(page: Page): Promise<Locator> {
  const handle = cellCardHandle(page, "Scene 1");
  await handle.focus();
  // Chronological announcements name the row only, never a column.
  await liftByKeyboard(page, announced(page, /Scene 1 is over row None\./));
  return handle;
}

test("drags in chronological order by keyboard: nothing within a row, the status alone across rows (desktop, dark)", async ({
  page,
}) => {
  const writes = await openStatusByDate(page);

  // Within the row, out of "No date": nothing is written and the grid says why.
  // The announcement does not change, so wait for the copy to move sideways.
  const handle = await pickUpSceneOne(page);
  const offset = await dragOffset(page, "Scene 1");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await offset()).x).toBeLessThan(-0.5);
  await page.keyboard.press("Space");
  await expect(
    announced(page, /^A chronological order comes from dates/),
  ).toBeVisible();
  await expect(handle).toBeFocused();
  await expect(handle).not.toHaveCSS("outline-style", "none");
  expect(writes).toEqual([]);

  // Into the row above: the status alone is written.
  await pickUpSceneOne(page);
  await page.keyboard.press("ArrowUp");
  await expect(announced(page, /Scene 1 is over row Final\./)).toBeAttached();
  await page.keyboard.press("Space");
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

test("a card dropped where it was picked up in chronological order writes nothing (desktop)", async ({
  page,
}) => {
  const writes = await openStatusByDate(page);
  const ownCell = page
    .getByRole("gridcell", { name: /^None, No date/ })
    .getByRole("article", { name: "Scene 1" });
  await expect(ownCell).toBeVisible();

  // Its cell is much taller than the empty rows above it.
  await pickUpSceneOne(page);
  await page.keyboard.press("Space");

  await expect(
    announced(page, /^A chronological order comes from dates/),
  ).toBeVisible();
  await expect(ownCell).toBeVisible();
  expect(writes).toEqual([]);
});

for (const [name, viewport] of [
  ["desktop", DESKTOP],
  ["phone width", PHONE],
] as const) {
  test(`hidden text does not stretch the page past the window (${name})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/iframe.html?id=workarea-organizerview--with-many-cards");
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await page.getByRole("spinbutton", { name: "Minimum words" }).fill("1");
    await expect(page.getByRole("article")).toHaveCount(30);
    // The default list renders the hint on every card at both sizes.
    await expect(page.getByText("Clear filters to reorder cards")).toHaveCount(
      30,
    );

    const organizer = page
      .locator("div.overflow-y-scroll")
      .filter({ has: page.getByRole("heading", { level: 2 }) });
    const outside = () =>
      organizer.evaluate(
        (container) =>
          Array.from(
            container.querySelectorAll<HTMLElement>(".sr-only"),
          ).filter((text) => !container.contains(text.offsetParent)).length,
      );
    const documentHeight = () =>
      page.evaluate(() => document.documentElement.scrollHeight);

    // The Organizer scrolls its cards itself.
    expect(
      await organizer.evaluate(
        (container) => container.scrollHeight - container.clientHeight,
      ),
    ).toBeGreaterThan(0);
    expect(await outside()).toBe(0);
    expect(await documentHeight()).toBeLessThanOrEqual(viewport.height);

    // The grid has a hidden "Rows" header; phone width shows lists instead,
    // which have no hidden text.
    await page
      .getByRole("combobox", { name: "Columns" })
      .selectOption("as-written");
    if (viewport.width === DESKTOP.width) {
      await expect(
        page.getByRole("columnheader", { name: "Rows" }),
      ).toBeAttached();
    } else {
      await expect(page.getByRole("grid")).toHaveCount(0);
    }
    expect(await outside()).toBe(0);
    expect(await documentHeight()).toBeLessThanOrEqual(viewport.height);
  });
}

test("organizer view default shows empty state", async ({ page }) => {
  await page.goto("/iframe.html?id=workarea-organizerview--default");

  // OrganizerView shows a prompt when no folder is selected in the Redux store.
  // The global mock store has selectedResourceId: null, so no folder is active.
  await expect(
    page.getByText("Select a folder to view its contents."),
  ).toBeVisible();
});
