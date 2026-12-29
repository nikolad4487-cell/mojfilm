"use client";
import Rights from "./Rights";
import Banners from "./Banners";
import SocialProfiles from "./SocialProfiles";
import FlimkoAdmin from "./FlimkoSettings";
import type { FlimkoSettings } from "../../lib/flimko";
import type { SocialLinks } from "../../lib/social-links";
import type { Schedule } from "../../lib/holidays";
import DriveMinutes from "./DriveMinutes";
import Editor, { type Published } from "./Editor";
import Automatic from "./Automatic";
import Photos from "./Photos";
import type { Review } from "../../lib/numbering";
import Manual from "./Manual";
import { Delete, Cleanup } from "./Delete";
import { eligible, episodeNumber, type Row } from "../../lib/publish";
import DriveReview from "./DriveReview";
import Batch from "./Batch";
import Images from "./Images";
import Link from "next/link";
import { useState, useEffect, useMemo } from "react";

import type { Report } from "../../lib/wxr";
export default function Admin({
  local,
  configured,
}: {
  local: boolean;
  configured: boolean;
}) {
  const [signedIn, login] = useState(false),
    [restoring, restore] = useState(!local && configured),
    [localKey, remember] = useState(""),
    [msg, say] = useState(""),
    [result, set] = useState<
      Partial<Report> & {
        banners?: Schedule | null;
        social?: SocialLinks | null;
        flimko?: FlimkoSettings | null;
        flimkoConfigured?: boolean;
        flimkoUsage?: number | null;
        review?: Review[];
        actor?: string;
        offline?: string[];
        automatic?: boolean | null;
        editing?: Record<string, Published>;
        published?: string[];
        matches?: number;
        images?: Record<string, string>;
      }
    >({}),
    [files, choose] = useState<File[]>([]),
    [busy, wait] = useState(false),
    [preview, ready] = useState(false);
  const [confirmed, mark] = useState<Set<string>>(new Set());
  // Prazne skice ostaju dostupne za dodavanje novog izvora.
  const displayRows = useMemo(() => {
    const labels = new Map<string, Record<string, number>>();
    for (const review of result.review ?? []) {
      if (!review.corrected) continue;
      const numbers = labels.get(review.id) ?? {};
      review.numbers.forEach((n, i) => {
        numbers[review.season + "-" + n] = i + 1;
      });
      labels.set(review.id, numbers);
    }
    return result.rows?.map((row) => ({
      ...row,
      displayNumbers: labels.get(row.key),
    }));
  }, [result.rows, result.review]);
  const stored = !local && signedIn && displayRows && !result.summary;
  const inactive = new Set(
    stored
      ? displayRows?.filter(
          (row) =>
            !row.videos.some(
              (v) =>
                !v.download &&
                !["Obrisani video", "Nedostupan", "Istekla poveznica"].includes(
                  v.status,
                ),
            ),
        )
      : [],
  );
  const activeRows = displayRows?.filter((row) => !inactive.has(row));
  function bulk(rows: Row[]) {
    const ids = rows.flatMap((row) => {
      const valid = row.videos.filter(eligible);
      return row.videos.flatMap((v, i) =>
        eligible(v) &&
        !valid.some(
          (other) =>
            other !== v &&
            (other.url === v.url ||
              (other.season === v.season && other.number === v.number)),
        )
          ? [row.key + ":" + i]
          : [],
      );
    });
    if (!ids.length) return null;
    const all = ids.every((id) => confirmed.has(id));
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          mark((old) => {
            const next = new Set(old);
            for (const id of ids) {
              if (all) next.delete(id);
              else next.add(id);
            }
            return next;
          })
        }
      >
        {all ? "Poništi sve potvrde" : "Potvrdi sve reprodukcije"} ({ids.length}
        )
      </button>
    );
  }
  useEffect(() => {
    if (local || !configured) return;
    const controller = new AbortController();
    async function resume() {
      try {
        const res = await fetch("/api/import/?action=list", {
          method: "POST",
          signal: controller.signal,
        });
        if (res.ok) {
          set(await res.json());
          login(true);
        } else if (res.status !== 401) say((await res.json()).error);
      } catch {
        if (!controller.signal.aborted)
          say("Provjera prijave nije uspjela. Osvježi stranicu.");
      } finally {
        if (!controller.signal.aborted) restore(false);
      }
    }
    resume();
    return () => controller.abort();
  }, [local, configured]);
  async function logout() {
    wait(true);
    try {
      const res = await fetch("/api/import/?action=logout", { method: "POST" });
      if (!res.ok) throw Error();
      location.replace("/admin/");
    } catch {
      say("Odjava nije uspjela. Pokušaj ponovno.");
      wait(false);
    }
  }
  async function run(action: string, auth = localKey, body?: object) {
    wait(true);
    say("");
    try {
      const data = new FormData();
      files.forEach((f) => data.append("xml", f));
      const res = await fetch("/api/import/?action=" + action, {
        method: "POST",
        headers: local ? { Authorization: "Bearer " + auth } : undefined,
        body: body ? JSON.stringify(body) : data,
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          login(false);
          mark(new Set());
          set({});
        }
        say(json.error);
        return;
      }
      if (local) remember(auth);
      login(true);
      say(json.message || "");
      if (action === "numbering") {
        set((old) => ({ ...old, review: json.review }));
      } else if (action === "downloads") {
        set((old) => ({
          ...old,
          offline: json.offline,
          automatic: json.automatic,
        }));
      } else if (action !== "publish") {
        mark(new Set());
        set(json);
        ready(action === "preview");
      }
    } catch {
      say("Zahtjev nije uspio.");
    } finally {
      wait(false);
    }
  }
  function manage(operation: "all" | "existing" | "stop" | "enable" | "clear") {
    const question = {
      all: "Potvrđuješ li prava na preuzimanje svih podržanih postojećih i budućih Drive videa? Ovo ponovno uključuje i ručno isključene videe.",
      existing:
        "Potvrđuješ li prava na preuzimanje svih podržanih postojećih Drive videa, uključujući ručno isključene? Postavka za buduće ostaje ista.",
      enable: "Potvrđuješ li prava na preuzimanje svih budućih Drive videa?",
      stop: "Isključiti automatsko odobravanje za buduće videe? Postojeće dozvole ostaju.",
      clear:
        "Ukinuti sve Drive dozvole za preuzimanje, uključujući pojedinačna odobrenja, i isključiti automatiku?",
    };
    if (confirm(question[operation]))
      run("downloads", localKey, { operation, confirmed: true });
  }
  return (
    <main className="admin">
      <Link href="/" className="logo">
        Moj<span>Film</span>
      </Link>
      <h2>Administracija</h2>
      {restoring ? (
        <p>Provjeravam prijavu…</p>
      ) : !signedIn ? (
        <form
          method="post"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              password = String(fd.get("password"));
            if (local) return run("list", password);
            if (!configured) return;
            wait(true);
            try {
              const res = await fetch("/api/import/?action=login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  email: String(fd.get("email")).trim(),
                  password,
                }),
              });
              const json = await res.json();
              if (!res.ok || !json.ok)
                return say(json.error || "Prijava nije uspjela.");
              await run("list");
            } catch {
              say("Veza sa servisom za prijavu nije uspjela.");
            } finally {
              wait(false);
            }
          }}
        >
          {!local && (
            <input
              autoComplete="username"
              name="email"
              placeholder="E-pošta"
              type="email"
              required
            />
          )}
          <input
            name="password"
            autoComplete="current-password"
            placeholder={!local ? "Lozinka" : "Lokalni pristupni ključ"}
            type="password"
            required
          />
          <button disabled={busy || !configured}>Prijava</button>
          {!configured && (
            <p role="alert">
              Supabase nije povezan. U postavkama Vercela za Production
              provjerite SUPABASE_URL i SUPABASE_SERVICE_ROLE_KEY pa ponovno
              pokrenite deployment.
            </p>
          )}
        </form>
      ) : (
        <>
          <button disabled={busy} onClick={logout}>
            Odjava
          </button>
          <button onClick={() => run("list")}>Spremljene skice</button>
          {displayRows &&
            !result.summary &&
            (result.social ? (
              <SocialProfiles
                initial={result.social}
                localKey={local ? localKey : undefined}
                onSave={(social) => set((old) => ({ ...old, social }))}
              />
            ) : (
              <p>Ne mogu učitati postavke društvenih mreža.</p>
            ))}
          {displayRows &&
            !result.summary &&
            (result.flimko ? (
              <FlimkoAdmin
                initial={result.flimko}
                configured={!!result.flimkoConfigured}
                usage={result.flimkoUsage ?? null}
                localKey={local ? localKey : undefined}
                onSave={(flimko) => set((old) => ({ ...old, flimko }))}
              />
            ) : (
              <p>Ne mogu učitati postavke Filmka.</p>
            ))}
          {stored &&
            (result.banners ? (
              <Banners
                initial={result.banners}
                onSave={(banners) => set((old) => ({ ...old, banners }))}
              />
            ) : (
              <p>Ne mogu učitati postavke blagdanskih bannera.</p>
            ))}
          {stored && displayRows && result.editing && (
            <>
              <Rights
                rows={displayRows}
                live={result.editing}
                reload={() => run("list")}
              />
              <Editor
                rows={displayRows}
                live={result.editing}
                reload={() => run("list")}
              />
            </>
          )}
          {stored && !!result.review?.length && (
            <details className="my-5">
              <summary>
                Provjera brojeva epizoda ({result.review.length})
              </summary>
              <p>
                Ove objavljene sezone počinju nakon broja 1. Ako prva epizoda
                zaista nedostaje, zadrži izvorne brojeve. Odluka vrijedi za
                trenutačni popis videa.
              </p>
              {result.review.map((item) => (
                <div key={item.key} className="my-4">
                  <strong>
                    {item.title} · {item.season}. sezona
                  </strong>
                  <p>
                    Izvorno {item.numbers.join(", ")} · Na stranici{" "}
                    {item.corrected
                      ? item.numbers.map((_, i) => i + 1).join(", ")
                      : item.numbers.join(", ")}
                  </p>
                  <button
                    disabled={busy}
                    type="button"
                    onClick={() =>
                      run("numbering", localKey, {
                        key: item.key,
                        corrected: !item.corrected,
                      })
                    }
                  >
                    {item.corrected ? "Vrati izvorne brojeve" : "Prikaži od 1"}
                  </button>
                </div>
              ))}
            </details>
          )}
          {stored && activeRows && (
            <DriveMinutes rows={activeRows} reload={() => run("list")} />
          )}
          {stored && activeRows && (
            <Automatic
              rows={activeRows}
              published={result.published || []}
              reload={() => run("list")}
            />
          )}
          {!local && displayRows && !result.summary && (
            <Manual rows={displayRows} reload={() => run("list")} />
          )}
          {stored && (
            <details className="my-4">
              <summary>Preuzimanja s Google diska</summary>
              {result.automatic == null ? (
                <p>Za grupne postavke pokreni 005_offline.sql u Supabaseu.</p>
              ) : (
                <>
                  <p>
                    Automatski za nove videe ·{" "}
                    {result.automatic ? "Uključeno" : "Isključeno"}
                  </p>
                  <p>
                    Vrijedi i za skice nakon objave. Preskače ograničene,
                    nedostupne i obrisane izvore. Googleove dozvole se ne
                    mijenjaju.
                  </p>
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => manage("all")}
                  >
                    Dopusti za sve postojeće i buduće videe
                  </button>
                  <button disabled={busy} onClick={() => manage("existing")}>
                    Dopusti za postojeće videe
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => manage(result.automatic ? "stop" : "enable")}
                  >
                    {result.automatic
                      ? "Isključi za buduće videe"
                      : "Uključi za buduće videe"}
                  </button>
                  <button
                    disabled={busy}
                    className="text-red-400"
                    onClick={() => manage("clear")}
                  >
                    Ukini sva preuzimanja
                  </button>
                </>
              )}
              <p role="status">{busy ? "Obrada je u tijeku…" : msg}</p>
            </details>
          )}
          <h2>WordPress migracija</h2>
          <p>
            Odaberite WXR datoteke do ukupno 4 MB. Probni uvoz ne mijenja bazu.
            Postojeće skice ostaju sačuvane.
          </p>
          <input
            type="file"
            accept=".xml"
            multiple
            onChange={(e) => {
              choose(Array.from(e.target.files || []));
              ready(false);
            }}
            disabled={busy}
          />
          <button
            disabled={!files.length || busy}
            onClick={() => run("preview")}
          >
            Probni uvoz
          </button>
          <button
            className="primary"
            disabled={!preview || busy}
            onClick={() => run("save")}
          >
            Provjeri i spremi skice
          </button>
          {result.summary && (
            <>
              <h2>Izvještaj</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {Object.entries({
                  ...result.summary,
                  postojećih: result.matches,
                }).map(([k, v]) => (
                  <div key={k} className="rounded bg-zinc-900 p-3">
                    {k} <b>{v}</b>
                  </div>
                ))}
              </div>
              {result.warnings?.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </>
          )}
        </>
      )}
      {!local && signedIn && displayRows && !result.summary && (
        <DriveReview
          rows={displayRows}
          block={(id, status, key) => {
            set((prev) => ({
              ...prev,
              rows: prev.rows?.map((row) =>
                key && row.key !== key
                  ? row
                  : {
                      ...row,
                      videos: row.videos.map((v) =>
                        v.provider === "drive" && v.id === id
                          ? { ...v, status }
                          : v,
                      ),
                    },
              ),
            }));
          }}
        />
      )}
      {!local && signedIn && displayRows && !result.summary && (
        <Cleanup rows={displayRows} />
      )}
      <p role="status">{busy ? "Obrada je u tijeku…" : msg}</p>
      {inactive.size > 0 && (
        <details>
          <summary>Skice bez aktivnog izvora ({inactive.size})</summary>
          {Array.from(inactive, (row) => (
            <div key={row.key}>
              {row.title} · {row.language} <Delete row={row} />
              {!row.videos.length && (
                <>
                  <p>Skica bez videa – nije objavljena.</p>
                  <p>{row.description}</p>
                  <Images row={row} images={result.images || {}} />
                  <Manual fixed={row} rows={[row]} reload={() => run("list")} />
                </>
              )}
              {row.videos.map((video, i) => (
                <div key={i}>
                  {video.name} · {video.status}{" "}
                  <Delete row={row} video={video} />
                </div>
              ))}
            </div>
          ))}
        </details>
      )}
      {stored && activeRows && activeRows.length > 0 && (
        <>
          <Photos
            actor={result.actor!}
            key={result.actor + JSON.stringify(result.review)}
            rows={activeRows}
            reviews={result.review ?? []}
            images={result.images ?? {}}
            saved={(path, url) =>
              set((old) => ({ ...old, images: { ...old.images, [path]: url } }))
            }
          />
          <Batch rows={activeRows} published={result.published || []} />
          <div className="my-4">
            <h2>Potvrde za sve naslove</h2>
            <p>
              Označi samo reprodukcije koje si provjerio. Odabir vrijedi za
              cijeli popis ispod, preskače ponovljene i nedostupne izvore i ne
              objavljuje naslove.
            </p>
            {bulk(activeRows)}
          </div>
        </>
      )}
      {activeRows?.map((p) => (
        <details key={p.key}>
          <summary>
            {p.title} · {p.videos.length} izvora
          </summary>
          <p>
            {p.categories.join(" · ")} · {p.published}
          </p>
          <p>{p.description}</p>
          {!local && !result.summary && <Delete row={p} />}
          {!local && !result.summary && (
            <Images row={p} images={result.images || {}} />
          )}
          <p className="text-amber-400">{p.issues.join(" · ")}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              run("publish", localKey, {
                key: p.key,
                ids: fd.getAll("id").map(Number),
                rights: fd.has("rights"),
              });
            }}
          >
            {!local && !result.summary && bulk([p])}
            {p.videos.map((v, i) => (
              <div key={i} className="border-t border-zinc-700 py-2">
                {v.download
                  ? "Preuzimanje"
                  : v.number
                    ? "S" + v.season + " E" + episodeNumber(p, v) + " " + v.name
                    : "Film"}{" "}
                · {v.provider} · {v.status}
                {!local && !result.summary && <Delete row={p} video={v} />}
                {!local &&
                  !result.summary &&
                  v.provider === "drive" &&
                  !v.download && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const id = p.key + ":" + v.url;
                        const approved = !result.offline?.includes(id);
                        if (
                          approved &&
                          !confirm(
                            "Potvrđuješ li prava za preuzimanje ovog videa na uređaj gledatelja?",
                          )
                        )
                          return;
                        wait(true);
                        try {
                          const res = await fetch(
                            "/api/import/?action=offline",
                            {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                key: p.key,
                                url: v.url,
                                approved,
                              }),
                            },
                          );
                          if (!res.ok) throw Error((await res.json()).error);
                          set((old) => ({
                            ...old,
                            offline: approved
                              ? [...(old.offline || []), id]
                              : old.offline?.filter((x) => x !== id),
                          }));
                        } catch (e) {
                          alert((e as Error).message);
                        } finally {
                          wait(false);
                        }
                      }}
                    >
                      {result.offline?.includes(p.key + ":" + v.url)
                        ? "Ukini preuzimanje"
                        : "Dopusti preuzimanje"}
                    </button>
                  )}
                {["drive", "youtube"].includes(v.provider) && !v.download && (
                  <>
                    {" "}
                    <a
                      className="underline"
                      href={v.url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Provjeri player
                    </a>
                    {!local && !result.summary && (
                      <label>
                        <input
                          type="checkbox"
                          name="id"
                          value={i}
                          disabled={!eligible(v)}
                          checked={confirmed.has(p.key + ":" + i)}
                          onChange={(e) => {
                            const id = p.key + ":" + i;
                            const checked = e.target.checked;
                            mark((old) => {
                              const next = new Set(old);
                              if (checked) next.add(id);
                              else next.delete(id);
                              return next;
                            });
                          }}
                        />
                        Reprodukcija potvrđena
                      </label>
                    )}
                  </>
                )}
              </div>
            ))}
            {!local && !result.summary && (
              <>
                <label>
                  <input name="rights" required type="checkbox" />
                  Potvrđujem prava distribucije i točnost odabira.
                </label>
                <button disabled={busy}>Objavi samo odabrane izvore</button>
              </>
            )}
          </form>
        </details>
      ))}
    </main>
  );
}
