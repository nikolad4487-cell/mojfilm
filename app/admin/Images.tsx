"use client";
import { useState } from "react";
import type { Report } from "../../lib/wxr";
export default function Images({
  row,
  token,
  images,
}: {
  row: Report["rows"][number];
  token: string;
  images: Record<string, string>;
}) {
  const [slot, select] = useState("poster"),
    [msg, say] = useState(""),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState<Record<string, string>>({});
  const path = row.key + "/" + slot + ".webp";
  const src = saved[path] || images[path];
  return (
    <fieldset
      disabled={busy}
      className="my-4 rounded-lg border border-zinc-700 p-4"
    >
      <legend>Slike objave</legend>
      <select
        aria-label="Vrsta slike"
        value={slot}
        onChange={(e) => {
          select(e.target.value);
          say("");
        }}
      >
        <option value="poster">Poster · 2:3</option>
        <option value="banner">Pozadina · 16:9</option>
        {Array.from(
          new Set(
            row.videos
              .filter((v) => !v.download && v.number > 0)
              .map((v) => v.season + "-" + v.number),
          ),
        ).map((id) => (
          <option key={id} value={id}>
            Sezona {id.split("-")[0]} · Epizoda {id.split("-")[1]}
          </option>
        ))}
      </select>
      {src && (
        <img
          className="!w-auto !h-auto max-h-52 max-w-full"
          src={src}
          alt="Spremljena slika"
        />
      )}
      <form
        key={slot}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          const file = fd.get("image");
          if (!(file instanceof File) || file.size > 4000000)
            return say("Odaberi datoteku do 4 MB.");
          fd.set("key", row.key);
          fd.set("slot", slot);
          setBusy(true);
          say("Spremam…");
          try {
            const res = await fetch("/api/import/?action=image", {
              method: "POST",
              headers: { Authorization: "Bearer " + token },
              body: fd,
            });
            const json = await res.json();
            if (!res.ok) return say(json.error);
            setSaved({ ...saved, [path]: json.url });
            form.reset();
            say("Slika je spremljena.");
          } catch {
            say("Prijenos nije uspio. Pokušaj ponovno.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <input
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
        />
        <button>{src ? "Zamijeni sliku" : "Spremi sliku"}</button>
      </form>
      <small>
        JPG, PNG ili WebP do 4 MB. Slika se obrezuje po sredini. Na objavljenom
        naslovu promjena je odmah javna.
      </small>
      <p role="status">{msg}</p>
    </fieldset>
  );
}
