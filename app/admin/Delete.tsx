"use client";
import { useState } from "react";
import { episodeNumber, type Row } from "../../lib/publish";
async function request(action: string, data: object) {
  const res = await fetch("/api/import/?action=" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
export function Delete({
  row,
  video,
}: {
  row: Row;
  video?: Row["videos"][number];
}) {
  const [busy, wait] = useState(false);
  async function remove() {
    const label = video
      ? (video.download
          ? "poveznicu za preuzimanje"
          : video.number
            ? "S" +
              video.season +
              " E" +
              episodeNumber(row, video) +
              " " +
              video.name
            : "video filma") +
        " · " +
        video.provider +
        " · " +
        video.id
      : "cijeli naslov sa svim sezonama, izvorima, slikama, favoritima i poviješću gledanja";
    const confirmation = prompt(
      "Trajno obrisati " +
        label +
        " iz MojFilma za „" +
        row.title +
        "“? " +
        (video ? "Zadnji izvor povlači naslov u skice. " : "") +
        "Nema poništavanja. Upiši OBRIŠI za potvrdu.",
    );
    if (confirmation !== "OBRIŠI") return;
    wait(true);
    try {
      const result = await request("delete", {
        scope: video ? "source" : "title",
        key: row.key,
        title: row.title,
        video,
        confirmation,
      });
      if (result.warning)
        alert(
          "Zapis je obrisan. Provjeri preostale slike u Supabase Storageu.",
        );
      location.reload();
    } catch (e) {
      alert(
        e instanceof Error ? e.message : "Provjeri stanje nakon osvježavanja.",
      );
      wait(false);
    }
  }
  return (
    <button
      type="button"
      className="text-red-400"
      disabled={busy}
      onClick={remove}
    >
      {video ? "Trajno obriši izvor" : "Trajno obriši cijeli naslov"}
    </button>
  );
}
export function Cleanup({
  rows,
  blocked,
}: {
  rows: Row[];
  blocked?: string[];
}) {
  const [busy, wait] = useState(false),
    [msg, say] = useState("");
  async function clean() {
    if (
      prompt(
        (blocked
          ? "Ponovno provjeriti zabrane iz izvještaja"
          : "Ponovno provjeriti sve Drive izvore") +
          " i trajno obrisati samo već skrivene izvore s potvrđenom Googleovom zabranom? Naslovi ostaju. Za potvrdu upiši OBRIŠI.",
      ) !== "OBRIŠI"
    )
      return;
    const ids = [
      ...new Set(
        rows.flatMap((r) =>
          r.videos
            .filter(
              (v) =>
                v.provider === "drive" &&
                !v.download &&
                (!blocked || blocked.includes(v.id)),
            )
            .map((v) => v.id),
        ),
      ),
    ];
    const deleted: string[] = [],
      skipped: string[] = [];
    let warnings = 0;
    wait(true);
    try {
      for (let i = 0; i < ids.length; i += 12) {
        say("Provjera datoteka " + i + " / " + ids.length);
        const response = await request("drive-review", {
          ids: ids.slice(i, i + 12),
          purge: true,
        });
        deleted.push(...response.deleted);
        skipped.push(...response.skipped);
        warnings += response.warnings;
      }
      say("Provjera završena.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Prekid veze. Osvježi popis.");
    } finally {
      wait(false);
      if (deleted.length) {
        alert(
          "Trajno obrisano izvora: " +
            deleted.length +
            "\n" +
            deleted.join("\n") +
            (skipped.length ? "\nPreskočeno: " + skipped.join(", ") : "") +
            (warnings ? "\nProvjeri slike u Storageu." : ""),
        );
        location.reload();
      } else
        say(
          (old) =>
            old +
            " Nema obrisanih izvora. " +
            (skipped.length ? "Brisanje odbijeno: " + skipped.join(", ") : ""),
        );
    }
  }
  return (
    <div>
      <button disabled={busy} className="text-red-400" onClick={clean}>
        {blocked
          ? "Obriši skrivene zabrane iz izvještaja (" + blocked.length + ")"
          : "Obriši samo blokirane i već skrivene videe"}
      </button>
      <p role="status">{msg}</p>
    </div>
  );
}
