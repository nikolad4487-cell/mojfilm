import http from "node:http";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const id = "a".repeat(64),
  path = "/crtici/hrvatski/test/",
  url = "https://drive.google.com/file/d/examplevideo123/preview";
const user = {
  id: "10000000-0000-0000-0000-000000000001",
  user_metadata: { nickname: "Ana" },
};
const tables = {
  titles: [
    {
      id,
      catalog: {
        path,
        title: "Test",
        language: "hrvatski",
        kind: "crtici",
        description: "Opis",
        poster: "/kino.png",
        episodes: [
          {
            thumbnail:
              "https://images.invalid/storage/v1/object/sign/mojfilm-images/" +
              id +
              "/1-1.webp?token=expired",
            season: 1,
            number: 1,
            name: "Uvod",
            url,
          },
        ],
      },
    },
  ],
  video_sources: [{ variant: id, url }],
  topics: [],
  comments: [],
  favorites: [],
  reactions: [],
};
const server = http
  .createServer(async (req, res) => {
    const u = new URL(req.url, "http://localhost");
    const endpoint = u.pathname.split("/").pop();
    let data = tables[endpoint] || [];
    if (endpoint === "forum_topic_index") data = tables.topics.map((topic) => ({
      ...topic,
      views: 1,
      reply_count: tables.comments.filter((c) => c.topic_id === topic.id).length,
    }));
    let body = "";
    for await (const s of req) body += s;
    if (endpoint === "signup" || endpoint === "token")
      data = {
        user,
        access_token: "test",
        refresh_token: "refresh",
        expires_in: 3600,
        token_type: "bearer",
      };
    else if (endpoint === "user") data = user;
    else if (req.method === "POST" && tables[endpoint]) {
      const record = JSON.parse(body);
      data.push({
        ...record,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      });
    }
    if (Array.isArray(data)) {
      for (const [key, value] of u.searchParams)
        if (
          value.startsWith("eq.") &&
          !["published", "rights", "provider"].includes(key)
        )
          data = data.filter((x) => String(x[key]) === value.slice(3));
      if (req.method === "HEAD")
        res.setHeader("Content-Range", "*/" + data.length);
    }
    res.setHeader("Content-Type", "application/json");
    if (endpoint === "topics" && req.method === "POST") data = data.at(-1);
    res.end(JSON.stringify(data));
  })
  .listen(3250, "127.0.0.1");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage();
  const base = "http://127.0.0.1:3251";
  if (process.env.GEMINI_API_KEY === "mock") {
    const chat = await browser.newPage();
    await chat.route("**/api/flimko/", (route) =>
      route.fulfill({ json: { text: "Probni odgovor", links: [], mode: "gemini" } }),
    );
    await chat.goto(base);
    await chat.getByLabel("Otvori Filmka").click();
    await chat.getByText(/Google Gemini prima/).waitFor();
    assert.equal(await chat.locator(".flimko-panel input[type=checkbox]").count(), 0);
    const request = chat.waitForRequest("**/api/flimko/");
    await chat.getByText("Preporuči mi neki crtić").click();
    assert.deepEqual((await request).postDataJSON(), {
      message: "Preporuči mi neki crtić",
      history: [],
    });
    await chat.getByText("Probni odgovor").waitFor();
    const film = tables.titles[0].catalog;
    const original = { ...film };
    Object.assign(film, {
      kind: "filmovi",
      path: "/filmovi/engleski/the-chronicles-of-narnia-the-lion-the-witch-and-the-wardrobe/",
      title: "The Chronicles of Narnia - The Lion, The Witch, And The Wardrobe",
    });
    await chat.route("**/api/flimko/", (route) => route.abort());
    await chat.reload();
    await chat.getByLabel("Otvori Filmka").click();
    const question = chat.getByLabel("Pitanje za Filmka");
    const results = chat.locator(".flimko-results a");
    for (const [index, text] of [
      "Tražim crtić s lavom i vješticom",
      "sroy o nije crtić nego film",
    ].entries()) {
      await question.fill(text);
      await question.press("Enter");
      assert.equal(await results.nth(index).getAttribute("href"), film.path);
    }
    Object.assign(film, original);
    console.log("Filmko prepoznaje likove i ispravak kategorije bez naslova OK");
    await chat.close();
    console.log("Filmko automatski šalje pitanje bez prekidača OK");
  }
  const mobile = await browser.newPage({
    isMobile: true,
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36",
  });
  mobile.setDefaultTimeout(10000);
  const requests = [];
  await mobile.route("https://images.invalid/**", (r) => r.abort());
  await mobile.route("https://drive.google.com/**", async (r) => {
    requests.push(r.request().url());
    await r.fulfill({
      contentType: "text/html",
      body: '<body><script>document.body.textContent=window.credentialless?"Odvojeno":"Standardno"</script></body>',
    });
  });
  const frame = mobile.frameLocator("iframe");
  await mobile.addInitScript(() =>
    localStorage.setItem("mojfilm-drive-mode", "standard"),
  );
  await mobile.goto(base + path);
  await frame.getByText("Odvojeno").waitFor();
  assert.deepEqual(requests, [url]);
  assert.equal(
    await mobile
      .getByText(/Koristi standardni player|Pokreni bez Google prijave/)
      .count(),
    0,
  );
  await mobile.reload();
  await frame.getByText("Odvojeno").waitFor();
  await mobile
    .getByRole("button", { name: "Pokušaj s Google računom" })
    .click();
  await frame.getByText("Standardno").waitFor();
  assert.equal(
    await mobile.locator("iframe").getAttribute("credentialless"),
    null,
  );
  const count = requests.length;
  await mobile.reload();
  await frame.getByText("Standardno").waitFor();
  assert.equal(requests.length, count + 1);
  await mobile
    .getByRole("button", { name: "Vrati prikaz bez Google prijave" })
    .click();
  await frame.getByText("Odvojeno").waitFor();
  await mobile.reload();
  await frame.getByText("Odvojeno").waitFor();
  assert.ok(requests.every((link) => link === url));
  await mobile.close();
  console.log(
    "Android – promjena Google prijave u playeru i pamćenje načina rada OK",
  );
  p.setDefaultTimeout(15000);
  await p.route("https://drive.google.com/**", (r) => r.abort());
  await p.route("https://images.invalid/**", (r) => r.fulfill({ status: 403 }));
  let refreshed = false;
  await p.route("**/api/art/**", (r) => {
    refreshed = true;
    return r.fulfill({ status: 404 });
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(base + path);
  await p.locator('.episode img[src="/kino.png"]').waitFor();
  assert.equal(await p.locator(".synopsis p").innerText(), "Opis");
  assert.equal(await p.locator(".synopsis button").count(), 0);
  assert.equal(refreshed, true);
  assert.equal(await p.locator("iframe").getAttribute("credentialless"), "");
  assert.equal(
    await p.getByText(/Otvori na Google disku/).getAttribute("href"),
    url.replace("/preview", "/view"),
  );
  const retried = p.waitForRequest(url);
  await p.getByText("Ponovno učitaj player").click();
  await retried;
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.getByRole("button", { name: "Pokušaj s Google računom" }).click();
  assert.equal(await p.locator("iframe").getAttribute("credentialless"), null);
  assert.equal(await p.locator("iframe").getAttribute("src"), url);
  await p
    .getByRole("button", { name: "Vrati prikaz bez Google prijave" })
    .click();
  assert.equal(
    (await p.request.get(base + "/api/art/?path=unknown")).status(),
    404,
  );
  console.log("Ponovno učitavanje, izravni izvor i zamjena istekle slike OK");

  const guest = await p.evaluate(
    async (id) =>
      (
        await fetch("/api/community/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "vote", title: id, vote: 1 }),
        })
      ).status,
    id,
  );
  assert.equal(guest, 401);
  assert.match(
    await p.getByText(/Preuzmi za/).getAttribute("href"),
    /examplevideo123/,
  );
  await p.locator("header .account").click();
  await p.getByText("Stvori račun").first().click();
  await p.locator("dialog[open] [name=name]").fill("Ana");
  await p.locator("dialog[open] [name=email]").fill("test@example.invalid");
  await p.locator("dialog[open] [name=password]").fill("probna-lozinka");
  await p.getByText("Registriraj se").click();
  await p.locator("header .account").getByText("Ana").waitFor();
  await p
    .getByText("Sviđa mi se · 0", { exact: true })
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await p.waitForLoadState("networkidle");
  await p.getByText("Sviđa mi se · 0", { exact: true }).click();
  await p.getByText("Sviđa mi se · 1", { exact: true }).waitFor();
  await p.locator("textarea").fill("Odličan crtić");
  await p.getByText("Objavi komentar").click();
  await p.locator("article").getByText("Odličan crtić").waitFor();
  await p.goto(base + "/");
  await p.locator("header .account").getByText("Ana").waitFor();
  await p.locator(".quick").first().click();
  await p.locator(".quick[aria-pressed=true]").first().waitFor();
  await p.goto(base + "/lista/");
  await p.locator(".rail a").first().waitFor();
  await p.getByText("Forum", { exact: true }).first().click();
  await p.getByRole("button", { name: "Nova tema" }).click();
  await p.locator("[name=category]").selectOption("filmovi");
  await p.locator("[name=subject]").fill("Želje");
  await p.locator("textarea").fill("Koji crtić?");
  await p.getByText("Objavi temu").click();
  await p.locator("#reply-body").fill("Novi crtić");
  await p.getByText("Objavi odgovor", { exact: true }).click();
  await p.locator("article").getByText("Novi crtić").waitFor();
  await p.locator("header .account").click();
  await p.getByText("Odjava", { exact: true }).click();
  await p.getByText("Prijava", { exact: true }).first().waitFor();
  await p.locator("header .account").click();
  await p.locator("dialog[open] [name=email]").fill("test@example.invalid");
  await p.locator("dialog[open] [name=password]").fill("probna-lozinka");
  await p.locator("dialog[open]").getByText("Prijavi se").click();
  await p.locator("header .account").getByText("Ana").waitFor();
  console.log(
    "Račun, glas, komentar, lista, poveznica za preuzimanje i forum OK",
  );
  Object.assign(tables.titles[0].catalog, {
    title: "Pretty Guardian Sailor Moon Cosmos - The Movie",
    description:
      "Ovo je dugi opis naslova za provjeru prikaza u više redaka. ".repeat(20),
    language: "engleski",
    episodes: [2, 3].map((number) => ({
      number,
      season: 1,
      name: "Part " + (number - 1),
      duration: 70 + number,
      url: number === 2 ? url : url.replace("123", "456"),
    })),
  });
  await p.goto(base + path);
  await p.locator(".episode").filter({ hasText: "1. Part 1" }).waitFor();
  await p.locator("header .account").getByText("Ana").waitFor();
  const synopsis = p.locator(".synopsis p");
  const player = await p.locator("iframe").elementHandle();
  for (const [width, lines] of [
    [1280, 3],
    [390, 2],
    [768, 3],
  ]) {
    await p.setViewportSize({ width, height: 820 });
    const more = p.getByRole("button", { name: "Prikaži više", exact: true });
    await more.waitFor();
    assert.equal(
      await synopsis.evaluate((el) =>
        Math.round(
          el.clientHeight / parseFloat(getComputedStyle(el).lineHeight),
        ),
      ),
      lines,
    );
    const box = await synopsis.boundingBox();
    assert.ok(box.y + box.height <= (await player.boundingBox()).y);
    await more.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await more.click();
    await p.locator(".synopsis p.expanded").waitFor();
    assert.equal(
      await synopsis.evaluate((el) => el.clientHeight),
      await synopsis.evaluate((el) => el.scrollHeight),
    );
    await p.getByRole("button", { name: "Prikaži manje", exact: true }).click();
    await more.waitFor();
    assert.ok(await player.evaluate((el) => el.isConnected));
  }
  console.log("Kratki i dugi opisi prije playera, proširenje i sažimanje OK");
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.getByText(/Preuzmi.*S1 E1/).waitFor();
  await p
    .locator(".episode")
    .last()
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await p.waitForLoadState("networkidle");
  await p.locator(".episode").filter({ hasText: "2. Part 2" }).click();
  await p.locator('iframe[title="Part 2"]').waitFor();
  assert.equal(
    await p.locator("iframe").getAttribute("src"),
    url.replace("123", "456"),
  );
  await p.getByText("2. epizoda · Trajanje: 73 min").waitFor();
  console.log("Numeracija i odabir drugog dijela OK");
  Object.assign(tables.titles[0].catalog,{
    title:"Test sezona",translation:"S prijevodom",
    seasonSettings:{5:{language:"japanski"}},
    episodes:[1,2,3,4,5].map(season=>({season,number:1,name:"Uvod",url:url.replace("123","123"+season)}))
  });
  await p.setViewportSize({width:390,height:844});
  await p.goto(base+path);
  const selector=p.getByLabel("Odaberi sezonu");
  await p.locator("header .account").waitFor();
  await selector.selectOption("5");
  await p.getByText("1. epizoda · japanski · S prijevodom",{exact:true}).waitFor();
  await p.locator(".episode").getByText(/japanski S prijevodom/).waitFor();
  await selector.selectOption("4");
  await p.getByText("1. epizoda · engleski · S prijevodom",{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>document.body.scrollWidth),390);
  console.log("Promjena jezika i prijevoda po sezoni na mobitelu OK");
} finally {
  await browser.close();
  server.close();
}
