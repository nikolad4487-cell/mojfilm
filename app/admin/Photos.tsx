import { uploadImage } from "./upload-image";
import { drafts, makeDraft, type Draft } from "./photo-drafts";
import PhotoDraft from "./PhotoDraft";
import { useState, useEffect } from "react";
import type { Row } from "../../lib/publish";
import type { Review } from "../../lib/numbering";
import { photoPlan } from "../../lib/photo-match";
export default function Photos({
  actor,
  rows,
  reviews,
  images,
  saved,
}: {
  actor: string;
  rows: Row[];
  reviews: Review[];
  images: Record<string, string>;
  saved: (path: string, url: string) => void;
}) {
  const [plan, set] = useState<ReturnType<typeof photoPlan>>([]),
    [busy, wait] = useState(false);
  const selected = plan.filter((x) => x.selected);
  const [pending, show] = useState<Draft[]>([]),
    [message, say] = useState("");
  const unavailable =
    "Lokalne skice nisu dostupne. Provjeri dopuštenja i prostor preglednika.";
  useEffect(() => {
    let active = true;
    drafts(actor)
      .then((items) => {
        if (active) show(items);
      })
      .catch(() => {
        if (active) say(unavailable);
      });
    return () => {
      active = false;
    };
  }, [actor]);
  const [download, link] = useState("");
  useEffect(
    () => () => {
      if (download) URL.revokeObjectURL(download);
    },
    [download],
  );
  async function load(files: File[]) {
    wait(true);
    say("");
    link("");
    set([]);
    if (files.some((f) => /\.zip$/i.test(f.name))) {
      if (files.length !== 1) {
        say("Odaberi samo jednu ZIP datoteku.");
        wait(false);
        return;
      }
      say("Pripremam slike…");
      try {
        const { readPosters, posterZip } = await import("./poster-archive");
        files = await readPosters(files[0]);
        link(await posterZip(files));
        say("Pripremljeno slika: " + files.length);
      } catch {
        say(
          "Provjeri ZIP. Podržane su nezaštićene arhive do 50 MB i do 64 MB raspakiranih slika.",
        );
        wait(false);
        return;
      }
    } else {
      say("Pripremam slike…");
      try {
        const { preparePosters } = await import("./poster-archive");
        files = await preparePosters(files);
        say("");
      } catch {
        say("Priprema slika nije uspjela. Pokušaj ponovno.");
        wait(false);
        return;
      }
    }
    const list = photoPlan(files, rows, reviews, images);
    const unmatched = list.filter((x) => x.draft);
    try {
      const additions = await Promise.all(
        unmatched.map((x) => makeDraft(x.file)),
      );
      show(await drafts(actor, additions));
      set(list.filter((x) => !x.draft));
      if (additions.length)
        say("Nema podudaranja ili je potrebna provjera. Pogledaj skice slika.");
    } catch {
      say(unavailable);
      set(list);
    } finally {
      wait(false);
    }
  }
  async function send(file: File, key: string, slot: string) {
    const response = await uploadImage(file, key, slot, true);
    const data = await response.json();
    if (!response.ok) {
      if ([401, 403, 429].includes(response.status)) {
        say(data.error);
        return null;
      }
      throw Error(data.error);
    }
    return data;
  }
  async function finish(item: Draft, key?: string) {
    wait(true);
    say("");
    try {
      if (key) {
        const data = await send(item.file, key, "poster");
        if (!data) return;
        const path = key + "/poster.webp";
        saved(path, data.url);
        set((old) =>
          old.map((x) =>
            x.path === path
              ? { ...x, status: "Slika već postoji", selected: false }
              : x,
          ),
        );
        say("Poster je spremljen.");
      }
      show(await drafts(actor, [], item.id));
    } catch (e) {
      say(e instanceof Error ? e.message : unavailable);
    } finally {
      wait(false);
    }
  }
  async function upload() {
    wait(true);
    try {
      for (const item of selected) {
        try {
          const data = await send(item.file, item.key, item.slot);
          if (!data) break;
          saved(item.path, data.url);
          set((old) =>
            old.map((x) =>
              x === item ? { ...x, status: "Spremljeno", selected: false } : x,
            ),
          );
        } catch (e) {
          set((old) =>
            old.map((x) =>
              x === item
                ? {
                    ...x,
                    status:
                      e instanceof Error ? e.message : "Greška pri spremanju",
                    selected: false,
                  }
                : x,
            ),
          );
        }
        if (item !== selected.at(-1))
          await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    } finally {
      wait(false);
    }
  }
  return (
    <details className="my-5">
      <summary>Grupno dodaj slike s računala</summary>
      <p>
        Za poster koristi naziv naslova ili izvorno ime prve slike iz
        WordPressa. Za epizodu koristi naziv i broj sa stranice, primjerice
        Heartstopper S01E02.jpg. JPG, PNG ili WebP do 50 MB i 24 megapiksela.
        Slike iznad 4 MB šalju se u privatni Supabase spremnik.
      </p>
      <p>
        Provjeri parove prije spremanja. Postojeće slike u spremniku ostaju
        sačuvane. Na objavljenim naslovima nove slike odmah su javne.
      </p>
      <p>
        Možeš odabrati i izvorni slike.zip (do 50 MB). Arhiva se obrađuje u
        pregledniku. Pregledaj parove prije spremanja.
      </p>
      <input
        type="file"
        multiple
        disabled={busy}
        accept=".zip,application/zip,image/png,image/jpeg,image/webp"
        onChange={(e) => {
          void load(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <p role="status">{message}</p>
      {download && (
        <a className="pill my-3" href={download} download="MojFilm-posteri.zip">
          Preuzmi pripremljeni ZIP
        </a>
      )}
      {plan.map((item, i) => (
        <label className="block my-2 break-words" key={i}>
          <input
            type="checkbox"
            disabled={busy || !!item.status}
            checked={item.selected}
            onChange={() =>
              set(
                plan.map((x) =>
                  x === item ? { ...x, selected: !x.selected } : x,
                ),
              )
            }
          />
          {item.file.name} → {item.label} {item.status}
        </label>
      ))}
      {plan.length > 0 && (
        <button
          type="button"
          disabled={busy || !selected.length}
          onClick={upload}
        >
          {busy ? "Preostalo" : "Spremi odabrane slike"} ({selected.length})
        </button>
      )}
      <h3 className="mt-5">Skice slika ({pending.length})</h3>
      <p>
        Slike bez sigurnog para čuvaju se samo u ovom pregledniku dok ih ne
        povežeš ili ukloniš. Brisanje podataka stranice uklanja skice. Izbor
        naslova neće stvoriti novu objavu.
      </p>
      {pending.map((item) => (
        <PhotoDraft
          key={item.id}
          item={item}
          rows={rows}
          images={images}
          busy={busy}
          remove={() => finish(item)}
          assign={(key) => finish(item, key)}
        />
      ))}
    </details>
  );
}
