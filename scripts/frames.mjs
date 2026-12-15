import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
function run(bin, args) {
  return execFileSync(
    bin,
    [
      "-v",
      "error",
      "-protocol_whitelist",
      "file,pipe",
      "-format_whitelist",
      "mov,matroska,webm,avi,mpegts,flv,ogg,mpeg",
      ...args,
    ],
    { timeout: 120000, maxBuffer: 5000000, stdio: ["ignore", "pipe", "pipe"] },
  );
}
export function frame(path, output, percent) {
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
  let best = 0,
    bytes;
  for (const pct of percent !== undefined
    ? [Number(percent)]
    : [20, 15, 25, 18, 23]) {
    if (!(pct >= 0 && pct < 100)) throw Error("Neispravan postotak");
    try {
      const args = [
        "-ss",
        String((length * pct) / 100),
        "-i",
        path,
        "-map",
        "0:V:0",
        "-frames:v",
        "1",
        "-an",
        "-sn",
      ];
      const pixels = run("ffmpeg", [
        ...args,
        "-vf",
        "scale=96:54,format=gray",
        "-f",
        "rawvideo",
        "-",
      ]);
      let detail = 0,
        visible = 0;
      for (let i = 1; i < pixels.length; i++) {
        if (pixels[i] > 24 && pixels[i] < 245) visible++;
        if (i % 96) detail += Math.min(60, Math.abs(pixels[i] - pixels[i - 1]));
      }
      if (visible < pixels.length * 0.045 || detail <= best) continue;
      const webp = run("ffmpeg", [
        ...args,
        "-vf",
        "scale=640:360:force_original_aspect_ratio=increase,crop=640:360,setsar=1",
        "-c:v",
        "libwebp",
        "-quality",
        "82",
        "-f",
        "webp",
        "-",
      ]);
      if (webp.length) {
        best = detail;
        bytes = webp;
      }
    } catch {
      continue;
    }
  }
  if (!bytes) throw Error("Nema prikladnog kadra");
  if (output) writeFileSync(output, bytes, { flag: "wx" });
  return bytes;
}
