import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright-core"
);
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader"],
});
const base = process.env.NOOK_TEST_URL || "http://localhost:3000";
const errors = [],
  forbidden = [];
let debugPage;
async function restrictNetwork(route) {
  const u = new URL(route.request().url());
  if (
    u.origin === new URL(base).origin ||
    u.hostname === "tiles.openfreemap.org"
  )
    return route.continue();
  forbidden.push(u.href);
  return route.abort();
}
async function capture(page, name) {
  await page.screenshot({
    path: `test-results/${name}.png`,
    animations: "disabled",
  });
}
async function next(page) {
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}
async function waitCards(page, count) {
  await page.waitForFunction(
    (n) => document.querySelectorAll(".venue-card").length === n,
    count,
  );
}
await mkdir("test-results", { recursive: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.route("**/*", restrictNetwork);
  const page = await context.newPage();
  debugPage = page;
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page.getByRole("dialog").waitFor();
  assert.match(await page.getByRole("dialog").innerText(), /No account needed/);
  assert.equal(
    await page.getByRole("button", { name: "Sign in", exact: true }).count(),
    1,
  );
  await capture(page, "onboarding");
  await page
    .getByRole("button", { name: "I’m a student", exact: true })
    .click();
  await next(page);
  await page.getByRole("button", { name: "Bloomsbury", exact: true }).click();
  await next(page);
  await page
    .getByLabel("University", { exact: true })
    .selectOption({ label: "UCL" });
  await next(page);
  await page
    .getByRole("button", { name: "No preference", exact: true })
    .click();
  await next(page);
  await page
    .getByRole("button", { name: "No preference", exact: true })
    .click();
  await next(page);
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await next(page);
  await page.getByRole("button", { name: "Find my nook", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.match(await page.locator("h1").innerText(), /Places for you/);
  const firstPick = await page
    .locator(".venue-card")
    .first()
    .getAttribute("id");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("nook.preferences.v1")),
  );
  assert.equal(stored.preferences.role, "student");
  assert.ok(stored.preferences.university_id);
  assert.equal(stored.preferences.onboarding_complete, true);
  assert.equal(
    await page
      .locator(".venue-card")
      .filter({ hasText: "Maughan Library" })
      .count(),
    0,
  );
  assert.ok(
    (await page
      .locator(".venue-card")
      .filter({ hasText: "UCL Main Library" })
      .count()) > 0,
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  assert.match(
    await page.getByRole("dialog").innerText(),
    /preferences are already saved in this browser/,
  );
  await page.getByRole("button", { name: "Keep exploring" }).click();
  await page.reload();
  await waitCards(page, 134);
  assert.equal(await page.getByRole("dialog").count(), 0);
  assert.equal(
    await page
      .getByText("A LITTLE SPACE. A BETTER DAY.", { exact: true })
      .count(),
    0,
  );
  assert.match(
    await page
      .locator("body")
      .evaluate((el) => getComputedStyle(el).fontFamily),
    /Geist/,
  );
  await page.locator(".nook-marker").first().waitFor();
  assert.equal(await page.locator(".nook-marker").count(), 113);
  await page.waitForTimeout(1200);
  assert.equal(await page.locator(".tile-warning").count(), 0);
  await capture(page, "desktop");
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  assert.equal(
    await page
      .getByRole("button", { name: "I’m a student", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page
    .getByRole("button", { name: "I’m a young professional", exact: true })
    .click();
  await next(page);
  await page.getByRole("button", { name: "Bloomsbury", exact: true }).click();
  await page.getByRole("button", { name: "Soho", exact: true }).click();
  await next(page);
  await next(page);
  await next(page);
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "Café", exact: true }).click();
  await next(page);
  await page.getByRole("button", { name: "Find my nook", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.notEqual(
    await page.locator(".venue-card").first().getAttribute("id"),
    firstPick,
  );
  assert.match(await page.locator(".venue-card").first().innerText(), /Soho/);
  await page.getByRole("button", { name: "Discover", exact: true }).click();
  await waitCards(page, 134);
  const input = page.getByRole("textbox", {
    name: "Search venues, areas, or what you need",
  });
  await input.fill("quiet cafés with wifi near UCL");
  await page.waitForFunction(
    () =>
      document.querySelectorAll(".venue-card").length > 0 &&
      document.querySelectorAll(".venue-card").length < 10,
  );
  assert.match(
    await page.locator(".query-interpretation").innerText(),
    /Bloomsbury/,
  );
  await input.fill("cafés with free wifi");
  await waitCards(page, 0);
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await waitCards(page, 134);
  await input.fill("unicorn");
  await waitCards(page, 0);
  assert.match(
    await page.locator(".query-interpretation").innerText(),
    /unicorn/,
  );
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await waitCards(page, 134);
  await page.locator(".venue-card").first().hover();
  await page.waitForFunction(
    () => document.querySelectorAll(".marker-selected").length === 1,
  );
  const marker = page.getByRole("button", {
    name: "View Bloomsbury Coffee House on map",
    exact: true,
  });
  await marker.focus();
  await marker.press("Enter");
  assert.equal(
    await page.locator("#detail-title").innerText(),
    "Bloomsbury Coffee House",
  );
  assert.match(
    await page.getByRole("dialog").innerText(),
    /postcode area, not the venue entrance/,
  );
  assert.match(
    await page.getByRole("dialog").innerText(),
    /not independently verified/,
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Save Bloomsbury Coffee House", exact: true })
    .click();
  await page.reload();
  await waitCards(page, 134);
  await page
    .getByRole("button", { name: /^Saved/ })
    .first()
    .click();
  await waitCards(page, 1);
  assert.match(
    await page.locator(".venue-card").innerText(),
    /Bloomsbury Coffee House/,
  );
  assert.equal(await page.getByRole("dialog").count(), 0);
  await page.getByRole("button", { name: "Discover", exact: true }).click();
  await waitCards(page, 134);
  await page
    .getByRole("button", {
      name: "Compare Bloomsbury Coffee House",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Compare Store Street Espresso", exact: true })
    .click();
  await page
    .locator(".compare-tray")
    .getByRole("button", { name: "Compare", exact: true })
    .click();
  assert.equal(await page.locator(".compare-table thead th").count(), 3);
  await capture(page, "compare");
  await page.getByRole("button", { name: "Close comparison" }).click();
  await page
    .getByRole("button", {
      name: "Compare The Observatory Coffee Shop",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Compare PROJECT68", exact: true })
    .click();
  assert.match(await page.locator(".compare-tray").innerText(), /3 of 3/);
  await page
    .locator(".compare-tray")
    .getByRole("button", { name: "Compare", exact: true })
    .click();
  assert.equal(await page.locator(".compare-table thead th").count(), 4);
  await page.getByRole("button", { name: "Close comparison" }).click();
  await page.getByRole("button", { name: "Clear comparison" }).click();
  assert.equal(
    await page.getByRole("checkbox", { name: "Demo crowds" }).count(),
    0,
  );
  await page
    .getByRole("button", { name: "Try crowd demo", exact: true })
    .click();
  await waitCards(page, 12);
  await page.getByRole("checkbox", { name: "Demo crowds" }).check();
  await page.getByRole("button", { name: "Busyness", exact: true }).click();
  assert.equal(
    await page
      .locator(".venue-card")
      .filter({ hasText: "Crowd unknown" })
      .count(),
    3,
  );
  assert.match(await page.locator(".legend-title").innerText(), /Demo/);
  await page.getByRole("button", { name: "Recenter map" }).click();
  await page.waitForTimeout(600);
  await capture(page, "heatmap");
  await page.getByRole("checkbox", { name: "Demo crowds" }).uncheck();
  assert.equal(
    await page
      .locator(".venue-card")
      .filter({ hasText: "Crowd unknown" })
      .count(),
    12,
  );
  await page.getByRole("button", { name: "London guide", exact: true }).click();
  await waitCards(page, 134);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await context.close();
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  await mobile.route("**/*", restrictNetwork);
  const phone = await mobile.newPage();
  debugPage = phone;
  phone.setDefaultTimeout(12000);
  phone.on("pageerror", (e) => errors.push(e.message));
  await phone.goto(base);
  await phone.getByRole("dialog").waitFor();
  await capture(phone, "mobile-onboarding");
  await phone.getByRole("button", { name: "Close preferences" }).click();
  await waitCards(phone, 134);
  await capture(phone, "mobile-list");
  await phone.getByRole("button", { name: /Show map/ }).click();
  await phone.waitForTimeout(500);
  await capture(phone, "mobile-map");
  await phone.getByRole("button", { name: /Show list/ }).click();
  await phone
    .getByRole("button", { name: "View Bloomsbury Coffee House", exact: true })
    .click();
  assert.equal(
    await phone
      .getByRole("dialog")
      .evaluate((el) => el.getBoundingClientRect().width),
    390,
  );
  await capture(phone, "mobile-detail");
  await phone.getByRole("button", { name: "Close venue details" }).click();
  await phone.getByRole("button", { name: /All filters/ }).click();
  await phone
    .getByLabel("Kind of space", { exact: true })
    .selectOption("Library");
  await capture(phone, "mobile-filters");
  await phone.getByRole("button", { name: /Show .* spaces/ }).click();
  assert.ok((await phone.locator(".venue-card").count()) >= 52);
  assert.equal(
    await phone.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await phone.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await phone.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await mobile.close();
  assert.deepEqual(errors, [], "No browser runtime errors");
  assert.deepEqual(
    forbidden,
    [],
    "No Supabase or other unapproved network requests",
  );
  console.log(
    "PASS: first-visit preferences, reload/edit/ranking, university access, local bookmarks, 134 imports, 113 map pins, Geist/tagline, comparison, fictional-only crowd simulation and desktop/mobile layouts. No Supabase connections.",
  );
} catch (error) {
  if (debugPage && !debugPage.isClosed()) await capture(debugPage, "failure");
  throw error;
} finally {
  await browser.close();
}
