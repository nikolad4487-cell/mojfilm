"use client";
import { useState, useRef, useEffect } from "react";
import type { Report } from "../../lib/wxr";
export default function Images({
  row,
  images,
}: {
  row: Report["rows"][number];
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
        <option value="poster">Poster · izvorni omjer</option>
        <option value="banner">Pozadina · izvorni omjer</option>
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
      <Editor
        key={slot}
        slot={slot}
        src={src}
        say={say}
        busy={setBusy}
        save={async (file) => {
          const fd = new FormData();
          fd.set("image", file, "slika.webp");
          fd.set("key", row.key);
          fd.set("slot", slot);
          const res = await fetch("/api/import/?action=image", {
            method: "POST",
            body: fd,
          });
          const json = await res.json();
          if (!res.ok) throw Error(json.error);
          setSaved({ ...saved, [path]: json.url });
        }}
      />
      <small>
        JPG, PNG ili WebP do 4 MB. Pretpregled prikazuje kadar koji se sprema.
        Na objavljenom naslovu promjena je odmah javna.
      </small>
      <p role="status">{msg}</p>
    </fieldset>
  );
}
const defaults = { zoom: 100, x: 0, y: 0, turn: 0 };
function Editor({
  slot,
  src,
  say,
  busy,
  save,
}: {
  slot: string;
  src?: string;
  say: (s: string) => void;
  busy: (b: boolean) => void;
  save: (file: Blob) => Promise<void>;
}) {
  const [pic, setPic] = useState<ImageBitmap>(),
    [frame, edit] = useState(defaults);
  const canvas = useRef<HTMLCanvasElement>(null);
  const width = pic ? (frame.turn % 2 ? pic.height : pic.width) : 1;
  const height = pic ? (frame.turn % 2 ? pic.width : pic.height) : 1;
  const max = slot === "banner" ? 1920 : slot === "poster" ? 1200 : 640;
  const scale = max / Math.max(width, height);
  const w = Math.max(1, Math.round(width * scale)),
    h = Math.max(1, Math.round(height * scale));
  useEffect(() => () => pic?.close(), [pic]);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!pic || !ctx) return;
    const rotated = frame.turn % 2;
    const factor =
      (Math.min(
        w / (rotated ? pic.height : pic.width),
        h / (rotated ? pic.width : pic.height),
      ) *
        frame.zoom) /
      100;
    ctx.save();
    ctx.fillStyle = "#101118";
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w * (0.5 + frame.x / 100), h * (0.5 + frame.y / 100));
    ctx.rotate((frame.turn * Math.PI) / 2);
    ctx.scale(factor, factor);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(pic, -pic.width / 2, -pic.height / 2);
    ctx.restore();
  }, [pic, frame, w, h]);
  async function load(file?: File) {
    setPic(undefined);
    say("");
    edit(defaults);
    busy(true);
    try {
      const blob = file || (await fetch(src!).then((r) => r.blob()));
      if (!blob) throw Error();
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(blob.type) ||
        blob.size > 4000000
      )
        throw Error();
      const image = await createImageBitmap(blob);
      if (image.width * image.height > 24000000) {
        image.close();
        throw Error();
      }
      setPic(image);
    } catch {
      say(
        "Sliku nije moguće otvoriti. Odaberi JPG, PNG ili WebP do 4 MB i 24 megapiksela.",
      );
    } finally {
      busy(false);
    }
  }
  return (
    <div>
      <input
        type="file"
        name="image"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) load(file);
          e.target.value = "";
        }}
      />
      {src && (
        <button type="button" onClick={() => load()}>
          Uredi spremljenu sliku
        </button>
      )}
      {pic && (
        <>
          <div className="flex flex-wrap gap-6 my-4 items-center">
            <canvas
              ref={canvas}
              width={w}
              height={h}
              aria-label="Pretpregled slike"
              className="rounded-lg max-w-full"
              style={{ width: Math.min(320, (270 * w) / h), height: "auto" }}
            />
            <div>
              <p>
                {w === h ? "Kvadratna" : w > h ? "Vodoravna" : "Okomita"} slika
                · {w} × {h}
              </p>
              {(["zoom", "x", "y"] as const).map((key) => (
                <label key={key} className="block">
                  {{ zoom: "Povećanje", x: "Vodoravno", y: "Okomito" }[key]} ·{" "}
                  {frame[key]} %
                  <input
                    className="block accent-rose-600"
                    type="range"
                    min={key === "zoom" ? 50 : -100}
                    max={key === "zoom" ? 400 : 100}
                    value={frame[key]}
                    onChange={(e) =>
                      edit({ ...frame, [key]: Number(e.target.value) })
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() => edit({ ...frame, turn: (frame.turn + 1) % 4 })}
              >
                Zakreni 90°
              </button>
              <button type="button" onClick={() => edit(defaults)}>
                Vrati izvorni kadar
              </button>
            </div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={async () => {
              busy(true);
              say("Spremam…");
              try {
                const file = await new Promise<Blob | null>((resolve) =>
                  canvas.current!.toBlob(resolve, "image/webp", 0.94),
                );
                if (!file || file.size > 4000000)
                  throw Error("Priprema slike nije uspjela.");
                await save(file);
                setPic(undefined);
                say("Slika je spremljena.");
              } catch (e) {
                say((e as Error).message);
              } finally {
                busy(false);
              }
            }}
          >
            {src ? "Zamijeni sliku" : "Spremi sliku"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPic(undefined);
              say("");
            }}
          >
            Odustani
          </button>
        </>
      )}
    </div>
  );
}
