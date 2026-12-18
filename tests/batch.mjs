import test from "node:test";
import assert from "node:assert/strict";
import { batchProblem, eligible, entry } from "../lib/publish.ts";
import { generate } from "../scripts/episodes.mjs";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import sharp from "sharp";
const video = {
  url: "https://drive.google.com/file/d/examplevideo123/preview",
  number: 1,
  season: 1,
  name: "Početak",
  status: "Potrebna ručna provjera",
  provider: "drive",
};
const row = {
  kind: "serije",
  title: "Test",
  path: "/serije/hrvatski/test/",
  images: [],
  videos: [video, { download: true }],
};
test("Skupni odabir izostavlja preuzimanja i odbija ponovljene ili nedostupne izvore", () => {
  for (const kind of ["serije", "crtici", "filmovi"])
    assert.equal(batchProblem({ ...row, kind }), "");
  assert.equal(entry(row, row.videos.filter(eligible)).episodes.length, 1);
  for (const videos of [
    [video, { ...video, number: 2 }],
    [{ ...video, status: "Privatan video" }],
    [{ ...video, name: "" }],
    [{ ...video, url: "https://invalid.example" }],
  ])
    assert.ok(batchProblem({ ...row, videos }));
});
test("Radnik stvara samo kadar koji nedostaje, bez zamjene postera i ručnog kadra", async () => {
  const dir = mkdtempSync(join(tmpdir(), "frames-test-"));
  try {
    copyFileSync("public/proba.mp4", join(dir, "examplevideo123.mp4"));
    const id = "a".repeat(64),
      assets = [
        { storage_path: id + "/poster.webp" },
        { storage_path: id + "/1-2.webp" },
      ];
    let writes = 0;
    const client = {
      from: (table) => ({
        select: () => ({
          eq: () =>
            table === "titles"
              ? {
                  eq: () => ({
                    data: [
                      {
                        id,
                        catalog: { episodes: [video, { ...video, number: 2 }] },
                      },
                    ],
                  }),
                }
              : { data: assets },
        }),
        upsert: (row) => {
          assets.push(row);
          return {};
        },
      }),
      storage: {
        getBucket: () => ({ data: { public: false } }),
        from: () => ({
          upload: async (path, bytes, opts) => {
            assert.equal(path, id + "/1-1.webp");
            assert.equal(opts.upsert, false);
            const m = await sharp(bytes).metadata();
            assert.deepEqual([m.width, m.height, m.format], [640, 360, "webp"]);
            writes++;
            return {};
          },
        }),
      },
    };
    assert.deepEqual(await generate(client, { EPISODE_DIR: dir }), {
      saved: 1,
      skipped: 1,
      failed: 0,
    });
    assert.equal((await generate(client, { EPISODE_DIR: dir })).skipped, 2);
    assert.equal(writes, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Jedna obrada čuva poster, dodaje sliku epizode i dopušta samo javni Drive video", async (t) => {
  const { registerHooks } = await import("node:module");
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (
        ["./images", "./publish"].includes(specifier) &&
        context.parentURL.endsWith("/lib/automatic.ts")
      )
        return next(specifier + ".ts", context);
      return next(specifier, context);
    },
  });
  const { automate } = await import("../lib/automatic.ts");
  hook.deregister();
  const key = "a".repeat(64),
    url = "https://drive.google.com/file/d/examplevideo123/preview";
  const video = {
    url,
    season: 1,
    number: 1,
    name: "Uvod",
    provider: "drive",
    status: "Neprovjeren",
  };
  const row = {
    key,
    path: "/serije/hrvatski/test/",
    kind: "serije",
    title: "Test",
    images: [],
    videos: [video],
  };
  const live = { published: false, catalog: null };
  const assets = [{ storage_path: key + "/poster.webp" }];
  const uploaded = [],
    grants = [];
  let posts = 0;
  const png = await sharp({
    create: { width: 320, height: 180, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const fetcher = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(png, { headers: { "Content-Type": "image/png" } }),
  );
  const client = {
    storage: {
      getBucket: async () => ({ data: { public: false } }),
      from: () => ({
        upload: async (path, bytes, opt) => {
          assert.equal(opt.upsert, false);
          uploaded.push(path);
          return {};
        },
        createSignedUrl: async () => ({ data: { signedUrl: "mock" } }),
      }),
    },
    from(table) {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        single() {
          return this;
        },
        is() {
          return {
            data: [
              { id: 1, url },
              { id: 2, url: "unrelated" },
            ],
          };
        },
        throwOnError() {
          return {
            data: {
              titles: { ...live },
              migration_records: { payload: row },
              media_assets: assets,
            }[table],
          };
        },
        upsert(data) {
          if (table === "media_assets") assets.push(data);
          else grants.push(data);
          return {};
        },
        insert() {
          return {};
        },
      };
    },
    rpc(name, args) {
      assert.equal(name, "publish_catalog");
      posts++;
      live.published = true;
      live.catalog = args.entry;
      return {};
    },
  };
  const run = () =>
    automate(
      client,
      "admin",
      key,
      0,
      row.videos.map((v) => v.url),
    );
  assert.equal((await run()).published, true);
  assert.deepEqual(uploaded, [key + "/1-1.webp"]);
  assert.equal((await run()).images, 0);
  assert.equal(fetcher.mock.calls.length, 1);
  assert.equal(posts, 1);
  assert.deepEqual(grants[0], [{ source_id: 1, approved_by: "admin" }]);
  row.videos.push({ ...video, number: 2, url: url.replace("123", "234") });
  await run();
  assert.equal(posts, 1);
  assert.equal(fetcher.mock.calls.length, 1);
});

import { numbering } from "../lib/numbering.ts";
test("Numeriranje po sezoni čuva izvore, slike i ručne odluke", () => {
  const film = {
    title: "Sailor Moon Cosmos - Movie",
    language: "engleski",
    episodes: [2, 3].map((number) => ({
      ...video,
      number,
      name: "Epizoda " + number,
      url: "video" + number,
      thumbnail: "slika" + number,
    })),
  };
  const show = (f, choices = new Map()) => numbering("a", f, choices);
  const fixed = show(film);
  assert.deepEqual(
    fixed.episodes.map((e) => [e.number, e.name, e.thumbnail, e.url]),
    [
      [1, "Epizoda 1", "slika2", "video2"],
      [2, "Epizoda 2", "slika3", "video3"],
    ],
  );
  assert.deepEqual(
    show(film, new Map([[fixed.review[0].key, false]])).episodes,
    film.episodes,
  );
  const other = { ...film, title: "Serija" };
  assert.deepEqual(show(other).episodes, film.episodes);
  const saved = new Map([[show(other).review[0].key, true]]);
  assert.deepEqual(show(other, saved).episodes, fixed.episodes);
  const changed = { ...other, episodes: other.episodes.slice(1) };
  assert.deepEqual(show(changed, saved).episodes, changed.episodes);
  const seasons = {
    ...other,
    episodes: [
      ...film.episodes,
      ...film.episodes.map((e, i) => ({
        ...e,
        season: 2,
        name: "Dio " + (i + 1),
      })),
    ],
  };
  assert.deepEqual(
    show(seasons).episodes.map((e) => e.number),
    [2, 3, 1, 2],
  );
  for (const numbers of [[0], [1, 2], [2, 4], [2, 2]]) {
    assert.equal(
      show({
        ...film,
        episodes: numbers.map((number) => ({ ...video, number })),
      }).review.length,
      0,
    );
  }
});

test("Puni engleski naslov Cosmosa ima dva dijela čak i nakon stare odluke", () => {
  const film = {
    title: "Pretty Guardian Sailor Moon Cosmos - The Movie",
    language: "engleski",
    episodes: [2, 3].map((n) => ({
      ...video,
      season: 1,
      number: n,
      url: "video" + n,
      name: "Part " + (n - 1),
    })),
  };
  const show = (f, choices = new Map()) => numbering("cosmos", f, choices);
  const old = show({ ...film, title: "Sailor Moon Cosmos - Movie" }).review[0];
  const fixed = show(film, new Map([[old.key, false]]));
  assert.deepEqual(
    fixed.episodes.map((e) => [e.number, e.name, e.url]),
    [
      [1, "Part 1", "video2"],
      [2, "Part 2", "video3"],
    ],
  );
  assert.deepEqual(
    show(film, new Map([[fixed.review[0].key, false]])).episodes,
    film.episodes,
  );
  const unnamed = {
    ...film,
    episodes: film.episodes.map((e) => ({ ...e, name: "Film" })),
  };
  assert.deepEqual(
    show(unnamed).episodes.map((e) => e.number),
    [1, 2],
  );
  assert.deepEqual(
    show({ ...unnamed, language: "japanski" }).episodes,
    unnamed.episodes,
  );
  assert.deepEqual(
    show({
      ...unnamed,
      title: "Pretty Guardian Sailor Moon Eternal - The Movie",
    }).episodes,
    unnamed.episodes,
  );
});

import { defaults, todayHR, visible, parseSchedule } from "../lib/holidays.ts";
test("Blagdani uključuju oba rubna datuma prema zagrebačkom vremenu", () => {
  const easter = { enabled: true, from: "2027-03-28", to: "2027-03-29" };
  assert.equal(visible("christmas", defaults.christmas, "2026-12-25"), true);
  assert.equal(visible("easter", defaults.easter, easter.from), false);
  for (const [stamp, expected] of [
    ["2027-03-27T22:59:59Z", false],
    ["2027-03-27T23:00:00Z", true],
    ["2027-03-29T21:59:59.999Z", true],
    ["2027-03-29T22:00:00Z", false],
  ])
    assert.equal(visible("easter", easter, todayHR(new Date(stamp))), expected);
  assert.equal(visible("easter", { ...easter, from: "" }, "2027-03-01"), true);
  assert.equal(visible("easter", { ...easter, to: "" }, "2027-04-01"), true);
  assert.deepEqual(parseSchedule({ ...defaults, easter }), {
    ...defaults,
    easter,
  });
  for (const invalid of [
    { from: "2027-02-29" },
    { to: "2027-03-27" },
    { enabled: "true" },
    { from: "x" },
  ])
    assert.equal(
      parseSchedule({ ...defaults, easter: { ...easter, ...invalid } }),
      null,
    );
});

test("Božić se ponavlja svake godine neovisno o starim datumima", () => {
  const period = { enabled: true, from: "2025-12-24", to: "2025-12-26" };
  for (const year of [2026, 2027, 2028]) {
    for (const [stamp, expected] of [
      [year + "-11-30T22:59:59.999Z", false],
      [year + "-11-30T23:00:00Z", true],
      [year + "-12-31T23:00:00Z", true],
      [year + 1 + "-01-01T22:59:59.999Z", true],
      [year + 1 + "-01-01T23:00:00Z", false],
    ]) {
      const day = todayHR(new Date(stamp));
      assert.equal(visible("christmas", period, day), expected);
      assert.equal(
        visible("christmas", { ...period, enabled: false }, day),
        false,
      );
    }
  }
});
