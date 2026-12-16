import { useEffect, useRef, useState } from "react";
import type { Row } from "../../lib/publish";
import type { Draft } from "./photo-drafts";

export default function PhotoDraft({
  item,
  rows,
  images,
  busy,
  remove,
  assign,
}: {
  item: Draft;
  rows: Row[];
  images: Record<string, string>;
  busy: boolean;
  remove: () => void;
  assign: (key: string) => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [key, choose] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(item.file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [item.file]);
  const valid =
    rows.some((r) => r.key === key) && !images[key + "/poster.webp"];
  return (
    <div className="flex flex-wrap gap-3 items-center my-4">
      <img
        ref={ref}
        alt={item.file.name}
        width={90}
        height={120}
        className="object-contain h-32"
      />
      <div className="min-w-0 max-w-full">
        <p className="break-all">{item.file.name}</p>
        <select
          aria-label={"Odaberi naslov za " + item.file.name}
          className="max-w-full"
          value={key}
          disabled={busy}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Odaberi film, seriju ili crtić</option>
          {rows.map((r) => (
            <option
              key={r.key}
              value={r.key}
              disabled={!!images[r.key + "/poster.webp"]}
            >
              {r.title} · {r.language} · {r.kind}
              {images[r.key + "/poster.webp"] ? " (ima poster)" : ""}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2 mt-2">
          <button
            type="button"
            disabled={busy || !valid}
            onClick={() => assign(key)}
          >
            Spremi kao poster
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm("Ukloniti ovu skicu iz preglednika?")) remove();
            }}
          >
            Ukloni skicu
          </button>
        </div>
      </div>
    </div>
  );
}
