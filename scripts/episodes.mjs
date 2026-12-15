import { createClient } from "@supabase/supabase-js";
import { createWriteStream, existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { pipeline } from "node:stream/promises";
import { setTimeout as delay } from "node:timers/promises";
import { frame } from "./frames.mjs";
const bucket = "mojfilm-images";
async function drive(id, env) {
  const key = env.GOOGLE_DRIVE_API_KEY;
  let token = env.GOOGLE_DRIVE_ACCESS_TOKEN;
  if (env.GOOGLE_DRIVE_REFRESH_TOKEN) {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: env.GOOGLE_DRIVE_REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    token = (await res.json()).access_token;
    if (!token) throw Error("OAuth");
  }
  if (!token && !key) throw Error("Pristup");
  const headers = token
    ? { Authorization: "Bearer " + token }
    : { "X-Goog-Api-Key": key };
  const url =
    "https://www.googleapis.com/drive/v3/files/" +
    id +
    "?supportsAllDrives=true&";
  const meta = await fetch(
    url + "fields=trashed,mimeType,size,capabilities(canDownload)",
    { headers, redirect: "error", signal: AbortSignal.timeout(15000) },
  );
  if (!meta.ok) throw Error("Drive");
  const v = await meta.json();
  const limit = Number(env.MAX_EPISODE_MB || 2048) * 1024 * 1024;
  if (
    v.trashed ||
    !v.mimeType?.startsWith("video/") ||
    !v.capabilities?.canDownload ||
    !(Number(v.size) > 0 && Number(v.size) <= limit)
  )
    throw Error("Nedostupan video");
  const dir = await mkdtemp(join(tmpdir(), "mojfilm-"));
  try {
    const res = await fetch(url + "alt=media", {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(900000),
    });
    if (!res.ok || !res.body) throw Error("Preuzimanje");
    const path = join(dir, "episode");
    let total = 0;
    await pipeline(
      res.body,
      async function* (chunks) {
        for await (const chunk of chunks) {
          total += chunk.length;
          if (total > Number(v.size)) throw Error("Veličina");
          yield chunk;
        }
      },
      createWriteStream(path, { mode: 0o600 }),
    );
    if (total !== Number(v.size)) throw Error("Nepotpun video");
    return frame(path);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
export async function generate(client, env = process.env) {
  const { data: titles, error } = await client
    .from("titles")
    .select("id,catalog")
    .eq("published", true)
    .eq("rights", true);
  if (error) throw error;
  const stats = { saved: 0, failed: 0, skipped: 0 };
  let ready = false;
  for (const { id, catalog } of titles) {
    if (!/^[a-f0-9]{64}$/.test(id)) continue;
    const assets = await client
      .from("media_assets")
      .select("storage_path")
      .eq("title_id", id);
    if (assets.error) throw assets.error;
    const paths = new Set(assets.data.map((a) => a.storage_path));
    for (const e of catalog.episodes) {
      const video = e.url.match(
        /^https:\/\/drive\.google\.com\/file\/d\/([\w-]{10,150})\/preview$/,
      )?.[1];
      if (
        !video ||
        !Number.isInteger(e.number) ||
        e.number <= 0 ||
        !Number.isInteger(e.season)
      )
        continue;
      const path = id + "/" + e.season + "-" + e.number + ".webp";
      if (paths.has(path)) {
        stats.skipped++;
        continue;
      }
      try {
        const local = env.EPISODE_DIR && join(env.EPISODE_DIR, video + ".mp4");
        const data =
          local && existsSync(local) ? frame(local) : await drive(video, env);
        if (!ready) {
          let info = await client.storage.getBucket(bucket);
          if (!info.data) {
            await client.storage.createBucket(bucket, {
              public: false,
              allowedMimeTypes: ["image/webp"],
              fileSizeLimit: 4000000,
            });
            info = await client.storage.getBucket(bucket);
          }
          if (!info.data || info.data.public) throw Error("Spremnik");
          ready = true;
        }
        const upload = await client.storage
          .from(bucket)
          .upload(path, data, {
            upsert: false,
            contentType: "image/webp",
            cacheControl: "0",
          });
        if (upload.error && String(upload.error.statusCode) !== "409")
          throw upload.error;
        const result = await client
          .from("media_assets")
          .upsert(
            { url: "mojfilm:" + path, title_id: id, storage_path: path },
            { ignoreDuplicates: true },
          );
        if (result.error) throw result.error;
        stats.saved++;
      } catch {
        stats.failed++;
        console.warn(
          "Provjerite pristup videu, format i Storage:",
          id.slice(0, 8),
          e.season,
          e.number,
        );
      }
    }
  }
  return stats;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const client = createClient(
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false } },
  );
  const watch = process.argv.includes("--watch");
  do {
    try {
      const result = await generate(client);
      console.log(
        "Spremljeno",
        result.saved,
        "Preskočeno",
        result.skipped,
        "Greške",
        result.failed,
      );
      if (!watch && result.failed) process.exitCode = 1;
    } catch {
      console.error("Provjerite Supabase vezu i ovlasti.");
      if (!watch) process.exitCode = 1;
    }
    if (watch) await delay(600000);
  } while (watch);
}
