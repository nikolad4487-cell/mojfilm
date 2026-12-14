import type { Report } from "./wxr";
type Video = Report["rows"][number]["videos"][number];
export const manual = "Potrebna ručna provjera";
export async function inspect(v: Video): Promise<string> {
  const { GOOGLE_DRIVE_API_KEY: g, YOUTUBE_API_KEY: y } = process.env;
  if (v.download || !["drive", "youtube"].includes(v.provider)) return manual;
  const drive = v.provider === "drive";
  if ((drive && !g) || (!drive && !y)) return manual;
  const u = new URL(
    drive
      ? "https://www.googleapis.com/drive/v3/files/" + v.id
      : "https://www.googleapis.com/youtube/v3/videos",
  );
  u.searchParams.set("key", (drive ? g : y)!);
  if (drive)
    u.searchParams.set(
      "fields",
      "trashed,mimeType,videoMediaMetadata,capabilities(canDownload)",
    );
  else {
    u.searchParams.set("id", v.id);
    u.searchParams.set("part", "status,contentDetails");
  }
  try {
    const res = await fetch(u, {
      redirect: "error",
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (!res.ok) return res.status === 404 ? manual : "Privremena greška";
    const body = await res.json();
    if (drive)
      return body.trashed
        ? "Obrisani video"
        : body.mimeType && !body.mimeType.startsWith("video/")
          ? "Nedostupan"
          : manual;
    const item = body.items?.[0];
    if (!item) return manual;
    if (item.status.privacyStatus === "private") return "Privatan video";
    if (!item.status.embeddable || item.contentDetails?.regionRestriction)
      return "Ograničen pristup";
    return item.status.uploadStatus === "processed" &&
      item.status.privacyStatus === "public"
      ? "Dostupan"
      : manual;
  } catch {
    return "Privremena greška";
  }
}
export async function verify(report: Report) {
  const videos = report.rows.flatMap((r) => r.videos);
  const pending = [...new Map(videos.map((v) => [v.url, v])).values()];
  const results = new Map<string, string>();
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (pending.length) {
        const v = pending.pop()!;
        results.set(v.url, await inspect(v));
      }
    }),
  );
  for (const v of videos) v.status = results.get(v.url) || manual;
  return report;
}
