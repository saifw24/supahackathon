// All auth/database responses below are test fixtures fulfilled in the browser.
// No Supabase project, real account or running database is involved.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base = process.env.NOOK_SYNC_TEST_URL || "http://localhost:3001";
const mockOrigin = "http://127.0.0.1:54321";
const cloud = new Map(),
  writes = [],
  forbidden = [],
  errors = [];
let failWrites = false;
let failReports = false;
const visitorReports = new Map();
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222";
function user(id) {
  return {
    id,
    aud: "authenticated",
    role: "authenticated",
    email: id === A ? "a@example.test" : "b@example.test",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
}
function token(id) {
  const b = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  return `${b({ alg: "HS256", typ: "JWT" })}.${b({ sub: id, aud: "authenticated", role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.local_test_signature`;
}
function sub(request) {
  try {
    return JSON.parse(
      Buffer.from(
        request.headers().authorization.split(" ")[1].split(".")[1],
        "base64url",
      ).toString(),
    ).sub;
  } catch {
    return null;
  }
}
async function routeApi(route) {
  const r = route.request(),
    u = new URL(r.url());
  if (
    u.origin === new URL(base).origin ||
    u.hostname === "tiles.openfreemap.org"
  )
    return route.continue();
  if (u.origin !== mockOrigin) {
    forbidden.push(u.href);
    return route.abort();
  }
  const reply = (body, status = 200) =>
    route.fulfill({
      status,
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "*",
      },
      body: body === undefined ? "" : JSON.stringify(body),
    });
  if (r.method() === "OPTIONS") return reply({}, 200);
  if (u.pathname === "/auth/v1/token") {
    const body = r.postDataJSON(),
      id = body.email === "b@example.test" ? B : A;
    return reply({
      access_token: token(id),
      refresh_token: "local-refresh-" + id,
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      token_type: "bearer",
      user: user(id),
    });
  }
  if (u.pathname === "/auth/v1/user")
    return sub(r)
      ? reply(user(sub(r)))
      : reply({ message: "Test session missing" }, 401);
  if (u.pathname === "/auth/v1/logout")
    return route.fulfill({
      status: 204,
      headers: { "access-control-allow-origin": "*" },
    });
  if (u.pathname === "/rest/v1/rpc/current_visitor_busyness")
    return reply([...visitorReports.values()]);
  if (u.pathname === "/rest/v1/rpc/submit_visitor_report") {
    assert.ok(sub(r), "Reports require an authenticated session");
    const body = r.postDataJSON();
    assert.deepEqual(Object.keys(body).sort(), [
      "p_present",
      "p_score",
      "p_venue_id",
    ]);
    assert.equal(body.p_present, true);
    if (failReports)
      return reply(
        {
          message: "Please wait a minute before another report.",
          code: "P0001",
        },
        400,
      );
    const now = Date.now();
    visitorReports.set(body.p_venue_id, {
      venue_id: body.p_venue_id,
      score: body.p_score,
      report_count: 1,
      observed_at: new Date(now).toISOString(),
      expires_at: new Date(now + 1800000).toISOString(),
    });
    return reply(null);
  }
  if (u.pathname === "/rest/v1/profiles") {
    const id = sub(r);
    assert.ok(
      id === A || id === B,
      "Every profile request has an authenticated test user",
    );
    if (r.method() === "GET") {
      assert.equal(u.searchParams.get("user_id"), "eq." + id);
      return reply(
        cloud.has(id) ? [{ client_preferences: cloud.get(id) }] : [],
      );
    }
    if (r.method() === "POST") {
      const row = r.postDataJSON();
      assert.equal(row.user_id, id, "Profile writes use the session owner");
      if (failWrites)
        return reply(
          { message: "Simulated offline write failure", code: "TEST_OFFLINE" },
          503,
        );
      cloud.set(id, row.client_preferences);
      writes.push(id);
      return reply(undefined, 201);
    }
  }
  throw new Error(
    "Unexpected local test API: " + r.method() + " " + u.pathname,
  );
}
async function until(fn) {
  const end = Date.now() + 12000;
  while (Date.now() < end) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 70));
  }
  assert.ok(fn(), "Timed out waiting for local mock sync");
}
async function signIn(page, email) {
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("test-password-123");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Account menu" }).waitFor();
}
async function editArea(page, previous, next) {
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: previous, exact: true }).click();
  await page.getByRole("button", { name: next, exact: true }).click();
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Find my nook", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}
const p = {
  role: "professional",
  areas: ["Soho"],
  university_id: null,
  campus_id: null,
  noise: null,
  budget: 2,
  categories: ["Café"],
  prefer_uncrowded: false,
  onboarding_complete: true,
};
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader"],
});
try {
  async function device(preferences) {
    const c = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    });
    await c.route("**/*", routeApi);
    if (preferences)
      await c.addInitScript((value) => {
        if (!localStorage.getItem("nook.preferences.v1"))
          localStorage.setItem(
            "nook.preferences.v1",
            JSON.stringify({ version: 1, preferences: value }),
          );
      }, preferences);
    const page = await c.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    return { c, page };
  }
  const one = await device(p);
  await one.page.locator(".venue-card").first().waitFor();
  assert.equal(
    writes.length,
    0,
    "Anonymous preferences cause no database write",
  );
  await signIn(one.page, "a@example.test");
  await until(() => cloud.get(A)?.preferences.areas.includes("Soho"));
  assert.ok(
    (
      await one.page.evaluate(() =>
        JSON.parse(localStorage.getItem("nook.preferences.v1")),
      )
    ).preferences.areas.includes("Soho"),
  );
  await one.page
    .getByRole("button", { name: "View Bloomsbury Coffee House", exact: true })
    .click();
  const crowdDialog = one.page.getByRole("dialog");
  assert.equal(
    await crowdDialog
      .getByRole("button", { name: "Not too busy", exact: true })
      .isDisabled(),
    true,
  );
  await crowdDialog
    .getByRole("checkbox", { name: "I’m at this venue now" })
    .check();
  await crowdDialog
    .getByRole("button", { name: "Not too busy", exact: true })
    .click();
  await crowdDialog
    .getByText("Report shared. Thank you.", { exact: true })
    .waitFor();
  await crowdDialog.getByText(/Based on 1 recent visitor report/).waitFor();
  await one.page.getByRole("button", { name: "Close venue details" }).click();
  assert.match(
    await one.page.locator(".venue-card").first().innerText(),
    /Visitor report/,
  );
  failReports = true;
  await one.page
    .getByRole("button", { name: "View Store Street Espresso", exact: true })
    .click();
  await one.page
    .getByRole("checkbox", { name: "I’m at this venue now" })
    .check();
  await one.page
    .getByRole("dialog")
    .getByRole("button", { name: "Busy", exact: true })
    .click();
  await one.page
    .getByRole("alert")
    .filter({ hasText: "Please wait a minute" })
    .waitFor();
  await one.page.getByRole("button", { name: "Close venue details" }).click();
  failReports = false;
  await editArea(one.page, "Soho", "Fitzrovia");
  assert.ok(
    (
      await one.page.evaluate(() =>
        JSON.parse(localStorage.getItem("nook.preferences.v1")),
      )
    ).preferences.areas.includes("Fitzrovia"),
    "Local storage updates immediately",
  );
  await until(() => cloud.get(A)?.preferences.areas.includes("Fitzrovia"));
  const two = await device({ ...p, areas: ["Bloomsbury"] });
  await signIn(two.page, "a@example.test");
  await two.page.waitForFunction(() =>
    JSON.parse(
      localStorage.getItem("nook.preferences.v1"),
    ).preferences.areas.includes("Fitzrovia"),
  );
  assert.deepEqual(
    cloud.get(A).preferences.areas,
    ["Fitzrovia"],
    "Existing cloud preferences win over a different browser",
  );
  await two.page.reload();
  await two.page.getByRole("button", { name: "Account menu" }).waitFor();
  assert.equal(
    await two.page.getByRole("dialog").count(),
    0,
    "Remembered login does not restart onboarding",
  );
  await two.page.getByRole("button", { name: "Account menu" }).click();
  await two.page.getByRole("button", { name: "Sign out", exact: true }).click();
  assert.deepEqual(
    (
      await two.page.evaluate(() =>
        JSON.parse(localStorage.getItem("nook.preferences.v1")),
      )
    ).preferences.areas,
    ["Fitzrovia"],
    "Signing out preserves browser choices",
  );
  await signIn(two.page, "b@example.test");
  await until(() => cloud.get(B)?.preferences.areas.includes("Fitzrovia"));
  failWrites = true;
  await editArea(one.page, "Fitzrovia", "Soho");
  await one.page.getByRole("button", { name: "Account menu" }).click();
  await one.page.locator(".account-sync-error").waitFor();
  assert.deepEqual(
    (
      await one.page.evaluate(() =>
        JSON.parse(localStorage.getItem("nook.preferences.v1")),
      )
    ).preferences.areas,
    ["Soho"],
  );
  assert.deepEqual(cloud.get(A).preferences.areas, ["Fitzrovia"]);
  failWrites = false;
  await one.page
    .getByRole("button", { name: "Retry sync", exact: true })
    .click();
  await until(() => cloud.get(A)?.preferences.areas.includes("Soho"));
  assert.deepEqual(
    cloud.get(B).preferences.areas,
    ["Fitzrovia"],
    "Separate account remains unchanged",
  );
  assert.deepEqual(
    (
      await one.page.evaluate(() =>
        JSON.parse(localStorage.getItem("nook.preferences.v1")),
      )
    ).preferences.areas,
    ["Soho"],
    "Retry uploads local changes rather than overwriting them with old cloud data",
  );
  await one.c.close();
  await two.c.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(forbidden, []);
  console.log(
    "PASS (local mocked API only): anonymous browser persistence, new-account upload, existing-account restore on another device, background sync, account separation, sign-out retention offline-write retry, authenticated visitor reports, public summaries and report error handling. No Supabase project was contacted.",
  );
} finally {
  await browser.close();
}
