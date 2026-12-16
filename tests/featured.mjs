import http from "node:http";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

// Pokreni Next na portu 3251 uz SUPABASE_URL=http://127.0.0.1:3250 i probni ključ.
const rows = ["poster", "banner"].map((slot, i) => ({
  id: String(i).repeat(64),
  catalog: {
    title: "Naslov za probu " + i,
    language: "hrvatski",
    description: "Opis",
    kind: "filmovi",
    path: "/filmovi/hrvatski/test-" + i + "/",
    [slot]: "/" + slot + ".svg",
    episodes: [
      {
        number: 0,
        season: 1,
        url: "https://drive.google.com/file/d/examplevideo123/preview",
      },
    ],
  },
}));
const server = http
  .createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(req.url.startsWith("/rest/v1/titles") ? rows : []));
  })
  .listen(3250, "127.0.0.1");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage();
  await page.route(/\/(poster|banner)\.svg$/, (r) =>
    r.fulfill({
      contentType: "image/svg+xml",
      body:
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="' +
        (r.request().url().includes("poster") ? 900 : 338) +
        '"><rect width="100%" height="100%" fill="blue"/></svg>',
    }),
  );
  await page.goto("http://127.0.0.1:3251/");
  await page.waitForLoadState("networkidle");
  await page
    .locator(".poster img[data-shape=wide]")
    .first()
    .waitFor({ timeout: 6000 });
  for (const width of [1885, 820, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const art = page.locator(".poster img").nth(1);
    assert.equal(
      await art.evaluate((el) => getComputedStyle(el).objectFit),
      "contain",
    );
    const frame = await art.boundingBox();
    const wide = await page.locator(".poster img").first().boundingBox();
    assert.ok(wide.width > wide.height && frame.height > frame.width);
    const quick = await page.locator(".quick").nth(1).boundingBox();
    assert.ok(quick.y >= frame.y + frame.height);
    for (const slot of ["poster", "banner"]) {
      await page
        .locator(".dots button")
        .nth(slot === "poster" ? 0 : 1)
        .click();
      const img = page.locator('.featured-art[src="/' + slot + '.svg"]');
      await page.evaluate(() => window.scrollTo(0, 0));
      await img.evaluate((el) => el.decode());
      assert.equal(
        await img.evaluate((el) => getComputedStyle(el).objectFit),
        "contain",
      );
      const box = await img.boundingBox(),
        copy = await page.locator(".copy").boundingBox();
      console.log(slot, width, box);
      assert.ok(box.y >= 84 && box.x >= 0 && box.x + box.width <= width);
      assert.ok(
        width <= 800
          ? box.y + box.height <= copy.y
          : box.x >= copy.x + copy.width,
      );
    }
  }
  console.log("Cijeli poster i banner na tri širine OK");
} finally {
  await browser.close();
  server.close();
}
