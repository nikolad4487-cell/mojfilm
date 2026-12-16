import { useState } from "react";
import type { Row } from "../../lib/publish";
import type { Review } from "../../lib/numbering";
import { photoPlan } from "../../lib/photo-match";
export default function Photos({
  rows,
  reviews,
  images,
  saved,
}: {
  rows: Row[];
  reviews: Review[];
  images: Record<string, string>;
  saved: (path: string, url: string) => void;
}) {
  const [plan, set] = useState<ReturnType<typeof photoPlan>>([]),
    [busy, wait] = useState(false);
  const selected = plan.filter((x) => x.selected);
  async function upload() {
    wait(true);
    try {
      for (const item of selected) {
        const body = new FormData();
        body.set("key", item.key);
        body.set("image", item.file);
        body.set("slot", item.slot);
        body.set("onlyMissing", "1");
        try {
          const response = await fetch("/api/import/?action=image", {
            method: "POST",
            body,
          });
          const data = await response.json();
          if (!response.ok) {
            if ([401, 403, 429].includes(response.status)) {
              alert(data.error);
              break;
            }
            throw Error(data.error);
          }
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
        Heartstopper S01E02.jpg. JPG, PNG ili WebP do 4 MB po slici.
      </p>
      <p>
        Provjeri parove prije spremanja. Postojeće slike u spremniku ostaju
        sačuvane. Na objavljenim naslovima nove slike odmah su javne.
      </p>
      <input
        type="file"
        multiple
        disabled={busy}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) =>
          set(
            photoPlan(Array.from(e.target.files ?? []), rows, reviews, images),
          )
        }
      />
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
    </details>
  );
}
