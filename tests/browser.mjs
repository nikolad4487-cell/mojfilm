import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const origin = "http://127.0.0.1:3000";
  await page.goto(origin);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: "/tmp/mojfilm.png" });
  const card = page.locator(".card").first();
  const before = await card.boundingBox();
  await page.getByRole("button", { name: "Postavke gledatelja" }).click();
  await page.getByText("Velike", { exact: true }).click();
  await page.getByLabel("Opis u rubrici Izdvajamo").uncheck();
  await page.getByLabel("Smanjeno kretanje").check();
  await page.reload();
  await page.locator(".viewer[data-size=large][data-reduced=true]").waitFor();
  assert.ok((await card.boundingBox()).width > before.width);
  assert.equal(await page.locator(".copy p").count(), 0);
  await page.getByRole("button", { name: "Postavke gledatelja" }).click();
  await page.getByText("Vrati zadane postavke").click();
  await page.getByLabel("Zatvori postavke").click();
  await page.locator(".copy p").waitFor();
  await page.locator(".secondary").click();
  await page.getByText("Na listi").waitFor();
  await page.getByLabel("Traži").click();
  await page.getByPlaceholder("Pretraži naslove…").fill("grad");
  await page.locator(".rail a").first().click();
  await page.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0,
  );
  await page.locator("select").selectOption("2");
  await page.getByText("Sljedeća →").click();
  assert.match(await page.locator(".chosen").innerText(), /Susret/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/lista/");
  await page.locator(".rail a").first().waitFor();
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  await page.goto(origin + "/admin/");
  if (process.env.LOCAL_ADMIN_TOKEN && process.env.MOJ_TEST_WXR) {
    await page
      .locator("input[type=password]")
      .fill(process.env.LOCAL_ADMIN_TOKEN);
    await page.getByText("Prijava").click();
    await page
      .locator("input[type=file]")
      .setInputFiles(process.env.MOJ_TEST_WXR.split(":"));
    await page.getByText("Probni uvoz", { exact: true }).click();
    await page.getByText("Izvještaj").waitFor();
    assert.equal(await page.locator("details").count(), 23);
    console.log("Probni uvoz 23 objave");
  }
  assert.deepEqual(errors, []);
  console.log("Player, epizode, tražilica, lista i mobilni prikaz OK");
} finally {
  await browser.close();
}
