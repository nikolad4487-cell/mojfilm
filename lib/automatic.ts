import type { SupabaseClient } from "@supabase/supabase-js";
import { eligible, batchProblem, entry, type Row } from "./publish";
import { saveImage } from "./images";

type Video = Row["videos"][number];

// Only provider-controlled thumbnail endpoints. Never request arbitrary imported URLs.
async function thumbnail(v: Video) {
  const id = v.url.split("/")[v.provider === "drive" ? 5 : 4];
  let url = new URL(
    v.provider === "drive"
      ? "https://drive.google.com/thumbnail?sz=w1000&id=" + id
      : "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
  );
  const signal = AbortSignal.timeout(5500);
  for (let i = 0; i < 4; i++) {
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !(
        [
          "drive.google.com",
          "i.ytimg.com",
          "drive.usercontent.google.com",
        ].includes(url.hostname) ||
        /^lh[0-9]+\.googleusercontent\.com$/.test(url.hostname)
      )
    )
      break;
    const res = await fetch(url, {
      signal,
      redirect: "manual",
      credentials: "omit",
    });
    const location = res.headers.get("location");
    if (location && [301, 302, 303, 307, 308].includes(res.status)) {
      await res.body?.cancel();
      url = new URL(location, url);
      continue;
    }
    const type = res.headers.get("content-type")?.split(";")[0];
    if (
      !res.ok ||
      !type ||
      !["image/jpeg", "image/png", "image/webp"].includes(type) ||
      !res.body
    )
      break;
    const reader = res.body.getReader(),
      chunks: ArrayBuffer[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 4000000) {
        await reader.cancel();
        return null;
      }
      chunks.push(value.slice().buffer);
    }
    return new File(chunks, "preview", { type });
  }
  return null;
}

export async function automate(
  client: SupabaseClient,
  actor: string,
  key: string,
  offset: number,
  expected: string[],
) {
  const { data: record } = await client
    .from("migration_records")
    .select("payload")
    .eq("id", key)
    .single()
    .throwOnError();
  const row: Row = record.payload;
  const videos = row.videos.filter(eligible);
  const { data: live } = await client
    .from("titles")
    .select("published,catalog,rights")
    .eq("id", key)
    .single()
    .throwOnError();
  if (
    row.key !== key ||
    videos.length !== expected.length ||
    videos.some((v, i) => v.url !== expected[i])
  )
    return { message: "Izvori su promijenjeni. Osvježi popis." };
  if (live.catalog && live.rights === false)
    return { message: "Povučen naslov. Provjeri prava i objavi pojedinačno." };
  if (!live.published && batchProblem(row))
    return { message: batchProblem(row) };
  const chosen = live.published
    ? videos.filter((v) =>
        live.catalog?.episodes?.some(
          (e: Video) =>
            e.url === v.url && e.season === v.season && e.number === v.number,
        ),
      )
    : videos;
  if (!chosen.length || offset >= chosen.length)
    return { message: "Nema odgovarajućih videa." };
  const draft = entry(row, chosen);
  const { data: assets } = await client
    .from("media_assets")
    .select("storage_path")
    .eq("title_id", key)
    .throwOnError();
  const saved = new Set(assets.map((a) => a.storage_path));
  const part = chosen.slice(offset, offset + 4);
  let images = 0,
    missing = 0;
  for (const v of part) {
    const slots = [];
    if (
      !draft.poster &&
      !live.catalog?.poster &&
      !saved.has(key + "/poster.webp")
    )
      slots.push("poster");
    const slot = v.season + "-" + v.number;
    if (
      v.number > 0 &&
      !saved.has(key + "/" + slot + ".webp") &&
      !live.catalog?.episodes?.some(
        (e: { url: string; thumbnail?: string }) =>
          e.url === v.url && e.thumbnail,
      )
    )
      slots.push(slot);
    if (!slots.length) continue;
    const file = await thumbnail(v).catch(() => null);
    if (!file) {
      missing++;
      continue;
    }
    for (const s of slots) {
      try {
        const result = await saveImage(client, actor, row, s, file, false);
        if (!result.ok) throw Error();
        saved.add(key + "/" + s + ".webp");
        images++;
      } catch {
        missing++;
      }
    }
  }
  const stats = { images, missing };
  if (offset + part.length < chosen.length)
    return { ...stats, next: offset + part.length };
  // Recheck the draft after network requests, before publishing.
  if (!live.published) {
    const { data: latest } = await client
      .from("migration_records")
      .select("payload")
      .eq("id", key)
      .single()
      .throwOnError();
    const { data: state } = await client
      .from("titles")
      .select("published,catalog,rights")
      .eq("id", key)
      .single()
      .throwOnError();
    if (
      state.published ||
      (state.catalog && state.rights === false) ||
      JSON.stringify(latest.payload) !== JSON.stringify(row)
    )
      return { ...stats, message: "Promjena tijekom obrade. Provjeri naslov." };
    const { error } = await client.rpc("publish_catalog", {
      k: key,
      entry: draft,
      actor,
    });
    if (error) return { ...stats, message: "Objava nije uspjela." };
  }
  const published = !live.published;
  const drive = new Set(
    chosen.filter((v) => v.provider === "drive").map((v) => v.url),
  );
  if (!drive.size) return { ...stats, published, downloads: 0 };
  const sources = await client
    .from("video_sources")
    .select("id,url")
    .eq("variant", key)
    .eq("provider", "drive")
    .eq("status", "Dostupan")
    .is("trashed_at", null);
  const targets = (sources.data || []).filter((s) => drive.has(s.url));
  const grants = targets.length
    ? await client.from("offline_permissions").upsert(
        targets.map((s) => ({ source_id: s.id, approved_by: actor })),
        { ignoreDuplicates: true },
      )
    : null;
  const downloads = grants?.error ? 0 : targets.length;
  await client.from("audit_logs").insert({
    admin_id: actor,
    action: "Grupna obrada " + key + " · preuzimanja " + downloads,
  });
  return {
    ...stats,
    published,
    downloads,
    message: downloads < drive.size ? "Provjeri dozvole preuzimanja." : "",
  };
}
