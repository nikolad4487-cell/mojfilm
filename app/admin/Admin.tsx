"use client";
import Batch from "./Batch";
import Images from "./Images";
import Link from "next/link";
import { useState } from "react";

import type { Report } from "../../lib/wxr";
export default function Admin({
  local,
  configured,
}: {
  local: boolean;
  configured: boolean;
}) {
  const [token, login] = useState(""),
    [msg, say] = useState(""),
    [result, set] = useState<
      Partial<Report> & {
        published?: string[];
        matches?: number;
        images?: Record<string, string>;
      }
    >({}),
    [files, choose] = useState<File[]>([]),
    [busy, wait] = useState(false),
    [preview, ready] = useState(false);
  async function run(action: string, auth = token, body?: object) {
    wait(true);
    say("");
    try {
      const data = new FormData();
      files.forEach((f) => data.append("xml", f));
      const res = await fetch("/api/import/?action=" + action, {
        method: "POST",
        headers: { Authorization: "Bearer " + auth },
        body: body ? JSON.stringify(body) : data,
      });
      const json = await res.json();
      if (!res.ok) {
        say(json.error);
        return;
      }
      login(auth);
      say(json.message || "");
      if (action !== "publish") {
        set(json);
        ready(action === "preview");
      }
    } catch {
      say("Zahtjev nije uspio.");
    } finally {
      wait(false);
    }
  }
  return (
    <main className="admin">
      <Link href="/" className="logo">
        Moj<span>Film</span>
      </Link>
      <h2>Administracija</h2>
      {!token ? (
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
              if (!res.ok || !json.token)
                return say(json.error || "Prijava nije uspjela.");
              await run("list", json.token);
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
          <button onClick={() => location.reload()}>Odjava</button>
          <button onClick={() => run("list")}>Spremljene skice</button>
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
      <p role="status">{busy ? "Obrada je u tijeku…" : msg}</p>
      {!local && token && result.rows && !result.summary && (
        <Batch
          rows={result.rows}
          token={token}
          published={result.published || []}
        />
      )}
      {result.rows?.map((p) => (
        <details key={p.key}>
          <summary>
            {p.title} · {p.videos.length} izvora
          </summary>
          <p>
            {p.categories.join(" · ")} · {p.published}
          </p>
          <p>{p.description}</p>
          {!local && !result.summary && (
            <Images row={p} token={token} images={result.images || {}} />
          )}
          <p className="text-amber-400">{p.issues.join(" · ")}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              run("publish", token, {
                key: p.key,
                ids: fd.getAll("id").map(Number),
                rights: fd.has("rights"),
              });
            }}
          >
            {p.videos.map((v, i) => (
              <div key={i} className="border-t border-zinc-700 py-2">
                {v.download
                  ? "Preuzimanje"
                  : v.number
                    ? "S" + v.season + " E" + v.number + " " + v.name
                    : "Film"}{" "}
                · {v.provider} · {v.status}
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
                        <input type="checkbox" name="id" value={i} />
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
