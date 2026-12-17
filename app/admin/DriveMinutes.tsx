import { useRef, useState } from "react";
import { eligible, episodeNumber, type Row } from "../../lib/publish";
type Result = {
  id: string;
  error?: string;
  minutes?: number;
  seconds?: number;
};
export default function DriveMinutes({
  rows,
  reload,
}: {
  rows: Row[];
  reload: () => Promise<void>;
}) {
  const [overwrite, replace] = useState(false),
    [busy, wait] = useState(false),
    [report, set] = useState<{ line: string; url?: string }[]>([]),
    [message, say] = useState("");
  const stop = useRef(false);
  const items = rows.flatMap((row) =>
    row.videos.flatMap((v, index) =>
      v.provider === "drive" && eligible(v) && (overwrite || !v.duration)
        ? [
            {
              key: row.key,
              index,
              url: v.url,
              duration: v.duration,
              label:
                row.title +
                (v.number
                  ? " · S" + v.season + " E" + episodeNumber(row, v)
                  : ""),
            },
          ]
        : [],
    ),
  );
  async function start() {
    if (
      overwrite &&
      !confirm(
        "Zamijeniti i ručno unesene minute kada Google disk vrati trajanje?",
      )
    )
      return;
    wait(true);
    stop.current = false;
    set([]);
    say("Dohvaćam trajanja…");
    let saved = 0,
      done = 0;
    try {
      for (let i = 0; i < items.length && !stop.current; i += 10) {
        const batch = items.slice(i, i + 10);
        const res = await fetch("/api/import/?action=minutes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            overwrite,
            items: batch.map(({ key, index, url, duration }) => ({
              key,
              index,
              url,
              duration,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          say(data.error || "Provjeri prijavu i pokušaj ponovno.");
          return;
        }
        const lines = batch.map((item, j) => {
          const r: Result = data.results[j];
          if (!r.error) saved++;
          const line =
            item.label +
            " · " +
            (r.error ||
              Math.floor(r.seconds! / 60) +
                " min " +
                (r.seconds! % 60) +
                " s → " +
                r.minutes +
                " min");
          return {
            line,
            url: r.error ? item.url.replace(/\/preview$/, "/view") : undefined,
          };
        });
        done += lines.length;
        set((old) => [...old, ...lines]);
        say(
          "Provjereno " +
            done +
            " / " +
            items.length +
            " · Spremljeno " +
            saved,
        );
        if (done < items.length && !stop.current)
          await new Promise((resolve) => setTimeout(resolve, 3000));
      }
      say(
        (done < items.length ? "Zaustavljeno" : "Završeno") +
          " · Spremljeno " +
          saved +
          " od " +
          done +
          " provjerenih videa.",
      );
    } catch {
      say("Veza je prekinuta. Osvježi popis i pokušaj ponovno.");
    } finally {
      if (saved) await reload();
      wait(false);
    }
  }
  return (
    <details className="my-4">
      <summary>Trajanje videa s Google diska</summary>
      <p>
        Popunjava prazna trajanja u skicama i objavama. Od 30 sekundi zaokružuje
        na višu minutu. Ostavi karticu otvorenu do kraja.
      </p>
      <label>
        <input
          type="checkbox"
          checked={overwrite}
          disabled={busy}
          onChange={(e) => replace(e.target.checked)}
        />{" "}
        Zamijeni i postojeća trajanja
      </label>
      {busy ? (
        <button
          onClick={() => {
            stop.current = true;
            say("Zaustavljam nakon ove grupe…");
          }}
        >
          Zaustavi
        </button>
      ) : (
        <button className="primary" disabled={!items.length} onClick={start}>
          Automatski dohvati trajanje svih videa ({items.length})
        </button>
      )}
      <p role="status">{message}</p>
      {message.includes("008_drive_minutes") && (
        <a
          className="underline"
          href="https://github.com/nikolad4487-cell/mojfilm/blob/main/supabase/migrations/008_drive_minutes.sql"
          target="_blank"
          rel="noreferrer"
        >
          Otvori SQL za trajanja
        </a>
      )}
      <div className="max-h-80 overflow-auto">
        {report.map(({ line, url }, i) => (
          <div key={i}>
            {line}{" "}
            {url && (
              <a
                className="underline"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                Otvori na Disku ↗
              </a>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}
