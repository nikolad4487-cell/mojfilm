import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
const [path, output, frame] = process.argv.slice(2);
if (!path || !output || !output.endsWith(".webp"))
  throw Error("Zadajte lokalnu datoteku i odredište .webp");
const run = (bin, args) =>
  execFileSync(
    bin,
    ["-v", "error", "-protocol_whitelist", "file,pipe", ...args],
    { timeout: 120000 },
  );
if (!existsSync(output)) {
  const length = Number(
    run("ffprobe", [
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      path,
    ]),
  );
  if (!Number.isFinite(length) || length <= 0)
    throw Error("Nepoznato trajanje");
  for (const pct of frame ? [Number(frame)] : [20, 15, 25, 40]) {
    if (!(pct >= 0 && pct < 100))
      throw Error("Postotak mora biti u rasponu 0–99.");
    const args = [
      "-ss",
      String((length * pct) / 100),
      "-i",
      path,
      "-frames:v",
      "1",
    ];
    const pixels = run("ffmpeg", [
      ...args,
      "-vf",
      "scale=32:18,format=gray",
      "-f",
      "rawvideo",
      "-",
    ]);
    if (!pixels.some((n) => n > 36)) continue;
    const webp = run("ffmpeg", [
      ...args,
      "-vf",
      "scale=640:360:force_original_aspect_ratio=increase,crop=640:360,setsar=1",
      "-c:v",
      "libwebp",
      "-quality",
      "80",
      "-f",
      "webp",
      "-",
    ]);
    if (webp.length) {
      writeFileSync(output, webp, { flag: "wx" });
      break;
    }
  }
  if (!existsSync(output)) throw Error("Nema prikladnog kadra");
}
if (process.env.UPLOAD_THUMBNAIL === "1") {
  const data = readFileSync(output);
  const key = createHash("sha256").update(data).digest("hex") + ".webp";
  const { error } = await createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  )
    .storage.from("thumbnails")
    .upload(key, data, { contentType: "image/webp", upsert: false });
  if (error && String(error.statusCode) !== "409") throw error;
  console.log(key);
}
