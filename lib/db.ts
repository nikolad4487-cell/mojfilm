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
    .select("catalog")
    .eq("published", true)
    .eq("rights", true)
    .order("updated_at", { ascending: false });
  if (error) throw Error("Katalog nije dostupan");
  return data
    .map((r) => r.catalog as Film)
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
