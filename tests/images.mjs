import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { encodeImage, saveImage, imageLinks } from "../lib/images.ts";
const file = new File(
  [
    await sharp({
      create: { width: 200, height: 240, channels: 3, background: "red" },
    })
      .png()
      .toBuffer(),
  ],
  "test.png",
  { type: "image/png" },
);
test("Slike se spremaju kao WebP odgovarajućih dimenzija", async () => {
  for (const [slot, w, h] of [
    ["poster", 1000, 1200],
    ["banner", 1600, 1920],
    ["1-2", 533, 640],
  ]) {
    const meta = await sharp(await encodeImage(file, slot)).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ["webp", w, h]);
  }
  await assert.rejects(
    encodeImage(
      new File(["<script>"], "x.png", { type: "image/png" }),
      "poster",
    ),
  );
});
test("Privatna slika, provjera epizode i dohvat spremljene putanje", async () => {
  const row = { key: "a".repeat(64), videos: [{ season: 1, number: 2 }] };
  let saved;
  const store = {
    upload: async () => ({}),
    createSignedUrl: async () => ({ data: { signedUrl: "preview" } }),
    createSignedUrls: async (paths) => ({
      data: paths.map((path) => ({ path, signedUrl: "view" })),
    }),
  };
  const client = {
    storage: {
      getBucket: async () => ({ data: { public: false } }),
      from: () => store,
    },
    from: () => ({
      insert: async () => ({}),
      upsert: async (value) => {
        saved = value;
        return {};
      },
      select: () => ({ in: () => ({ not: () => ({ data: [saved] }) }) }),
    }),
  };
  assert.equal(
    (await saveImage(client, "admin", row, "1-3", file)).status,
    400,
  );
  assert.equal(
    (await saveImage(client, "admin", row, "1-2", file)).status,
    200,
  );
  assert.equal(
    (await imageLinks(client, [row.key]))[row.key + "/1-2.webp"],
    "view",
  );
  assert.deepEqual(await imageLinks(client, ["b".repeat(64)]), {});
});
test("Veliki katalog dohvaća slike u manjim skupinama", async () => {
  const keys = Array.from({ length: 93 }, (_, i) =>
    i.toString(16).padStart(64, "0"),
  );
  const client = {
    from: () => ({
      select: () => ({
        in: (_, ids) => ({
          not: () => {
            assert.ok(ids.length <= 40);
            return {
              data: ids.map((id) => ({ storage_path: id + "/poster.webp" })),
            };
          },
        }),
      }),
    }),
    storage: {
      from: () => ({
        createSignedUrls: (paths) => ({
          data: paths.map((path) => ({ path, signedUrl: "ok" })),
        }),
      }),
    },
  };
  assert.equal(Object.keys(await imageLinks(client, keys)).length, 93);
});

import { photoPlan } from "../lib/photo-match.ts";
test("Slike s računala prate ispravljene brojeve i preskaču dvojbene parove", () => {
  const row = {
    key: "a",
    title: "Čarobni grad",
    language: "hrvatski",
    images: ["https://example.org/stari-poster.png"],
    videos: [{ season: 1, number: 2 }],
  };
  const reviews = [{ id: "a", season: 1, numbers: [2, 3], corrected: true }];
  const plan = (names, rows = [row], images = {}) =>
    photoPlan(
      names.map(
        (name) => new File([file], name + ".png", { type: "image/png" }),
      ),
      rows,
      reviews,
      images,
    );
  const items = plan([
    "carobni-grad S01E01",
    "stari-poster",
    "Čarobni grad S01E03",
    "ostalo",
  ]);
  assert.deepEqual(
    items.map((i) => i.selected),
    [true, true, false, false],
  );
  assert.equal(items[0].path, "a/1-2.webp");
  assert.equal(items[1].slot, "poster");
  assert.ok(plan(["stari-poster", "Čarobni grad"]).every((i) => !i.selected));
  assert.equal(plan(["Čarobni grad"], [row, row])[0].selected, false);
  assert.equal(
    plan(["Čarobni grad"], [row], { "a/poster.webp": "x" })[0].selected,
    false,
  );
});

import { zipSync, unzipSync } from "fflate";
import { readPosters, posterZip } from "../app/admin/poster-archive.ts";

test("ZIP postera ostaje lokalni, uklanja putanje i čuva obje istoimene slike", async () => {
  const png = new Uint8Array(await file.arrayBuffer());
  const zip = new File(
    [
      zipSync({
        "a/test.png": png,
        "b/test.png": png,
        "a/upute.txt": new Uint8Array([0]),
      }),
    ],
    "slike.zip",
  );
  const files = await readPosters(zip);
  assert.deepEqual(
    files.map((f) => f.name),
    ["test.png", "test.png"],
  );
  const link = await posterZip(files);
  try {
    const result = unzipSync(
      new Uint8Array(await (await fetch(link)).arrayBuffer()),
    );
    assert.deepEqual(Object.keys(result), ["test.png", "1-test.png"]);
    assert.deepEqual(result["1-test.png"], png);
  } finally {
    URL.revokeObjectURL(link);
  }
  await assert.rejects(readPosters(new File([zipSync({})], "prazno.zip")));
});

import { stageImage, finishImage } from "../lib/images.ts";
test("Ograničenje 50 MB, privatni prijenos i čišćenje neispravne slike", async () => {
  const row = { key: "c".repeat(64), title: "Test", images: [], videos: [] };
  const sample = { name: "Test.jpg", type: "image/jpeg", size: 50000000 };
  assert.equal(photoPlan([sample], [row], [], {})[0].selected, true);
  assert.match(
    photoPlan([{ ...sample, size: 50000001 }], [row], [], {})[0].status,
    /50 MB/,
  );
  const id = "11111111-1111-4111-8111-111111111111";
  let removed, limit;
  const storage = {
    getBucket: async () => ({ data: limit ? { public: false } : null }),
    createBucket: async (name, options) => {
      assert.equal(options.public, false);
      limit = options.fileSizeLimit;
    },
    from: () => ({
      createSignedUploadUrl: async (path) => ({ data: { signedUrl: path } }),
      download: async () => ({
        data: new Blob([new Uint8Array(4000001)], { type: sample.type }),
      }),
      remove: async (paths) => {
        removed = paths;
        return {};
      },
    }),
  };
  assert.equal(await stageImage({ storage }, "admin", id), "admin/" + id);
  assert.equal(limit, 50000000);
  const finish = (size) =>
    finishImage(
      { storage },
      "admin",
      id,
      size,
      sample.type,
      row,
      "poster",
      true,
    );
  await assert.rejects(finish(50000001));
  assert.equal(removed, undefined);
  assert.equal((await finish(4000001)).status, 400);
  assert.deepEqual(removed, ["admin/" + id]);
});
