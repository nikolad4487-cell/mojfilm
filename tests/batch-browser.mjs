import sharp from "sharp";
import http from "node:http";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
let editCatalog, banners;
const video = {
  id: "examplevideo123",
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
rows.push({
  payload: {
    ...rows[0].payload,
    key: "f".repeat(64),
    title: "Prazna skica",
    videos: [],
  },
});
const writes = [];
let automatic = false,
  numbering;
const hidden = [];
let refreshes = 0,
  logouts = 0;
const user = { id: "11111111-1111-1111-1111-111111111111" };
const server = http
  .createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    let data = [];
    if (path === "/auth/v1/token" && req.url.includes("refresh_token"))
      refreshes++;
    if (path === "/auth/v1/logout" && req.url.includes("scope=local"))
      logouts++;
    if (path === "/auth/v1/token")
      data = {
        access_token: "test",
        refresh_token: "mock",
        expires_in: 3600,
        token_type: "bearer",
        user,
      };
    if (path === "/auth/v1/user") data = user;
    if (path === "/rest/v1/settings")
      data = [{ value: automatic ? user.id : null }];
    if (path === "/rest/v1/settings" && req.method === "POST") {
      let body = "";
      for await (const part of req) body += part;
      const setting = JSON.parse(body);
      if (setting.key === "holiday_banners") banners = setting;
      else numbering = setting;
      data = [];
    }
    if (path === "/rest/v1/settings" && req.url.includes("holiday_banners"))
      data = banners ? [banners] : [];
    if (path === "/rest/v1/settings" && req.url.includes("numbering"))
      data = numbering ? [numbering] : [];
    if (path === "/rest/v1/rpc/manage_downloads") {
      let body = "";
      for await (const part of req) body += part;
      const request = JSON.parse(body);
      assert.equal(request.actor, user.id);
      assert.equal(request.confirmed, true);
      automatic = request.operation === "all";
      data = 1;
    }
    if (path === "/rest/v1/roles") data = [{ role: "admin" }];
    if (path === "/rest/v1/migration_records") data = rows;
    if (path === "/rest/v1/titles")
      data = req.url.includes("select=published")
        ? { published: false }
        : req.url.includes("catalog")
          ? []
          : [{ id: rows[0].payload.key }];
    if (
      path === "/rest/v1/titles" &&
      req.url.includes("catalog") &&
      req.url.includes("published=eq.true")
    )
      data = [
        {
          id: rows[0].payload.key,
          catalog: {
            title: "Serija",
            language: "engleski",
            episodes: [2, 3].map((number) => ({
              ...video,
              number,
              url: video.url + number,
            })),
          },
        },
      ];
    if (
      path === "/rest/v1/titles" &&
      req.url.includes("catalog") &&
      req.url.includes("id=in.")
    )
      data = [{ id: rows[0].payload.key, catalog: { episodes: [video] } }];
    if (
      editCatalog &&
      path === "/rest/v1/titles" &&
      req.url.includes("catalog")
    )
      data = [{ id: rows[0].payload.key, catalog: editCatalog }];
    if (
      [
        "/rest/v1/rpc/edit_published",
        "/rest/v1/rpc/edit_published_slug",
      ].includes(path)
    ) {
      let body = "";
      for await (const part of req) body += part;
      const change = JSON.parse(body);
      assert.equal(change.k, rows[0].payload.key);
      rows[0].payload = change.draft;
      editCatalog = change.catalog_new;
    }
    if (path === "/rest/v1/rpc/add_drive_video") {
      let body = "";
      for await (const part of req) body += part;
      const { fresh, draft } = JSON.parse(body);
      if (fresh) rows.push({ payload: draft });
      else rows.find((r) => r.payload.key === draft.key).payload = draft;
    }
    if (path === "/rest/v1/rpc/apply_check") {
      let body = "";
      for await (const part of req) body += part;
      hidden.push(JSON.parse(body));
    }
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
  p.setDefaultTimeout(20000);
  await p.goto("http://127.0.0.1:3251/admin/");
  await p.locator("[name=email]").waitFor();
  await p.fill("[name=email]", "test@example.org");
  await p.fill("[name=password]", "test");
  await p.click("button");
  await p.getByText("Odjava").waitFor();
  const cookies = await p.context().cookies();
  assert.equal(
    cookies.filter(
      (c) =>
        c.name.startsWith("mf-") && c.httpOnly && c.expires > Date.now() / 1000,
    ).length,
    2,
  );
  await p.reload();
  await p.getByText("Odjava").waitFor();
  assert.equal(refreshes, 0);
  await p.getByText(/Provjera brojeva epizoda/).click();
  await p.getByText("Prikaži od 1", { exact: true }).click();
  await p.getByText(/Na stranici 1, 2/).waitFor();
  assert.equal(numbering.value.corrected, true);
  await p.context().clearCookies({ name: "mf-access" });
  await p.reload();
  await p.getByText("Odjava").waitFor();
  assert.equal(refreshes, 1);
  await p.getByText(/Provjera brojeva epizoda/).click();
  await p.getByText("Vrati izvorne brojeve").click();
  await p.getByText(/Na stranici 2, 3/).waitFor();
  assert.equal(numbering.value.corrected, false);
  await p.getByText("Preuzimanja s Google diska", { exact: true }).click();
  p.once("dialog", (d) => d.accept());
  await p.getByText("Dopusti za sve postojeće i buduće videe").click();
  await p.getByText("Isključi za buduće videe").waitFor({ timeout: 8000 });
  assert.equal(automatic, true);
  p.once("dialog", (d) => d.accept());
  await p.getByText("Isključi za buduće videe").click();
  await p.getByText("Uključi za buduće videe").waitFor({ timeout: 8000 });
  assert.equal(automatic, false);
  await p.getByText("Preuzimanja s Google diska", { exact: true }).click();
  console.log("Grupno preuzimanje i zaustavljanje automatike OK");
  const action = p.getByText(
    "Automatski dodaj slike, objavi i dopusti preuzimanja",
    { exact: true },
  );
  await action.click();
  let batches = 0;
  await p.route("**/api/import/?action=automate", async (r) => {
    assert.equal(r.request().postDataJSON().confirmed, true);
    batches++;
    await r.fulfill({
      json: { published: batches > 1, images: 1, downloads: 1 },
    });
  });
  p.once("dialog", (d) => d.dismiss());
  await p.getByText("Obradi sve (4)").click();
  assert.equal(batches, 0);
  p.once("dialog", (d) => d.accept());
  await p.getByText("Obradi sve (4)").click();
  await p
    .getByText(/Završeno. Obrađeno 4 .*Nove slike 4 .*Objavljeno 3/)
    .waitFor();
  await p.getByText("Obradi sve (4)").waitFor();
  assert.equal(batches, 4);
  await action.click();
  await p.getByText("Potvrdi sve reprodukcije (4)", { exact: true }).click();
  assert.equal(await p.locator("input[name=id]:checked").count(), 4);
  await p.locator("summary").filter({ hasText: "Test 0" }).click();
  await p
    .locator("details")
    .filter({ hasText: "Test 0" })
    .getByText("Poništi sve potvrde (1)")
    .click();
  assert.equal(await p.locator("input[name=id]:checked").count(), 3);
  assert.equal(await p.locator("input[name=rights]:checked").count(), 0);
  assert.equal(writes.length, 0);
  const editor = p.locator("details[open] canvas");
  await p
    .locator("details[open] input[name=image]")
    .first()
    .setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: await sharp("public/kino.png").resize(800, 400).png().toBuffer(),
    });
  await editor.waitFor({ timeout: 5000 });
  assert.equal(await editor.getAttribute("width"), "1200");
  await p.getByText("Zakreni 90°").click();
  assert.equal(await editor.getAttribute("width"), "600");
  assert.equal(await editor.getAttribute("height"), "1200");
  await p.getByText("Vrati izvorni kadar").click();
  assert.equal(await editor.getAttribute("height"), "600");
  let webp = false;
  await p.route("**/api/import/?action=image", async (route) => {
    webp = route.request().postDataBuffer().includes(Buffer.from("WEBP"));
    await route.fulfill({ json: { url: "/kino.png" } });
  });
  await p
    .locator("details[open]")
    .getByText("Spremi sliku", { exact: true })
    .click();
  await p.getByText("Slika je spremljena.").waitFor();
  assert.ok(webp);
  assert.equal(await editor.count(), 0);
  const photos = p
    .locator("details")
    .filter({ hasText: "Grupno dodaj slike s računala" })
    .first();
  await photos.locator("summary").first().click();
  const large = await sharp("public/kino.png")
    .resize(1400, 1400)
    .png({ compressionLevel: 0 })
    .toBuffer();
  assert.ok(large.length > 4000000 && large.length <= 10000000);
  await photos.locator("input[type=file]").setInputFiles({
    name: "Test 1.png",
    mimeType: "image/png",
    buffer: large,
  });
  await photos.getByText(/Test 1.png → Test 1/).waitFor();
  await photos.getByText("Spremi odabrane slike (1)").waitFor();
  const buffer = await sharp("public/kino.png")
    .resize(100, 100)
    .png()
    .toBuffer();
  await photos.locator("input[type=file]").setInputFiles(
    ["Test 1 S01E01.png", "X.png"].map((name) => ({
      name,
      mimeType: "image/png",
      buffer,
    })),
  );
  await photos.getByText(/Nema podudaranja/).waitFor();
  const upload = p.waitForRequest((req) => req.url().includes("action=image"));
  await photos.getByText("Spremi odabrane slike (1)").click();
  const sent = (await upload).postDataBuffer().toString("latin1");
  assert.ok(sent.includes("onlyMissing") && sent.includes("1-1"));
  await photos.getByText(/Spremljeno/).waitFor();
  await photos.locator("summary").first().click();
  const group = p.locator("fieldset").filter({ hasText: "Grupna objava" });
  assert.equal(await group.getByText(/Prazna skica/).count(), 0);
  assert.equal(
    await p.locator("summary").filter({ hasText: "Prazna skica" }).count(),
    0,
  );
  assert.equal(
    await p
      .locator("select[name=key] option")
      .filter({ hasText: "Prazna skica" })
      .count(),
    1,
  );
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
    rows.slice(1, 4).map((r) => r.payload.key),
  );
  await p.route("**/api/import/?action=drive-review", (r) =>
    r.fulfill({
      json: {
        results: [
          {
            id: video.id,
            status: "Ograničen pristup",
            reason: "Google je blokirao pristup.",
            termsBlocked: true,
          },
        ],
      },
    }),
  );
  await p
    .locator("summary")
    .filter({ hasText: "Provjera Google diska" })
    .click();
  await p.getByText("Provjeri sve Drive videozapise").click();
  await p.getByText("Provjereno 1 / 1").waitFor();
  await p.getByText("Obriši skrivene zabrane iz izvještaja (1)").waitFor();
  assert.equal(await p.getByText("Otvori na Disku").count(), 4);
  assert.equal(await p.locator("input[name=id]:enabled").count(), 0);
  if (process.env.TEST_DRIVE_FIXTURE) {
    await p.unroute("**/api/import/?action=drive-review");
    p.once("dialog", (dialog) => dialog.accept());
    await p.getByText("Provjeri i sakrij Googleove zabrane").click();
    await p.getByText("Skriveno iz javnog prikaza", { exact: true }).waitFor();
    assert.deepEqual(hidden, [
      { k: rows[0].payload.key, link: video.url, result: "Ograničen pristup" },
    ]);
    console.log("Uklonjen samo objavljeni izvor s potvrđenom zabranom");
  }
  await p.getByText("Dodaj crtić, seriju, film ili epizodu").click();
  const manual = p
    .locator("details")
    .filter({ hasText: "Dodaj crtić, seriju, film ili epizodu" });
  await manual.locator("[name=title]").fill("Test ručnog unosa");
  await manual.locator("[name=kind]").selectOption("filmovi");
  await manual.getByLabel("Film u epizodama").check();
  await manual.locator("[name=number]").waitFor();
  await manual.locator("[name=kind]").selectOption("crtici");
  await manual.getByLabel("Trajanje u minutama").fill("27");
  await manual
    .locator("[name=video]")
    .fill("https://drive.google.com/file/d/examplevideo999/view");
  await manual.getByText("Spremi u skice", { exact: true }).click();
  await manual.getByText(/Spremljeno u skice/).waitFor({ timeout: 5000 });
  assert.equal(rows.at(-1).payload.videos[0].duration, 27);
  assert.equal(await manual.locator("[name=number]").inputValue(), "2");
  await manual.getByText("Nova sezona", { exact: true }).click();
  assert.equal(await manual.locator("[name=season]").inputValue(), "2");
  assert.equal(await manual.locator("[name=number]").inputValue(), "1");
  console.log("Ručni unos i nova sezona OK");
  await p.reload();
  await photos.locator("summary").first().click();
  await photos.getByText("Skice slika (1)").waitFor();
  const pick = photos.getByLabel("Odaberi naslov za X.png");
  assert.equal(
    await pick.locator("option").filter({ hasText: "Prazna skica" }).count(),
    0,
  );
  await pick.selectOption(rows[1].payload.key);
  const post = p.waitForRequest((req) => req.url().includes("action=image"));
  await photos.getByText("Spremi kao poster").click();
  const body = (await post).postDataBuffer().toString("latin1");
  assert.ok(
    body.includes("poster") &&
      body.includes(rows[1].payload.key) &&
      body.includes("onlyMissing"),
  );
  await photos.getByText("Skice slika (0)").waitFor();
  console.log("Skica slike preživjela osvježavanje i ručno povezana OK");
  editCatalog = {
    title: rows[0].payload.title,
    path: rows[0].payload.path,
    language: "hrvatski",
    episodes: [{ ...video }],
  };
  await p.reload();
  const panel = p
    .locator("details")
    .filter({ hasText: "Uredi objavljene naslove" })
    .first();
  await panel.getByText(/Uredi objavljene naslove/).click();
  await panel.getByLabel("Objavljeni naslov").selectOption(rows[0].payload.key);
  await panel.locator("[name=editTitle]").fill("Novi naslov");
  await panel.locator("[name=editDescription]").fill("Novi opis");
  const save = panel.getByText("Spremi izmjene", { exact: true });
  await save.click();
  await panel.getByText(/Izmjene su spremljene/).waitFor({ timeout: 5000 });
  assert.equal(editCatalog.title, "Novi naslov");
  assert.equal(editCatalog.description, "Novi opis");
  await panel.getByText("Dodaj epizodu ili novu sezonu").click();
  await panel.getByText("Nova sezona", { exact: true }).click();
  await panel
    .locator("[name=video]")
    .fill("https://drive.google.com/file/d/examplevideo998/view");
  await panel.getByText("Spremi u skice", { exact: true }).click();
  await panel.getByText(/Spremljeno u skice/).waitFor({ timeout: 5000 });
  assert.equal(editCatalog.episodes.length, 1);
  await panel.locator("summary").filter({ hasText: "2. sezona" }).click();
  await panel.locator("[name=publish1]").check();
  await panel.locator("[name=rightsEdit]").check();
  await save.click();
  await panel.getByText(/Izmjene su spremljene/).waitFor({ timeout: 5000 });
  assert.deepEqual(
    editCatalog.episodes.map((e) => [e.season, e.number]),
    [
      [1, 1],
      [2, 1],
    ],
  );
  console.log("Uređivanje objave i potvrda nove sezone OK");
  await p.setExtraHTTPHeaders({ "x-real-ip": "192.0.2.12" });
  const cosmos = {
    title: "Pretty Guardian Sailor Moon Cosmos - The Movie",
    language: "engleski",
    kind: "crtici",
    videos: [2, 3].map((number) => ({
      ...video,
      number,
      name: "Part " + (number - 1),
      url: video.url + number,
    })),
  };
  Object.assign(rows[0].payload, cosmos);
  Object.assign(editCatalog, cosmos, { episodes: cosmos.videos });
  await p.reload();
  await panel.getByText(/Uredi objavljene naslove/).click();
  await panel.getByLabel("Objavljeni naslov").selectOption(rows[0].payload.key);
  await panel.locator("summary").filter({ hasText: "1. sezona" }).click();
  for (const n of [1, 2]) {
    const block = panel
      .getByText(n + ". epizoda · Objavljeno", { exact: true })
      .locator("..");
    assert.equal(
      await block.getByLabel("Naziv epizode").inputValue(),
      "Part " + n,
    );
  }
  console.log("Cosmos – uređivač prikazuje 1. Part 1 i 2. Part 2");
  rows[0].payload.videos = [{ ...video, number: 0, duration: 87 }];
  rows[0].payload.kind = "filmovi";
  editCatalog.episodes = rows[0].payload.videos;
  await p.reload();
  await panel.getByText(/Uredi objavljene naslove/).click();
  await panel.getByLabel("Objavljeni naslov").selectOption(rows[0].payload.key);
  const minutes = panel.getByLabel("Trajanje u minutama");
  assert.equal(await minutes.inputValue(), "87");
  await minutes.fill("93");
  await save.click();
  await panel.getByText(/Izmjene su spremljene/).waitFor({ timeout: 5000 });
  assert.equal(editCatalog.episodes[0].duration, 93);
  await p.route("**/api/import/?action=minutes", async (route) => {
    const { items, overwrite } = route.request().postDataJSON();
    assert.equal(overwrite, false);
    assert.ok(
      items.length > 0 &&
        items.every((i) => !i.duration && i.key !== rows[0].payload.key),
    );
    await route.fulfill({
      json: {
        results: items.map((i) => ({
          id: i.key + ":" + i.index,
          seconds: 2854,
          minutes: 48,
        })),
      },
    });
  });
  await p.getByText("Trajanje videa s Google diska", { exact: true }).click();
  await p
    .getByRole("button", { name: /Automatski dohvati trajanje svih videa/ })
    .click();
  await p
    .getByText(/47 min 34 s → 48 min/)
    .first()
    .waitFor();
  await p.getByText(/Završeno · Spremljeno/).waitFor();
  console.log(
    "Skupni dohvat preskače postojeće minute i prikazuje zaokruživanje OK",
  );
  await p.getByText("Blagdanski banneri", { exact: true }).click();
  const christmas = p.getByRole("group", { name: "Božić i Nova godina" });
  const easter = p.getByRole("group", { name: "Uskrs" });
  await christmas.getByText(/Svake godine od 1. prosinca/).waitFor();
  assert.equal(await christmas.locator('input[type="date"]').count(), 0);
  await christmas.getByLabel("Uključi banner").uncheck();
  await easter.getByLabel("Uključi banner").check();
  await easter.getByLabel("Od datuma").fill("2020-04-01");
  await easter.getByLabel("Do datuma").fill("2099-04-30");
  await p.getByText("Spremi bannere").click();
  await p.getByText(/Postavke su spremljene/).waitFor();
  assert.equal(banners.value.christmas.enabled, false);
  const viewer = await browser.newPage({
    viewport: { width: 320, height: 680 },
  });
  await viewer.goto("http://127.0.0.1:3251/filmovi/");
  assert.deepEqual(await viewer.locator(".holiday-banner").allTextContents(), [
    "Sretan i blagoslovljen Uskrs želi Vam MojFilm.hr!",
  ]);
  await viewer.close();
  await p.reload();
  await p.getByText("Blagdanski banneri", { exact: true }).click();
  assert.equal(await easter.getByLabel("Do datuma").inputValue(), "2099-04-30");
  assert.ok(await easter.getByLabel("Uključi banner").isChecked());
  console.log("Božić i Uskrs – zasebni prekidači, datumi i javni prikaz OK");
  await p.getByText("Odjava").click();
  await p.locator("[name=email]").waitFor();
  assert.equal(logouts, 1);
  assert.ok(
    !(await p.context().cookies()).some((c) => c.name.startsWith("mf-")),
  );
  await p.reload();
  await p.locator("[name=email]").waitFor();
  console.log("Obnova sesije i odjava OK");
  console.log("Grupna objava kroz preglednik i API OK");
} finally {
  await browser.close();
  server.close();
}
