import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  defaultFlimko,
  flimkoKey,
  parseFlimko,
  type PublicFlimko,
} from "./flimko";
import { emptySocialLinks, parseSocialLinks, socialKey } from "./social-links";
import { defaults, holidayKey, parseSchedule } from "./holidays";
import { numbering } from "./numbering";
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
  const [choices, offline] = await Promise.all([
    numberChoices(client),
    downloads(client),
  ]);
  const approved = new Set(offline);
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
    .map((f) => ({ ...f, episodes: numbering(f.id, f, choices).episodes }))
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

export async function numberChoices(
  client: NonNullable<ReturnType<typeof db>>,
) {
  const choices = new Map<string, boolean>();
  const { data, error } = await client
    .from("settings")
    .select("key,value")
    .like("key", "numbering:%");
  if (error) throw error;
  for (const item of data ?? [])
    if (typeof item.value?.corrected === "boolean")
      choices.set(item.key, item.value.corrected);
  return choices;
}

// Odredište je lokalna putanja, nikad vanjska adresa.
export async function redirectedPath(
  path: string,
): Promise<string | undefined> {
  const client = db();
  if (!client) return;
  const { data, error } = await client
    .from("redirects")
    .select("destination")
    .eq("path", path)
    .maybeSingle();
  if (
    !error &&
    typeof data?.destination === "string" &&
    /^\/[\w-]+\/[\w-]+\/[\w-]+\/$/.test(data.destination)
  )
    return data.destination;
}

export async function holidaySettings(client = db()) {
  if (!client) return defaults;
  const { data, error } = await client
    .from("settings")
    .select("value")
    .eq("key", holidayKey)
    .maybeSingle();
  if (error) return null;
  return data ? parseSchedule(data.value) : defaults;
}

export async function socialSettings(client = db()) {
  if (!client) {
    if (!settings().local) return emptySocialLinks;
    try {
      return parseSocialLinks(
        JSON.parse(
          await readFile(
            join(process.env.PRIVATE_DIR!, "social-links.json"),
            "utf8",
          ),
        ),
      );
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === "ENOENT"
        ? emptySocialLinks
        : null;
    }
  }
  const { data, error } = await client
    .from("settings")
    .select("value")
    .eq("key", socialKey)
    .maybeSingle();
  if (error) return null;
  return data ? parseSocialLinks(data.value) : emptySocialLinks;
}

export async function flimkoSettings(client = db()) {
  if (!client) {
    if (!settings().local) return defaultFlimko;
    try {
      return parseFlimko(
        JSON.parse(
          await readFile(join(process.env.PRIVATE_DIR!, "flimko.json"), "utf8"),
        ),
      );
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === "ENOENT"
        ? defaultFlimko
        : null;
    }
  }
  const { data, error } = await client
    .from("settings")
    .select("value")
    .eq("key", flimkoKey)
    .maybeSingle();
  if (error) return null;
  return data ? parseFlimko(data.value) : defaultFlimko;
}
export async function publicFlimko(): Promise<PublicFlimko> {
  const client = db(),
    config = await flimkoSettings(client);
  return {
    enabled: config?.enabled ?? false,
    greeting: config?.greeting || defaultFlimko.greeting,
    aiAvailable: !!(
      client &&
      config?.enabled &&
      config.gemini &&
      config.dailyLimit > 0 &&
      process.env.GEMINI_API_KEY?.trim()
    ),
  };
}
