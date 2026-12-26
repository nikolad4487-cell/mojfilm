import SeasonFolder from "./SeasonFolder";
import Duration from "./Duration";
import { useState } from "react";
import type { Row } from "../../lib/publish";
import { titleSlug } from "../../lib/slug.mjs";

export default function Manual({
  rows,
  reload,
  fixed,
}: {
  rows: Row[];
  fixed?: Row;
  reload: () => Promise<void>;
}) {
  const [key, select] = useState(fixed?.key ?? ""),
    [category, choose] = useState("crtici"),
    [episodic, setEpisodic] = useState(false),
    [single, toggle] = useState(fixed?.single ?? false),
    [draftOnly, setDraftOnly] = useState(false),
    [title, setTitle] = useState(""),
    [slug, setSlug] = useState(""),
    [season, setSeason] = useState(
      String(Math.max(1, ...(fixed?.videos.map((v) => v.season) ?? []))),
    ),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const row = rows.find((r) => r.key === key);
  const kind = row?.kind || category;
  const episodes =
    (kind !== "filmovi" ||
      episodic ||
      !!row?.videos.some((v) => !v.download && v.number > 0)) &&
    !(kind === "crtici" && single);
  const videos = row?.videos.filter((v) => !v.download) ?? [];
  const next =
    Math.max(
      0,
      ...videos.filter((v) => v.season === Number(season)).map((v) => v.number),
    ) + 1;
  return (
    <details className="my-5">
      <summary>
        {fixed
          ? "Dodaj epizodu ili novu sezonu"
          : "Dodaj crtić, seriju, film ili epizodu"}
      </summary>
      <fieldset disabled={busy} className="min-w-0">
        <form
          className="grid gap-3 mt-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const body = Object.fromEntries(new FormData(form));
            wait(true);
            say("");
            try {
              const response = await fetch("/api/import/?action=manual", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              });
              const data = await response.json();
              if (!response.ok) return say(data.error || "Provjeri unos.");
              form.reset();
              await reload();
              select(data.key);
              setEpisodic(!body.video && body.episodic === "on");
              toggle(!body.video && body.single === "on");
              setDraftOnly(false);
              setTitle("");
              setSlug("");
              say(
                !body.video
                  ? "Naslov je spremljen kao skica bez videa. Kasnije ga odaberi i dodaj Google Drive poveznicu."
                  : fixed
                    ? "Spremljeno u skice. Provjeri novu epizodu i označi je za objavu iznad."
                    : "Spremljeno u skice. Za objavu ispod otvori naslov i potvrdi sve epizode koje želiš prikazati, uključujući prethodne.",
              );
            } catch {
              say("Provjeri spremljene skice prije ponovnog pokušaja.");
            } finally {
              wait(false);
            }
          }}
        >
          {fixed ? (
            <input type="hidden" name="key" value={fixed.key} />
          ) : (
            <label>
              Naslov
              <select
                className="block w-full"
                name="key"
                value={key}
                onChange={(e) => {
                  const k = e.target.value;
                  select(k);
                  const selected = rows.find((r) => r.key === k);
                  setEpisodic(
                    selected?.kind === "filmovi" && selected.single === false,
                  );
                  toggle(rows.find((r) => r.key === k)?.single ?? false);
                  setDraftOnly(false);
                  setTitle("");
                  setSlug("");
                  say("");
                  setSeason(
                    String(
                      Math.max(
                        1,
                        ...(rows
                          .find((r) => r.key === k)
                          ?.videos.map((v) => v.season) ?? []),
                      ),
                    ),
                  );
                }}
              >
                <option value="">+ Novi naslov</option>
                {[...rows]
                  .sort((a, b) => a.title.localeCompare(b.title, "hr"))
                  .map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.title} · {r.language} · {r.translation} · {r.kind}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {!row && (
            <>
              <label>
                Vrsta
                <select
                  name="kind"
                  value={category}
                  onChange={(e) => {
                    choose(e.target.value);
                    setEpisodic(false);
                    toggle(false);
                  }}
                >
                  <option value="crtici">Crtić</option>
                  <option value="serije">Serija</option>
                  <option value="filmovi">Film</option>
                </select>
              </label>
              <input
                aria-label="Naziv naslova"
                placeholder="Naziv naslova"
                name="title"
                maxLength={160}
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setSlug(titleSlug(e.target.value));
                }}
              />
              <label>
                Završni dio poveznice
                <input
                  className="block w-full"
                  name="slug"
                  value={slug}
                  maxLength={300}
                  required
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  onChange={(e) => setSlug(e.target.value)}
                  spellCheck={false}
                  autoCapitalize="none"
                />
              </label>
              <textarea
                className="bg-zinc-900 p-3 rounded"
                name="description"
                placeholder="Opis naslova"
                maxLength={5000}
              />
              <div>
                <label>
                  Jezik
                  <select name="language">
                    <option value="hrvatski">Hrvatski</option>
                    <option value="engleski">Engleski</option>
                    <option value="japanski">Japanski</option>
                    <option value="njemacki">Njemački</option>
                    <option value="srpski">Srpski</option>
                    <option value="ostalo">Ostali jezici</option>
                  </select>
                </label>
                <label>
                  Prijevod
                  <select name="translation">
                    <option>Sinkronizirano</option>
                    <option>S prijevodom</option>
                    <option>Bez prijevoda</option>
                  </select>
                </label>
              </div>
            </>
          )}
          {kind === "filmovi" && !videos.length && (
            <label>
              <input
                type="checkbox"
                name="episodic"
                checked={episodic}
                onChange={(e) => setEpisodic(e.target.checked)}
              />{" "}
              Film u epizodama
            </label>
          )}
          {kind === "crtici" && !videos.length && (
            <label>
              <input
                type="checkbox"
                name="single"
                checked={single}
                onChange={(e) => toggle(e.target.checked)}
              />{" "}
              Samostalni crtić bez epizoda
            </label>
          )}
          {!row && (
            <label>
              <input
                type="checkbox"
                checked={draftOnly}
                onChange={(e) => setDraftOnly(e.target.checked)}
              />{" "}
              Spremi naslov bez videa (poveznicu ću dodati kasnije)
            </label>
          )}
          {videos.length > 0 && videos.some((v) => !v.number) ? (
            <p>Ovaj naslov već ima samostalni video.</p>
          ) : (
            <>
              {episodes && !draftOnly && (
                <>
                  <div>
                    <label>
                      Sezona
                      <input
                        name="season"
                        type="number"
                        min="1"
                        max="9999"
                        required
                        value={season}
                        onChange={(e) => setSeason(e.target.value)}
                      />
                    </label>
                    <label>
                      Epizoda
                      <input
                        key={key + ":" + season + ":" + next}
                        name="number"
                        type="number"
                        min="1"
                        max="9999"
                        required
                        defaultValue={next}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setSeason(
                          String(
                            Math.max(0, ...videos.map((v) => v.season)) + 1,
                          ),
                        )
                      }
                    >
                      Nova sezona
                    </button>
                  </div>
                  <p>Sezona se stvara spremanjem prve epizode.</p>
                  <input
                    name="name"
                    maxLength={160}
                    placeholder="Naziv epizode (neobavezno)"
                  />
                </>
              )}
              {!draftOnly && <Duration key={key + ":" + season + ":" + next} />}
              {!draftOnly && (
                <label>
                  Google disk
                  <textarea
                    className="block bg-zinc-900 w-full rounded p-3"
                    required={!!row}
                    name="video"
                    maxLength={4096}
                    placeholder="Zalijepi poveznicu za dijeljenje ili iframe kôd"
                  />
                  {!row && (
                    <span className="text-sm">
                      Može ostati prazno za skicu bez videa.
                    </span>
                  )}
                </label>
              )}
              <button className="primary" disabled={busy}>
                {busy ? "Spremam…" : "Spremi u skice"}
              </button>
            </>
          )}
          <p role="status">{message}</p>
        </form>
      </fieldset>
      {row &&
        episodes &&
        !videos.some((v) => !v.number) &&
        (kind === "crtici" || kind === "serije") &&
        /^[1-9]\d{0,3}$/.test(season) && (
          <SeasonFolder
            key={key + ":" + season}
            row={row}
            season={Number(season)}
            busy={busy}
            wait={wait}
            reload={reload}
          />
        )}
    </details>
  );
}
