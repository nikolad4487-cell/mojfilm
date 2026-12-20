import { useState } from "react";
import {
  maxDailyRequests,
  parseFlimko,
  type FlimkoSettings,
} from "../../lib/flimko";
export default function FlimkoAdmin({
  initial,
  configured,
  usage,
  localKey,
  onSave,
}: {
  initial: FlimkoSettings;
  configured: boolean;
  usage: number | null;
  localKey?: string;
  onSave: (value: FlimkoSettings) => void;
}) {
  const [config, set] = useState(initial),
    [busy, wait] = useState(false),
    [status, say] = useState("");
  return (
    <details className="my-5">
      <summary>Flimko – AI pomoćnik</summary>
      <p>
        {configured
          ? "Gemini API ključ je postavljen."
          : "Gemini API ključ nije postavljen. Lokalna pretraga kataloga i osnovna pomoć dostupne su bez njega."}
      </p>
      <form
        className="flimko-admin"
        onSubmit={async (e) => {
          e.preventDefault();
          const valid = parseFlimko(config);
          if (!valid) {
            say("Provjeri pozdrav, upute i dnevno ograničenje.");
            return;
          }
          wait(true);
          say("");
          try {
            const res = await fetch("/api/import/?action=flimko-settings", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(localKey ? { Authorization: "Bearer " + localKey } : {}),
              },
              body: JSON.stringify(valid),
            });
            const data = await res.json(),
              saved = parseFlimko(data.flimko);
            if (!res.ok || !saved) {
              say(data.error || "Spremanje nije uspjelo.");
              return;
            }
            set(saved);
            onSave(saved);
            say("Postavke Flimka su spremljene.");
          } catch {
            say("Spremanje nije potvrđeno. Pokušaj ponovno.");
          } finally {
            wait(false);
          }
        }}
      >
        <label className="flimko-check">
          <input
            type="checkbox"
            checked={config.enabled}
            disabled={busy}
            onChange={(e) => set((c) => ({ ...c, enabled: e.target.checked }))}
          />{" "}
          Prikaži Flimka posjetiteljima
        </label>
        <label className="flimko-check">
          <input
            type="checkbox"
            checked={config.gemini}
            disabled={busy}
            onChange={(e) => set((c) => ({ ...c, gemini: e.target.checked }))}
          />{" "}
          Omogući Gemini način rada
        </label>
        <label>
          Pozdravna poruka
          <textarea
            value={config.greeting}
            disabled={busy}
            required
            maxLength={400}
            rows={3}
            onChange={(e) => set((c) => ({ ...c, greeting: e.target.value }))}
          />
        </label>
        <label>
          Dodatne upute za Gemini
          <textarea
            value={config.instructions}
            disabled={busy}
            maxLength={1200}
            rows={4}
            placeholder="Npr. budi posebno prijateljski i odgovaraj sažeto. Ne upisuj tajne podatke."
            onChange={(e) =>
              set((c) => ({ ...c, instructions: e.target.value }))
            }
          />
        </label>
        <label>
          Dnevno ograničenje Gemini zahtjeva{" "}
          <input
            type="number"
            min={0}
            max={maxDailyRequests}
            step={1}
            required
            value={config.dailyLimit}
            disabled={busy}
            onChange={(e) =>
              set((c) => ({ ...c, dailyLimit: Number(e.target.value) }))
            }
          />
        </label>
        <small>
          Rezervirano danas (UTC): {usage === null ? "nije dostupno" : usage} od{" "}
          {config.dailyLimit}. Najviše 5 zahtjeva po minuti za cijelu stranicu.
          Ograničenje 0 isključuje AI pozive. Nakon potrošene kvote ostaje
          pretraživanje kataloga. Besplatna kvota ovisi o Google projektu; ne
          uključuj naplatu ako ne želiš troškove.
        </small>
        {!configured && (
          <small>
            Na Vercelu dodaj GEMINI_API_KEY u Production Environment Variables i
            ponovno objavi projekt. Ključ se ne upisuje u ovaj obrazac.
          </small>
        )}
        <button className="primary" type="submit" disabled={busy}>
          {busy ? "Spremam…" : "Spremi postavke Flimka"}
        </button>
        {status && <p role="status">{status}</p>}
      </form>
    </details>
  );
}
