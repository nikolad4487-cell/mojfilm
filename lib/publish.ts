import type { SeasonSettings } from "./catalog";
import type { Report } from "./wxr";
export type Row = Report["rows"][number] & {
  seasonSettings?: SeasonSettings;
  displayNumbers?: Record<string, number>;
  genre?: string;
  year?: string;
  age?: string;
  single?: boolean;
};
// Only for labels. Editing, images and player URLs retain their original keys.
export function episodeNumber(
  row: Row,
  video: Pick<Row["videos"][number], "season" | "number">,
) {
  return (
    row.displayNumbers?.[video.season + "-" + video.number] ?? video.number
  );
}
export function eligible(v: Row["videos"][number]) {
  return (
    !v.download &&
    ["Dostupan", "Potrebna ručna provjera", "Neprovjeren"].includes(v.status) &&
    ((v.provider === "drive" &&
      /^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/preview$/.test(v.url)) ||
      (v.provider === "youtube" &&
        /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$/.test(v.url)))
  );
}
export function batchProblem(row: Row) {
  const videos = row.videos.filter((v) => !v.download);
  if (
    !["filmovi", "serije", "crtici"].includes(row.kind) ||
    !/^\/[\w-]+\/[\w-]+\/[\w-]+\/$/.test(row.path)
  )
    return "Provjeri kategoriju i adresu.";
  if (!videos.length || !videos.every(eligible))
    return "Provjeri dostupnost i izvore pojedinačno.";
  if (videos.some((v) => !v.name && v.number > 0))
    return "Provjeri oznaku epizode.";
  if (
    new Set(videos.map((v) => v.url)).size !== videos.length ||
    new Set(videos.map((v) => v.season + "-" + v.number)).size !== videos.length
  )
    return "Ponovljen video ili broj epizode.";
  return "";
}
export function entry(row: Row, chosen: Row["videos"]) {
  return {
    title: row.title,
    path: row.path,
    kind: row.kind,
    language: row.language,
    translation: row.translation,
    ...(row.seasonSettings ? { seasonSettings: row.seasonSettings } : {}),
    genre: row.genre ?? "",
    year: row.year ?? row.title.match(/\b(19|20)\d\d\b/)?.[0] ?? "",
    age: row.age ?? "",
    poster: row.images.find((i) =>
      ["www.mojfilm.hr", "mojfilm.hr", "image.tmdb.org"].includes(
        URL.parse(i)?.hostname || "",
      ),
    ),
    description: row.description,
    episodes: [...chosen]
      .sort((a, b) => a.season - b.season || a.number - b.number)
      .map(({ season, number, name, url, description, duration }) => ({
        ...(description ? { description } : {}),
        ...(duration ? { duration } : {}),
        season,
        number,
        name,
        url,
      })),
  };
}
