import { chromium } from "playwright-core";
import { load } from "cheerio";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--disable-dev-shm-usage"],
});
const ads =
  "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7801390256645241";
try {
  for (const path of [
    "/",
    "/filmovi/",
    "/o-nama/",
    "/kontakt/",
    "/autorska-prava/",
    "/preporuke/",
    "/politika-privatnosti/",
    "/uvjeti-koristenja/",
    "/admin/",
  ]) {
    const response = await fetch("http://127.0.0.1:3000" + path);
    assert.ok(response.ok);
    const $ = load(await response.text());
    const script = $(`script[src="${ads}"]`);
    assert.equal(script.length, 0);
  }
  const failure = await browser.newPage({
    viewport: { width: 360, height: 720 },
  });
  failure.setDefaultTimeout(16000);
  let mode = "blocked",
    unexpectedAds = 0;
  await failure.route(ads, (r) => {
    unexpectedAds++;
    return r.abort();
  });
  await failure.route("https://fundingchoicesmessages.google.com/**", (r) =>
    mode === "blocked"
      ? r.abort()
      : r.fulfill({
          contentType: "application/javascript",
          body:
            mode === "silent"
              ? ""
              : `
  window.googlefc.callbackQueue[0].CONSENT_API_READY();
  window.subscriptions=0;
  setTimeout(()=>{window.__tcfapi=(cmd,v,listener)=>{
    window.subscriptions++;
    if(window.subscriptions===1) {
      setTimeout(()=>listener(null,false),20);
      return;
    }
    listener({cmpStatus:"loaded",gdprApplies:true,eventStatus:"tcloaded",tcString:"mock"},true);
  }},450);
  window.googlefc.showRevocationMessage=()=>{document.body.dataset.reopened="yes"};
  `,
        }),
  );
  await failure.goto("http://127.0.0.1:3000/");
  await failure.getByText("Prihvati oglase", { exact: true }).click();
  await failure.getByText(/Googleova skripta nije se učitala/).waitFor();
  assert.equal(
    await failure.locator('iframe[name="googlefcPresent"]').count(),
    1,
  );
  mode = "silent";
  await failure.getByText("Ponovno učitaj stranicu").click();
  await failure.getByText(/Google nije potvrdio dostupnost/).waitFor();
  await failure.getByText(/Skripta je učitana, ali/).waitFor();
  mode = "saved";
  await failure.getByText("Ponovno učitaj stranicu").click();
  await failure.getByText(/Google je učitao prethodni odabir/).waitFor();
  await failure
    .getByText("Googleove postavke privole", { exact: true })
    .click();
  await failure.locator('body[data-reopened="yes"]').waitFor();
  assert.equal(await failure.evaluate(() => window.subscriptions), 2);
  await failure
    .getByText(
      /Google nije potvrdio otvaranje postavki privole.*Prethodni odabir je učitan/,
    )
    .waitFor();
  await failure.getByText("Ponovno učitaj stranicu").waitFor();
  assert.equal(unexpectedAds, 0);
  await failure.close();
  console.log(
    "Nedostupna skripta, izostanak odgovora, ponovni pokušaj i spremljen odabir OK",
  );
  const consent = await browser.newPage({
    viewport: { width: 320, height: 640 },
  });
  consent.setDefaultTimeout(8000);
  let requests = 0;
  let grant = false;
  await consent.route("https://fundingchoicesmessages.google.com/**", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
    window.__tcfapi=(command,version,listener)=>{
      window.chooseGoogle=(yes)=>listener({cmpStatus:"loaded",eventStatus:"useractioncomplete",gdprApplies:true,tcString:"mock",vendor:{consents:{755:yes}},purpose:{consents:{1:true,3:true,4:true}}},true);
      window.chooseGoogle(${grant});
    };
    window.googlefc.showRevocationMessage=()=>window.chooseGoogle(false);
    window.googlefc.callbackQueue[0].CONSENT_API_READY();
  `,
    }),
  );
  assert.match(
    await (await fetch("http://127.0.0.1:3000/ads.txt")).text(),
    /google.com, pub-7801390256645241, DIRECT/,
  );
  await consent.route(ads, (route) => {
    requests++;
    return route.fulfill({ contentType: "application/javascript", body: "" });
  });
  await consent.goto("http://127.0.0.1:3000/");
  await consent.getByText("Odbij oglase", { exact: true }).click();
  await consent.reload({ waitUntil: "networkidle" });
  assert.equal(requests, 0);
  assert.equal(await consent.locator(".ad-choice").count(), 0);
  await consent.getByText("Postavke oglasa", { exact: true }).click();
  const request = consent.waitForRequest(ads);
  await consent.getByText("Prihvati oglase", { exact: true }).click();
  await consent.waitForFunction(
    () => typeof window.chooseGoogle === "function",
  );
  assert.equal(requests, 0);
  grant = true;
  await consent.evaluate(() => window.chooseGoogle(true));
  await request;
  await consent.getByText("Postavke oglasa", { exact: true }).click();
  grant = false;
  await Promise.all([
    consent.waitForEvent("load"),
    consent.getByText("Googleove postavke privole", { exact: true }).click(),
  ]);
  await consent.waitForLoadState("networkidle");
  assert.equal(requests, 1);
  assert.equal(await consent.locator("#mf-ads").count(), 0);
  grant = true;
  await consent.reload({ waitUntil: "networkidle" });
  assert.equal(requests, 2);
  await consent.getByText("Postavke oglasa", { exact: true }).click();
  await Promise.all([
    consent.waitForEvent("load"),
    consent.getByText("Odbij oglase", { exact: true }).click(),
  ]);
  await consent.waitForLoadState("networkidle");
  assert.equal(requests, 2);
  assert.equal(await consent.locator("#mf-ads").count(), 0);
  for (const title of [
    "O nama",
    "Kontakt",
    "Prijava povrede autorskih prava",
    "Preporuke i recenzije",
    "Politika privatnosti",
    "Uvjeti korištenja",
  ]) {
    await consent
      .locator("footer")
      .getByRole("link", { name: title, exact: true })
      .click();
    await consent.getByRole("heading", { name: title, exact: true }).waitFor();
    for (const width of [1440, 768, 320]) {
      await consent.setViewportSize({ width, height: 720 });
      assert.ok(
        await consent.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        title + " " + width,
      );
    }
    if (title === "Prijava povrede autorskih prava") {
      const url = new URL(
        await consent.locator(".report-link").getAttribute("href"),
      );
      assert.equal(url.protocol, "mailto:");
      assert.equal(url.pathname, "info@mojfilm.hr");
      assert.match(url.searchParams.get("body"), /Poveznica na MojFilm/);
    }
    if (title === "Preporuke i recenzije") {
      assert.equal(await consent.locator("article").count(), 3);
      await consent.getByText("Fantastična akcija").click();
      assert.equal(new URL(consent.url()).hash, "#strange");
    }
    assert.equal(requests, 2);
  }
  await consent.close();
  console.log("Privola, odbijanje, pamćenje i povlačenje oglasa OK");
  const winter = await browser.newPage({ timezoneId: "America/New_York" });
  await winter.route(ads, (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
  winter.setDefaultTimeout(7500);
  await winter.clock.install({ time: new Date("2027-11-30T22:58:00Z") });
  await winter.clock.pauseAt(new Date("2027-11-30T22:59:59Z"));
  await winter.goto("http://127.0.0.1:3000/filmovi/", {
    waitUntil: "networkidle",
  });
  const christmas = winter.locator(".holiday-banner.christmas");
  await christmas.waitFor({ state: "detached" });
  await winter.clock.fastForward(1000);
  await christmas.waitFor({ state: "visible" });
  await winter.clock.fastForward(32 * 86400000 - 1);
  assert.ok(await christmas.isVisible());
  await winter.clock.fastForward(1);
  await christmas.waitFor({ state: "detached" });
  await winter.close();
  console.log("Božić – zagrebačka ponoć bez osvježavanja stranice OK");
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  await page.route(ads, (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const origin = "http://127.0.0.1:3000";
  await page.clock.setFixedTime(new Date("2027-12-01T10:00:00Z"));
  await page.goto(origin);
  await page.getByText("Odbij oglase", { exact: true }).click();
  await page.waitForLoadState("networkidle");
  const banner = page.locator(".holiday-banner");
  assert.equal(
    await banner.innerText(),
    "Sretan i blagoslovljen Božić i sretnu Novu godinu želi Vam MojFilm.hr!",
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 940 });
    const box = await banner.boundingBox();
    const header = await page.locator("header").boundingBox();
    assert.equal(box.y, 0);
    assert.ok(header.y >= box.height);
    assert.equal(await banner.evaluate((el) => el.scrollWidth), width);
  }
  console.log("Blagdanska čestitka iznad navigacije OK");
  const share = "https://mojfilm.hr/mojfilm-share.png";
  for (const [selector, expected] of [
    ['meta[property="og:image"]', share],
    ['meta[name="twitter:image"]', share],
    ['meta[property="og:image:width"]', "1200"],
    ['meta[property="og:image:height"]', "630"],
    ['meta[property="og:url"]', "https://mojfilm.hr/"],
  ])
    assert.equal(
      await page.locator(selector).getAttribute("content"),
      expected,
    );
  const crawler = await page.request.get(origin, {
    headers: { "user-agent": "facebookexternalhit/1.1" },
  });
  assert.ok(
    (await crawler.text())
      .split("</head>")[0]
      .includes('property="og:image" content="' + share + '"'),
  );
  for (const [selector, type] of [
    ['link[rel="icon"][href*="favicon.ico"]', "image/x-icon"],
    ['link[rel="icon"][type="image/png"]', "image/png"],
    ['link[rel="apple-touch-icon"]', "image/png"],
  ]) {
    const href = await page.locator(selector).getAttribute("href");
    const icon = await page.request.get(new URL(href, origin).href);
    assert.ok(icon.ok());
    assert.ok(icon.headers()["content-type"].startsWith(type));
  }
  assert.deepEqual(
    await page.evaluate(async () => {
      const logo = new Image();
      logo.src = "/mojfilm-share.png";
      await logo.decode();
      return [logo.naturalWidth, logo.naturalHeight];
    }),
    [1200, 630],
  );
  console.log("Facebook, Open Graph, Twitter i ikone OK");
  await page.getByLabel("Otvori Filmka").click();
  await page.getByRole("button", { name: "Preporuči mi neki crtić" }).click();
  await page
    .locator(".flimko-results")
    .getByRole("link", { name: /Lisac Luka/ })
    .waitFor();
  await page.locator(".flimko-header").getByLabel("Zatvori Filmka").click();
  await page.getByRole("button", { name: "Prijava", exact: true }).click();
  await page.getByRole("button", { name: "Stvori račun" }).click();
  await page.getByLabel("Ime", { exact: true }).fill("Ana");
  await page.getByLabel("Prezime", { exact: true }).fill("Marić");
  const optIn = page.getByRole("checkbox", {
    name: /Želim primati promotivne/,
  });
  assert.equal(await optIn.isChecked(), false);
  await optIn.check();
  await optIn.uncheck();
  await page.locator("dialog.account-dialog").getByLabel("Zatvori").click();
  console.log("Filmko i izričita privola pri registraciji OK");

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
  await page.getByRole("button", { name: "Cijeli zaslon" }).click();
  await page.getByRole("button", { name: "Smanji prikaz" }).click();
  await page.locator('.screen-box[data-mode="inline"]').waitFor();
  // Ugrađeni player bez zahtjeva prema stvarnom računu ili videu.
  const phone = await browser.newPage({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  await phone.route(ads, (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
  phone.setDefaultTimeout(5000);
  let frames = 0;
  await phone.route("https://drive.google.com/**", (route) => {
    if (route.request().isNavigationRequest()) frames++;
    return route.fulfill({
      contentType: "text/html",
      body: "<body style='background:black;color:white'>Test</body>",
    });
  });
  const detail = page.url();
  await phone.route(detail, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll(
      "/proba.mp4",
      "https://drive.google.com/file/d/examplevideo123/preview",
    );
    await route.fulfill({ response, body });
  });
  await phone.goto(detail);
  await phone.getByText("Odbij oglase", { exact: true }).click();
  await phone.waitForLoadState("networkidle");
  const initialFrames = frames;
  assert.ok(initialFrames > 0);
  const frame = phone.locator(".player iframe");
  const expand = phone.getByRole("button", { name: "Cijeli zaslon" });
  const close = phone.getByRole("button", { name: "Smanji prikaz" });
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ]) {
    await phone.setViewportSize({ width, height });
    await phone.waitForFunction((w) => window.innerWidth === w, width);
    await expand.scrollIntoViewIfNeeded();
    await phone.waitForFunction(() => window.visualViewport.scale === 1);
    const rect = await frame.boundingBox();
    assert.ok(
      rect.width >= Math.min(1060, width * (width <= 800 ? 1 : 0.9)) - 1,
    );
    assert.ok(rect.height >= 225);
    assert.equal(
      await phone.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.ok((await expand.boundingBox()).height >= 44);
    await expand.tap();
    await phone.locator('.screen-box[data-mode="native"]').waitFor();
    assert.ok((await frame.boundingBox()).height >= height - 50);
    if (width === 390) {
      await phone.setViewportSize({ width: 844, height: 390 });
      await phone.waitForFunction(() => window.innerWidth === 844);
      const landscape = await frame.boundingBox();
      assert.ok(landscape.width >= 843 && landscape.height >= 340);
    }
    await close.tap();
    await expand.waitFor();
  }
  await phone.evaluate(() => {
    Element.prototype.requestFullscreen = undefined;
  });
  await expand.tap();
  await phone.locator('.screen-box[data-mode="expanded"]').waitFor();
  await close.tap();
  await expand.waitFor();
  assert.equal(frames, initialFrames);
  await phone.close();
  console.log(
    "Ugrađeni player, dodir, rotacija, cijeli zaslon i zamjenski prikaz OK",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/lista/");
  await page.locator(".rail a").first().waitFor();
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  // Korisnički tijek foruma u lokalnom demu (izolirani odgovori API-ja).
  const forumTopic = {
    id: "10000000-0000-0000-0000-000000000001",
    category: "filmovi",
    author: "Test",
    subject: "Primjer teme",
    body: "Testna javna rasprava.",
    created_at: "2027-12-01T10:00:00Z",
    pinned: false,
    locked: false,
    views: 3,
    reply_count: 0,
    last_activity: "2027-12-01T10:00:00Z",
    last_author: "Test",
    canDelete: true,
    canEdit: true,
  };
  let postedReply = false;
  await page.route("**/api/community/", async (route) => {
    const b = route.request().postDataJSON();
    let data;
    if (b.action === "session") data = { name: "Test", list: [] };
    else if (b.action === "forum-index")
      data = { stats: [], recent: [forumTopic], admin: false };
    else if (b.action === "forum-list")
      data = { rows: [forumTopic], total: 1, admin: false };
    else if (b.action === "forum-topic")
      data = {
        topic: { ...forumTopic, reply_count: postedReply ? 1 : 0 },
        rows: postedReply
          ? [
              {
                id: "10000000-0000-0000-0000-000000000002",
                author: "Test",
                body: "Moj testni odgovor",
                created_at: forumTopic.created_at,
                canDelete: true,
                canEdit: true,
              },
            ]
          : [],
        total: postedReply ? 1 : 0,
        admin: false,
      };
    else if (b.action === "forum-reply") {
      assert.equal(b.body, "Moj testni odgovor");
      postedReply = true;
      data = { ok: true };
    } else if (b.action === "forum-create") {
      assert.equal(b.category, "filmovi");
      data = { id: forumTopic.id };
    } else data = { ok: true };
    await route.fulfill({ json: data });
  });
  await page.goto(origin + "/forum/");
  await page.getByRole("heading", { name: "MojFilm forum" }).waitFor();
  assert.equal(await page.locator(".forum-category-row").count(), 9);
  await page.getByRole("link", { name: /^Filmovi Rasprave/ }).click();
  await page.getByRole("link", { name: /Primjer teme/ }).click();
  await page.getByRole("heading", { name: "Primjer teme" }).waitFor();
  await page.getByLabel("Tvoj odgovor").fill("Moj testni odgovor");
  await page.getByRole("button", { name: "Objavi odgovor" }).click();
  await page.getByText("Moj testni odgovor", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  await page.goto(origin + "/forum/filmovi/");
  await page.getByRole("button", { name: "Nova tema" }).click();
  await page.getByLabel("Naslov", { exact: true }).fill("Izravna objava");
  await page
    .getByLabel("Tekst teme", { exact: true })
    .fill("Objava bez odobrenja.");
  await page.getByRole("button", { name: "Objavi temu" }).click();
  await page.waitForURL("**/forum/tema/" + forumTopic.id + "/");
  await page.unroute("**/api/community/");
  console.log("Forum – kategorije, stranice, izravna tema i odgovor OK");
  await page.goto(origin + "/admin/");
  if (process.env.LOCAL_ADMIN_TOKEN) {
    const unauthorized = await page.request.post(
      origin + "/api/import/?action=social-links",
      {
        headers: { Origin: origin },
        data: { facebook: "", instagram: "", tiktok: "" },
      },
    );
    assert.equal(unauthorized.status(), 401);
    async function signIn() {
      await page.goto(origin + "/admin/");
      await page
        .locator("input[type=password]")
        .fill(process.env.LOCAL_ADMIN_TOKEN);
      await page.getByText("Prijava", { exact: true }).click();
      await page.getByText("Društvene mreže", { exact: true }).click();
    }
    await signIn();
    await page
      .getByLabel("Facebook", { exact: true })
      .fill("facebook.com/mojfilm");
    await page
      .getByLabel("Instagram", { exact: true })
      .fill("https://www.instagram.com/mojfilm/");
    await page
      .getByLabel("TikTok", { exact: true })
      .fill("https://www.tiktok.com/@mojfilm");
    await page.getByRole("button", { name: "Spremi društvene mreže" }).click();
    await page
      .getByText("Poveznice su spremljene.", { exact: false })
      .waitFor();
    for (const path of ["/", "/crtici/"]) {
      await page.goto(origin + path);
      const group = page.getByRole("group", { name: "Društvene mreže" });
      assert.equal(await group.getByRole("link").count(), 3);
      assert.equal(
        await group
          .getByRole("link", { name: "Facebook" })
          .getAttribute("href"),
        "https://facebook.com/mojfilm",
      );
      assert.equal(
        await group
          .getByRole("link", { name: "Instagram" })
          .getAttribute("target"),
        "_blank",
      );
      assert.equal(
        await group.getByRole("link", { name: "TikTok" }).getAttribute("rel"),
        "noopener noreferrer",
      );
      assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
    }
    await signIn();
    assert.equal(
      await page.getByLabel("TikTok", { exact: true }).inputValue(),
      "https://www.tiktok.com/@mojfilm",
    );
    for (const name of ["Facebook", "Instagram", "TikTok"])
      await page.getByLabel(name, { exact: true }).fill("");
    await page.getByRole("button", { name: "Spremi društvene mreže" }).click();
    await page
      .getByText("Poveznice su spremljene.", { exact: false })
      .waitFor();
    await page.goto(origin);
    assert.equal(
      await page.getByRole("group", { name: "Društvene mreže" }).count(),
      0,
    );
    console.log(
      "Društvene mreže – spremanje, prikaz, skrivanje i zaštita API-ja OK",
    );
    await page.goto(origin + "/admin/");
  }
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
