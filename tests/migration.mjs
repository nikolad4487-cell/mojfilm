import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { parse, source } from "../lib/wxr.ts";
const fixture =
  '<rss xmlns:wp="http://wordpress.org/export/1.2/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><wp:wxr_version>1.2</wp:wxr_version><item><wp:post_type>post</wp:post_type><title>Test</title><link>https://example.org/serije/hrvatski/test/</link><content:encoded><![CDATA[<script>bad()</script><p>Opis</p><h2>Sezona 2</h2><iframe src="https://youtu.be/12345678901"></iframe><p>Epizoda 4 - Noć</p>]]></content:encoded></item></channel></rss>';
test("Odbija DTD i neispravan XML", () => {
  for (const xml of ["<!DOCTYPE rss>" + fixture, "<rss>"])
    assert.throws(() => parse([xml]));
});
test("Sanitizacija, CDATA, ponavljanje i redoslijed oznaka", () => {
  const r = parse([fixture, fixture]);
  assert.equal(r.summary.dupleObjave, 1);
  assert.equal(r.summary.epizoda, 1);
  const p = r.rows[0];
  assert.equal(p.description, "Opis");
  assert.equal(p.videos[0].number, 4);
  assert.equal(p.videos[0].season, 2);
  assert.equal(p.videos[0].name, "Noć");
});
test("Nepouzdani izvori ne postaju playeri", () => {
  assert.equal(source("javascript:alert(1)"), null);
  assert.equal(
    source("https://drive.google.com.invalid/file/d/12345678901").provider,
    "other",
  );
});
test("PostgreSQL uvoz, ponavljanje, RLS i ručna objava", async () => {
  const pg = new PGlite();
  const actor = "00000000-0000-0000-0000-000000000001";
  await pg.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';",
  );
  await pg.exec(readFileSync("supabase/migrations/001_catalog.sql", "utf8"));
  await pg.exec(
    "insert into auth.users values ('" +
      actor +
      "');insert into roles values ('" +
      actor +
      "','admin');set role service_role",
  );
  const r = process.env.MOJ_TEST_WXR
    ? parse(
        process.env.MOJ_TEST_WXR.split(":").map((p) => readFileSync(p, "utf8")),
      )
    : parse([fixture]);
  for (let i = 0; i < 2; i++)
    await pg.query("select import_wxr($1,$2,$3)", [
      JSON.stringify(r.rows),
      JSON.stringify(r.summary),
      actor,
    ]);
  for (const [table, n] of Object.entries({
    titles: r.rows.length,
    episodes: r.summary.epizoda,
    seasons: r.summary.sezona,
    video_sources: r.rows.flatMap((p) => p.videos).length,
  })) {
    assert.equal(
      (await pg.query("select * from " + table)).rows.length,
      n,
      table,
    );
  }
  console.log(r.summary);
  await pg.exec("set role anon");
  assert.equal((await pg.query("select * from titles")).rows.length, 0);
  await assert.rejects(pg.query("select * from migration_records"));
  await pg.exec("set role service_role");
  const p = r.rows[0];
  await pg.query("select publish_catalog($1,$2,$3)", [
    p.key,
    JSON.stringify({
      episodes: [{ url: p.videos.find((v) => !v.download).url }],
    }),
    actor,
  ]);
  await pg.exec("set role anon");
  assert.equal((await pg.query("select * from titles")).rows.length, 1);
  await pg.exec("set role service_role");
  const url = p.videos.find((v) => !v.download).url;
  await pg.query("select apply_check($1,$2,$3)", [
    p.key,
    url,
    "Obrisani video",
  ]);
  assert.equal(
    (await pg.query("select * from video_sources where trashed_at is not null"))
      .rows.length,
    1,
  );
  await pg.exec("set role anon");
  assert.equal((await pg.query("select * from titles")).rows.length, 0);
  await pg.close();
});
