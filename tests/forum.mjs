import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  forumCategories,
  forumPath,
  forumPost,
  forumOffset,
} from "../lib/forum.ts";

test("Forum – valjane kategorije, putanje i sadržaj", () => {
  const id = "10000000-0000-0000-0000-000000000001";
  assert.deepEqual(forumPath("forum"), { kind: "index" });
  for (const category of forumCategories)
    assert.deepEqual(forumPath("forum/" + category.id), {
      kind: "category",
      category: category.id,
    });
  assert.deepEqual(forumPath("forum/sve"), {
    kind: "category",
    category: "sve",
  });
  assert.deepEqual(forumPath("forum/tema/" + id), { kind: "topic", id });
  assert.equal(forumPath("forum/nepoznato"), null);
  assert.equal(forumPath("forum/tema/123"), null);
  assert.equal(forumPost(" ", "Tema"), null);
  assert.equal(forumPost("Poruka", " "), null);
  assert.equal(forumPost("x".repeat(3001)), null);
  assert.deepEqual(forumPost("  Bok! ", " Tema "), {
    body: "Bok!",
    subject: "Tema",
  });
  assert.equal(forumOffset(-1), 0);
  assert.equal(forumOffset(20), 20);
});
test("Forum – postojeće teme, brojevi, pregledi, zaključavanje i privatnost", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';",
    );
    for (const name of ["001_catalog", "004_community"])
      await pg.exec(
        readFileSync("supabase/migrations/" + name + ".sql", "utf8"),
      );
    const user = "10000000-0000-0000-0000-000000000001";
    await pg.query("insert into auth.users values($1)", [user]);
    const old = (
      await pg.query(
        "insert into topics(user_id,author,subject,body) values($1,'Ana','Stara tema','Stari tekst') returning id",
        [user],
      )
    ).rows[0].id;
    await pg.query(
      "insert into comments(topic_id,user_id,author,body) values($1,$2,'Ana','Stari odgovor')",
      [old, user],
    );
    for (let i = 0; i < 2; i++)
      await pg.exec(readFileSync("supabase/migrations/009_forum.sql", "utf8"));
    await pg.exec("set role service_role");
    const migrated = (
      await pg.query(
        "select category,reply_count,body from forum_topic_index where id=$1",
        [old],
      )
    ).rows[0];
    assert.equal(migrated.category, "opcenito");
    assert.equal(Number(migrated.reply_count), 1);
    assert.equal(migrated.body, "Stari tekst");
    const next = (
      await pg.query(
        "insert into topics(user_id,author,subject,body,category) values($1,'Ana','Nova tema','Tekst','filmovi') returning id",
        [user],
      )
    ).rows[0].id;
    await pg.query(
      "insert into comments(topic_id,user_id,author,body) values($1,$2,'Pero','Odgovor')",
      [next, user],
    );
    const rows = (
      await pg.query("select * from forum_overview() where category='filmovi'")
    ).rows;
    assert.equal(Number(rows[0].topics), 1);
    assert.equal(Number(rows[0].replies), 1);
    assert.equal(rows[0].last_id, next);
    assert.equal(rows[0].last_author, "Pero");
    await pg.query(
      "update comments set author='Moj Film' where topic_id=$1 and user_id=$2 and author='Pero'",
      [next, user],
    );
    assert.equal(
      (
        await pg.query(
          "select last_author from forum_overview() where category='filmovi'",
        )
      ).rows[0].last_author,
      "Moj Film",
    );

    await pg.query("select forum_count_view($1)", [next]);
    assert.equal(
      Number(
        (await pg.query("select views from topics where id=$1", [next])).rows[0]
          .views,
      ),
      1,
    );
    await pg.query("update topics set pinned=true,locked=true where id=$1", [
      next,
    ]);
    await assert.rejects(
      pg.query(
        "insert into comments(topic_id,user_id,author,body) values($1,$2,'Ana','Zaključana')",
        [next, user],
      ),
      /Tema je zaključana/,
    );
    await pg.query("update topics set locked=false where id=$1", [next]);
    await pg.query(
      "insert into comments(topic_id,user_id,author,body) values($1,$2,'Ana','Otključana')",
      [next, user],
    );
    await assert.rejects(
      pg.query("update topics set category='nepoznata' where id=$1", [next]),
    );
    for (const role of ["anon", "authenticated"]) {
      await pg.exec("set role " + role);
      await assert.rejects(pg.query("select * from forum_topic_index"));
      await assert.rejects(pg.query("select * from topics"));
      await assert.rejects(pg.query("select forum_overview()"));
      await assert.rejects(pg.query("select forum_count_view($1)", [next]));
      await assert.rejects(
        pg.query("update topics set pinned=true where id=$1", [old]),
      );
    }
    await pg.exec("set role service_role");
    await pg.query("delete from topics where id=$1", [next]);
    assert.equal(
      Number(
        (
          await pg.query("select count(*) from comments where topic_id=$1", [
            next,
          ])
        ).rows[0].count,
      ),
      0,
    );
    assert.equal(
      Number(
        (
          await pg.query("select count(*) from comments where topic_id=$1", [
            old,
          ])
        ).rows[0].count,
      ),
      1,
    );
  } finally {
    await pg.close();
  }
});

test("Ispravak starog generičkog potpisa mijenja samo vlastite forumske objave", async () => {
  const { repairLegacyForumAuthors } = await import("../lib/forum-authors.ts");
  const uid = "10000000-0000-0000-0000-000000000001";
  const other = "10000000-0000-0000-0000-000000000002";
  const records = {
    topics: [
      { user_id: uid, author: "Gledatelj", body: "Moja tema" },
      { user_id: other, author: "Gledatelj", body: "Tuđa tema" },
      { user_id: uid, author: "Stari nadimak", body: "Moja druga tema" },
    ],
    comments: [
      {
        user_id: uid,
        author: "Gledatelj",
        topic_id: "tema",
        body: "Moj odgovor",
      },
      {
        user_id: other,
        author: "Gledatelj",
        topic_id: "tema",
        body: "Tuđi odgovor",
      },
      {
        user_id: uid,
        author: "Gledatelj",
        topic_id: null,
        body: "Komentar filma",
      },
    ],
  };
  // Simulira Supabase uvjetno ažuriranje; provjerava uvjete stvarnog upita.
  const client = {
    from(table) {
      return {
        update(changes, options) {
          assert.deepEqual(options, { count: "exact" });
          assert.deepEqual(Object.keys(changes), ["author"]);
          const conditions = [];
          const query = {
            eq(key, value) {
              conditions.push((row) => row[key] === value);
              return query;
            },
            not(key, operator, value) {
              assert.equal(operator, "is");
              conditions.push((row) => row[key] !== value);
              return query;
            },
            then(resolve) {
              let count = 0;
              for (const row of records[table]) {
                if (conditions.every((condition) => condition(row))) {
                  Object.assign(row, changes);
                  count++;
                }
              }
              resolve({ count, error: null });
            },
          };
          return query;
        },
      };
    },
  };
  assert.equal(await repairLegacyForumAuthors(client, uid, "Gledatelj"), null);
  assert.equal(
    await repairLegacyForumAuthors(client, uid, "moj@example.com"),
    null,
  );
  assert.deepEqual(await repairLegacyForumAuthors(client, uid, "Moj Film"), {
    topics: 1,
    replies: 1,
  });
  assert.deepEqual(
    records.topics.map((r) => r.author),
    ["Moj Film", "Gledatelj", "Stari nadimak"],
  );
  assert.deepEqual(
    records.comments.map((r) => r.author),
    ["Moj Film", "Gledatelj", "Gledatelj"],
  );
  assert.equal(records.topics[0].body, "Moja tema");
  assert.equal(records.comments[0].body, "Moj odgovor");
  assert.deepEqual(await repairLegacyForumAuthors(client, uid, "Moj Film"), {
    topics: 0,
    replies: 0,
  });
});
