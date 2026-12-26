import { languages, translations } from "./cartoon-options.mjs";
import { durationMinutes } from "./duration.mjs";
import { createHash } from "node:crypto";
import type { Row } from "./publish";
import type { Film, SeasonSettings } from "./catalog";
import { titleSlug, validSlug } from "./slug.mjs";

export function revision(row: Row, live: Film) {
  return createHash("sha256")
    .update(JSON.stringify([row, live]))
    .digest("hex");
}
export function editTitle(
  row: Row,
  live: Film,
  body: Record<string, unknown>,
  canPublish: (v: Row["videos"][number]) => boolean,
) {
  const field = (s: unknown, max: number) => {
    if (typeof s !== "string" || s.length > max || s.includes("\0"))
      throw Error("Provjeri duljinu i sadržaj polja.");
    return s.trim();
  };
  const title = field(body.title, 300),
    description = field(body.description, 30000),
    genre = field(body.genre, 180),
    year = field(body.year, 4),
    age = field(body.age, 20);
  if (!title || (year && !/^[12]\d{3}$/.test(year)))
    throw Error("Unesi naslov i provjeri godinu.");
  const parts = live.path.match(/^(\/[\w-]+\/[\w-]+\/)([\w-]+)\/$/);
  if (!parts) throw Error("Adresa objave nije ispravna.");
  const slug =
    body.slug !== undefined
      ? field(body.slug, 300)
      : title !== live.title
        ? titleSlug(title)
        : parts[2];
  // Stare uvezene adrese mogu sadržavati podvlake; zadrži ih ako se ne mijenjaju.
  if (slug !== parts[2] && !validSlug(slug))
    throw Error(
      "Poveznica smije sadržavati samo mala slova, brojeve i crtice.",
    );
  const language =
    body.language === undefined ? row.language : field(body.language, 100);
  const translation =
    body.translation === undefined
      ? row.translation
      : field(body.translation, 100);
  const changed = language !== row.language || translation !== row.translation;
  if (
    changed &&
    (row.kind !== "crtici" ||
      (language !== row.language && !Object.hasOwn(languages, language)) ||
      (translation !== row.translation && !translations.includes(translation)))
  )
    throw Error("Provjeri jezik i prijevod crtića.");
  const path =
    (language !== row.language ? "/crtici/" + language + "/" : parts[1]) +
    slug +
    "/";
  const changes = body.episodes;
  if (!Array.isArray(changes) || changes.length > row.videos.length)
    throw Error("Provjeri epizode.");
  const current = new Set(live.episodes.map((e) => e.url));
  const playable = row.videos.filter((v) => !v.download);
  let seasonSettings: SeasonSettings | undefined;
  if (body.seasonSettings !== undefined) {
    if (
      !Array.isArray(body.seasonSettings) ||
      body.seasonSettings.length > playable.length
    )
      throw Error("Provjeri popis sezona.");
    const available = new Set(
      playable.filter((v) => v.number > 0).map((v) => v.season),
    );
    seasonSettings = { ...row.seasonSettings };
    for (const setting of body.seasonSettings) {
      if (!setting || !available.delete(setting.season))
        throw Error("Nepoznata ili ponovljena sezona.");
      const lang = field(setting.language, 50),
        sub = field(setting.translation, 50);
      if (
        (lang && !Object.hasOwn(languages, lang)) ||
        (sub && !translations.includes(sub))
      )
        throw Error("Provjeri jezik i prijevod sezone.");
      if (!lang && !sub) delete seasonSettings[setting.season];
      else
        seasonSettings[setting.season] = {
          ...(lang ? { language: lang } : {}),
          ...(sub ? { translation: sub } : {}),
        };
    }
  }
  const convert = body.convert === true;
  if (
    convert &&
    (playable.length !== 1 ||
      playable[0].number !== 0 ||
      !current.has(playable[0].url))
  )
    throw Error("Pretvorba nije dostupna za ovaj naslov.");
  const edits = new Map<
    number,
    { name: string; description: string; duration?: number; publish: boolean }
  >();
  for (const change of changes) {
    const i = change?.index;
    const v = row.videos[i];
    if (!Number.isInteger(i) || !v || v.download || edits.has(i) || !v.number)
      throw Error("Provjeri odabrane epizode.");
    const name = field(change.name, 300),
      description = field(change.description, 5000),
      duration = durationMinutes(change.duration);
    const publish = change.publish === true;
    if (
      publish &&
      (body.rights !== true || current.has(v.url) || !canPublish(v))
    )
      throw Error("Potvrdi prava i provjeri dostupnost novih epizoda.");
    edits.set(i, {
      name: name || "Epizoda " + v.number,
      description,
      duration,
      publish,
    });
  }
  const videos = row.videos.map((v, i) => {
    if (v.download) return v;
    if (!v.number) {
      const duration =
        body.duration === undefined
          ? v.duration
          : durationMinutes(body.duration);
      return convert
        ? { ...v, duration, season: 1, number: 1, name: "Epizoda 1" }
        : { ...v, duration, name: title };
    }
    const update = edits.get(i);
    if (!update) return v;
    const { publish, ...fields } = update;
    return { ...v, ...fields, status: publish ? "Dostupan" : v.status };
  });
  const episodes = live.episodes.map((e) => {
    const index = row.videos.findIndex(
      (v) =>
        !v.download &&
        v.url === e.url &&
        v.number === e.number &&
        v.season === e.season,
    );
    if (index < 0)
      throw Error("Objavljeni izvori razlikuju se od skice. Provjeri izvore.");
    const v = videos[index];
    if (!e.number)
      return {
        ...e,
        duration: v.duration,
        name: v.name,
        season: v.season,
        number: v.number,
      };
    const update = edits.get(index);
    return update
      ? {
          ...e,
          name: update.name,
          description: update.description,
          duration: update.duration,
        }
      : e;
  });
  for (const [index, update] of edits) {
    if (!update.publish) continue;
    const { season, number, url } = videos[index];
    if (
      episodes.some(
        (e) => e.url === url || (e.season === season && e.number === number),
      )
    )
      throw Error("Izvor ili broj epizode već je objavljen.");
    episodes.push({
      season,
      number,
      url,
      name: update.name,
      description: update.description,
      duration: update.duration,
    });
  }
  episodes.sort((a, b) => a.season - b.season || a.number - b.number);
  const meta = {
    title,
    description,
    genre,
    year,
    age,
    ...(changed ? { language, translation } : {}),
    ...(seasonSettings ? { seasonSettings } : {}),
  };
  return {
    draft: {
      ...row,
      ...(changed
        ? {
            categories: [
              ...new Set(
                [
                  ...row.categories.filter(
                    (c) => c !== row.language && c !== row.translation,
                  ),
                  language,
                  translation,
                ].filter(Boolean),
              ),
            ],
          }
        : {}),
      ...(convert ? { single: false } : {}),
      ...meta,
      path,
      slug,
      videos,
      updated: new Date().toISOString(),
    },
    catalog: { ...live, ...meta, path, episodes },
  };
}
