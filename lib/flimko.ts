import type { Film } from "./catalog";

export const flimkoKey = "flimko_settings";
export const maxDailyRequests = 100;
export const maxMinuteRequests = 5;
export const defaultModel = "gemini-3.1-flash-lite";
export type FlimkoSettings = {
  enabled: boolean;
  greeting: string;
  instructions: string;
  dailyLimit: number;
};
export const defaultFlimko: FlimkoSettings = {
  enabled: true,
  greeting:
    "Bok! Ja sam Filmko, tvoj filmski pomoćnik. Što ćemo danas gledati?",
  instructions: "",
  dailyLimit: 40,
};
export type PublicFlimko = {
  enabled: boolean;
  greeting: string;
  aiAvailable: boolean;
};
export function parseFlimko(value: unknown): FlimkoSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { enabled, greeting, instructions, dailyLimit } =
    value as Partial<FlimkoSettings>;
  if (
    typeof enabled !== "boolean" ||
    typeof greeting !== "string" ||
    !greeting.trim() ||
    greeting.length > 400 ||
    typeof instructions !== "string" ||
    instructions.length > 1200 ||
    typeof dailyLimit !== "number" ||
    !Number.isInteger(dailyLimit) ||
    dailyLimit < 0 ||
    dailyLimit > maxDailyRequests
  )
    return null;
  return {
    enabled,
    greeting: greeting.trim().replace(/\bflimk([oaue])\b/gi, "Filmk$1"),
    instructions: instructions.trim().replace(/\bflimk([oaue])\b/gi, "Filmk$1"),
    dailyLimit,
  };
}
export function normalized(s: string) {
  return s
    .toLocaleLowerCase("hr-HR")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
export const cleanMessage = (s: unknown) =>
  typeof s === "string" && s.trim() && s.length <= 600 ? s.trim() : null;
export type Suggestion = { title: string; path: string; detail: string };
export type Answer = {
  text: string;
  links: Suggestion[];
  mode: "catalog" | "gemini";
  notice?: string;
};
export type Candidate = {
  path: string;
  title: string;
  kind: string;
  genre: string;
  year: string;
  age: string;
  language: string;
  translation: string;
  description: string;
};
const trimField = (x: unknown, n = 160) =>
  typeof x === "string" ? x.slice(0, n) : "";
export function publicCandidates(films: readonly Partial<Film>[]): Candidate[] {
  return films.flatMap((f) => {
    if (
      typeof f.path !== "string" ||
      !/^\/(filmovi|serije|crtici)\/[\w-]+\/[\w-]+\/$/.test(f.path) ||
      !f.title ||
      typeof f.title !== "string"
    )
      return [];
    return [
      {
        path: f.path,
        title: trimField(f.title),
        kind: f.path.split("/")[1],
        genre: trimField(f.genre),
        year: trimField(f.year, 12),
        age: trimField(f.age, 15),
        language: trimField(f.language, 50),
        translation: trimField(f.translation, 80),
        description: trimField(f.description, 280),
      },
    ];
  });
}
const stop = new Set(
  "bok hej pozdrav da ne sto koji koja koje kakav kako gdje mogu mozes molim te mi me ja imam bih bi daj reci zelim volio gledati pogledati gledam nadi pronadi trazim trazi neki neka neko dobro dobar dobra dobri od za kao na u s sa iz o i ili je su li mojfilm filmko preporuci preporuke preporuku predlozi preporuciti film filma filmovi filmove filmovima seriju serija serije serijama crtic crtici crtica crtice crticima animirani animirane animirana danas veceras sada najnovije novi nove nova noviji novija stariji starije stari klasici jeziku hrvatski hrvatskom engleski engleskom sinkronizirano sinkronizirani sinkronizirane sinkroniziran srpski srpskom japanski japanskom njemacki njemackom svida volim naslovi naslova naslov naslovima najnoviji najnovija najnovije sto nesto vise jos pomozi pomocu pronaci pronalazenje pokazi pogledam".split(
    " ",
  ),
);
const kindPatterns = {
  crtici: /\b(crtic\w*|animira\w*|anime)\b/,
  serije: /\bserij\w*\b/,
  filmovi: /\bfilm(?!ko\b)\w*\b/,
};
const languagePatterns: [RegExp, RegExp][] = [
  [/\b(hrvatsk\w*|hr)\b/, /\b(hrvatsk\w*|hr)\b/],
  [/\b(englesk\w*|en|eng)\b/, /\b(englesk\w*|en|eng)\b/],
  [/\b(srpsk\w*|sr)\b/, /\b(srpsk\w*|sr)\b/],
  [/\b(japansk\w*|jp)\b/, /\b(japansk\w*|ja|jp)\b/],
  [/\b(njemack\w*|de)\b/, /\b(njemack\w*|de)\b/],
];
const genres: [RegExp, RegExp][] = [
  [/\b(akcij\w*|akcijsk\w*|action)\b/, /\b(akcij\w*|action)\b/],
  [/\b(komedij\w*|smijes\w*|zabavn\w*|comedy)\b/, /\b(komedij\w*|comedy)\b/],
  [/\b(horor\w*|strasn\w*|horror)\b/, /\b(horor\w*|horror)\b/],
  [/\b(avantur\w*|pustolov\w*)\b/, /\b(avantur\w*|pustolov\w*|adventure)\b/],
  [/\b(dram\w*)\b/, /\b(dram\w*)\b/],
  [/\b(krim\w*|detektiv\w*|crime)\b/, /\b(krim\w*|detektiv\w*|crime)\b/],
  [/\b(romant\w*|ljubavn\w*)\b/, /\b(romant\w*|ljubavn\w*|romance)\b/],
  [
    /\b(sci fi|sf|znanstven\w*|fantastik\w*)\b/,
    /\b(sci fi|sf|znanstven\w*|fantastik\w*)\b/,
  ],
];
const byGenreWords = new Set(
  "akcija akcijski akcijske action komedija komedije smijesni zabavni comedy horor horori strasni horror avantura avanture pustolovni drama drame krimi kriminalisticki crime romantika romanticni ljubavni znanstvena fantastika sf".split(
    " ",
  ),
);
// Hrvatski padeži i engleske ključne riječi iz naslova i opisa.
const concepts = new Map<string, string>();
for (const group of [
  "lion lions lav lava lavu lavom lavovi lavova lavovima",
  "witch witches vjestica vjestice vjestici vjesticu vjesticom vjesticama",
  "wardrobe closet ormar ormara ormaru ormarom",
  "narnia narnija narnije narniji narniju narnijom",
  "king kralj kralja kralju kraljem",
  "queen kraljica kraljice kraljicu kraljicom",
  "princess princeza princeze princezu princezom",
  "dragon dragons zmaj zmaja zmajem zmajevi zmajevima",
  "wizard carobnjak carobnjaka carobnjakom",
  "moon mjesec mjeseca mjesecu mjesecom",
  "cat cats macka macke macku mackom mackama",
  "dog dogs pas psa psom psi psima",
  "snow snijeg snijega snijegu snijegom",
  "ice led leda ledu ledom",
  "kingdom kraljevstvo kraljevstva kraljevstvu",
]) {
  const tokens = group.split(" ");
  for (const token of tokens) concepts.set(token, tokens[0]);
}
const concept = (word: string) => concepts.get(word) ?? word;
// Ispravak kategorije zadržava tragove, ali novo samostalno pitanje počinje novu pretragu.
export function catalogQuery(message: string, history: readonly string[]) {
  let query = "";
  for (const turn of [...history.slice(-2), message]) {
    const q = normalized(turn);
    const correction = q.match(
      /\b(?:(?:nije|ne) (?:crtic\w*|film\w*|serij\w*) (?:nego|vec)|ipak|mislio sam na|mislila sam na) (?:je )?(film\w*|crtic\w*|serij\w*)(.*)$/,
    );
    if (!correction) {
      query = turn;
      continue;
    }
    const clues = normalized(query)
      .split(" ")
      .filter(
        (word) =>
          !Object.values(kindPatterns).some((pattern) => pattern.test(word)),
      );
    query = [correction[1], ...clues, correction[2]].join(" ").trim();
  }
  return query;
}
function rankMatches(films: readonly Candidate[], message: string) {
  const q = normalized(message);
  const kinds = Object.entries(kindPatterns)
    .filter(([, p]) => p.test(q))
    .map(([k]) => k);
  // Ako je upisan naziv crtanog filma, animacija ima prednost nad općom riječi film.
  const allowedKinds =
    kinds.includes("crtici") &&
    kinds.includes("filmovi") &&
    !/\bi\s+(film\w*|crtic\w*)\b/.test(q)
      ? kinds.filter((k) => k !== "filmovi")
      : kinds;
  const langs = languagePatterns.filter(([p]) => p.test(q)).map(([, p]) => p);
  const wantedGenres = genres.filter(([p]) => p.test(q)).map(([, p]) => p);
  const words = q
    .split(" ")
    .filter(
      (w) =>
        w.length >= 2 &&
        !stop.has(w) &&
        !byGenreWords.has(w) &&
        !genres.some(([p]) => p.test(w)) &&
        !languagePatterns.some(([p]) => p.test(w)),
    );
  const year = q.match(/\b(19\d{2}|20\d{2})\b/)?.[0];
  const wantsDub = /\bsinkroniz\w*\b/.test(q);
  const recent = /\b(najnovij\w*|novij\w*|najnoviji)\b/.test(q);
  const search = [...new Set(words.filter((w) => w !== year).map(concept))];
  const strict = /\b(samo|iskljucivo|jedino)\b/.test(q);
  const ranked = films.flatMap((f, index) => {
    const title = normalized(f.title),
      meta = normalized(f.genre + " " + f.description),
      language = normalized(
        f.language + " " + f.translation + " " + f.path.split("/")[2],
      );
    const otherKind = allowedKinds.length > 0 && !allowedKinds.includes(f.kind);
    if (otherKind && strict) return [];
    if (langs.length && !langs.some((p) => p.test(language))) return [];
    if (wantsDub && !/sinkroniz|dubbing|dubbed/.test(language)) return [];
    if (
      wantedGenres.length &&
      !wantedGenres.some((p) => p.test(normalized(f.genre)))
    )
      return [];
    if (year && f.year !== year) return [];
    const titleWords = new Set(title.split(" ").map(concept));
    const details = new Set(meta.split(" ").map(concept));
    let hits = 0,
      clues = 0;
    for (const word of search) {
      const inTitle = titleWords.has(word);
      if (inTitle || details.has(word)) {
        hits += inTitle ? 8 : 3;
        if (word.length >= 3 && !["the", "and"].includes(word)) clues++;
      } else if (word.length >= 4 && !concepts.has(word)) {
        hits += title.includes(word) ? 4 : meta.includes(word) ? 1 : 0;
      }
    }
    const exact =
      title.length > 2 && (" " + q + " ").includes(" " + title + " ");
    const strong = exact || clues >= 2;
    if ((otherKind && !strong) || (search.length && !hits && !exact)) return [];
    const score =
      hits + (exact ? 50 : 0) + (strong ? 20 : 0) - (otherKind ? 3 : 0);
    return [{ f, index, score, strong, otherKind, year: Number(f.year) || 0 }];
  });
  return ranked.sort((a, b) =>
    recent
      ? b.year - a.year || b.score - a.score || a.index - b.index
      : b.score - a.score || a.index - b.index,
  );
}
export function shortlist(
  films: readonly Candidate[],
  message: string,
  limit = 8,
): Candidate[] {
  return rankMatches(films, message)
    .slice(0, limit)
    .map((r) => r.f);
}
export function suggestion(f: Candidate): Suggestion {
  return {
    title: f.title,
    path: f.path,
    detail: [f.year, f.genre, f.language, f.translation]
      .filter(Boolean)
      .join(" · "),
  };
}
const nav = (title: string, path: string, detail = ""): Suggestion => ({
  title,
  path,
  detail,
});
export function localAnswer(
  films: readonly Candidate[],
  message: string,
): Answer {
  const q = normalized(message);
  const answer = (text: string, links: Suggestion[] = []): Answer => ({
    text,
    links,
    mode: "catalog",
  });
  if (/^(bok|hej|pozdrav|zdravo)( filmko)?$/.test(q))
    return answer(
      "Bok! 🎬 Mogu ti pronaći crtiće, filmove i serije u MojFilmovu katalogu. Reci mi što želiš gledati.",
    );
  if (
    /\b(registr\w*|racun|prijav\w*|lozink\w*)\b/.test(q) &&
    !/\b(film\w*|serij\w*|crtic\w*)\b/.test(q)
  )
    return answer(
      "Klikni „Prijava” u gornjem izborniku pa „Stvori račun”. Upiši ime i prezime ili nadimak, e-poštu i lozinku. Ako je potrebna potvrda e-pošte, otvori poruku s poveznicom. Za teme i odgovore nije potrebno odobrenje administratora.",
      [nav("Forum", "/forum/")],
    );
  if (
    /\b(forum\w*|tema|temu|teme|odgovor\w*|upoznaj\w*|rasprav\w*)\b/.test(q) &&
    !/\b(preporuc\w*|pronad\w*)\b/.test(q)
  )
    return answer(
      "Otvori Forum, prijavi se ili izradi račun, odaberi kategoriju i klikni „Nova tema”. Teme i odgovori objavljuju se bez administratorskog odobrenja.",
      [nav("Forum", "/forum/"), nav("Upoznajmo se", "/forum/upoznavanje/")],
    );
  if (/\b(zahtjev\w*|nedostaj\w*|dodajte|zatrazi\w*|predloziti)\b/.test(q))
    return answer(
      "Ako neki naslov nedostaje, možeš ga predložiti u kategoriji Zahtjevi za sadržajem. To ne jamči da će naslov biti dodan.",
      [nav("Zahtjevi za sadržajem", "/forum/zahtjevi/")],
    );
  if (/\b(ne radi|problem\w*|gresk\w*|pomoc|zastoj)\b/.test(q))
    return answer(
      "Pokušaj osvježiti stranicu. Ako problem ostane, u forumu opiši naslov, epizodu i poteškoću bez slanja osobnih podataka.",
      [nav("Pomoć i prijedlozi", "/forum/pomoc/")],
    );
  if (
    /\b(lista|popis|favorit\w*|spremi\w*)\b/.test(q) &&
    /\b(moja|svoj\w*|dodaj\w*|spremi\w*|favorit\w*)\b/.test(q)
  )
    return answer(
      "Na stranici naslova klikni „Moja lista” ili znak +. Spremljene naslove pronaći ćeš pod Moja lista.",
      [nav("Moja lista", "/lista/")],
    );
  const matches = rankMatches(films, message).slice(0, 5);
  const best = matches[0];
  if (best?.strong && !best.otherKind && !matches[1]?.strong)
    return answer(`Po opisu bih rekao da tražiš „${best.f.title}”.`, [
      suggestion(best.f),
    ]);
  if (best?.otherKind) {
    const category = {
      filmovi: "Filmovima",
      crtici: "Crtićima",
      serije: "Serijama",
    }[best.f.kind];
    return answer(
      `Možda tražiš „${best.f.title}”? Na MojFilmu je među ${category}.`,
      [suggestion(best.f)],
    );
  }
  if (matches.length)
    return answer(
      "Evo naslova iz MojFilm kataloga koji odgovaraju tvojem upitu. Klikni naslov za detalje i dostupne epizode.",
      matches.filter((m) => !m.otherKind).map((m) => suggestion(m.f)),
    );
  return answer(
    "Nisam pronašao odgovarajući naslov u trenutačnom katalogu. Pokušaj s točnim nazivom ili drugim žanrom, ili predloži naslov na forumu.",
    [
      nav("Zahtjevi za sadržajem", "/forum/zahtjevi/"),
      nav("Crtići", "/crtici/"),
      nav("Filmovi", "/filmovi/"),
      nav("Serije", "/serije/"),
    ],
  );
}
// Gemini smije birati samo indekse iz unaprijed provjerenog kataloga.
export function parseGeminiAnswer(
  value: unknown,
  candidates: readonly Candidate[],
): Answer | null {
  if (!value || typeof value !== "object") return null;
  const { text, ids } = value as { text?: unknown; ids?: unknown };
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 1400 ||
    !Array.isArray(ids) ||
    ids.length > 5 ||
    ids.some((id) => !Number.isInteger(id) || id < 0 || id >= candidates.length)
  )
    return null;
  // Tekst se ispisuje običnim tekstom; ne renderiramo HTML, Markdown ili URL-ove kao linkove.
  return {
    text: text.trim(),
    links: [...new Set(ids as number[])].map((id) =>
      suggestion(candidates[id]),
    ),
    mode: "gemini",
  };
}

// Ako model previdi jak pogodak, prikaži provjerenu poveznicu iz kataloga.
export function preferCatalogMatch(
  generated: Answer,
  local: Answer,
  candidates: readonly Candidate[],
  message: string,
) {
  if (generated.links.length || !local.links.length) return generated;
  const best = rankMatches(candidates, message)[0];
  return best?.strong && best.f.path === local.links[0].path
    ? local
    : generated;
}
