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
