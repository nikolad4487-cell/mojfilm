import http from "node:http";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const video = {
  url: "https://drive.google.com/file/d/examplevideo123/preview",
  number: 1,
  season: 1,
  name: "Početak",
  status: "Potrebna ručna provjera",
  provider: "drive",
};
const rows = ["serije", "serije", "filmovi", "crtici"].map((kind, i) => ({
  payload: {
    key: String(i).repeat(64),
    title: "Test " + i,
    path: "/" + kind + "/hrvatski/test-" + i + "/",
    kind,
    categories: [],
    issues: [],
    images: [],
    videos: [video],
  },
}));
const writes = [];
const user = { id: "11111111-1111-1111-1111-111111111111" };
const server = http
  .createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    let data = [];
    if (path === "/auth/v1/token")
      data = {
        access_token: "test",
        refresh_token: "mock",
        expires_in: 3600,
        token_type: "bearer",
        user,
      };
    if (path === "/auth/v1/user") data = user;
    if (path === "/rest/v1/roles") data = [{ role: "admin" }];
    if (path === "/rest/v1/migration_records") data = rows;
    if (path === "/rest/v1/titles")
      data = req.url.includes("select=published")
        ? { published: false }
        : req.url.includes("catalog")
          ? []
          : [{ id: rows[0].payload.key }];
    if (path === "/rest/v1/rpc/publish_catalog") {
      let body = "";
      for await (const part of req) body += part;
      writes.push(JSON.parse(body).k);
    }
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(data));
  })
  .listen(3250, "127.0.0.1");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(7500);
  await p.goto("http://127.0.0.1:3251/admin/");
  await p.waitForLoadState("networkidle");
  await p.fill("[name=email]", "test@example.org");
  await p.fill("[name=password]", "test");
  await p.click("button");
  const group = p.locator("fieldset").first();
  await group.locator("select").selectOption("serije");
  await group.getByText("Odaberi sve dostupne (1)").click();
  assert.ok(await group.locator(".primary").isDisabled());
  await group.locator("select").selectOption("");
  await group.getByText("Odaberi sve dostupne (3)").click();
  await group.locator("input").last().check();
  await group.locator(".primary").click();
  await group.getByText("Objavljeno u ovoj sesiji: 3").waitFor();
  assert.deepEqual(
    writes,
    rows.slice(1).map((r) => r.payload.key),
  );
  console.log("Grupna objava kroz preglednik i API OK");
} finally {
  await browser.close();
  server.close();
}
