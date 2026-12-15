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
