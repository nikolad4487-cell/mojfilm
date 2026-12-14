import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:3000";
const data = new FormData();
for (const path of process.argv.slice(2))
  data.append("xml", new Blob([readFileSync(path)]), "export.xml");
const send = (token, action, url = origin) =>
  fetch(origin + "/api/import/?action=" + action, {
    method: "POST",
    headers: { Origin: url, Authorization: "Bearer " + token },
    body: data,
  });
const key = process.env.LOCAL_ADMIN_TOKEN;
assert.equal((await send("invalid", "list")).status, 403);
assert.equal((await send(key, "list", "https://invalid.example")).status, 403);
const preview = await (await send(key, "preview")).json();
assert.equal(preview.rows.length, 23);
for (let i = 0; i < 2; i++) {
  const saved = await (await send(key, "save")).json();
  assert.equal(saved.rows.length, 23);
  if (i) assert.equal(saved.matches, 23);
}
const list = await (await send(key, "list")).json();
assert.equal(list.rows.length, 23);
assert.equal(list.rows.flatMap((p) => p.videos).length, 124);
console.log(
  "Pristup, podrijetlo, probni uvoz, dvostruko spremanje i 124 zapisa OK",
);
