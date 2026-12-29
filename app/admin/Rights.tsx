import { useState } from "react";
import type { Row } from "../../lib/publish";
import type { Published } from "./Editor";

export default function Rights({
  rows,
  live,
  reload,
}: {
  rows: Row[];
  live: Record<string, Published>;
  reload: () => Promise<void>;
}) {
  const [key, select] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const published = rows
    .filter((r) => live[r.key])
    .sort((a, b) => a.title.localeCompare(b.title, "hr"));
  const row = published.find((r) => r.key === key);
  const missing = published.filter((r) => !live[r.key].reference);
  async function save(withdraw: boolean, reference = "") {
    if (!row || busy) return;
    if (
      withdraw &&
      !confirm(
        "Povući naslov „" +
          row.title +
          "” i sve njegove epizode iz javnog prikaza? Podaci ostaju u skicama.",
      )
    )
      return;
    wait(true);
    say("");
    try {
      const response = await fetch("/api/import/?action=rights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key,
          version: live[key].version,
          withdraw,
          reference,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Spremanje nije uspjelo.");
      if (withdraw) select("");
      await reload();
      say(result.message);
    } catch (e) {
      say(e instanceof Error ? e.message : "Provjeri vezu.");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="my-5">
      <summary>
        Prava distribucije · bez oznake dokumenta {missing.length} od{" "}
        {published.length}
      </summary>
      <p>
        Provjeri pokriva li dopuštenje sve navedene epizode, jezike, područje,
        razdoblje, oglase i preuzimanje. Dostupnost videa i oznaka dokumenta
        same po sebi ne dokazuju prava.
      </p>
      <label>
        Naslov za provjeru prava
        <select
          value={key}
          disabled={busy}
          onChange={(e) => {
            select(e.target.value);
            say("");
          }}
        >
          <option value="">Odaberi naslov</option>
          {[...missing, ...published.filter((r) => live[r.key].reference)].map(
            (r) => (
              <option key={r.key} value={r.key}>
                {live[r.key].reference ? "Evidentirano" : "Za provjeru"} ·{" "}
                {r.title} · {r.language} · {r.translation}
              </option>
            ),
          )}
        </select>
      </label>
      {row && (
        <form
          key={key}
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save(
              false,
              String(new FormData(e.currentTarget).get("reference") || ""),
            );
          }}
        >
          <p>Broj objavljenih videa · {live[key].urls.length}</p>
          <label>
            Interna oznaka ugovora ili dopuštenja
            <input
              name="reference"
              defaultValue={live[key].reference}
              required
              minLength={3}
              maxLength={120}
            />
          </label>
          <small>
            Upiši samo oznaku dokumenta bez osobnih podataka i poveznica. Nakon
            izmjene naslova ponovno provjeri opseg prava.
          </small>
          <button disabled={busy}>Spremi oznaku dokumenta</button>
          <button type="button" disabled={busy} onClick={() => save(true)}>
            Povuci naslov u skice
          </button>
          <small>
            Povučeni naslov možeš ponovno objaviti pojedinačno nakon potvrde
            prava.
          </small>
        </form>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
