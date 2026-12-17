import { durationMinutes } from "./duration.mjs";
import { createHash } from "node:crypto";
import { load } from "cheerio";
import type { Row } from "./publish";
import { titleSlug, validSlug } from "./slug.mjs";

export function manualDraft(input: Record<string, unknown>, rows: Row[]): Row {
  const field = (k: string) =>
    typeof input[k] === "string" ? input[k].trim() : "";
  const raw = field("video");
  const prior = rows.find((r) => r.key === field("key"));
  if (field("key") && !prior) throw Error("Osvježi popis naslova.");
  const title = prior?.title ?? field("title"),
    kind = prior?.kind ?? field("kind"),
    language = prior?.language ?? field("language"),
    translation = prior?.translation ?? field("translation");
  const slug = prior?.slug ?? (field("slug") || titleSlug(title));
  if (
    !prior &&
    (!validSlug(slug) ||
      !title ||
      title.length > 160 ||
      !["crtici", "filmovi", "serije"].includes(kind) ||
      ![
        "hrvatski",
        "engleski",
        "japanski",
        "njemacki",
        "srpski",
        "ostalo",
      ].includes(language) ||
      !["Sinkronizirano", "S prijevodom", "Bez prijevoda"].includes(
        translation,
      ))
  )
    throw Error("Provjeri naziv, kategoriju, jezik i prijevod.");
  const path = prior?.path ?? "/" + kind + "/" + language + "/" + slug + "/";
  const key = createHash("sha256").update(path).digest("hex");
  if (!prior && rows.some((r) => r.path === path || r.key === key))
    throw Error("Naslov već postoji. Odaberi ga s popisa.");
  const single =
    (kind === "filmovi" &&
      field("episodic") !== "on" &&
      !prior?.videos.some((v) => !v.download && v.number > 0)) ||
    (kind === "crtici" && field("single") === "on");
  const updated = new Date().toISOString();
  const fresh: Row = {
    key,
    title,
    kind,
    language,
    translation,
    path,
    slug,
    updated,
    published: updated,
    description: field("description").slice(0, 5000),
    categories: [kind, language, translation],
    images: [],
    tags: [],
    issues: [],
    wpId: "",
    link: "",
    single,
    videos: [],
  };
  const duration = durationMinutes(input.duration);
  if (!raw) {
    if (duration) throw Error("Za unos trajanja dodaj i poveznicu videa.");
    if (prior) throw Error("Dodaj poveznicu za novi video.");
    return fresh;
  }
  const link = raw.startsWith("<")
    ? load(raw)("iframe").first().attr("src")
    : raw;
  const u = link && URL.parse(link);
  if (!u || u.origin !== "https://drive.google.com" || u.username || u.password)
    throw Error("Zalijepi poveznicu ili iframe s Google diska.");
  const id =
    u.pathname.match(
      /^\/file\/(?:u\/\d+\/)?d\/([\w-]+)(?:\/(?:view|preview|edit))?\/?$/,
    )?.[1] ||
    (["/open", "/uc"].includes(u.pathname) ? u.searchParams.get("id") : null);
  if (!id || !/^[\w-]{10,150}$/.test(id) || u.searchParams.has("resourcekey"))
    throw Error(
      "Potrebna je poveznica na pojedinačnu datoteku bez dodatnog pristupnog ključa.",
    );
  const season = single ? 1 : Number(field("season")),
    number = single ? 0 : Number(field("number"));
  if (
    !single &&
    ![season, number].every((n) => Number.isInteger(n) && n >= 1 && n <= 9999)
  )
    throw Error("Unesi sezonu i epizodu od 1 do 9999.");
  if (
    prior?.videos.some(
      (v) =>
        !v.download &&
        (single || !v.number || (v.season === season && v.number === number)),
    )
  )
    throw Error("Video ili broj epizode već postoji.");
  const video = {
    provider: "drive",
    id,
    url: "https://drive.google.com/file/d/" + id + "/preview",
    season,
    number,
    duration,
    name: single ? title : field("name").slice(0, 160) || "Epizoda " + number,
    status: "Neprovjeren",
    download: false,
  };
  if (prior) return { ...prior, updated, videos: [...prior.videos, video] };
  return { ...fresh, videos: [video] };
}
