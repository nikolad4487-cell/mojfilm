import type { Row } from "./publish";
import type { Review } from "./numbering";
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("đ", "dj")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const stem = (s: string) => normalize(s.replace(/\.(png|jpe?g|webp)$/i, ""));
export function photoPlan(
  files: File[],
  rows: Row[],
  reviews: Review[],
  images: Record<string, string>,
) {
  const matches = files.map((file) => {
    const base = stem(file.name);
    const ep = base.match(/^(.+) s(\d+) ?e(\d+)$/);
    const title = ep?.[1] ?? base;
    const found = /^skica\s*-/i.test(file.name)
      ? []
      : rows.filter((row) => {
          if (!title) return false;
          if ([row.title, row.slug].some((x) => x && normalize(x) === title))
            return true;
          const original = URL.parse(row.images[0] || "")
            ?.pathname.split("/")
            .pop();
          if (!original || ep) return false;
          try {
            return stem(decodeURIComponent(original)) === base;
          } catch {
            return false;
          }
        });
    const row = found[0];
    let slot = "poster",
      label = row?.title + " · " + row?.language + " · poster";
    let status =
      found.length > 1
        ? "Više mogućih naslova"
        : !row
          ? "Nema podudaranja"
          : "";
    if (!status && ep) {
      const season = Number(ep[2]),
        n = Number(ep[3]);
      const correction = reviews.find(
        (r) => r.id === row.key && r.season === season && r.corrected,
      );
      const number = correction ? correction.numbers[n - 1] : n;
      const videos = row.videos.filter(
        (v) => !v.download && v.season === season && v.number === number,
      );
      if (!number || videos.length !== 1) status = "Provjeri epizodu";
      slot = season + "-" + number;
      label = row.title + " · " + row.language + " · S" + season + " E" + n;
    }
    const path = row?.key + "/" + slot + ".webp";
    let draft = !!status;
    if (!status && images[path]) status = "Slika već postoji";
    let problem = "";
    if (!file.size) problem = "Datoteka je prazna.";
    else if (file.size > 50000000) problem = "Slika je veća od 50 MB.";
    else if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      problem = "Odaberi JPG, PNG ili WebP.";

    if (problem) {
      status = problem;
      draft = false;
    }
    return {
      file,
      key: row?.key,
      slot,
      path,
      label: found.length === 1 ? label : "",
      status,
      selected: !status,
      draft,
    };
  });
  const targets = new Set(matches.filter((x) => x.selected).map((x) => x.path));
  for (const path of targets) {
    const same = matches.filter((x) => x.path === path && x.selected);
    if (same.length > 1)
      for (const x of same) {
        x.status = "Više slika za isto mjesto";
        x.selected = false;
        x.draft = true;
      }
  }
  return matches;
}
