import { createHash } from "node:crypto";
import { load } from "cheerio";
import type { Row } from "./publish";

export function manualDraft(input: Record<string, unknown>, rows: Row[]): Row {
  const field = (k: string) =>
    typeof input[k] === "string" ? input[k].trim() : "";
  const raw = field("video");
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
  const prior = rows.find((r) => r.key === field("key"));
  if (field("key") && !prior) throw Error("Osvježi popis naslova.");
  const title = prior?.title ?? field("title"),
    kind = prior?.kind ?? field("kind"),
    language = prior?.language ?? field("language"),
    translation = prior?.translation ?? field("translation");
  const slug = title
    .toLowerCase()
    .replaceAll("đ", "dj")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (
    !prior &&
    (!slug ||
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
  const path = "/" + kind + "/" + language + "/" + slug + "/";
  if (!prior && rows.some((r) => r.path === path))
    throw Error("Naslov već postoji. Odaberi ga s popisa.");
  const single =
    (kind === "filmovi" &&
      !prior?.videos.some((v) => !v.download && v.number > 0)) ||
    (kind === "crtici" && field("single") === "on");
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
    name: single ? title : field("name").slice(0, 160) || "Epizoda " + number,
    status: "Neprovjeren",
    download: false,
  };
  const updated = new Date().toISOString();
  if (prior) return { ...prior, updated, videos: [...prior.videos, video] };
  return {
    key: createHash("sha256").update(path).digest("hex"),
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
    videos: [video],
  };
}
