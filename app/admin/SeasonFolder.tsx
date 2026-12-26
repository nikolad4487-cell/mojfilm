import { useState } from "react";
import type { Row } from "../../lib/publish";
import type { seasonPlan } from "../../lib/season-folder";
type Plan = ReturnType<typeof seasonPlan>;
export default function SeasonFolder({
  row,
  season,
  reload,
  busy,
  wait,
}: {
  row: Row;
  season: number;
  reload: () => Promise<void>;
  busy: boolean;
  wait: (v: boolean) => void;
}) {
  const [folder, setFolder] = useState(""),
    [plan, setPlan] = useState<Plan>(),
    [message, say] = useState(""),
    [excluded, exclude] = useState<string[]>([]);
  const selected =
    plan?.items.filter((i) => !i.reason && !excluded.includes(i.id)) ?? [];
  async function request(extra: object) {
    const response = await fetch("/api/import/?action=season-folder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: row.key, season, folder, ...extra }),
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Provjeri pristup mapi.");
    return data;
  }
  async function run(save: boolean) {
    if (busy) return;
    wait(true);
    say("");
    let saved = 0;
    try {
      if (!save) {
        setPlan(undefined);
        exclude([]);
        setPlan(await request({ preview: true }));
        return;
      }
      if (!plan || !selected.length) return;
      for (let i = 0; i < selected.length; i += 20) {
        say("Spremljeno " + saved + " od " + selected.length + "…");
        const result = await request({
          fingerprint: plan.fingerprint,
          ids: selected.slice(i, i + 20).map((f) => f.id),
        });
        saved += result.saved;
      }
      say(
        "U skice dodano " +
          saved +
          " epizoda. Provjeri reprodukciju i prava distribucije prije objave.",
      );
    } catch (e) {
      say(
        (e instanceof Error ? e.message : "Pokušaj ponovno.") +
          (save ? " Prije ponavljanja provjeri spremljene skice." : ""),
      );
    } finally {
      if (save) {
        setPlan(undefined);
        try {
          await reload();
        } catch {
          say("Osvježi popis i provjeri spremljene skice.");
        }
      }
      wait(false);
    }
  }
  return (
    <details className="my-4 rounded-lg border border-zinc-700 p-3">
      <summary>Uvezi epizode iz mape Google diska · {season}. sezona</summary>
      <div className="grid gap-3 mt-4 min-w-0">
        <strong>
          {row.title} · {row.language} · {season}. sezona
        </strong>
        <p>
          Za drugu sezonu promijeni broj iznad. Na Google disku kopiraj vezu
          mape jedne sezone. Podmape se ne otvaraju.
        </p>
        <p>
          Primjer naziva je S02E03.mp4. Za Epizoda 03.mp4 ili 03.mp4 mapa mora
          imati oznaku poput „Sezona 2”.
        </p>
        <label>
          Poveznica na mapu
          <input
            className="block w-full"
            type="url"
            disabled={busy}
            value={folder}
            placeholder="https://drive.google.com/drive/folders/…"
            onChange={(e) => {
              setFolder(e.target.value);
              setPlan(undefined);
              say("");
            }}
          />
        </label>
        <button
          className="secondary"
          disabled={busy || !folder.trim()}
          onClick={() => run(false)}
        >
          Pregledaj mapu
        </button>
        {plan && (
          <>
            <strong className="break-all">
              {plan.name} · Odabrano {selected.length} od {plan.items.length}
            </strong>
            {!plan.items.length && (
              <p>
                Nema vidljivih videa. Provjeri pristup Google računa i sadržaj
                mape.
              </p>
            )}
            <div className="max-h-80 overflow-auto">
              {plan.items.map((i) => (
                <label
                  key={i.id}
                  className="flex items-start gap-2 py-2 border-b border-zinc-800"
                >
                  <input
                    type="checkbox"
                    disabled={busy || !!i.reason}
                    checked={!i.reason && !excluded.includes(i.id)}
                    onChange={(e) =>
                      exclude(
                        e.target.checked
                          ? excluded.filter((x) => x !== i.id)
                          : [...excluded, i.id],
                      )
                    }
                  />
                  <span className="break-all">
                    {i.number ? i.number + ". " : ""}
                    {i.name}
                    {i.reason && (
                      <span className="block text-amber-300">
                        Preskočeno · {i.reason}
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>
            <p>
              Provjeri naslov, jezik i sezonu. Brojevi ostaju kao u datotekama.
              Postojeće epizode ostaju sačuvane.
            </p>
            <button
              className="primary"
              disabled={busy || !selected.length}
              onClick={() => run(true)}
            >
              Dodaj u skice · {season}. sezona ({selected.length})
            </button>
          </>
        )}
        <p role="status">{message || (busy ? "Obrada je u tijeku…" : "")}</p>
      </div>
    </details>
  );
}
