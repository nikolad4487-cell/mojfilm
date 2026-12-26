import { createHash } from "node:crypto";
import type { Row } from "./publish";

type Item = {
  id: string;
  name: string;
  mimeType: string;
  videoMediaMetadata?: { durationMillis?: string };
};
const validId = /^[\w-]{10,150}$/;
export function folderId(input: string) {
  const url = URL.parse(input.trim());
  const id = url?.pathname.match(
    /^\/(?:drive\/(?:u\/\d+\/)?)?folders\/([\w-]+)\/?$/,
  )?.[1];
  if (
    !url ||
    url.origin !== "https://drive.google.com" ||
    url.username ||
    url.password ||
    !id ||
    !validId.test(id) ||
    url.searchParams.has("resourcekey")
  )
    throw Error(
      "Zalijepi poveznicu na mapu Google diska bez dodatnog pristupnog ključa.",
    );
  return id;
}
export async function readSeasonFolder(
  id: string,
  headers: Headers,
  request = fetch,
) {
  if (!validId.test(id)) throw Error("Neispravna mapa.");
  async function read(path: string, params: Record<string, string>) {
    const res = await request(
      "https://www.googleapis.com/drive/v3/files" +
        path +
        "?" +
        new URLSearchParams({ ...params, supportsAllDrives: "true" }),
      {
        headers,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok)
      throw Error(
        "Google disk nije dopustio čitanje mape (HTTP " +
          res.status +
          "). Provjeri pristup povezanog računa i OAuth postavke.",
      );
    return res.json();
  }
  const folder = await read("/" + id, {
    fields: "name,mimeType,trashed,driveId",
  });
  if (
    folder.trashed ||
    folder.mimeType !== "application/vnd.google-apps.folder" ||
    !folder.name
  )
    throw Error("Odaberi dostupnu mapu jedne sezone.");
  const files: Item[] = [];
  let pageToken = "";
  do {
    const data = await read("", {
      q: "'" + id + "' in parents and trashed = false",
      fields:
        "nextPageToken,incompleteSearch,files(id,name,mimeType,videoMediaMetadata(durationMillis))",
      pageSize: "1000",
      includeItemsFromAllDrives: "true",
      ...(folder.driveId ? { corpora: "drive", driveId: folder.driveId } : {}),
      ...(pageToken ? { pageToken } : {}),
    });
    if (data.incompleteSearch || !Array.isArray(data.files))
      throw Error("Popis mape nije potpun. Pokušaj ponovno.");
    files.push(...data.files);
    pageToken = data.nextPageToken;
    if (files.length > 2000) throw Error("Odaberi manju mapu jedne sezone.");
  } while (pageToken);
  return {
    name: String(folder.name),
    files: files.filter(
      (f) => f.mimeType.startsWith("video/") && validId.test(f.id),
    ),
  };
}
function labels(name: string) {
  const text = name.toLowerCase().replace(/[_-]/g, " ");
  const seasons: number[] = [],
    episodes: number[] = [];
  const rest = text.replace(
    /\b(?:s(?:eason|ezona|ez)?\.?\s*(\d{1,4})(?=e|\b)|(\d{1,4})\.?\s*sezona\b|(\d{1,4})\s*x\s*(\d{1,4})\b)/g,
    (_, a, b, c, d) => {
      seasons.push(Number(a || b || c));
      if (d) episodes.push(Number(d));
      return " ";
    },
  );
  for (const m of rest.matchAll(
    /\b(?:e(?:p(?:isode|izoda)?)?\.?\s*(\d{1,4})|(\d{1,4})\.?\s*epizoda)\b/g,
  ))
    episodes.push(Number(m[1] || m[2]));
  const simple = rest.trim().match(/^(\d{1,3})(?:\s|$)/);
  if (!episodes.length && simple) episodes.push(Number(simple[1]));
  return { seasons, episodes };
}
export function seasonPlan(
  row: Row,
  season: number,
  id: string,
  folder: { name: string; files: Item[] },
  rows: Row[],
) {
  if (
    !Number.isInteger(season) ||
    season < 1 ||
    season > 9999 ||
    !["crtici", "serije"].includes(row.kind) ||
    row.single ||
    row.videos.some((v) => !v.download && !v.number)
  )
    throw Error("Odaberi crtić ili seriju s epizodama i broj sezone.");
  const marks = labels(folder.name).seasons;
  if (/^\d{1,2}$/.test(folder.name.trim())) marks.push(Number(folder.name));
  if (marks.some((n) => n !== season))
    throw Error(
      "Mapa „" + folder.name + "” ne odgovara odabranoj sezoni " + season + ".",
    );
  const existing = new Set(
    rows.flatMap((r) =>
      r.videos.filter((v) => v.provider === "drive").map((v) => v.id),
    ),
  );
  const taken = new Set(
    row.videos
      .filter((v) => v.season === season && !v.download)
      .map((v) => v.number),
  );
  const parsed = folder.files.map((f) => ({
    ...f,
    ...labels(f.name.replace(/\.[a-z0-9]{2,5}$/i, "")),
  }));
  const mixed = parsed.some((f) => f.seasons.some((n) => n !== season));
  const items = parsed
    .map((f) => {
      const number = f.episodes[0] || 0;
      const reason = f.seasons.some((n) => n !== season)
        ? "Druga sezona"
        : !f.seasons.length && (!marks.length || mixed)
          ? "Sezona nije sigurna"
          : !number ||
              f.episodes.length !== 1 ||
              /\b(?:special|trailer|bonus|najava)\b/i.test(f.name) ||
              /\d\s*[-+]\s*(?:e|ep)?\d+\b/i.test(f.name)
            ? "Nejasan broj epizode"
            : existing.has(f.id)
              ? "Datoteka već postoji"
              : taken.has(number)
                ? "Broj je zauzet"
                : "";
      return {
        id: f.id,
        name: f.name,
        number,
        reason,
        ms: f.videoMediaMetadata?.durationMillis,
      };
    })
    .sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
  const counts = new Map<number, number>();
  for (const i of items)
    if (!i.reason) counts.set(i.number, (counts.get(i.number) || 0) + 1);
  for (const i of items)
    if (!i.reason && counts.get(i.number)! > 1)
      i.reason = "Ponovljen broj u mapi";
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify([
        row.key,
        row.title,
        row.language,
        season,
        id,
        folder.name,
        items.map((i) => [i.id, i.name]),
      ]),
    )
    .digest("hex");
  return { name: folder.name, items, fingerprint };
}
