import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, inspectDrive } from "../lib/drive-review.ts";
test("Izričita zabrana u HTML-u playera", () => {
  for (const page of [
    "Nažalost, toj stavci ne možete pristupiti jer krši naše <a>Uvjete pružanja usluge</a>.",
    "Sorry, you can't access this item because it is in violation of our Terms of Service.",
  ]) {
    assert.equal(classify(page, 403).termsBlocked, true);
    assert.equal(classify(page, 200).status, "Ograničen pristup");
  }
});
test("Prijava, greška mreže ili poveznica na uvjete nisu potvrda zabrane", () => {
  for (const code of [200, 401, 403, 404, 429, 503]) {
    assert.equal(
      classify(
        "<script>Nažalost, toj stavci ne možete pristupiti jer krši naše Uvjete pružanja usluge.</script>Prijavite se",
        code,
      ).termsBlocked,
      undefined,
    );
    assert.ok(
      ["Privremena greška", "Potrebna ručna provjera"].includes(
        classify("Request access <a>Terms of Service</a>", code).status,
      ),
    );
  }
});
test("Odbija URL umjesto ID-a", async () =>
  assert.equal(
    (await inspectDrive("https://example.org")).status,
    "Potrebna ručna provjera",
  ));
import { canPurge } from "../lib/delete.ts";
test("Automatski samo izričita Googleova zabrana i postojeće ograničenje", () => {
  const v = {
    provider: "drive",
    download: false,
    id: "examplevideo123",
    url: "https://drive.google.com/file/d/examplevideo123/preview",
    status: "Ograničen pristup",
  };
  const block = classify(
    "Nažalost, toj stavci ne možete pristupiti jer krši naše Uvjete pružanja usluge.",
    403,
  );
  assert.equal(canPurge(v, block), true);
  assert.equal(canPurge({ ...v, status: "Dostupan" }, block), false);
  assert.equal(canPurge(v, classify("Zatraži pristup", 403)), false);
  assert.equal(canPurge(v, { status: "Ograničen pristup" }), false);
});

import { purgeHidden } from "../lib/delete.ts";
test("Brisanje potvrđene zabrane u skici bez ranijeg skrivanja", async () => {
  const v = {
    provider: "drive",
    id: "examplevideo123",
    url: "https://drive.google.com/file/d/examplevideo123/preview",
    download: false,
    status: "Neprovjeren",
  };
  const block = classify(
    "Nažalost, toj stavci ne možete pristupiti jer krši naše Uvjete pružanja usluge.",
    403,
  );
  const calls = [];
  let live = { data: [{ id: "public" }] },
    failed = false;
  const db = {
    from: () => db,
    select: () => db,
    eq: () => db,
    contains: (column, value) => {
      assert.equal(column, "catalog");
      assert.deepEqual(value, { episodes: [{ url: v.url }] });
      return db;
    },
    limit: () => live,
    rpc: (name, args) => {
      calls.push(name);
      if (name === "delete_catalog_item") assert.equal(args.scope, "blocked");
      return { error: failed, data: [] };
    },
  };
  const run = (result) =>
    purgeHidden(db, "actor", { key: "test", title: "Test" }, v, result);
  assert.equal((await run(block)).deleted, false);
  live = { error: true };
  assert.equal((await run(block)).deleted, false);
  live = { data: [] };
  assert.equal(await run(classify("Zatraži pristup", 403)), null);
  assert.deepEqual(calls, []);
  failed = true;
  assert.equal((await run(block)).deleted, false);
  assert.deepEqual(calls, ["apply_check"]);
  failed = false;
  assert.equal((await run(block)).deleted, true);
  assert.deepEqual(calls, [
    "apply_check",
    "apply_check",
    "delete_catalog_item",
  ]);
});

import { driveMinutes, roundedMinutes } from "../lib/drive-duration.ts";
test("Minute s Diska zaokružuju se tek od 30 sekundi", async () => {
  for (const [ms, expected] of [
    ["2854000", 48],
    ["2849999", 47],
    ["2850000", 48],
    ["60000", 1],
    ["4500", 1],
    ["0", null],
    [undefined, null],
    ["abc", null],
  ])
    assert.equal(roundedMinutes(ms), expected);
  const check = (meta, status = 200) =>
    driveMinutes("examplevideo123", "mock", "", async (url, options) => {
      assert.match(url, /files\/examplevideo123\?.*durationMillis/);
      assert.ok(!url.includes("alt=media"));
      assert.equal(options.headers.get("X-Goog-Api-Key"), "mock");
      return Response.json({ mimeType: "video/mp4", ...meta }, { status });
    });
  const videoMediaMetadata = { durationMillis: "2854000" };
  assert.deepEqual(await check({ videoMediaMetadata }), {
    minutes: 48,
    seconds: 2854,
  });
  for (const result of [
    await check({}),
    await check({ videoMediaMetadata, trashed: true }),
    await check({}, 403),
    await check({}, 429),
  ])
    assert.ok(result.error && !result.minutes);
});

import { durationReader } from "../lib/drive-duration.ts";
test("Tri odgovora 404 koriste samo jednu obnovu OAuth prijave u grupi", async () => {
  const env = {
    GOOGLE_DRIVE_API_KEY: "public-key",
    GOOGLE_CLIENT_ID: "mock",
    GOOGLE_CLIENT_SECRET: "secret",
    GOOGLE_DRIVE_REFRESH_TOKEN: "refresh",
  };
  let refresh = 0,
    publicReads = 0,
    privateReads = 0;
  const read = durationReader(env, async (url, options) => {
    if (url === "https://oauth2.googleapis.com/token") {
      refresh++;
      assert.equal(options.body.get("refresh_token"), "refresh");
      return Response.json({ access_token: "new-token" });
    }
    if (options.headers.get("X-Goog-Api-Key")) {
      publicReads++;
      assert.equal(options.headers.has("Authorization"), false);
      return Response.json({}, { status: 404 });
    }
    privateReads++;
    assert.equal(options.headers.get("Authorization"), "Bearer new-token");
    return Response.json({
      mimeType: "video/mp4",
      videoMediaMetadata: { durationMillis: "2854000" },
    });
  });
  const result = await Promise.all(
    [1, 2, 3].map((i) => read("examplevideo" + i)),
  );
  assert.deepEqual(
    result.map((r) => r.minutes),
    [48, 48, 48],
  );
  assert.deepEqual([refresh, publicReads, privateReads], [1, 3, 3]);
});
test("Sam API ključ ne potvrđuje brisanje nakon 404", async () => {
  const read = durationReader({ GOOGLE_DRIVE_API_KEY: "mock" }, async () =>
    Response.json({}, { status: 404 }),
  );
  const result = await read("examplevideo123");
  assert.match(result.error, /404.*Brisanje nije potvrđeno/);
  assert.equal(result.minutes, undefined);
});

import {
  folderId,
  readSeasonFolder,
  seasonPlan,
} from "../lib/season-folder.ts";
const folderKey = "folder123456789";
const target = {
  key: "abc",
  kind: "crtici",
  videos: [{ season: 1, number: 1, id: "video000012", provider: "drive" }],
};
const item = (name, i) => ({
  name,
  id: "video0000" + String(i).padStart(2, "0"),
  mimeType: "video/mp4",
});
const plan = (name, names, season = 2) =>
  seasonPlan(target, season, folderKey, { name, files: names.map(item) }, [
    target,
  ]);
test("Mapa sezone poštuje brojeve, praznine i blokira pogrešne ili nejasne oznake", () => {
  const names = [
    "Epizoda 10.mp4",
    "S02E02.mp4",
    "01.mp4",
    "2x03.mp4",
    "E05.mp4",
    "EP05.mp4",
    "Najava.mp4",
    "S02E07-08.mp4",
  ];
  const result = plan("2. sezona", names);
  assert.deepEqual(
    result.items.filter((x) => !x.reason).map((x) => x.number),
    [1, 2, 3, 10],
  );
  assert.throws(() => plan("Sezona 1", names), /ne odgovara/);
  assert.deepEqual(
    plan("Sezona 2", ["S01E02.mp4", "02.mp4", "S02E01.mp4"])
      .items.filter((x) => !x.reason)
      .map((x) => x.number),
    [1],
  );
  assert.ok(plan("Bez oznake", ["01.mp4"]).items[0].reason);
  assert.ok(plan("Sezona 1", ["01.mp4"], 1).items[0].reason);
  assert.notEqual(
    result.fingerprint,
    plan("2. sezona", names.slice(1)).fingerprint,
  );
  assert.throws(() =>
    folderId("https://example.org/drive/folders/" + folderKey),
  );
  assert.equal(
    folderId(
      "https://drive.google.com/drive/u/0/folders/" +
        folderKey +
        "?usp=sharing",
    ),
    folderKey,
  );
});
test("Drive čita samo videe izravno u mapi i obrađuje stranice rezultata", async () => {
  const folder = await readSeasonFolder(
    folderKey,
    new Headers(),
    async (url) => {
      const u = new URL(url);
      assert.equal(u.host, "www.googleapis.com");
      if (u.pathname.endsWith(folderKey))
        return Response.json({
          name: "Sezona 2",
          mimeType: "application/vnd.google-apps.folder",
        });
      assert.equal(
        u.searchParams.get("q"),
        "'" + folderKey + "' in parents and trashed = false",
      );
      return Response.json(
        u.searchParams.has("pageToken")
          ? { files: [item("02.mp4", 2)] }
          : {
              files: [
                item("01.mp4", 1),
                { mimeType: "application/vnd.google-apps.folder" },
              ],
              nextPageToken: "abc",
            },
      );
    },
  );
  assert.equal(folder.files.length, 2);
});

test("Sailor Moon – mapa 1–40 i nastavak 41–82 počinju prvom epizodom", () => {
  const row = { ...target, videos: [], title: "Sailor Moon" };
  const scan = (season, names, first, last) =>
    seasonPlan(
      row,
      season,
      folderKey,
      {
        name: "Season " + season,
        files: names.map((name, i) => item(name, i + season * 100)),
      },
      [row],
      first,
      last,
    );
  const names = Array.from(
    { length: 40 },
    (_, i) => "Sailor Moon " + (i + 1) + " - Test.mp4",
  );
  names[10] = "Sailor Moon 11 Match Point for Sailor Moon.mp4";
  names[39] = "Sailor Moon 40 - Day of Destiny.mp4";
  const one = scan(1, names.reverse());
  assert.equal(one.items.filter((i) => !i.reason).length, 40);
  assert.equal(one.items[10].episodeTitle, "Match Point for Sailor Moon");
  assert.equal(one.items[39].episodeTitle, "Day of Destiny");
  const second = Array.from(
    { length: 42 },
    (_, i) => "Sailor Moon " + (i + 41) + " - Povratak.mp4",
  ).reverse();
  assert.equal(scan(2, second).start, 41);
  row.videos = one.items.map((i) => ({ ...i, provider: "drive", season: 1 }));
  const two = scan(2, second);
  assert.deepEqual(
    two.items.filter((i) => !i.reason).map((i) => [i.source, i.number]),
    Array.from({ length: 42 }, (_, i) => [i + 41, i + 1]),
  );
  assert.equal(two.items[0].episodeTitle, "Povratak");
  row.videos.push(
    ...two.items
      .slice(0, 20)
      .map((i) => ({ ...i, season: 2, provider: "drive" })),
  );
  const again = scan(2, second);
  assert.equal(again.fingerprint, two.fingerprint);
  assert.equal(again.items.filter((i) => !i.reason)[0].number, 21);
  const partial = scan(
    2,
    [
      "Sailor Moon 40 - Kraj.mp4",
      "Sailor Moon 63 - Test.mp4",
      "Sailor Moon 83 - Krivo.mp4",
    ],
    41,
    82,
  );
  assert.deepEqual(
    partial.items.filter((i) => !i.reason).map((i) => i.number),
    [23],
  );
  assert.notEqual(scan(2, second, 1).fingerprint, two.fingerprint);
  assert.throws(() => scan(2, second, 82, 41));
  assert.ok(
    scan(1, [
      "Sailor Moon 2026.mp4",
      "Sailor Moon 1080p.mp4",
      "Sailor Moon 21 22.mp4",
    ]).items.every((i) => i.reason),
  );
});

test("Sailor Moon S – slovo u naslovu nije oznaka sezone", () => {
  const files = [
    "Sailor Moon S 122 - Believe in Love! Ami, a Kind-Hearted Senshi.mp4",
    "Sailor Moon S 101 - Usagi in Tears! Glass Shoes for her Birthday.mp4",
    "Sailor Moon S 107 - Art is an Explosion of Love! Chibi-Usa’s First Love.mp4",
    "Sailor Moon S 123 - Shadows of Destruction! The Awakening of the Messiah of Silence.mp4",
    "Sailor Moon S 105 - Wanting More Power! Mako-Chan’s Lost Path.mp4",
  ];
  const scan = (names, folder = "Season 3", first = 83) =>
    seasonPlan(
      target,
      3,
      folderKey,
      { name: folder, files: names.map(item) },
      [target],
      first,
      127,
    );
  const result = scan(files);
  assert.deepEqual(
    result.items.filter((i) => !i.reason).map((i) => i.number),
    [19, 23, 25, 40, 41],
  );
  assert.equal(
    result.items[3].episodeTitle,
    "Believe in Love! Ami, a Kind-Hearted Senshi",
  );
  const full = Array.from(
    { length: 37 },
    (_, i) => "Sailor Moon S " + (91 + i) + " - Test.mp4",
  );
  assert.deepEqual(scan(full).missing, ["83–90"]);
  assert.equal(scan(full).items[0].number, 9);
  assert.equal(scan(full, "Season 3", 91).items.at(-1).number, 37);
  assert.deepEqual(scan(full, "Season 3", 91).missing, []);
  assert.throws(() => scan(files, "Season 4"), /ne odgovara/);
  assert.ok(scan(files, "Bez oznake").items.every((i) => i.reason));
  assert.ok(
    scan([
      "Sailor Moon S 122 - S04E02.mp4",
      "Sailor Moon S 2 E04.mp4",
      "Sailor Moon S 82 - Test.mp4",
    ]).items.every((i) => i.reason),
  );
  assert.equal(
    scan(["Sailor Moon S 128 - Test.mp4"]).items[0].reason,
    "Izvan raspona sezone",
  );
});

test("Sailor Stars – oznaka grupe i brojevi 01–34 na kraju naziva", () => {
  const row = { ...target, videos: [] };
  const files = Array.from({ length: 34 }, (_, i) =>
    item(
      "[drgn] Sailor Moon Sailor Stars - " +
        String(i + 1).padStart(2, "0") +
        ".mp4",
      i,
    ),
  ).reverse();
  const scan = (first, name = "Season 5") =>
    seasonPlan(row, 5, folderKey, { name, files }, [row], first, 34);
  const automatic = scan();
  assert.equal(automatic.items.filter((i) => !i.reason).length, 34);
  assert.deepEqual(
    automatic.items.map((i) => i.number),
    Array.from({ length: 34 }, (_, i) => i + 1),
  );
  assert.equal(automatic.items[29].episodeTitle, "Epizoda 30");
  assert.equal(
    automatic.items[5].name,
    "[drgn] Sailor Moon Sailor Stars - 06.mp4",
  );
  assert.equal(scan(30).startsAtOne, true);
  assert.notEqual(scan(30).fingerprint, scan(1).fingerprint);
  assert.throws(() => scan(1, "Season 4"), /ne odgovara/);
  assert.ok(scan(1, "Bez oznake").items.every((i) => i.reason));
  assert.equal(
    plan("Season 5", ["[drgn] [S04] Sailor Moon - 06.mp4"], 5).items[0].reason,
    "Druga sezona",
  );
});
