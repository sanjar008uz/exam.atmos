import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../api/worker";
import { readFileSync } from "node:fs";
const oldOrigin = "https://exam-atmos.datateem.workers.dev";
const newOrigin = "https://examatmos.uz";
const env = { ORIGIN: oldOrigin, GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test", DATABASE_URL: "test", LIMIT: { limit: async () => ({ success: true }) }, ASSETS: { fetch: async () => new Response("landing") } };
test("secondary origin is denied until explicitly enabled; OAuth callbacks match the actual approved host", async () => {
  assert.equal((await worker.fetch(new Request(newOrigin + "/api/mode"), env)).status, 503);
  const dual = { ...env, SECONDARY_ORIGIN: newOrigin };
  for (const origin of [oldOrigin, newOrigin]) {
    const mode = await worker.fetch(new Request(origin + "/api/mode"), dual);
    assert.deepEqual(await mode.json(), { local: false });
    assert.equal(mode.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const start = await worker.fetch(new Request(origin + "/api/auth/google/start", {headers: {"X-Forwarded-Host": "attacker.test"}}), dual);
    assert.equal(new URL(start.headers.get("location")!).searchParams.get("redirect_uri"), origin + "/api/auth/google/callback");
    assert.match(start.headers.get("set-cookie")!, /Secure/i);
    assert.doesNotMatch(start.headers.get("set-cookie")!, /Domain=/i);
  }
  assert.equal((await worker.fetch(new Request("https://attacker.test/api/mode"), dual)).status, 503);
  const cross = new Request(newOrigin + "/api/auth/logout", { method: "POST", headers: { Origin: oldOrigin, "Content-Type": "application/json" }, body: "{}" });
  assert.equal((await worker.fetch(cross, dual)).status, 403);
});
test("optional canonical home redirect does not break API or OAuth callback", async () => {
  const dual = { ...env, ORIGIN: newOrigin, SECONDARY_ORIGIN: oldOrigin };
  assert.equal(await (await worker.fetch(new Request(oldOrigin), dual)).text(), "landing");
  const enabled = { ...dual, REDIRECT_SECONDARY_HOME: "true" };
  const redirect = await worker.fetch(new Request(oldOrigin + "/?secret=not-forwarded"), enabled);
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get("Location"), newOrigin + "/");
  assert.equal(redirect.headers.get("Cache-Control"), "no-store");
  assert.equal(await (await worker.fetch(new Request(newOrigin), enabled)).text(), "landing");
  assert.equal((await worker.fetch(new Request(oldOrigin + "/api/mode"), enabled)).status, 200);
  assert.equal((await worker.fetch(new Request(oldOrigin + "/api/auth/google/callback"), enabled)).status, 403);
  assert.equal((await worker.fetch(new Request("https://unapproved.test/"), enabled)).status, 404);
});
test("public metadata, sitemap and robots reference only the new canonical domain; favicon exists", () => {
  const html = readFileSync("index.html", "utf8");
  const sitemap = readFileSync("public/sitemap.xml", "utf8");
  const robots = readFileSync("public/robots.txt", "utf8");
  assert.match(html, /rel="canonical" href="https:\/\/examatmos\.uz\/"/);
  assert.match(html, /name="description"/);
  assert.match(sitemap, /<loc>https:\/\/examatmos\.uz\/<\/loc>/);
  assert.match(robots, /Disallow: \/api\//);
  assert.ok(readFileSync("public/exam-atmos-round-v23.webp").length > 0);
});
