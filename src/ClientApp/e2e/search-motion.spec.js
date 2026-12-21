import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { md5Of } from "./fixtures/searchResult.js";
import { clearButton, homeLink, homeTitle, resultCount, searchButton, searchFor, searchInput } from "./support/ui.js";

// The other specs run with reduced motion, so they see the final state at once.
test.use({ reducedMotion: "no-preference" });

/** The number of animations the app runs through the Web Animations API, unlike CSS transitions of MUI. */
const scriptAnimationCount = (page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => !(animation instanceof CSSTransition || animation instanceof CSSAnimation)).length,
  );

/**
 * From now on every animation the app starts holds still at its start until the test moves it or lets it go, so a test
 * sees fixed moments of the motion however slow the machine is.
 */
const holdAnimations = (page) =>
  page.evaluate(() => {
    const animate = Element.prototype.animate;
    window.releaseAnimate = () => (Element.prototype.animate = animate);
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      return animation;
    };
  });

/** Moves the held animations to the given time, in ms since they started. */
const moveAnimationsTo = (page, time) =>
  page.evaluate((time) => {
    document
      .getAnimations()
      .filter((animation) => animation.playState === "paused")
      .forEach((animation) => (animation.currentTime = time));
  }, time);

const releaseAnimations = (page) =>
  page.evaluate(() => {
    window.releaseAnimate();
    document
      .getAnimations()
      .filter((animation) => animation.playState === "paused")
      .forEach((animation) => animation.play());
  });

/** The keyframes that move the search field, as `{ transform, maxWidth }`, while it moves. */
const fieldKeyframes = (page) =>
  page.getByRole("search").evaluate((form) =>
    document
      .getAnimations()
      .filter((animation) => animation.effect?.target?.contains(form))
      .flatMap((animation) =>
        animation.effect.getKeyframes().map(({ transform, maxWidth }) => ({ transform, maxWidth })),
      ),
  );

const rect = (locator) => locator.evaluate((element) => element.getBoundingClientRect().toJSON());

// The window's width below means the width the main landmark spans: the window without its scrollbar or the room the
// results page keeps for one. The test browser hides scrollbars, so the document's clientWidth includes that room.

/** How far the page reaches past the window's width, in px. */
const horizontalOverflow = (page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth - document.querySelector("main").getBoundingClientRect().width,
  );

/** The search field's left edge and width, and the width of the window without its scrollbar. */
const fieldAndWindow = (page) =>
  page.getByRole("search").evaluate((form) => {
    const { x, width } = form.getBoundingClientRect();
    return { x, width, windowWidth: document.querySelector("main").getBoundingClientRect().width };
  });

/** Every footer on the page with its opacity and whether anything animates it; a fading copy would be a second one. */
const footers = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("footer")].map((footer) => ({
      opacity: getComputedStyle(footer).opacity,
      animated: footer.getAnimations().length > 0,
    })),
  );

const stillFooter = [{ opacity: "1", animated: false }];

const verticalOffset = (transform) => Number(/translate\([^,]+,\s*([-\d.]+)px\)/.exec(transform)[1]);

test("moves and widens the search field from the home page to the results", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const homeButton = await rect(searchButton(page));
  await holdAnimations(page);

  await searchFor(page, "Wasser");

  expect(await fieldKeyframes(page)).toEqual([
    { transform: expect.stringMatching(/^translate\(/), maxWidth: "800px" },
    { transform: "none", maxWidth: "100%" },
  ]);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await footers(page)).toEqual(stillFooter);
  // Halfway the field is laid out at its width, not stretched: the search button keeps its size and margin.
  await moveAnimationsTo(page, 600);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await footers(page)).toEqual(stillFooter);
  const field = await rect(page.getByRole("search"));
  const button = await rect(searchButton(page));
  expect(field.width).toBeGreaterThan(800);
  expect(field.width).toBeLessThan(1152);
  expect(button.width).toBeCloseTo(homeButton.width, 1);
  expect(field.right - button.right).toBeCloseTo(8, 0);
  // The field keeps the focus and takes typed text while it moves.
  await page.keyboard.type("bau");

  await releaseAnimations(page);
  await expect.poll(() => scriptAnimationCount(page)).toBe(0);
  await expect(resultCount(page)).toBeVisible();
  await expect(page.getByRole("search")).toHaveCount(1);
  await expect(searchInput(page)).toBeFocused();
  await expect(searchInput(page)).toHaveValue("Wasserbau");
  expect((await rect(page.getByRole("search"))).width).toBe(1152);
  await expect(page.getByText("INTERLIS-Modelle finden")).toHaveCount(0);
});

test("moves and narrows the search field from the results back to the home page", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const resultsButton = await rect(searchButton(page));
  await holdAnimations(page);

  await homeLink(page).click();

  expect(await fieldKeyframes(page)).toEqual([
    { transform: expect.stringMatching(/^translate\(/), maxWidth: "1152px" },
    { transform: "none", maxWidth: "800px" },
  ]);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await footers(page)).toEqual(stillFooter);
  await moveAnimationsTo(page, 600);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await footers(page)).toEqual(stillFooter);
  const field = await rect(page.getByRole("search"));
  const button = await rect(searchButton(page));
  expect(field.width).toBeGreaterThan(800);
  expect(field.width).toBeLessThan(1152);
  expect(button.width).toBeCloseTo(resultsButton.width, 1);
  expect(field.right - button.right).toBeCloseTo(8, 0);

  await releaseAnimations(page);
  await expect.poll(() => scriptAnimationCount(page)).toBe(0);
  await expect(homeTitle(page)).toBeVisible();
  await expect(page.getByRole("search")).toHaveCount(1);
  await expect(searchInput(page)).toHaveValue("");
  expect((await rect(page.getByRole("search"))).width).toBe(800);
  await expect(page.getByText(/Modelle gefunden$/)).toHaveCount(0);
});

test("keeps the page as it is when the text is cleared", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  const before = await rect(page.getByRole("search"));
  await holdAnimations(page);

  await clearButton(page).click();

  await expect(searchInput(page)).toHaveValue("");
  expect(await scriptAnimationCount(page)).toBe(0);
  expect(await rect(page.getByRole("search"))).toEqual(before);
  await expect(resultCount(page)).toBeVisible();
});

test("shows the home page at once from a model's details", async ({ page }) => {
  await mockApi(page);
  await page.goto(`/detail/${md5Of(1)}/Wasser?query=Wasser`);
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();
  await holdAnimations(page);

  await homeLink(page).click();

  await expect(homeTitle(page)).toBeVisible();
  expect(await scriptAnimationCount(page)).toBe(0);
});

test.describe("in a window where the field fills the page", () => {
  test.use({ viewport: { width: 800, height: 900 } });

  test("starts the field at its home width and keeps its left edge when the results page makes room for a scrollbar", async ({
    page,
  }) => {
    await mockApi(page);
    await page.goto("/");
    const home = await fieldAndWindow(page);
    await holdAnimations(page);

    await searchFor(page, "Wasser");

    // The results page keeps room for the scrollbar, so the field ends narrower than it was on the home page.
    const { windowWidth } = await fieldAndWindow(page);
    const resultsWidth = windowWidth - 2 * home.x;
    expect(resultsWidth).toBeLessThan(home.width);
    await moveAnimationsTo(page, 0);
    expect(await fieldAndWindow(page)).toMatchObject({ x: home.x, width: home.width });
    await moveAnimationsTo(page, 600);
    const halfway = await fieldAndWindow(page);
    expect(halfway.x).toBeCloseTo(home.x, 1);
    expect(halfway.width).toBeLessThan(home.width);
    expect(halfway.width).toBeGreaterThan(resultsWidth);
    expect(await horizontalOverflow(page)).toBe(0);
    await releaseAnimations(page);
    await expect.poll(() => scriptAnimationCount(page)).toBe(0);
    expect(await fieldAndWindow(page)).toMatchObject({ x: home.x, width: resultsWidth });
  });
});

test.describe("on a phone", () => {
  // A phone's scrollbars overlay the page and take no room of their own.
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true });

  test("moves the search field at the width of the screen both ways", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await holdAnimations(page);

    await searchFor(page, "Wasser");
    // The results page itself is wider than a phone screen (its header does not wrap), so this way only the field is
    // checked.
    await moveAnimationsTo(page, 600);
    let { x, width, windowWidth } = await fieldAndWindow(page);
    expect(x).toBe(16);
    expect(width).toBe(windowWidth - 32);
    await releaseAnimations(page);
    await expect.poll(() => scriptAnimationCount(page)).toBe(0);

    await holdAnimations(page);
    await homeLink(page).click();
    for (const time of [0, 600]) {
      await moveAnimationsTo(page, time);
      expect(await horizontalOverflow(page)).toBe(0);
      ({ x, width, windowWidth } = await fieldAndWindow(page));
      expect(x).toBe(16);
      expect(width).toBe(windowWidth - 32);
    }
    await releaseAnimations(page);
    await expect.poll(() => scriptAnimationCount(page)).toBe(0);
    await expect(homeTitle(page)).toBeVisible();
  });
});

test("hides the fading home page from assistive technology", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await holdAnimations(page);

  await searchFor(page, "Wasser");
  await moveAnimationsTo(page, 200);

  const fadingTitle = page.getByText("INTERLIS-Modelle finden");
  await expect(fadingTitle).toHaveCount(1);
  await expect(homeTitle(page)).toHaveCount(0);
  expect(await fadingTitle.evaluate((title) => !!title.closest('[inert][aria-hidden="true"]'))).toBe(true);
  await expect(page.getByRole("search")).toHaveCount(1);
});

test("switches at once for readers who ask for reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockApi(page);
  await page.goto("/");
  await holdAnimations(page);

  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toBeVisible();
  expect(await scriptAnimationCount(page)).toBe(0);

  await homeLink(page).click();
  await expect(homeTitle(page)).toBeVisible();
  expect(await scriptAnimationCount(page)).toBe(0);
});

test("shows a shared link, back and forward at once", async ({ page }) => {
  await mockApi(page);

  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  expect(await scriptAnimationCount(page)).toBe(0);

  await homeLink(page).click();
  await expect(homeTitle(page)).toBeVisible();
  await expect.poll(() => scriptAnimationCount(page)).toBe(0);
  await holdAnimations(page);

  await page.goBack();
  await expect(resultCount(page)).toBeVisible();
  expect(await scriptAnimationCount(page)).toBe(0);

  await page.goForward();
  await expect(homeTitle(page)).toBeVisible();
  expect(await scriptAnimationCount(page)).toBe(0);
});

test("goes back from where the field is when the app name is clicked during the motion", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await holdAnimations(page);
  await searchFor(page, "Wasser");
  await moveAnimationsTo(page, 500);
  const start = await rect(page.getByRole("search"));

  await homeLink(page).click();

  // The way back starts where the field is, without a jump.
  const turn = await rect(page.getByRole("search"));
  ["x", "y", "width", "height"].forEach((side) => expect(turn[side]).toBeCloseTo(start[side], 1));
  const [from, to] = await fieldKeyframes(page);
  expect(to.maxWidth).toBe("800px");
  await releaseAnimations(page);
  await expect.poll(() => scriptAnimationCount(page)).toBe(0);
  await expect(homeTitle(page)).toBeVisible();
  const end = await rect(page.getByRole("search"));
  expect(end.y + verticalOffset(from.transform)).toBeCloseTo(start.y, 1);
  expect(end.width).toBe(800);
  await expect(page.getByRole("search")).toHaveCount(1);
  await expect(searchInput(page)).toHaveValue("");
  await expect(page.getByText(/Modelle gefunden$/)).toHaveCount(0);
});
