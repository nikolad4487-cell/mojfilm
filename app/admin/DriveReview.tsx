"use client";
import { Cleanup } from "./Delete";
import { useState } from "react";
import type { DriveResult } from "../../lib/drive-review";
import { episodeNumber, type Row } from "../../lib/publish";
type Result = DriveResult & { id: string };
async function request(action: string, body: object) {
  const response = await fetch("/api/import/?action=" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Provjera nije uspjela.");
  return data;
}
export default function DriveReview({
  rows,
  block,
}: {
  rows: Row[];
  block: (id: string, status: string, key?: string) => void;
}) {
  const entries = rows.flatMap((row) =>
    row.videos
      .filter((v) => v.provider === "drive" && !v.download && v.id)
      .map((v) => ({ row, v })),
  );
  const ids = [...new Set(entries.map((e) => e.v.id))];
  const [results, set] = useState<Map<string, Result>>(new Map()),
    [running, wait] = useState(false),
    [query, search] = useState(""),
    [only, filter] = useState(false),
    [msg, say] = useState("");
  const restricted = (status?: string) =>
    ["Ograničen pristup", "Obrisani video", "Nedostupan"].includes(
      status || "",
    );
  const blocked = [...results.values()]
    .filter((r) => r.termsBlocked === true)
    .map((r) => r.id);
  const count = [...results.values()].filter((r) =>
    restricted(r.status),
  ).length;
  const [outcomes, update] = useState<Record<string, string>>({});
  async function scan(hideTerms = false) {
    if (
      hideTerms &&
      !confirm(
        "Provjeriti cijeli popis i sakriti samo objavljene Drive videozapise za koje Google izričito navodi kršenje uvjeta? Naslov bez preostalih videa postaje skica.",
      )
    )
      return;
    update({});

    wait(true);
    say("");
    set(new Map());
    try {
      for (let i = 0; i < ids.length; i += 12) {
        const data = await request("drive-review", {
          ids: ids.slice(i, i + 12),
          hideTerms,
        });
        const batch: Result[] = data.results;
        if (hideTerms) {
          const changes: Record<string, string> = {};
          for (const item of data.hidden)
            changes[item.key + ":" + item.id] = "Skriveno iz javnog prikaza";
          for (const item of data.failed)
            changes[item.key + ":" + item.id] = "Skrivanje nije uspjelo";
          update((old) => ({ ...old, ...changes }));
        }
        set(
          (prev) => new Map([...prev, ...batch.map((r) => [r.id, r] as const)]),
        );
        for (const r of batch) if (restricted(r.status)) block(r.id, r.status);
      }
      say(
        "Provjera je završena. Ručno provjeri izvore za koje Google nije dao jasan odgovor.",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Provjera je prekinuta.");
    } finally {
      wait(false);
    }
  }
  async function hide(row: Row, id: string) {
    if (
      !confirm(
        "Sakriti sve pojave ovog videa u naslovu „" +
          row.title +
          "“? Ako je posljednji video, naslov će postati skica.",
      )
    )
      return;
    wait(true);
    try {
      await request("hide-drive", { key: row.key, id });
      block(id, "Ograničen pristup", row.key);
      say("Video je skriven. Osvježi spremljene skice za novi status objave.");
    } catch {
      say("Skrivanje nije uspjelo. Provjeri prijavu i pokušaj ponovno.");
    } finally {
      wait(false);
    }
  }
  if (!ids.length) return null;
  return (
    <details>
      <summary>Provjera Google diska · {ids.length} datoteka</summary>
      <p>
        Provjera čita javni prikaz bez prijave. Ne potvrđuje reprodukciju. Ime
        vlasnika ili ID dijeljenog diska prikazuju se samo ako ih Google vrati.
      </p>
      <button disabled={running} onClick={() => scan()}>
        Provjeri sve Drive videozapise
      </button>
      <button disabled={running} onClick={() => scan(true)}>
        Provjeri i sakrij Googleove zabrane
      </button>
      <p role="status">
        Zabrane zbog uvjeta: {blocked.length} · Novo skriveno:{" "}
        {Object.values(outcomes).filter((s) => s.startsWith("Skriveno")).length}{" "}
        · Neuspjela skrivanja:{" "}
        {
          Object.values(outcomes).filter((s) => s.startsWith("Skrivanje"))
            .length
        }
        <br />
        Provjereno {results.size} / {ids.length} · Ograničeno ili nedostupno{" "}
        {count}. {msg}
      </p>
      {!running && blocked.length > 0 && (
        <Cleanup rows={rows} blocked={blocked} />
      )}
      <input
        placeholder="Naslov, datoteka, vlasnik ili ID"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <label>
        <input
          type="checkbox"
          checked={only}
          onChange={(e) => filter(e.target.checked)}
        />
        Samo ograničeni i nedostupni
      </label>
      <div className="max-h-96 overflow-auto">
        {entries.map(({ row, v }, i) => {
          const r = results.get(v.id);
          if (only && !restricted(r?.status) && !restricted(v.status))
            return null;
          if (
            ![row.title, v.id, r?.owner, r?.drive, r?.name, v.name]
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase())
          )
            return null;
          return (
            <div key={i} className="border-t border-zinc-700 py-3">
              <b>
                {row.title}{" "}
                {v.number > 0 &&
                  " · S" +
                    v.season +
                    " E" +
                    episodeNumber(row, v) +
                    " · " +
                    v.name}
              </b>
              <div className="text-sm">
                {r?.name} · ID {v.id} {r?.owner && " · Vlasnik " + r.owner}{" "}
                {r?.drive && " · Disk " + r.drive}
              </div>
              <div
                className={
                  restricted(r?.status || v.status) ? "text-amber-400" : ""
                }
              >
                {r?.status || v.status} ·{" "}
                {r?.reason || "Još nije provjereno u ovoj sesiji."}
              </div>
              <b>{outcomes[row.key + ":" + v.id]}</b>{" "}
              <a
                className="underline mr-3"
                href={
                  "https://drive.google.com/file/d/" +
                  encodeURIComponent(v.id) +
                  "/view"
                }
                target="_blank"
                rel="noreferrer"
              >
                Otvori na Disku
              </a>
              <button disabled={running} onClick={() => hide(row, v.id)}>
                Sakrij video iz objave
              </button>
            </div>
          );
        })}
      </div>
    </details>
  );
}
