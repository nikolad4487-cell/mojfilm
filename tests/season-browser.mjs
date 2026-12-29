import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7500);
  page.on("pageerror", (e) => console.log(e.message));
  const url = "https://drive.google.com/file/d/examplevideo123/preview";
  const row = {
    key: "a".repeat(64),
    title: "Test",
    description: "Opis",
    kind: "crtici",
    path: "/crtici/hrvatski/test/",
    slug: "test",
    language: "hrvatski",
    translation: "Sinkronizirano",
    videos: [
      {
        url,
        id: "examplevideo123",
        provider: "drive",
        number: 1,
        season: 1,
        status: "Dostupan",
      },
    ],
    images: [],
    categories: [],
    tags: [],
    issues: [],
  };
  let edit, saved, rights;
  await page.route("**/api/import/**", async (route) => {
    const req = route.request(),
      action = new URL(req.url()).searchParams.get("action");
    let json = {};
    if (action === "list")
      json = {
        rows: [row],
        published: [row.key],
        editing: { [row.key]: { version: row.language, urls: [url] } },
      };
    if (action === "rights") {
      rights = req.postDataJSON();
      json = { message: "Oznaka je spremljena." };
    }
    if (action === "edit") {
      edit = req.postDataJSON();
      row.language = edit.language;
      row.translation = edit.translation;
    }
    if (action === "season-folder") {
      const input = req.postDataJSON();
      if (input.preview && input.first !== 41) {
        return route.fulfill({
          json: {
            name: "Season 2",
            start: input.first,
            startsAtOne: true,
            missing: [],
            items: [],
            fingerprint: "start",
          },
        });
      }
      if (input.preview)
        json = {
          name: "Sezona 2",
          start: 41,
          missing: ["41", "43–82"],
          fingerprint: "abc",
          items: [
            {
              id: "a",
              name: "Sailor Moon 42 - Povratak.mp4",
              source: 42,
              number: 2,
              reason: "",
            },
            {
              id: "b",
              name: "S03E03.mp4",
              source: 3,
              number: 3,
              reason: "Druga sezona",
            },
          ],
        };
      else {
        saved = input;
        json = { saved: 1 };
      }
    }
    await route.fulfill({ json });
  });
  await page.goto("http://127.0.0.1:3251/admin/");
  await page.getByText(/Prava distribucije · bez oznake/).click();
  await page.getByLabel("Naslov za provjeru prava").selectOption(row.key);
  await page.getByLabel("Interna oznaka ugovora").fill("TEST-123");
  await page.getByText("Spremi oznaku dokumenta").click();
  await page.getByText("Oznaka je spremljena.").waitFor();
  assert.deepEqual(rights, {
    key: row.key,
    version: row.language,
    withdraw: false,
    reference: "TEST-123",
  });
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByText("Povuci naslov u skice").click();
  assert.equal(rights.withdraw, false);
  page.once("dialog", (dialog) => dialog.accept());
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("action=rights")),
    page.getByText("Povuci naslov u skice").click(),
  ]);
  assert.equal(rights.withdraw, true);
  await page.getByText(/Uredi objavljene naslove/).click();
  await page
    .getByLabel("Objavljeni naslov", { exact: true })
    .selectOption(row.key);
  await page.locator("select[name=language]:visible").selectOption("engleski");
  await page
    .locator("select[name=translation]:visible")
    .selectOption("Bez prijevoda");
  await page
    .getByText(/1. sezona · 1 epizoda/)
    .first()
    .click();
  await page.getByLabel("Jezik za 1. sezonu").selectOption("japanski");
  await page.getByLabel("Prijevod za 1. sezonu").selectOption("S prijevodom");
  await page.getByText(/Nova poveznica: .*engleski/).waitFor();
  await page
    .getByRole("button", { name: "Spremi izmjene", exact: true })
    .click();
  await page.getByText(/Izmjene su spremljene/).waitFor();
  assert.deepEqual(edit.seasonSettings, [
    { season: 1, language: "japanski", translation: "S prijevodom" },
  ]);
  assert.equal(edit.language, "engleski");
  assert.equal(edit.translation, "Bez prijevoda");
  await page.getByText("Dodaj epizodu ili novu sezonu").click();
  await page.getByRole("button", { name: "Nova sezona", exact: true }).click();
  await page.getByText(/Uvezi epizode iz mape.*2. sezona/).click();
  await page
    .getByLabel("Poveznica na mapu")
    .fill("https://drive.google.com/drive/folders/12345678901");
  await page.getByLabel("Prvi broj u datotekama").fill("30");
  await page.getByText("Pregledaj mapu", { exact: true }).click();
  await page.getByRole("button", { name: /Vrati početak na 1/ }).click();
  await page.getByText(/Datoteka broj 1 odgovara/).waitFor();
  assert.equal(
    await page.getByLabel("Prvi broj u datotekama").inputValue(),
    "1",
  );
  await page.getByLabel("Prvi broj u datotekama").fill("41");
  await page.getByLabel("Posljednji broj u datotekama").fill("82");
  await page.getByText("Pregledaj mapu").click();
  await page.getByText(/nisu prepoznati brojevi 41, 43–82/).waitFor();
  await page.getByText("Broj 42 → 2. epizoda").waitFor();
  await page.getByText(/Preskočeno · Druga sezona/).waitFor();
  assert.ok(await page.getByRole("checkbox", { name: /S03E03/ }).isDisabled());
  await page.getByRole("button", { name: /Dodaj u skice · 2/ }).click();
  await page.getByText(/U skice dodano/).waitFor();
  assert.deepEqual(saved.ids, ["a"]);
  assert.equal(saved.season, 2);
  assert.equal(saved.first, 41);
  assert.equal(saved.last, 82);
  assert.equal(saved.key, row.key);
  console.log("Uređivanje jezika i odabir nove sezone u administraciji OK");
} finally {
  await browser.close();
}
