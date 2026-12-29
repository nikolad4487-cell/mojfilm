import { languages, translations } from "../../lib/cartoon-options.mjs";
import Duration from "./Duration";
import { useState } from "react";
import { eligible, episodeNumber, type Row } from "../../lib/publish";
import Manual from "./Manual";
import { titleSlug } from "../../lib/slug.mjs";

export type Published = {
  version: string;
  reference?: string;
  urls: string[];
  year?: string;
  genre?: string;
  age?: string;
};
type Reload = () => Promise<void>;
export default function Editor({
  rows,
  live,
  reload,
}: {
  rows: Row[];
  live: Record<string, Published>;
  reload: Reload;
}) {
  const [key, select] = useState(""),
    [kind, filter] = useState(""),
    [dirty, mark] = useState(false),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [resetKey, resetFields] = useState(0);
  const published = rows
    .filter((r) => live[r.key] && (!kind || kind === r.kind))
    .sort((a, b) => a.title.localeCompare(b.title, "hr"));
  const row = published.find((r) => r.key === key);
  function choose(id: string) {
    if (busy || (dirty && !confirm("Odbaciti nespremljene izmjene?")))
      return false;
    mark(false);
    say("");
    select(id);
    return true;
  }
  return (
    <details className="my-5">
      <summary>Uredi objavljene naslove ({Object.keys(live).length})</summary>
      <div className="grid gap-3 mt-4 sm:grid-cols-[10rem_1fr]">
        <select
          aria-label="Vrsta objave"
          disabled={busy}
          value={kind}
          onChange={(e) => {
            if (choose("")) filter(e.target.value);
          }}
        >
          <option value="">Sve vrste</option>
          <option value="filmovi">Filmovi</option>
          <option value="serije">Serije</option>
          <option value="crtici">Crtići</option>
        </select>
        <select
          aria-label="Objavljeni naslov"
          className="w-full min-w-0"
          disabled={busy}
          value={row?.key ?? ""}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Odaberi objavljeni naslov</option>
          {published.map((r) => (
            <option key={r.key} value={r.key}>
              {r.title} · {r.language} · {r.translation}
            </option>
          ))}
        </select>
      </div>
      {row && (
        <div key={row.key}>
          <a
            className="inline-block my-3 underline"
            href={
              /^\/[\w-]+\/[\w-]+\/[\w-]+\/$/.test(row.path)
                ? row.path
                : undefined
            }
            target="_blank"
            rel="noreferrer"
          >
            Pogledaj objavu ↗
          </a>
          <form
            key={live[key].version}
            onChange={() => {
              mark(true);
              say("");
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const text = (k: string) => String(form.get(k) ?? "");
              const episodes = row.videos.flatMap((v, index) =>
                v.download || !v.number
                  ? []
                  : [
                      {
                        index,
                        name: text("name" + index),
                        description: text("desc" + index),
                        duration: text("minutes" + index),
                        publish: form.has("publish" + index),
                      },
                    ],
              );
              wait(true);
              say("");
              try {
                const res = await fetch("/api/import/?action=edit", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    key,
                    version: live[key].version,
                    title: text("editTitle"),
                    slug: text("slug"),
                    ...(row.kind === "crtici"
                      ? {
                          language: text("language"),
                          translation: text("translation"),
                        }
                      : {}),
                    description: text("editDescription"),
                    genre: text("genre"),
                    age: text("age"),
                    year: text("year"),
                    episodes,
                    seasonSettings: [
                      ...new Set(
                        row.videos
                          .filter((v) => !v.download && v.number > 0)
                          .map((v) => v.season),
                      ),
                    ].map((season) => ({
                      season,
                      language: text("seasonLanguage" + season),
                      translation: text("seasonTranslation" + season),
                    })),
                    rights: form.has("rightsEdit"),
                    duration: form.get("duration") ?? undefined,
                    convert: form.has("convert"),
                  }),
                });
                const data = await res.json();
                if (!res.ok)
                  return say(data.error || "Spremanje nije uspjelo.");
                mark(false);
                await reload();
                say(
                  "Izmjene su spremljene. Postojeće epizode ostale su objavljene.",
                );
              } catch {
                say("Provjeri objavu prije ponovnog spremanja.");
              } finally {
                wait(false);
              }
            }}
          >
            <fieldset disabled={busy} className="grid gap-3 min-w-0">
              <LinkFields
                key={resetKey}
                row={row}
                onUpdate={() => {
                  mark(true);
                  say("");
                }}
              />
              <label>
                Opis naslova
                <textarea
                  className="block w-full rounded bg-zinc-900 p-3"
                  rows={5}
                  name="editDescription"
                  maxLength={30000}
                  defaultValue={row.description}
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-3">
                <label>
                  Godina izlaska
                  <input
                    className="w-full block"
                    name="year"
                    type="number"
                    min={1000}
                    max={2999}
                    defaultValue={live[key].year}
                  />
                </label>
                <label>
                  Žanr
                  <input
                    className="w-full block"
                    name="genre"
                    maxLength={180}
                    defaultValue={live[key].genre}
                  />
                </label>
                <label>
                  Dobna oznaka
                  <input
                    className="w-full block"
                    name="age"
                    maxLength={20}
                    defaultValue={live[key].age}
                  />
                </label>
              </div>
              <Episodes row={row} live={live[key]} />
              <div className="flex flex-wrap gap-2">
                <button className="primary" disabled={!dirty}>
                  {busy ? "Spremam…" : "Spremi izmjene"}
                </button>
                <button
                  type="reset"
                  onClick={() => {
                    mark(false);
                    say("");
                    resetFields((n) => n + 1);
                  }}
                >
                  Odustani od izmjena
                </button>
              </div>
            </fieldset>
          </form>
          <p role="status">{message}</p>
          {message.includes("007_title_links") && (
            <a
              target="_blank"
              rel="noreferrer"
              className="underline"
              href="https://github.com/nikolad4487-cell/mojfilm/blob/main/supabase/migrations/007_title_links.sql"
            >
              Otvori SQL za promjenu poveznice ↗
            </a>
          )}
          {message.includes("006_edit") && (
            <a
              target="_blank"
              rel="noreferrer"
              className="underline"
              href="https://github.com/nikolad4487-cell/mojfilm/blob/main/supabase/migrations/006_edit_published.sql"
            >
              Otvori SQL za uređivanje ↗
            </a>
          )}
          {row.videos.some((v) => !v.download && v.number > 0) &&
            (dirty ? (
              <p>Prije dodavanja epizode spremi ili odbaci izmjene.</p>
            ) : (
              <Manual fixed={row} rows={[row]} reload={reload} />
            ))}
        </div>
      )}
    </details>
  );
}
function LinkFields({ row, onUpdate }: { row: Row; onUpdate: () => void }) {
  const parts = row.path.match(/^(\/[\w-]+\/[\w-]+\/)([\w-]+)\/$/);
  const oldSlug = parts?.[2] ?? row.slug;
  const [title, setTitle] = useState(row.title);
  const [slug, setSlug] = useState(oldSlug);
  const [language, setLanguage] = useState(row.language);
  return (
    <>
      <label>
        Naziv naslova
        <input
          className="block w-full"
          required
          name="editTitle"
          maxLength={300}
          value={title}
          onChange={(e) => {
            const value = e.target.value;
            setTitle(value);
            setSlug(value.trim() === row.title ? oldSlug : titleSlug(value));
          }}
        />
      </label>
      {row.kind === "crtici" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Jezik crtića
            <select
              className="block w-full"
              name="language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {!Object.hasOwn(languages, row.language) && (
                <option value={row.language}>
                  {row.language || "Nije navedeno"}
                </option>
              )}
              {Object.entries(languages).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Prijevod
            <select
              className="block w-full"
              name="translation"
              defaultValue={row.translation}
            >
              {!translations.includes(row.translation) && (
                <option value={row.translation}>
                  {row.translation || "Nije navedeno"}
                </option>
              )}
              {translations.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <p className="text-sm text-zinc-400 sm:col-span-2">
            Ove oznake vrijede za sezone bez vlastitih postavki. Promjena jezika
            mijenja i poveznicu. Stara adresa automatski preusmjerava na novu.
          </p>
        </div>
      )}
      <label>
        Završni dio poveznice
        <input
          className="block w-full"
          required
          name="slug"
          maxLength={300}
          value={slug}
          pattern={slug === oldSlug ? undefined : "[a-z0-9]+(?:-[a-z0-9]+)*"}
          onChange={(e) => setSlug(e.target.value)}
          spellCheck={false}
          autoCapitalize="none"
        />
      </label>
      <p className="break-all text-sm">
        Nova poveznica:{" "}
        {language === row.language ? parts?.[1] : "/crtici/" + language + "/"}
        {slug}/
      </p>
      <div>
        <button
          type="button"
          onClick={() => {
            setSlug(titleSlug(title));
            onUpdate();
          }}
        >
          Generiraj iz naslova
        </button>
        <p className="text-sm text-zinc-400 mt-1">
          Promjena naziva automatski predlaže novu poveznicu. Završni dio možeš
          ručno izmijeniti. Koristi mala slova, brojeve i crtice. Stara se
          poveznica preusmjerava na novu.
        </p>
      </div>
    </>
  );
}
function Episodes({ row, live }: { row: Row; live: Published }) {
  const videos = row.videos
    .map((v, index) => ({ ...v, index }))
    .filter((v) => !v.download)
    .sort((a, b) => a.season - b.season || a.number - b.number);
  if (videos.length === 1 && !videos[0].number)
    return (
      <>
        <Duration minutes={videos[0].duration} />
        <label>
          <input type="checkbox" name="convert" /> Pretvori samostalni video u
          prvu epizodu 1. sezone. Nakon spremanja možeš dodavati nastavke. Ovu
          promjenu nije moguće poništiti iz uređivača.
        </label>
      </>
    );
  const pending = videos.some(
    (v) => v.number && eligible(v) && !live.urls.includes(v.url),
  );
  return (
    <div>
      {Array.from(
        new Set(videos.filter((v) => v.number).map((v) => v.season)),
      ).map((s) => (
        <details key={s} className="border border-zinc-700">
          <summary>
            {s}. sezona · {videos.filter((v) => v.season === s).length} epizoda
          </summary>
          <div className="grid gap-3 sm:grid-cols-2 py-3">
            <label>
              Jezik sezone
              <select
                aria-label={`Jezik za ${s}. sezonu`}
                className="block w-full"
                name={"seasonLanguage" + s}
                defaultValue={row.seasonSettings?.[s]?.language ?? ""}
              >
                <option value="">Kao na naslovu</option>
                {Object.entries(languages).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Prijevod sezone
              <select
                aria-label={`Prijevod za ${s}. sezonu`}
                className="block w-full"
                name={"seasonTranslation" + s}
                defaultValue={row.seasonSettings?.[s]?.translation ?? ""}
              >
                <option value="">Kao na naslovu</option>
                {translations.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          {videos
            .filter((v) => v.season === s)
            .map((v) => {
              const i = v.index,
                published = live.urls.includes(v.url);
              return (
                <div
                  key={i}
                  className="grid gap-2 border-t border-zinc-700 py-3 mt-3"
                >
                  <strong>
                    {episodeNumber(row, v)}. epizoda ·{" "}
                    {published ? "Objavljeno" : "Skica"}
                  </strong>
                  <label>
                    Naziv epizode
                    <input
                      className="w-full block"
                      name={"name" + i}
                      maxLength={300}
                      defaultValue={v.name}
                    />
                  </label>
                  <label>
                    Opis epizode
                    <textarea
                      className="w-full block bg-zinc-900 p-3 rounded"
                      name={"desc" + i}
                      maxLength={5000}
                      defaultValue={v.description}
                    />
                  </label>
                  <Duration name={"minutes" + i} minutes={v.duration} />
                  {!published &&
                    (eligible(v) ? (
                      <>
                        <a
                          href={v.url}
                          className="underline"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Provjeri reprodukciju ↗
                        </a>
                        <label>
                          <input type="checkbox" name={"publish" + i} />{" "}
                          Reprodukcija potvrđena – objavi ovu epizodu
                        </label>
                      </>
                    ) : (
                      <span>{v.status}</span>
                    ))}
                </div>
              );
            })}
        </details>
      ))}
      {pending && (
        <label>
          <input type="checkbox" name="rightsEdit" /> Potvrđujem prava
          distribucije za nove epizode označene za objavu.
        </label>
      )}
    </div>
  );
}
