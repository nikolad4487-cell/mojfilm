import { parse } from "../lib/wxr.ts";
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
const files = process.argv.slice(2);
if (!files.length || !process.env.PRIVATE_DIR)
  throw Error("Zadajte PRIVATE_DIR i putanje XML datoteka.");
const dir = resolve(process.env.PRIVATE_DIR);
mkdirSync(dir, { recursive: true, mode: 0o700 });
if (realpathSync(dir).startsWith(realpathSync(".")))
  throw Error("Odaberite privatnu mapu izvan projekta.");
const report = parse(files.map((f) => readFileSync(f, "utf8")));
const body = [
  "# MojFilm – probna migracija",
  "Privatni izvještaj. Bez objavljivanja i bez promjena WordPressa.",
  ...Object.entries(report.summary).map(([k, v]) => "- " + k + " — " + v),
  "## Ponavljanja",
  ...report.warnings,
  "## Katalog",
];
for (const p of report.rows) {
  body.push(
    "### " + p.title,
    p.path,
    p.categories.join(" · "),
    p.description,
    "Objavljeno " + p.published + " · Ažurirano " + p.updated,
    "Slike — " + p.images.length,
    ...p.issues,
  );
  for (const v of p.videos)
    body.push(
      "- " +
        [
          v.download
            ? "Poveznica za preuzimanje"
            : v.number
              ? "S" + v.season + " E" + v.number + " " + v.name
              : "Film",
          v.provider,
          v.status,
        ].join(" · "),
    );
}
writeFileSync(dir + "/izvjestaj.md", body.join("\n\n"), { mode: 0o600 });
writeFileSync(dir + "/analiza.json", JSON.stringify(report, null, 2), {
  mode: 0o600,
});
console.log(report.summary);
