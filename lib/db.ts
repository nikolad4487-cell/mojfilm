import { imageLinks } from "./images";
import { createClient } from "@supabase/supabase-js";
import { demo, type Film } from "./catalog";
export function settings() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  const local =
    !process.env.VERCEL &&
    !url &&
    !key &&
    !!process.env.PRIVATE_DIR &&
    !!process.env.LOCAL_ADMIN_TOKEN;
  return { url, key, local };
}
export function db() {
  const { url, key } = settings();
  return url && key
    ? createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
}
export async function catalog(): Promise<Film[]> {
  const client = db();
  if (!client) return process.env.VERCEL ? [] : demo;
  const { data, error } = await client
    .from("titles")
    .select("id,catalog")
    .eq("published", true)
    .eq("rights", true)
    .order("updated_at", { ascending: false });
  if (error) throw Error("Katalog nije dostupan");
  const approved = new Set(await downloads(client));
  const images = await imageLinks(
    client,
    data.map((r) => r.id),
  );
  return data
    .map((r) => {
      const f = r.catalog as Film;
      const link = (slot: string) => images[r.id + "/" + slot + ".webp"];
      return {
        ...f,
        id: r.id,
        poster: link("poster") || f.poster,
        originalPoster: f.poster,
        banner: link("banner") || f.banner,
        episodes: f.episodes.map((e) => ({
          ...e,
          offline: approved.has(r.id + ":" + e.url),
          thumbnail:
            link(e.season + "-" + e.number) ||
            e.thumbnail ||
            (e.url.includes("youtube-nocookie.com/embed/")
              ? "https://i.ytimg.com/vi/" +
                e.url.split("/").pop() +
                "/hqdefault.jpg"
              : undefined),
        })),
      };
    })
    .map((f) => ({
      ...f,
      art: -1,
      episodes: f.episodes.filter((e) =>
        /^https:\/\/(drive\.google\.com\/file\/d\/[\w-]+\/preview|www\.youtube-nocookie\.com\/embed\/[\w-]{11})$/.test(
          e.url,
        ),
      ),
    }))
    .filter(
      (f) => f.episodes.length && /^\/[\w-]+\/[\w-]+\/[\w-]+\/$/.test(f.path),
    );
}

export async function downloads(client: NonNullable<ReturnType<typeof db>>) {
  const keys: string[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client
      .from("video_sources")
      .select("variant,url,offline_permissions!inner(source_id)")
      .eq("provider", "drive")
      .is("trashed_at", null)
      .order("id")
      .range(offset, offset + 499);
    if (error || !data) return [];
    keys.push(...data.map((x) => x.variant + ":" + x.url));
    if (data.length < 500) return keys;
  }
}
