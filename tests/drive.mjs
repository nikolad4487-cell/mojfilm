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
  for (const [ms, expected] of [["2854000",48],["2849999",47],["2850000",48],["60000",1],["4500",1],["0",null],[undefined,null],["abc",null]])
    assert.equal(roundedMinutes(ms), expected);
  const check = (meta,status=200)=>driveMinutes("examplevideo123","mock","",async (url,options)=>{
    assert.match(url,/files\/examplevideo123\?.*durationMillis/);
    assert.ok(!url.includes("alt=media"));
    assert.equal(options.headers.get("X-Goog-Api-Key"),"mock");
    return Response.json({mimeType:"video/mp4",...meta},{status});
  });
  const videoMediaMetadata={durationMillis:"2854000"};
  assert.deepEqual(await check({videoMediaMetadata}),{minutes:48,seconds:2854});
  for(const result of [await check({}),await check({videoMediaMetadata,trashed:true}),await check({},403),await check({},429)])
    assert.ok(result.error && !result.minutes);
});

import { durationReader } from "../lib/drive-duration.ts";
test("Tri odgovora 404 koriste samo jednu obnovu OAuth prijave u grupi", async () => {
  const env = {
    GOOGLE_DRIVE_API_KEY:"public-key", GOOGLE_CLIENT_ID:"mock",
    GOOGLE_CLIENT_SECRET:"secret", GOOGLE_DRIVE_REFRESH_TOKEN:"refresh"
  };
  let refresh=0, publicReads=0, privateReads=0;
  const read=durationReader(env,async(url,options)=>{
    if(url==="https://oauth2.googleapis.com/token"){
      refresh++;
      assert.equal(options.body.get("refresh_token"),"refresh");
      return Response.json({access_token:"new-token"});
    }
    if(options.headers.get("X-Goog-Api-Key")){
      publicReads++;
      assert.equal(options.headers.has("Authorization"),false);
      return Response.json({},{status:404});
    }
    privateReads++;
    assert.equal(options.headers.get("Authorization"),"Bearer new-token");
    return Response.json({mimeType:"video/mp4",videoMediaMetadata:{durationMillis:"2854000"}});
  });
  const result=await Promise.all([1,2,3].map(i=>read("examplevideo"+i)));
  assert.deepEqual(result.map(r=>r.minutes),[48,48,48]);
  assert.deepEqual([refresh,publicReads,privateReads],[1,3,3]);
});
test("Sam API ključ ne potvrđuje brisanje nakon 404",async()=>{
  const read=durationReader({GOOGLE_DRIVE_API_KEY:"mock"},async()=>Response.json({},{status:404}));
  const result=await read("examplevideo123");
  assert.match(result.error,/404.*Brisanje nije potvrđeno/);
  assert.equal(result.minutes,undefined);
});
