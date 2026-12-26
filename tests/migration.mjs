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
test("Brisanje zahtijeva skriven izvor i sačuva druge epizode", async () => {
  const pg = new PGlite();
  const actor = "00000000-0000-0000-0000-000000000001";
  try {
    await pg.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';",
    );
    for (const name of ["001_catalog", "002_delete_catalog"])
      await pg.exec(
        readFileSync("supabase/migrations/" + name + ".sql", "utf8"),
      );
    await pg.exec(
      "insert into auth.users values ('" +
        actor +
        "');insert into roles values ('" +
        actor +
        "','admin');set role service_role",
    );
    const r = parse([
      fixture
        .replace(
          "youtu.be/12345678901",
          "drive.google.com/file/d/examplevideo123/preview",
        )
        .replace(
          "]]>",
          '<iframe src="https://drive.google.com/file/d/examplevideo456/preview"></iframe><p>Epizoda 5</p>]]>',
        ),
    ]);
    const row = r.rows[0],
      [a, b] = row.videos;
    await pg.query("select import_wxr($1,$2,$3)", [
      JSON.stringify(r.rows),
      "{}",
      actor,
    ]);
    await pg.query("select publish_catalog($1,$2,$3)", [
      row.key,
      JSON.stringify({ episodes: [a, b] }),
      actor,
    ]);
    const del = (scope, v, admin = actor) =>
      pg.query("select delete_catalog_item($1,$2,$3,$4,$5)", [
        row.key,
        admin,
        scope,
        row.title,
        v ? JSON.stringify(v) : null,
      ]);
    await assert.rejects(
      del("title", null, "00000000-0000-0000-0000-000000000002"),
    );
    await assert.rejects(del("blocked", a));
    await pg.query("select apply_check($1,$2,$3)", [
      row.key,
      a.url,
      "Ograničen pristup",
    ]);
    await pg.exec(
      "insert into media_assets values('image','" +
        row.key +
        "','" +
        row.key +
        "/2-4.webp')",
    );
    const paths = await del("blocked", a);
    assert.deepEqual(paths.rows[0].delete_catalog_item, [
      row.key + "/2-4.webp",
    ]);
    assert.deepEqual(
      (await pg.query("select catalog from titles where published")).rows[0]
        .catalog.episodes,
      [b],
    );
    assert.equal((await pg.query("select * from episodes")).rows.length, 1);
    await assert.rejects(del("blocked", a));
    await del("source", b);
    assert.equal(
      (await pg.query("select published from titles")).rows[0].published,
      false,
    );
    await del("title", null);
    for (const table of [
      "titles",
      "migration_records",
      "episodes",
      "seasons",
      "video_sources",
      "media_assets",
    ])
      assert.equal((await pg.query("select * from " + table)).rows.length, 0);
  } finally {
    await pg.close();
  }
});

import { manualDraft } from "../lib/manual.ts";
test("Ručni unos crtića i sezone bez ponavljanja", async () => {
  const pg = new PGlite();
  const actor = "00000000-0000-0000-0000-000000000001";
  await pg.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';",
  );
  await pg.exec(readFileSync("supabase/migrations/001_catalog.sql", "utf8"));
  await pg.exec(readFileSync("supabase/migrations/003_manual.sql", "utf8"));
  await pg.exec(
    "insert into auth.users values ('" +
      actor +
      "');insert into roles values ('" +
      actor +
      "','admin');set role service_role",
  );
  try {
    const input = {
      kind: "crtici",
      title: "Čarobni đak",
      language: "hrvatski",
      translation: "Sinkronizirano",
      season: "1",
      number: "1",
      video:
        '<iframe src="https://drive.google.com/file/d/examplevideo123/preview" onload="bad()"></iframe>',
    };
    const first = manualDraft(input, []);
    assert.equal(first.path, "/crtici/hrvatski/carobni-djak/");
    assert.equal(
      first.videos[0].url,
      "https://drive.google.com/file/d/examplevideo123/preview",
    );
    assert.equal(
      manualDraft({ ...input, kind: "filmovi" }, []).videos[0].number,
      0,
    );
    assert.throws(() =>
      manualDraft(
        {
          ...input,
          video: "https://other.invalid/file/d/examplevideo123/view",
        },
        [],
      ),
    );
    const add = (r, fresh) =>
      pg.query("select add_drive_video($1,$2,$3)", [r, fresh, actor]);
    await add(first, true);
    await assert.rejects(add(first, true), /Duplikat/);
    const next = manualDraft(
      {
        ...input,
        key: first.key,
        season: "2",
        video: "https://drive.google.com/open?id=examplevideo222",
      },
      [first],
    );
    await add(next, false);
    await assert.rejects(add(next, false), /Duplikat/);
    assert.equal((await pg.query("select * from seasons")).rows.length, 2);
    assert.equal(
      (await pg.query("select payload from migration_records")).rows[0].payload
        .videos.length,
      2,
    );
    assert.equal(
      (await pg.query("select published from titles")).rows[0].published,
      false,
    );
  } finally {
    await pg.close();
  }
});

test("Zajednica – privatnost, jedan glas i uklanjanje odgovora", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';",
    );
    for (const name of ["001_catalog", "004_community", "004_community"])
      await pg.exec(
        readFileSync("supabase/migrations/" + name + ".sql", "utf8"),
      );
    const uid = "10000000-0000-0000-0000-000000000001";
    await pg.exec(
      "insert into auth.users values ('" +
        uid +
        "'); set role service_role;insert into titles(id,title) values('abc','Test')",
    );
    await pg.query("insert into reactions values('abc',$1,1)", [uid]);
    await assert.rejects(
      pg.query("insert into reactions values('abc',$1,-1)", [uid]),
    );
    const topic = (
      await pg.query(
        "insert into topics(user_id,author,subject,body) values($1,'Ana','Film','Koji?') returning id",
        [uid],
      )
    ).rows[0].id;
    await pg.query(
      "insert into comments(topic_id,user_id,author,body) values ($1,$2,'Ana','Odgovor')",
      [topic, uid],
    );
    await pg.exec("set role authenticated");
    await assert.rejects(pg.query("select * from comments"));
    await pg.exec("set role anon");
    await assert.rejects(pg.query("select * from reactions"));
    await pg.exec("set role service_role;delete from topics");
    assert.equal((await pg.query("select * from comments")).rows.length, 0);
  } finally {
    await pg.close();
  }
});

test("Grupno i automatsko odobravanje preuzimanja s Diska", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';",
    );
    for (const name of [
      "001_catalog",
      "004_community",
      "005_offline",
      "005_offline",
    ])
      await pg.exec(
        readFileSync("supabase/migrations/" + name + ".sql", "utf8"),
      );
    const uid = "10000000-0000-0000-0000-000000000001";
    await pg.exec(
      "insert into auth.users values ('" + uid + "');set role service_role",
    );
    const manage = (op, confirm = true) =>
      pg.query("select manage_downloads($1,$2,$3)", [op, uid, confirm]);
    const add = (id, provider = "drive", status = "Dostupan") =>
      pg.query(
        "insert into video_sources(provider,external_id,url,status) values($1,$2,$3,$4)",
        [
          provider,
          id,
          "https://drive.google.com/file/d/" + id + "/preview",
          status,
        ],
      );
    const count = async () =>
      (await pg.query("select * from offline_permissions")).rows.length;
    await assert.rejects(manage("all"));
    await pg.query("insert into roles values($1,'admin')", [uid]);
    await assert.rejects(manage("all", false));
    await add("examplefile1");
    await add("examplefile2", "youtube");
    await add("examplefile3", "drive", "Ograničen pristup");
    assert.equal(await count(), 0);
    await manage("all");
    await manage("all");
    assert.equal(await count(), 1);
    await pg.exec(
      "delete from offline_permissions;update video_sources set status='Dostupan' where external_id='examplefile1'",
    );
    assert.equal(await count(), 0);
    await add("examplefile4", "drive", "Neprovjeren");
    await add("examplefile5", "drive", "Nedostupan");
    assert.equal(await count(), 1);
    await manage("stop");
    await add("examplefile6");
    assert.equal(await count(), 1);
    await manage("existing");
    assert.equal(await count(), 3);
    await manage("enable");
    await manage("clear");
    await add("examplefile7");
    assert.equal(await count(), 0);
  } finally {
    await pg.close();
  }
});

import {editTitle} from "../lib/editor.ts";
import {entry,eligible} from "../lib/publish.ts";
test("Uređivanje objave mijenja URL, čuva slike i stare epizode uz odvojenu potvrdu novih",async()=>{
 const pg=new PGlite();
 const actor="00000000-0000-0000-0000-000000000001";
 try{
 await pg.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';");
 for(const n of ["001_catalog","003_manual","006_edit_published","007_title_links","007_title_links","010_cartoon_variant","010_cartoon_variant"])await pg.exec(readFileSync("supabase/migrations/"+n+".sql","utf8"));
 await pg.query("insert into auth.users values($1)",[actor]);
 await pg.query("insert into roles values($1,'admin')",[actor]);
 await pg.exec("set role service_role");
 const get=async(k)=>(await pg.query("select payload,catalog from migration_records join titles using(id) where id=$1",[k])).rows[0];
 const add=(r,fresh)=>pg.query("select add_drive_video($1,$2,$3)",[r,fresh,actor]);
 for(const kind of ["filmovi","crtici","serije"]){
 const first=manualDraft({kind,title:"Test",language:"hrvatski",translation:"Sinkronizirano",season:"1",number:"1",video:"https://drive.google.com/file/d/testvideo123"+kind+"/view"},[]);
 await add(first,true);
 const initial=entry(first,first.videos);
 initial.episodes[0].thumbnail="/test.webp";
 const k=first.key;
 await pg.query("select publish_catalog($1,$2,$3)",[k,initial,actor]);
 const apply=({payload,catalog},body,user=actor)=>{
 const edit=editTitle(payload,catalog,body,eligible);
 return pg.query("select " + (edit.draft.language!==payload.language || edit.draft.translation!==payload.translation ? "edit_cartoon_variant" : edit.catalog.path !== catalog.path ? "edit_published_slug" : "edit_published") + "($1,$2,$3,$4,$5,$6)",[k,payload,catalog,edit.draft,edit.catalog,user]);
 };
 const body={title:"Novo ime",year:"2020",genre:"Drama",age:"12",description:"Novi opis",episodes:[],convert:kind==="filmovi"};
 const state=await get(k);
 await assert.rejects(apply(state,body,"00000000-0000-0000-0000-000000000002"),/Zabranjeno/);
 await apply(state,body);
 await assert.rejects(apply(state,body),/promijenjen/);
 const renamed=await get(k);
 assert.equal(renamed.catalog.title,body.title);
 assert.equal(renamed.catalog.description,body.description);
 assert.equal(renamed.catalog.path,"/"+kind+"/hrvatski/novo-ime/");
 assert.equal(renamed.payload.path,renamed.catalog.path);
 assert.equal(renamed.payload.slug,"novo-ime");
 assert.equal((await pg.query("select path from title_variants where id=$1",[k])).rows[0].path,renamed.catalog.path);
 assert.equal((await pg.query("select destination from redirects where path=$1",[first.path])).rows[0].destination,renamed.catalog.path);
 assert.throws(()=>apply(renamed,{...body,convert:false,slug:"../not-valid"}),/poveznica/i);

 assert.equal(renamed.catalog.episodes[0].number,1);
 await apply(renamed,{...body,convert:false,slug:"moj-rucni-slug"});
 const custom=await get(k);
 assert.equal(custom.catalog.path,"/"+kind+"/hrvatski/moj-rucni-slug/");
 assert.equal((await pg.query("select destination from redirects where path=$1",[first.path])).rows[0].destination,custom.catalog.path);
 await apply(custom,{...body,convert:false,slug:"novo-ime"});
 const restored=await get(k);
 assert.equal(restored.catalog.path,renamed.catalog.path);
 assert.equal((await pg.query("select count(*)::int n from redirects where path=$1",[restored.catalog.path])).rows[0].n,0);
 const occupied=manualDraft({kind,title:"Zauzeta adresa",language:"hrvatski",translation:"Sinkronizirano"},[]);
 await pg.query("select import_wxr($1,$2,$3)",[[occupied],{},actor]);
 await assert.rejects(apply(restored,{...body,convert:false,slug:"zauzeta-adresa"}),/duplicate key/i);
 assert.equal((await get(k)).catalog.path,restored.catalog.path);


 const next=manualDraft({key:k,season:"2",number:"1",video:"https://drive.google.com/file/d/testvideo456"+kind+"/preview"},[renamed.payload]);
 await add(next,false);
 const withDraft=await get(k);
 const edits={...body,convert:false,episodes:[{index:1,name:"Nastavak",description:"Opis epizode",duration:"30",publish:false}]};
 await apply(withDraft,edits);
 const updated=await get(k);
 assert.equal(updated.catalog.episodes.length,1);
 assert.equal(updated.payload.videos[1].duration,30);
 edits.episodes[0].publish=true;
 assert.throws(()=>apply(updated,edits),/prava/);
 edits.rights=true;
 await pg.query("update video_sources set trashed_at=now() where variant=$1 and url=$2",[k,next.videos[1].url]);
 await assert.rejects(apply(updated,edits),/Nedostupan/);
 await pg.query("update video_sources set trashed_at=null where variant=$1",[k]);
 await apply(updated,edits);
 const saved=await get(k);
 assert.deepEqual(saved.catalog.episodes.map(e=>e.url),next.videos.map(v=>v.url));
 assert.equal(saved.catalog.episodes[0].thumbnail,"/test.webp");
 assert.equal(saved.catalog.episodes[1].duration,30);
 assert.equal(saved.catalog.episodes[1].description,"Opis epizode");
 if(kind==="crtici"){
 const seasonSettings=[{season:2,language:"japanski",translation:"S prijevodom"}];
 const group={...body,convert:false,seasonSettings};
 assert.throws(()=>apply(saved,{...group,seasonSettings:[{...seasonSettings[0],season:5}]}),/sezona/);
 assert.throws(()=>apply(saved,{...group,seasonSettings:[{...seasonSettings[0],language:"xyz"}]}),/jezik/);
 await apply(saved,group);
 const seasons=await get(k);
 assert.deepEqual(seasons.catalog.seasonSettings,{2:{language:"japanski",translation:"S prijevodom"}});
 assert.deepEqual(entry(seasons.payload,seasons.payload.videos).seasonSettings,seasons.catalog.seasonSettings);
 assert.equal(seasons.catalog.path,saved.catalog.path);
 assert.deepEqual(seasons.catalog.episodes,saved.catalog.episodes);
 const change={...body,convert:false,language:"engleski",translation:"S prijevodom"};
 assert.throws(()=>apply(saved,{...change,language:"../x"}),/jezik/);
 await apply(seasons,change);
 const lang=await get(k);
 assert.equal(lang.catalog.path,"/crtici/engleski/novo-ime/");
 assert.equal(lang.payload.language,"engleski");
 assert.deepEqual(lang.catalog.episodes,saved.catalog.episodes);
 assert.equal((await pg.query("select destination from redirects where path=$1",[first.path])).rows[0].destination,lang.catalog.path);
 await apply(lang,{...change,translation:"Bez prijevoda"});
 assert.equal((await get(k)).catalog.translation,"Bez prijevoda");
 assert.deepEqual((await pg.query("select language,translation from title_variants where id=$1",[k])).rows[0],{language:"engleski",translation:"Bez prijevoda"});
 }
 assert.equal(entry(saved.payload,saved.payload.videos).year,"2020");
 assert.equal((await pg.query("select count(*)::int n from episodes e join seasons s on e.season=s.id where s.variant=$1 and e.name='Nastavak' and duration=30",[k])).rows[0].n,1);
 }
 }finally{await pg.close()}
});

test("Prazan naslov ostaje skica, zatim prima prvi video", async () => {
  const pg = new PGlite();
  const actor = "00000000-0000-0000-0000-000000000001";
  try {
    await pg.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';");
    for (const n of ["001_catalog","003_manual"]) await pg.exec(readFileSync("supabase/migrations/"+n+".sql","utf8"));
    await pg.query("insert into auth.users values($1)",[actor]);
    await pg.query("insert into roles values($1,'admin')",[actor]);
    await pg.exec("set role service_role");
    const draft=manualDraft({kind:"crtici",title:"Pretty Guardian Sailor Moon - The Movie",language:"engleski",translation:"S prijevodom",description:"Opis",single:"on"},[]);
    assert.equal(draft.path,"/crtici/engleski/pretty-guardian-sailor-moon/");
    assert.equal(draft.videos.length,0);
    assert.equal(draft.single,true);
    await pg.query("select import_wxr($1,$2,$3)",[[draft],{},actor]);
    assert.equal((await pg.query("select published from titles where id=$1",[draft.key])).rows[0].published,false);
    assert.throws(()=>manualDraft({key:draft.key},[draft]),/poveznicu/);
    const added=manualDraft({key:draft.key,single:"on",video:"https://drive.google.com/file/d/examplevideo123/view"},[draft]);
    await pg.query("select add_drive_video($1,$2,$3)",[added,false,actor]);
    const stored=(await pg.query("select payload from migration_records where id=$1",[draft.key])).rows[0].payload;
    assert.equal(stored.videos.length,1);
    assert.equal(stored.videos[0].number,0);
    assert.equal(stored.description,"Opis");
    assert.equal((await pg.query("select published from titles where id=$1",[draft.key])).rows[0].published,false);
  } finally { await pg.close(); }
});

test("Minute samostalnih filmova i crtića te njihovih epizoda", () => {
  for (const kind of ["filmovi", "crtici"]) {
    const input = {
      kind, title: "Test", language: "hrvatski", translation: "Sinkronizirano",
      video: "https://drive.google.com/file/d/examplevideo123/view",
      single: "on", duration: "94",
    };
    const row = manualDraft(input, []);
    const live = entry(row, row.videos);
    assert.equal(live.episodes[0].number, 0);
    assert.equal(live.episodes[0].duration, 94);
    const body = { title: "Test", description: "", genre: "", year: "", age: "", episodes: [] };
    const edit = (duration, convert=false) =>
      editTitle(row, live, { ...body, duration, convert }, eligible);
    assert.equal(edit("90").catalog.episodes[0].duration, 90);
    assert.equal(edit("90").draft.videos[0].duration, 90);
    assert.equal(edit("").catalog.episodes[0].duration, undefined);
    assert.equal(edit(undefined, true).catalog.episodes[0].duration, 94);
    assert.equal(edit(undefined, true).catalog.episodes[0].number, 1);
    const episodic = manualDraft({ ...input, single: "", episodic: "on", season: "1", number: "2", duration: "24" }, []);
    assert.equal(episodic.videos[0].number, 2);
    assert.equal(entry(episodic, episodic.videos).episodes[0].duration, 24);
    for (const duration of ["-1", "0", "1.5", "10000", "abc"]) {
      assert.throws(() => manualDraft({...input, duration}, []), /Trajanje/);
      assert.throws(() => edit(duration), /Trajanje/);
    }
  }
});

test("Drive trajanje čuva skice, objave i ručno unesene vrijednosti",async()=>{
 const pg=new PGlite(), actor="00000000-0000-0000-0000-000000000001";
 try{
 await pg.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';");
 for(const n of ["001_catalog","003_manual","008_drive_minutes"])await pg.exec(readFileSync("supabase/migrations/"+n+".sql","utf8"));
 await pg.query("insert into auth.users values($1)",[actor]);
 await pg.query("insert into roles values($1,'admin')",[actor]);
 await pg.exec("set role service_role");
 for(const kind of ["filmovi","crtici","serije"]){
 const row=manualDraft({kind,title:"Test",language:"hrvatski",translation:"Sinkronizirano",season:"1",number:"1",video:"https://drive.google.com/file/d/testvideo123"+kind+"/view"},[]);
 await pg.query("select add_drive_video($1,true,$2)",[row,actor]);
 if(kind!=="serije")await pg.query("select publish_catalog($1,$2,$3)",[row.key,entry(row,row.videos),actor]);
 const save=async(video,overwrite=false,user=actor)=>(await pg.query("select save_drive_minutes($1,$2,$3) as ids",[JSON.stringify([{key:row.key,index:0,video,minutes:video.duration?49:48}]),user,overwrite])).rows[0].ids;
 const read=async()=>(await pg.query("select payload,catalog,published from migration_records join titles using(id) where id=$1",[row.key])).rows[0];
 const v=row.videos[0];
 await assert.rejects(save(v,false,"00000000-0000-0000-0000-000000000002"),/Zabranjeno/);
 assert.deepEqual(await save(v),[row.key+":0"]);
 const after=await read();
 assert.equal(after.payload.videos[0].duration,48);
 assert.equal(after.published,kind!=="serije");
 if(after.published)assert.equal(after.catalog.episodes[0].duration,48);
 assert.deepEqual(await save(v,true),[]);
 assert.deepEqual(await save(after.payload.videos[0]),[]);
 assert.deepEqual(await save(after.payload.videos[0],true),[row.key+":0"]);
 assert.equal((await read()).payload.videos[0].duration,49);
 if(kind!=="filmovi")assert.equal((await pg.query("select duration from episodes e join seasons s on e.season=s.id where s.variant=$1",[row.key])).rows[0].duration,49);
 }
 }finally{await pg.close()}
});
