"use client";
import { useState } from "react";
import { batchProblem, type Row } from "../../lib/publish";
const kinds = [
  ["", "Sve kategorije"],
  ["serije", "Serije"],
  ["crtici", "Crtići"],
  ["filmovi", "Filmovi"],
];
export default function Batch({
  rows,
  token,
  published,
}: {
  rows: Row[];
  token: string;
  published: string[];
}) {
  const [kind, filter] = useState(""),
    [selected, select] = useState<string[]>([]),
    [checked, confirm] = useState(false),
    [busy, wait] = useState(false),
    [results, set] = useState<Record<string, string>>({}),
    [done, finish] = useState<string[]>([]);
  const visible = rows.filter((r) => !kind || r.kind === kind);
  const isLive = (r: Row) => published.includes(r.key) || done.includes(r.key);
  const allowed = visible.filter((r) => !isLive(r) && !batchProblem(r));
  const targets = allowed.filter((r) => selected.includes(r.key));
  function change(keys: string[]) {
    select(keys);
    confirm(false);
  }
  async function publish() {
    if (!checked || busy || !targets.length) return;
    wait(true);
    set({});
    try {
      for (let i = 0; i < targets.length; i += 10) {
        const keys = targets.slice(i, i + 10).map((r) => r.key);
        const res = await fetch("/api/import/?action=batch", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ keys, rights: true, verified: true }),
        });
        const json = await res.json();
        if (!res.ok) {
          set((old) => ({ ...old, error: json.error }));
          break;
        }
        set((old) => ({ ...old, ...json.results }));
        finish((old) => [
          ...old,
          ...keys.filter((k) => json.results[k] === "Objavljeno"),
        ]);
      }
    } catch {
      set((old) => ({
        ...old,
        error: "Prekid veze. Osvježi spremljene skice prije ponovnog pokušaja.",
      }));
    } finally {
      change([]);
      wait(false);
    }
  }
  return (
    <fieldset
      disabled={busy}
      className="my-6 rounded-xl border border-zinc-700 p-4"
    >
      <legend className="px-2 text-xl font-bold">Grupna objava</legend>
      <p>
        Odaberi naslove za objavu sa svim prikazanim epizodama. Za objavu samo
        nekih epizoda otvori pojedini naslov ispod popisa.
      </p>
      <select
        aria-label="Kategorija za objavu"
        value={kind}
        onChange={(e) => {
          filter(e.target.value);
          change([]);
        }}
      >
        {kinds.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <button onClick={() => change(allowed.map((r) => r.key))}>
        Odaberi sve dostupne ({allowed.length})
      </button>
      <button onClick={() => change([])}>Poništi odabir</button>
      <div className="my-3 max-h-80 overflow-y-auto">
        {visible.map((r) => {
          const reason = isLive(r) ? "Objavljeno" : batchProblem(r);
          return (
            <label
              key={r.key}
              className="flex items-center border-t border-zinc-800 py-2 gap-2"
            >
              <input
                type="checkbox"
                className="accent-red-500"
                disabled={!!reason}
                checked={selected.includes(r.key)}
                onChange={(e) =>
                  change(
                    e.target.checked
                      ? [...selected, r.key]
                      : selected.filter((k) => k !== r.key),
                  )
                }
              />
              <span>
                {r.title}
                <br />
                <small>
                  {r.videos.filter((v) => !v.download).length} videozapisa
                </small>
              </span>
              <span className="ml-auto text-sm">
                {results[r.key] || reason}
              </span>
            </label>
          );
        })}
      </div>
      <label>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => confirm(e.target.checked)}
        />
        Potvrđujem pravo distribucije i provjerenu reprodukciju svih odabranih
        videozapisa.
      </label>
      <button
        className="primary"
        disabled={!checked || !targets.length}
        onClick={publish}
      >
        {busy ? "Objavljujem…" : "Objavi odabrano (" + targets.length + ")"}
      </button>
      <p role="status">
        {results.error || ""}{" "}
        {done.length > 0 && "Objavljeno u ovoj sesiji: " + done.length}
      </p>
    </fieldset>
  );
}
