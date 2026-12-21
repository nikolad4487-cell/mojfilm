import test from "node:test";
import assert from "node:assert/strict";
import {
  parseAccount,
  readAccount,
  accountMetadata,
  accountDisplayName,
} from "../lib/account.ts";
import {
  defaultFlimko,
  parseFlimko,
  publicCandidates,
  localAnswer,
  catalogQuery,
  shortlist,
  parseGeminiAnswer,
  preferCatalogMatch,
} from "../lib/flimko.ts";
import { demo } from "../lib/catalog.ts";
test("privola je isključena za stare račune i ne prihvaća tekst kao boolean", () => {
  assert.deepEqual(readAccount({ nickname: "Moj nadimak" }), {
    firstName: "",
    lastName: "",
    marketing: false,
  });
  assert.equal(readAccount({ marketing_opt_in: "true" }).marketing, false);
  assert.equal(
    parseAccount({ firstName: "Ana", lastName: "Marić", marketing: "on" }),
    null,
  );
  assert.equal(
    parseAccount({
      firstName: "A".repeat(81),
      lastName: "Marić",
      marketing: true,
    }),
    null,
  );
  assert.equal(
    parseAccount({ firstName: "A\nB", lastName: "Marić", marketing: true }),
    null,
  );
});
test("izmjena imena i prezimena ne mijenja postojeću privolu; promjena privole bilježi odabir", () => {
  const p = parseAccount({
    firstName: "  Ana ",
    lastName: " Marić ",
    marketing: true,
    role: "admin",
  });
  assert.deepEqual(p, { firstName: "Ana", lastName: "Marić", marketing: true });
  const now = new Date("2026-12-20T14:00:00Z");
  const m = accountMetadata(p, undefined, now);
  assert.deepEqual(m, {
    first_name: "Ana",
    last_name: "Marić",
    marketing_opt_in: true,
    marketing_changed_at: now.toISOString(),
    marketing_consent_version: "newsletter-v1",
  });
  assert.equal(
    accountMetadata({ ...p, firstName: "Anamarija" }, m).marketing_changed_at,
    undefined,
  );
  const updated = accountMetadata({ ...p, marketing: false }, m, now);
  assert.equal(updated.marketing_opt_in, false);
  assert.equal(updated.marketing_consent_version, null);
});
test("prikaz koristi ime i prezime prije nadimka te podržava stare račune", () => {
  assert.equal(
    accountDisplayName({
      first_name: "Moj",
      last_name: "Film",
      nickname: "Gledatelj",
    }),
    "Moj Film",
  );
  assert.equal(accountDisplayName({ full_name: "Moj Film" }), "Moj Film");
  assert.equal(accountDisplayName({ name: "Moj Film" }), "Moj Film");
  assert.equal(accountDisplayName({ display_name: "Moj Film" }), "Moj Film");
  assert.equal(
    accountDisplayName({ given_name: "Moj", family_name: "Film" }),
    "Moj Film",
  );
  assert.equal(accountDisplayName({}, "Moj Film"), "Moj Film");
  assert.deepEqual(readAccount({ full_name: "Moj Film" }), {
    firstName: "Moj",
    lastName: "Film",
    marketing: false,
  });
  assert.equal(accountDisplayName({ nickname: "Filmofil" }), "Filmofil");
  assert.equal(
    accountDisplayName({
      email: "moj@example.com",
      name: "moj@example.com",
      nickname: "moj@example.com",
    }),
    "Gledatelj",
  );
  assert.equal(
    accountDisplayName({
      first_name: "Ana",
      last_name: "Marić",
      full_name: "Staro Ime",
    }),
    "Ana Marić",
  );
  assert.equal(accountDisplayName({ first_name: "Ana" }), "Ana");
  assert.equal(
    parseAccount({
      firstName: "ana@example.com",
      lastName: "",
      marketing: false,
    }),
    null,
  );
});
const candidates = publicCandidates([
  ...demo,
  { title: "Vanjski", path: "https://example.com/film" },
]);
test("Filmko prihvaća isključivo provjerene lokalne putanje i pretražuje katalog", () => {
  assert.equal(candidates.length, demo.length);
  assert.deepEqual(
    shortlist(candidates, "Preporuči mi neki crtić").map((f) => f.title),
    ["Lisac Luka"],
  );
  assert.deepEqual(
    shortlist(candidates, "Koje serije mogu gledati?").map((f) => f.title),
    ["Grad sjena", "Crvena soba"],
  );
  assert.equal(shortlist(candidates, "Grad sjena")[0].title, "Grad sjena");
  assert.equal(
    shortlist(candidates, "Crtić na hrvatskom, sinkronizirano")[0].title,
    "Lisac Luka",
  );
  assert.equal(shortlist(candidates, "Crtić na engleskom").length, 0);
  assert.equal(shortlist(candidates, "film akcija")[0].title, "Puna brzina");
  assert.equal(
    shortlist(candidates, "film 2026").every((f) => f.year === "2026"),
    true,
  );
  assert.ok(
    localAnswer(candidates, "Kako mogu koristiti forum?").links.some(
      (l) => l.path === "/forum/",
    ),
  );
  assert.match(
    localAnswer(candidates, "Neidentificirani naslov").text,
    /Nisam pronašao/,
  );
});
test("Filmko provjerava konfiguraciju i Gemini odgovor", () => {
  assert.deepEqual(parseFlimko(defaultFlimko), defaultFlimko);
  assert.deepEqual(
    parseFlimko({
      ...defaultFlimko,
      gemini: false,
      greeting: "Ja sam Flimko.",
      instructions: "Pitaj Flimka.",
    }),
    {
      ...defaultFlimko,
      greeting: "Ja sam Filmko.",
      instructions: "Pitaj Filmka.",
    },
  );
  assert.equal(parseFlimko({ ...defaultFlimko, dailyLimit: 101 }), null);
  assert.equal(parseFlimko({ ...defaultFlimko, greeting: " " }), null);
  assert.equal(parseGeminiAnswer({ text: "Bok", ids: [-1] }, candidates), null);
  assert.equal(parseGeminiAnswer({ text: "Bok", ids: [99] }, candidates), null);
  assert.equal(
    parseGeminiAnswer({ text: "Bok", ids: ["0"] }, candidates),
    null,
  );
  assert.deepEqual(
    parseGeminiAnswer({ text: "Bok", ids: [0, 0] }, candidates).links.map(
      (l) => l.path,
    ),
    [candidates[0].path],
  );
});
test("Filmko povezuje hrvatske tragove s engleskim naslovom i provjerava kategoriju", () => {
  const path =
    "/filmovi/engleski/the-chronicles-of-narnia-the-lion-the-witch-and-the-wardrobe/";
  const films = publicCandidates([
    { title: "Kralj lavova", path: "/crtici/hrvatski/kralj-lavova/" },
    { title: "Mala vještica", path: "/crtici/hrvatski/mala-vjestica/" },
    {
      title: "The Chronicles of Narnia - The Lion, The Witch, And The Wardrobe",
      path,
    },
  ]);
  const query = "Tražim crtić s lavom i vješticom";
  for (const q of [
    query,
    "ja trazim crtic s lavom i vjesticom",
    "Lav, vještica i ormar",
    "Filmko, tražim Narniju",
  ]) {
    assert.equal(shortlist(films, q)[0].path, path);
  }
  const local = localAnswer(films, query);
  assert.match(local.text, /Filmovima/);
  assert.equal(local.links[0].path, path);
  const miss = { mode: "gemini", text: "Nisam pronašao.", links: [] };
  assert.equal(preferCatalogMatch(miss, local, films, query), local);
  const correction = "sroy o nije crtić nego film";
  const updated = catalogQuery(correction, [query]);
  assert.deepEqual(
    shortlist(films, updated).map((f) => f.path),
    [path],
  );
  const answer = localAnswer(films, updated);
  assert.match(answer.text, /Narnia/);
  assert.equal(
    preferCatalogMatch(miss, answer, films, updated).links[0].path,
    path,
  );
  assert.equal(
    catalogQuery("Preporuči mi neki crtić", [query, correction]),
    "Preporuči mi neki crtić",
  );
  assert.equal(preferCatalogMatch(miss, local, films, "lav"), miss);
  for (const q of [
    "Samo crtići s lavom i vješticom",
    "crtić s lavom",
    "crtić s lavom i lavovima",
    "crtić s lavom i vješticom na hrvatskom",
  ]) {
    assert.ok(!shortlist(films, q).some((f) => f.path === path));
  }
  assert.equal(
    shortlist(films.slice(0, 2), query).some((f) => f.path === path),
    false,
  );
});
