import { load } from "cheerio";
import { XMLValidator } from "fast-xml-parser";
import { createHash } from "node:crypto";
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
const clean = (v: string) => v.replace(/\s+/g, " ").trim();
export function source(raw: string) {
  const u = URL.parse(raw);
  if (
    !u ||
    !["https:", "http:"].includes(u.protocol) ||
    u.username ||
    u.password
  )
    return null;
  const drive =
    u.hostname === "drive.google.com" &&
    (u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1] || u.searchParams.get("id"));
  const yt =
    [
      "www.youtube.com",
      "youtube.com",
      "www.youtube-nocookie.com",
      "youtu.be",
    ].includes(u.hostname) &&
    (u.searchParams.get("v") || u.pathname.split("/").pop());
  if (drive && /^[\w-]{10,150}$/.test(drive))
    return {
      provider: "drive",
      id: drive,
      url: "https://drive.google.com/file/d/" + drive + "/preview",
    };
  if (yt && /^[\w-]{11}$/.test(yt))
    return {
      provider: "youtube",
      id: yt,
      url: "https://www.youtube-nocookie.com/embed/" + yt,
    };
  return {
    provider: u.hostname === "mega.nz" ? "mega" : "other",
    id: hash(raw),
    url: raw,
  };
}
export function parse(files: string[]) {
  const posts = new Map<string, ReturnType<typeof read>>();
  const assets = new Map<string, string>();
  let found = 0,
    duplicates = 0,
    items = 0;
  const warnings: string[] = [];
  const documents = files.map((xml) => {
    if (
      Buffer.byteLength(xml) > 4000000 ||
      /<!\s*(doctype|entity)/i.test(xml) ||
      XMLValidator.validate(xml) !== true
    )
      throw Error("Neispravan ili nesiguran XML");
    const $ = load(xml, { xml: true });
    if (!$("channel").length || !$("wp\\:wxr_version").length)
      throw Error("Potreban je WordPress WXR");
    const site = $("channel > link").first().text();
    items += $("item").length;
    $("item").each((_, e) => {
      const a = $(e).find("wp\\:attachment_url").text();
      if (a) assets.set(site + "#" + $(e).find("wp\\:post_id").text(), a);
    });
    return { $, site };
  });
  function read(
    $: ReturnType<typeof load>,
    site: string,
    node: ReturnType<ReturnType<typeof load>>,
  ) {
    const field = (k: string) =>
      node.children(k.replace(":", "\\:")).first().text().trim();
    const title = field("title"),
      link = field("link"),
      slug = field("wp:post_name");
    const path = URL.parse(link)?.pathname || "/" + slug + "/";
    const tags = node
      .children("category[domain=post_tag]")
      .map((_, c) => $(c).text())
      .get();
    const categories = node
      .children("category[domain=category]")
      .map((_, c) => $(c).text())
      .get();
    const kind = /crtici|crtići/i.test(path + categories.join())
      ? "crtici"
      : /serije/i.test(path + categories.join())
        ? "serije"
        : /filmovi/i.test(path + categories.join())
          ? "filmovi"
          : "ostalo";
    const language =
      node.children("category[domain=category]").first().attr("nicename") ||
      path.split("/")[2] ||
      "ostalo";
    const meta = new Map<string, string>();
    node.find("wp\\:postmeta").each((_, e) => {
      meta.set(
        $(e).find("wp\\:meta_key").text(),
        $(e).find("wp\\:meta_value").text(),
      );
    });
    const rawHtml = field("content:encoded");
    const h = load(rawHtml);
    h("script,style,noscript,form").remove();
    const images = [
      ...new Set(
        [
          assets.get(site + "#" + meta.get("_thumbnail_id")),
          ...h("img")
            .map((_, e) => h(e).attr("src"))
            .get(),
          meta.get("_yoast_wpseo_opengraph-image"),
        ].filter((v): v is string => !!v && v.startsWith("https://")),
      ),
    ];
    const description = clean(
      h("p")
        .filter((_, e) => !/^(\s*epizoda|\s*sezona)/i.test(h(e).text()))
        .map((_, e) => h(e).text())
        .get()
        .join(" ") ||
        meta.get("_yoast_wpseo_metadesc") ||
        load(field("excerpt:encoded")).text(),
    );
    let season = 1;
    const videos: {
      provider: string;
      id: string;
      url: string;
      season: number;
      number: number;
      name: string;
      description?: string;
      duration?: number;
      status: string;
      download: boolean;
    }[] = [];
    const issues: string[] = [];
    let last: (typeof videos)[number] | undefined;
    h("h1,h2,h3,h4,h5,h6,p,iframe,a,video,source").each((_, e) => {
      const el = h(e),
        label = clean(el.text());
      if (el.is("h1,h2,h3,h4,h5,h6,p")) {
        const s = label.match(/^sezona\s*(\d+)/i);
        if (s) {
          season = Number(s[1]);
          last = undefined;
        }
        const ep = label.match(/^epizoda\s*(\d+)\s*[-–:]?\s*(.*)/i);
        if (ep && last) {
          last.number = Number(ep[1]);
          last.name = ep[2] || label;
          last = undefined;
        }
        return;
      }
      const raw = el.attr("src") || el.attr("href") || "";
      const v = source(raw);
      if (
        !v ||
        (el.is("a") &&
          v.provider === "other" &&
          !/\.(mp4|webm|m3u8)\b/i.test(raw))
      )
        return;
      const download =
        v.provider === "mega" ||
        (el.is("a") && /preuz/i.test(el.parent().parent().text()));
      const entry = {
        ...v,
        season,
        number:
          kind === "filmovi" || download
            ? 0
            : videos.filter((x) => !x.download && x.season === season).length +
              1,
        name: kind === "filmovi" ? title : "",
        status: "Potrebna ručna provjera",
        download,
      };
      videos.push(entry);
      if (!download) last = entry;
    });
    if (/\[(video|embed|playlist|iframe)\b/i.test(rawHtml))
      issues.push("Shortcode zahtijeva ručnu provjeru");
    if (!description || !images.length || !videos.length || kind === "ostalo")
      issues.push("Nepotpuna objava");
    if (videos.some((v) => !v.download && !v.name))
      issues.push("Nedostaje oznaka epizode");
    if (
      !/s prijevodom|sinkronizirano|bez prijevoda/i.test(
        title + categories.join(),
      )
    )
      issues.push("Provjeriti prijevod");
    return {
      title,
      link,
      path,
      slug,
      kind,
      language,
      categories,
      tags,
      description,
      images,
      videos,
      issues,
      wpId: field("wp:post_id"),
      published: field("wp:post_date"),
      updated: field("wp:post_modified"),
      translation:
        (title + " " + categories.join()).match(
          /bez prijevoda|s prijevodom|sinkronizirano/i,
        )?.[0] || "",
    };
  }
  for (const { $, site } of documents)
    $("item").each((_, e) => {
      if ($(e).children("wp\\:post_type").text() !== "post") return;
      found++;
      const p = read($, site, $(e));
      const key = hash(
        (URL.parse(p.link)?.hostname || site) +
          (p.path === "/" ? p.slug || p.wpId : p.path)
            .replace(/\/$/, "")
            .toLowerCase(),
      );
      const prior = posts.get(key);
      if (prior) {
        duplicates++;
        for (const v of p.videos)
          if (
            !prior.videos.some(
              (x) =>
                x.url === v.url &&
                x.number === v.number &&
                x.season === v.season,
            )
          )
            prior.videos.push(v);
        if (!prior.description) prior.description = p.description;
        prior.images = [...new Set([...prior.images, ...p.images])];
      } else posts.set(key, p);
    });
  const rows = Array.from(posts, ([key, p]) => ({ key, ...p }));
  const seen = new Map<string, string>();
  for (const p of rows)
    for (const v of p.videos) {
      const location = p.title + " S" + v.season + " E" + v.number;
      const prev = seen.get(v.url);
      if (prev) {
        warnings.push(prev + " ↔ " + location);
        p.issues.push("Ponovljen izvor");
      }
      seen.set(v.url, location);
    }
  const all = rows.flatMap((p) => p.videos);
  const count = (kind: string) => rows.filter((p) => p.kind === kind).length;
  return {
    summary: {
      stavki: items,
      pronađeno: found,
      objava: rows.length,
      filmova: count("filmovi"),
      serija: count("serije"),
      crtića: count("crtici"),
      sezona: rows.reduce(
        (n, p) =>
          n +
          new Set(p.videos.filter((v) => v.number).map((v) => v.season)).size,
        0,
      ),
      epizoda: all.filter((v) => v.number).length,
      slika: new Set(rows.flatMap((p) => p.images)).size,
      privitaka: assets.size,
      Drive: all.filter((v) => v.provider === "drive").length,
      YouTube: all.filter((v) => v.provider === "youtube").length,
      ostalih: all.filter((v) => !["drive", "youtube"].includes(v.provider))
        .length,
      dupleObjave: duplicates,
      ponovljenihIzvora: warnings.length,
      zaPregled: rows.filter((p) => p.issues.length).length,
    },
    warnings,
    rows,
    attachments: [...assets.values()],
  };
}
export type Report = ReturnType<typeof parse>;
