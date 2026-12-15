import { inspectDrive } from "./drive-review";
import type { Report } from "./wxr";
type Video = Report["rows"][number]["videos"][number];
export const manual = "Potrebna ručna provjera";
export async function inspect(v: Video): Promise<string> {
  const { GOOGLE_DRIVE_API_KEY: g, YOUTUBE_API_KEY: y } = process.env;
  if (v.download || !["drive", "youtube"].includes(v.provider)) return manual;
  if (v.provider === "drive") return (await inspectDrive(v.id, g)).status;
  if (!y) return manual;
  const u = new URL("https://www.googleapis.com/youtube/v3/videos");
  u.searchParams.set("key", y);
  u.searchParams.set("id", v.id);
  u.searchParams.set("part", "status,contentDetails");
  try {
    const res = await fetch(u, {
      redirect: "error",
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (!res.ok) return res.status === 404 ? manual : "Privremena greška";
    const body = await res.json();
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
  const deadline = Date.now() + 38000;
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (pending.length && Date.now() < deadline) {
        const v = pending.pop()!;
        results.set(v.url, await inspect(v));
      }
    }),
  );
  for (const v of videos) v.status = results.get(v.url) || manual;
  return report;
}
