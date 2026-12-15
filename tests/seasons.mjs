import http from "node:http";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
let count = 1;
const api = http
  .createServer((req, res) => {
    const episodes = Array.from({ length: count * 2 }, (_, i) => ({
      season: Math.floor(i / 2) + 1,
      number: (i % 2) + 1,
      name: "Test",
      url: "https://drive.google.com/file/d/examplevideo" + i + "/preview",
    }));
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify(
        req.url.startsWith("/rest/v1/titles")
          ? [
              {
                id: "a".repeat(64),
                catalog: {
                  path: "/serije/hrvatski/test/",
                  kind: "serije",
                  title: "Test",
                  language: "HR",
                  episodes,
                },
              },
            ]
          : [],
      ),
    );
  })
  .listen(3374, "127.0.0.1");
const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3375"],
  {
    env: {
      ...process.env,
      SUPABASE_URL: "http://127.0.0.1:3374",
      SUPABASE_SERVICE_ROLE_KEY: "mock",
    },
    stdio: "inherit",
  },
);
try {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage();
    await page.route("https://drive.google.com/**", (r) => r.abort());
    const url = "http://127.0.0.1:3375/serije/hrvatski/test/";
    for (let i = 0; i < 30; i++) {
      if (await fetch(url).catch(() => false)) break;
      await page.waitForTimeout(200);
    }
    await page.goto(url);
    assert.equal(await page.locator(".player select").count(), 0);
    assert.doesNotMatch(await page.locator(".player h2").innerText(), /sezona/);
    assert.equal(await page.locator(".episode").count(), 2);
    for (count of [2, 3]) {
      await page.reload();
      const picker = page.getByLabel("Odaberi sezonu");
      assert.equal(await picker.locator("option").count(), count);
      await picker.selectOption(String(count));
      await page
        .locator(".player h2")
        .filter({ hasText: count + ". sezona" })
        .waitFor({ timeout: 4000 });
      assert.equal(await page.locator(".episode").count(), 2);
    }
    console.log("Jedna, dvije i tri sezone OK");
  } finally {
    await browser.close();
  }
} finally {
  app.kill();
  api.close();
}
