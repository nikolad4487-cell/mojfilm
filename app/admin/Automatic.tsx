import { useRef, useState } from "react";
import { batchProblem, eligible, type Row } from "../../lib/publish";

export default function Automatic({
  rows,
  published,
  reload,
}: {
  rows: Row[];
  published: string[];
  reload: () => Promise<void>;
}) {
  const [busy, wait] = useState(false),
    [message, say] = useState(""),
    [report, set] = useState<string[]>([]);
  const stop = useRef(false);
  const targets = rows.filter((r) =>
    published.includes(r.key) ? r.videos.some(eligible) : !batchProblem(r),
  );
  async function start() {
    if (
      !confirm(
        "Potvrđuješ li provjerenu reprodukciju i prava objave i preuzimanja za sve navedene naslove? Ponovno će se omogućiti i pojedinačno isključena preuzimanja.",
      )
    )
      return;
    stop.current = false;
    wait(true);
    set([]);
    let total = 0,
      images = 0,
      downloads = 0,
      posts = 0;
    const summary = () =>
      "Obrađeno " +
      total +
      " / " +
      targets.length +
      " · Nove slike " +
      images +
      " · Objavljeno " +
      posts +
      " · Drive videa s preuzimanjem " +
      downloads;
    try {
      for (const row of targets) {
        if (stop.current) break;
        const expected = row.videos.filter(eligible).map((v) => v.url);
        let offset = 0,
          missing = 0;
        while (!stop.current) {
          say(summary() + " · " + row.title + " · Od videa " + (offset + 1));
          const response = await fetch("/api/import/?action=automate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              key: row.key,
              expected,
              offset,
              confirmed: true,
            }),
          });
          if (response.status === 429) {
            say(summary() + " · Čekam ograničenje zahtjeva…");
            await new Promise((r) => setTimeout(r, 5000));
            continue;
          }
          if (response.status === 401 || response.status === 403) throw Error();
          const data = await response.json();
          images += data.images || 0;
          missing += data.missing || 0;
          if (data.next) {
            offset = data.next;
            continue;
          }
          if (data.published) posts++;
          downloads += data.downloads || 0;
          total++;
          if (missing || data.message || data.error)
            set((old) => [
              ...old,
              row.title +
                " · " +
                (data.message || data.error || "") +
                (missing
                  ? " Nedostupnih pregleda ili pogrešaka spremanja: " + missing
                  : ""),
            ]);
          break;
        }
      }
      say((stop.current ? "Zaustavljeno. " : "Završeno. ") + summary());
    } catch {
      say("Prekinuto. " + summary() + ". Provjeri prijavu i ponovi obradu.");
    } finally {
      await reload();
      wait(false);
    }
  }
  return (
    <details className="my-4">
      <summary>Automatski dodaj slike, objavi i dopusti preuzimanja</summary>
      <p>
        Obrada za {targets.length} naslova. Preskočeno za ručnu provjeru:{" "}
        {rows.length - targets.length}.
      </p>
      <p>
        Čuva postojeće slike i traži dostupne preglede s Diska i YouTubea. Ako
        slika nije dostupna, objava se nastavlja. Već objavljenim naslovima
        ostaju iste epizode. Preuzimanja se uključuju samo za obuhvaćene Drive
        videe. Ostavi karticu otvorenu.
      </p>
      <details>
        <summary>Pregled naslova</summary>
        {rows.map((r) => (
          <p key={r.key}>
            {r.title} ·{" "}
            {targets.includes(r)
              ? published.includes(r.key)
                ? "Već objavljeno"
                : "Za objavu"
              : "Preskočeno"}
          </p>
        ))}
      </details>
      {busy ? (
        <button
          onClick={() => {
            stop.current = true;
          }}
        >
          Zaustavi nakon ovog koraka
        </button>
      ) : (
        <button className="primary" disabled={!targets.length} onClick={start}>
          Obradi sve ({targets.length})
        </button>
      )}
      <p role="status">{message}</p>
      {report.map((text, i) => (
        <p key={i}>{text}</p>
      ))}
    </details>
  );
}
