import { createHash } from "node:crypto";
import type { Film, Episode } from "./catalog";

export type Review = {
  id: string;
  key: string;
  title: string;
  season: number;
  numbers: number[];
  corrected: boolean;
};

// Only change viewer labels. Storage slots and moderation use the original numbers.
export function numbering(
  id: string,
  film: Pick<Film, "title" | "language" | "episodes">,
  choices: Map<string, boolean>,
) {
  const groups = new Map<number, Episode[]>();
  for (const e of film.episodes) {
    if (!groups.has(e.season)) groups.set(e.season, []);
    groups.get(e.season)!.push(e);
  }
  const review: Review[] = [];
  const replacements = new Map<Episode, Episode>();
  for (const [season, episodes] of groups) {
    const numbers = episodes.map((e) => e.number);
    if (numbers[0] <= 1 || numbers.some((n, i) => n !== numbers[0] + i))
      continue;
    // Invalidate a decision when the published selection changes.
    const key =
      "numbering:" +
      createHash("sha256")
        .update(
          JSON.stringify([id, season, episodes.map((e) => [e.number, e.url])]),
        )
        .digest("hex");
    const reported =
      season === 1 &&
      numbers.length === 2 &&
      numbers[0] === 2 &&
      /^sailor moon cosmos\s*[-–—]\s*movie(?:\s*\(|$)/i.test(
        film.title.trim(),
      ) &&
      /^(engleski|eng|en)$/i.test(film.language);
    const labelled =
      episodes.length > 1 &&
      episodes.every(
        (e, i) =>
          Number(
            e.name?.match(/^(?:epizoda|dio|part|episode)\s*(\d+)\b/i)?.[1],
          ) ===
          i + 1,
      );
    const corrected = choices.get(key) ?? (reported || labelled);
    review.push({
      id,
      key,
      title: [film.title, film.language].filter(Boolean).join(" · "),
      season,
      numbers,
      corrected,
    });
    if (corrected)
      episodes.forEach((e, i) => {
        const name = e.name?.replace(
          /^(epizoda|dio|part|episode)(\s*)(\d+)\b/i,
          (text, label, space, n) =>
            Number(n) === e.number ? label + space + (i + 1) : text,
        );
        replacements.set(e, { ...e, number: i + 1, name });
      });
  }
  return {
    review,
    episodes: film.episodes.map((e) => replacements.get(e) ?? e),
  };
}
