import { parseFlimko, flimkoKey } from "../../../lib/flimko";
import { currentFlimkoUsage } from "../../../lib/flimko-server";
import { parseSocialLinks, socialKey } from "../../../lib/social-links";
import { parseSchedule, holidayKey } from "../../../lib/holidays";
import {
  folderId,
  readSeasonFolder,
  seasonPlan,
} from "../../../lib/season-folder";
import {
  roundedMinutes,
  renewDriveToken,
  durationReader,
} from "../../../lib/drive-duration";
import { editTitle, revision } from "../../../lib/editor";
import { numbering } from "../../../lib/numbering";
import { automate } from "../../../lib/automatic";
import { manualDraft } from "../../../lib/manual";
import { purgeHidden, removeItem } from "../../../lib/delete";
import { inspectDrive } from "../../../lib/drive-review";
import { cookies } from "next/headers";
import type { Session } from "@supabase/supabase-js";
import { entry, batchProblem, eligible } from "../../../lib/publish";
import {
  stageImage,
  finishImage,
  saveImage,
  imageLinks,
} from "../../../lib/images";
import { parse, type Report } from "../../../lib/wxr";
import { verify } from "../../../lib/check";
import {
  holidaySettings,
  socialSettings,
  flimkoSettings,
  db,
  settings,
  downloads,
  numberChoices,
} from "../../../lib/db";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { join } from "node:path";
export const maxDuration = 60;
const logins = new Map<string, number[]>();
const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
type Row = Report["rows"][number];
export async function POST(req: Request) {
  const fail = (error: string, status = 400) => reply({ error }, status);
  const origin = req.headers.get("origin");
  if (!origin || URL.parse(origin)?.host !== req.headers.get("host"))
    return fail("Nedopušten zahtjev", 403);
  const action = new URL(req.url).searchParams.get("action");
  const jar = await cookies();
  const options = {
    httpOnly: true,
    secure: !!process.env.VERCEL || origin.startsWith("https:"),
    sameSite: "strict" as const,
    path: "/api/import/",
  };
  function clear() {
    for (const name of ["mf-access", "mf-refresh"])
      jar.set(name, "", { ...options, maxAge: 0 });
  }
  const client = db();
  const refresh = jar.get("mf-refresh")?.value;
  let token = client
    ? jar.get("mf-access")?.value
    : req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (action === "logout") {
    clear();
    if (client)
      try {
        if (!token && refresh)
          token = (await db()!.auth.refreshSession({ refresh_token: refresh }))
            .data.session?.access_token;
        if (token) await client.auth.admin.signOut(token, "local");
      } catch {
        /* Kolačići se brišu i kada Supabase nije dostupan. */
      }
    return reply({ ok: true });
  }
  const ip =
    (action === "automate" ? "auto:" : action === "minutes" ? "minutes:" : "") +
    (req.headers.get("x-real-ip") || "local");
  const now = Date.now(),
    recent = (logins.get(ip) || []).filter((n) => now - n < 60000);
  if (recent.length >= 25) return fail("Pokušajte ponovno za minutu.", 429);
  logins.set(ip, [...recent, now]);
  let session: Session | null = null;
  if (client && !token && refresh && action !== "login") {
    const { data, error } = await db()!.auth.refreshSession({
      refresh_token: refresh,
    });
    if (error && (!error.status || error.status >= 500 || error.status === 429))
      return fail("Obnova prijave privremeno nije dostupna.", 503);
    session = data.session;
    if (!session) clear();
    token = session?.access_token;
  }
  if (action === "login") {
    if (!client) return fail("Supabase nije povezan.", 503);
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 8192
    )
      return fail("Neispravan zahtjev.");
    try {
      const { email, password } = await req.json();
      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email ||
        !password
      )
        return fail("Unesite e-poštu i lozinku.");
      // Odvojena sesija kako prijava ne bi promijenila ovlasti klijenta za provjeru uloge.
      const { data, error } = await db()!.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.session)
        return fail("Provjerite e-poštu, lozinku i potvrdu računa.", 401);
      session = data.session;
      token = session.access_token;
    } catch {
      return fail("Supabase prijava nije dostupna.", 503);
    }
  }
  if (!token) return fail("Potrebna je prijava.", 401);
  const dir = process.env.PRIVATE_DIR;
  let actor = "lokalno";
  if (client) {
    const {
      data: { user },
    } = await client.auth.getUser(token);
    if (!user) return fail("Prijava je istekla.", 401);
    const { data } = await client
      .from("roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) return fail("Potrebna je administratorska uloga.", 403);
    if (session) {
      jar.set("mf-access", session.access_token, {
        ...options,
        maxAge: Math.max(1, session.expires_in - 60),
      });
      jar.set("mf-refresh", session.refresh_token, {
        ...options,
        maxAge: 400 * 86400,
      });
    }
    if (action === "login") return reply({ ok: true });
    actor = user.id;
  } else {
    const secret = process.env.LOCAL_ADMIN_TOKEN;
    if (
      !settings().local ||
      !dir ||
      !secret ||
      secret.length < 32 ||
      Buffer.byteLength(secret) !== Buffer.byteLength(token) ||
      !timingSafeEqual(Buffer.from(secret), Buffer.from(token))
    )
      return fail("Pristup odbijen.", 403);
  }

  try {
    const path = join(dir || "/tmp", "skice.json");
    async function loadRows(): Promise<Row[]> {
      if (client) {
        const { data, error } = await client
          .from("migration_records")
          .select("payload");
        if (error) throw error;
        return data.map((d) => d.payload);
      }
      try {
        return JSON.parse(await readFile(path, "utf8")).rows;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw e;
      }
    }
    async function downloadState() {
      if (!client) return {};
      const setting = await client
        .from("settings")
        .select("value")
        .eq("key", "drive_offline_auto")
        .maybeSingle();
      return {
        offline: await downloads(client),
        automatic: setting.data ? !!setting.data.value : null,
      };
    }
    if (action === "rights") {
      if (!client) return fail("Potreban je Supabase.");
      const { key, version, withdraw, reference } = await req.json();
      if (
        typeof key !== "string" ||
        !/^[a-f0-9]{64}$/.test(key) ||
        typeof withdraw !== "boolean" ||
        typeof version !== "string"
      )
        return fail("Provjeri naslov.");
      const { data: live, error } = await client
        .from("titles")
        .select("catalog,updated_at")
        .match({ id: key, published: true, rights: true })
        .maybeSingle();
      const row = (await loadRows()).find((r) => r.key === key);
      if (
        error ||
        !live?.catalog ||
        !row ||
        revision(row, live.catalog) !== version
      )
        return fail("Naslov je promijenjen. Osvježi popis.", 409);
      if (withdraw) {
        const result = await client
          .from("titles")
          .update({
            published: false,
            rights: false,
            updated_at: new Date().toISOString(),
          })
          .match({ id: key, published: true, updated_at: live.updated_at })
          .select("id")
          .single();
        if (result.error)
          return fail("Povlačenje nije uspjelo. Osvježi popis.", 409);
      } else {
        if (
          typeof reference !== "string" ||
          reference.trim().length < 3 ||
          reference.length > 120 ||
          /[<>@]|:\/\//.test(reference)
        )
          return fail("Unesi internu oznaku dokumenta bez poveznica i adresa.");
        const result = await client
          .from("settings")
          .upsert({
            key: "license:" + key,
            value: {
              version,
              reference: reference.trim(),
              actor,
              at: new Date().toISOString(),
            },
          });
        if (result.error) return fail("Oznaka nije spremljena.", 503);
      }
      const log = await client
        .from("audit_logs")
        .insert({
          admin_id: actor,
          action: (withdraw ? "Povlačenje objave " : "Evidencija prava ") + key,
        });
      return reply({
        message:
          (withdraw ? "Naslov je povučen u skice." : "Oznaka je spremljena.") +
          (log.error ? " Upis u dnevnik nije uspio." : ""),
      });
    }
    if (action === "list" || (action === "numbering" && client)) {
      const rows = await loadRows();
      const live = client
        ? await client.from("titles").select("id,catalog").eq("published", true)
        : null;
      if (live?.error) throw live.error;
      const choices = client
        ? await numberChoices(client)
        : new Map<string, boolean>();
      const review =
        live?.data.flatMap((t) =>
          t.catalog?.episodes ? numbering(t.id, t.catalog, choices).review : [],
        ) ?? [];
      if (action === "numbering" && client) {
        if (Number(req.headers.get("content-length")) > 1024)
          return fail("Prevelik zahtjev.");
        const { key, corrected } = await req.json();
        const item = review.find((r) => r.key === key);
        if (!item || typeof corrected !== "boolean")
          return fail("Osvježi popis epizoda.", 409);
        const { error } = await client
          .from("settings")
          .upsert({ key, value: { corrected, actor } });
        if (error) throw error;
        item.corrected = corrected;
        return reply({ review, message: "Prikaz brojeva je spremljen." });
      }
      const byId = new Map(rows.map((row) => [row.key, row]));
      const refs = client
        ? await client
            .from("settings")
            .select("key,value")
            .like("key", "license:%")
        : null;
      if (refs?.error) throw refs.error;
      const documents = new Map(
        (refs?.data ?? []).map((r) => [r.key, r.value]),
      );
      const editing = Object.fromEntries(
        (live?.data ?? []).flatMap(({ id, catalog }) => {
          const row = byId.get(id);
          if (!row || !catalog?.episodes) return [];
          const doc = documents.get("license:" + id);
          const version = revision(row, catalog);
          return [
            [
              id,
              {
                version,
                reference: doc?.version === version ? doc.reference : undefined,
                urls: catalog.episodes.map((e: { url: string }) => e.url),
                year: catalog.year,
                genre: catalog.genre,
                age: catalog.age,
              },
            ],
          ];
        }),
      );
      return reply({
        banners: client ? await holidaySettings(client) : undefined,
        social: await socialSettings(client),
        flimko: await flimkoSettings(client),
        flimkoConfigured: !!(client && process.env.GEMINI_API_KEY?.trim()),
        flimkoUsage: await currentFlimkoUsage(client),
        editing,
        actor,
        review,
        rows,
        ...(client ? await downloadState() : {}),
        published: live?.data.map((t) => t.id) || [],
        images: client
          ? await imageLinks(
              client,
              rows.map((r) => r.key),
            )
          : {},
      });
    }
    if (action === "flimko-settings") {
      if (
        !req.headers.get("content-type")?.startsWith("application/json") ||
        Number(req.headers.get("content-length")) > 8192
      )
        return fail("Neispravan zahtjev.");
      const body = await req.text();
      if (Buffer.byteLength(body) > 8192) return fail("Prevelik zahtjev.", 413);
      let value;
      try {
        value = parseFlimko(JSON.parse(body));
      } catch {
        return fail("Neispravne postavke Filmka.");
      }
      if (!value) return fail("Provjeri postavke Filmka.");
      if (client) {
        const { error } = await client
          .from("settings")
          .upsert({ key: flimkoKey, value });
        if (error) return fail("Spremanje Filmka nije uspjelo.", 503);
        await client
          .from("audit_logs")
          .insert({ admin_id: actor, action: "Promjena postavki Filmka" });
      } else {
        await mkdir(dir!, { recursive: true, mode: 0o700 });
        const target = join(dir!, "flimko.json"),
          tmp = target + randomUUID();
        await writeFile(tmp, JSON.stringify(value), { mode: 0o600 });
        await rename(tmp, target);
      }
      return reply({ flimko: value });
    }
    if (action === "social-links") {
      if (
        !req.headers.get("content-type")?.startsWith("application/json") ||
        Number(req.headers.get("content-length")) > 8192
      )
        return fail("Neispravan zahtjev.");
      const body = await req.text();
      if (Buffer.byteLength(body) > 8192) return fail("Prevelik zahtjev.", 413);
      let value;
      try {
        value = parseSocialLinks(JSON.parse(body));
      } catch {
        return fail("Neispravne poveznice.");
      }
      if (!value)
        return fail(
          "Provjeri HTTPS poveznice za Facebook, Instagram i TikTok.",
        );
      if (client) {
        const { error } = await client
          .from("settings")
          .upsert({ key: socialKey, value });
        if (error) return fail("Spremanje društvenih mreža nije uspjelo.", 503);
        await client.from("audit_logs").insert({
          admin_id: actor,
          action: "Promjena poveznica društvenih mreža",
        });
      } else {
        await mkdir(dir!, { recursive: true, mode: 0o700 });
        const target = join(dir!, "social-links.json");
        const tmp = target + randomUUID();
        await writeFile(tmp, JSON.stringify(value), { mode: 0o600 });
        await rename(tmp, target);
      }
      return reply({ social: value });
    }
    const size = Number(req.headers.get("content-length"));
    if (!size || size > 4100000)
      return fail("Dopušteno je ukupno 4 MB XML podataka.", 413);
    const migration =
      "U Supabase SQL Editoru prvo pokreni 002_delete_catalog.sql.";
    if (action === "banners" && client) {
      if (size > 1024) return fail("Prevelik zahtjev.");
      const value = parseSchedule(await req.json().catch(() => null));
      if (!value)
        return fail("Provjeri datume. Završetak ne smije biti prije početka.");
      const { error } = await client
        .from("settings")
        .upsert({ key: holidayKey, value });
      if (error) return fail("Spremanje čestitki nije uspjelo.", 503);
      await client.from("audit_logs").insert({
        admin_id: actor,
        action: "Promjena blagdanskih čestitki " + JSON.stringify(value),
      });
      return reply({ ok: true });
    }
    if (action === "minutes" && client) {
      if (size > 16000) return fail("Prevelik zahtjev.");
      const driveMinutes = durationReader();
      if (!driveMinutes)
        return fail(
          "Na Vercelu postavi GOOGLE_DRIVE_API_KEY za Google Drive API i ponovno objavi aplikaciju.",
        );
      const { items, overwrite } = (await req.json()) as {
        items: { key: string; index: number; url: string; duration?: number }[];
        overwrite: boolean;
      };
      if (
        !Array.isArray(items) ||
        !items.length ||
        items.length > 10 ||
        typeof overwrite !== "boolean" ||
        items.some(
          (x) =>
            !x ||
            typeof x.key !== "string" ||
            !/^[a-f0-9]{64}$/.test(x.key) ||
            !Number.isInteger(x.index) ||
            x.index < 0,
        )
      )
        return fail("Provjeri popis videa.");
      const { data, error } = await client
        .from("migration_records")
        .select("payload")
        .in(
          "id",
          items.map((x) => x.key),
        );
      if (error) return fail("Dohvat naslova nije uspio.");
      const rows = new Map<string, Row>(
        data.map((x) => [x.payload.key, x.payload]),
      );
      const requests = new Map<
        string,
        ReturnType<NonNullable<typeof driveMinutes>>
      >();
      const results = await Promise.all(
        items.map(async ({ key, index, url, duration }) => {
          const video = rows.get(key)?.videos[index];
          const id = key + ":" + index;
          if (
            !video ||
            video.provider !== "drive" ||
            !eligible(video) ||
            video.url !== url ||
            video.duration !== duration ||
            (!overwrite && video.duration)
          )
            return { id, error: "Izvor je promijenjen ili nedostupan." };
          const file = url.split("/")[5];
          if (!requests.has(file)) requests.set(file, driveMinutes(file));
          const meta = await requests.get(file)!;
          if (!meta.minutes) return { id, error: meta.error };
          return { id, key, index, video, ...meta };
        }),
      );
      const changes = results.filter((r) => "minutes" in r);
      const saved = changes.length
        ? await client.rpc("save_drive_minutes", {
            items: changes,
            actor,
            overwrite,
          })
        : { data: [], error: null };
      if (saved.error)
        return fail(
          saved.error.code === "PGRST202"
            ? "U Supabase SQL Editoru pokreni 008_drive_minutes.sql."
            : "Spremanje trajanja nije uspjelo.",
        );
      return reply({
        results: results.map((r) => ({
          id: r.id,
          minutes: "minutes" in r ? r.minutes : undefined,
          seconds: "seconds" in r ? r.seconds : undefined,
          error:
            r.error ||
            (!saved.data.includes(r.id)
              ? "Preskočeno zbog postojećeg trajanja ili promjene izvora."
              : undefined),
        })),
      });
    }
    if (action === "downloads" && client) {
      const { operation, confirmed } = await req.json();
      if (
        !["existing", "all", "enable", "stop", "clear"].includes(operation) ||
        confirmed !== true
      )
        return fail("Potvrdi odabir.");
      const { data, error } = await client.rpc("manage_downloads", {
        operation,
        actor,
        confirmed,
      });
      if (error)
        return fail(
          "Promjena nije uspjela. Provjeri je li pokrenut 005_offline.sql.",
          409,
        );
      return reply({
        ...(await downloadState()),
        message:
          operation === "clear"
            ? "Ukinutih dozvola: " + data
            : operation === "stop"
              ? "Automatsko odobravanje je isključeno."
              : operation === "enable"
                ? "Automatsko odobravanje je uključeno."
                : "Novih dozvola: " + data,
      });
    }
    if (action === "offline" && client) {
      const { key, url, approved } = await req.json();
      if (
        typeof key !== "string" ||
        typeof url !== "string" ||
        typeof approved !== "boolean" ||
        !/^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/preview$/.test(url)
      )
        return fail("Provjeri izvor.");
      const { data } = await client
        .from("video_sources")
        .select("id")
        .match({ variant: key, url, provider: "drive" });
      if (!data?.length) return fail("Izvor nije pronađen.");
      const table = client.from("offline_permissions");
      const { error } = approved
        ? await table.upsert(
            data.map((v) => ({ source_id: v.id, approved_by: actor })),
          )
        : await table.delete().in(
            "source_id",
            data.map((v) => v.id),
          );
      if (error) return fail("Provjeri migraciju 004_community.sql.");
      await client.from("audit_logs").insert({
        admin_id: actor,
        action:
          (approved ? "Dopušteno" : "Ukinuto") +
          " preuzimanje " +
          key +
          " " +
          url,
      });
      return reply({ ok: true });
    }
    if (action === "edit") {
      if (!client) return fail("Potreban je Supabase.");
      const body = await req.json();
      if (typeof body?.key !== "string" || !/^([a-f0-9]{64})$/.test(body.key))
        return fail("Provjeri naslov.");
      const row = (await loadRows()).find((r) => r.key === body.key);
      const { data, error } = await client
        .from("titles")
        .select("catalog")
        .eq("id", body.key)
        .eq("published", true)
        .eq("rights", true)
        .maybeSingle();
      if (error) return fail("Dohvat objave nije uspio.", 503);
      if (
        !row ||
        !data?.catalog ||
        revision(row, data.catalog) !== body.version
      )
        return fail(
          "Objava se promijenila. Osvježi popis i provjeri izmjene.",
          409,
        );
      let update;
      try {
        update = editTitle(row, data.catalog, body, eligible);
      } catch (e) {
        return fail(e instanceof Error ? e.message : "Provjeri unos.");
      }
      const changedPath = update.catalog.path !== data.catalog.path;
      const changedVariant =
        update.draft.language !== row.language ||
        update.draft.translation !== row.translation;
      const saved = await client.rpc(
        changedVariant
          ? "edit_cartoon_variant"
          : changedPath
            ? "edit_published_slug"
            : "edit_published",
        {
          k: row.key,
          original: row,
          previous: data.catalog,
          draft: update.draft,
          catalog_new: update.catalog,
          actor,
        },
      );
      if (saved.error)
        return fail(
          saved.error.code === "PGRST202"
            ? changedVariant
              ? "Za promjenu jezika ili prijevoda pokreni 010_cartoon_variant.sql u Supabase SQL Editoru."
              : changedPath
                ? "Za promjenu poveznice pokreni 007_title_links.sql u Supabase SQL Editoru."
                : "Prije prvog uređivanja pokreni 006_edit_published.sql u Supabase SQL Editoru."
            : saved.error.code === "23505"
              ? "Poveznica već postoji ili je rezervirana za drugi naslov."
              : saved.error.code === "40001"
                ? "Objava se promijenila. Osvježi popis."
                : "Izmjene nisu spremljene. Provjeri brojeve, dostupnost izvora i status objave.",
          409,
        );
      return reply({ ok: true });
    }
    if (action === "season-folder") {
      if (!client) return fail("Za uvoz je potreban Supabase.");
      if (size > 6000) return fail("Prevelik zahtjev.");
      const body = await req.json();
      const {
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        GOOGLE_DRIVE_REFRESH_TOKEN,
        GOOGLE_DRIVE_ACCESS_TOKEN,
        GOOGLE_DRIVE_API_KEY,
      } = process.env;
      const headers = new Headers();
      if (
        GOOGLE_CLIENT_ID &&
        GOOGLE_CLIENT_SECRET &&
        GOOGLE_DRIVE_REFRESH_TOKEN
      ) {
        try {
          headers.set(
            "Authorization",
            "Bearer " +
              (await renewDriveToken(
                GOOGLE_CLIENT_ID,
                GOOGLE_CLIENT_SECRET,
                GOOGLE_DRIVE_REFRESH_TOKEN,
              )),
          );
        } catch {
          return fail("Obnova Google prijave nije uspjela.");
        }
      } else if (GOOGLE_DRIVE_ACCESS_TOKEN)
        headers.set("Authorization", "Bearer " + GOOGLE_DRIVE_ACCESS_TOKEN);
      else if (GOOGLE_DRIVE_API_KEY)
        headers.set("X-Goog-Api-Key", GOOGLE_DRIVE_API_KEY);
      else return fail("Poveži Google disk putem poslužiteljskih postavki.");
      const rows = await loadRows();
      const row = rows.find((r) => r.key === body.key);
      if (!row) return fail("Osvježi popis naslova.");
      let plan;
      try {
        const id = folderId(String(body.folder));
        plan = seasonPlan(
          row,
          body.season,
          id,
          await readSeasonFolder(id, headers),
          rows,
          body.first,
          body.last,
        );
      } catch (e) {
        return fail(
          e instanceof Error && e.name === "Error"
            ? e.message
            : "Čitanje mape nije uspjelo. Pokušaj ponovno.",
        );
      }
      if (body.preview === true) return reply(plan);
      if (
        body.fingerprint !== plan.fingerprint ||
        !Array.isArray(body.ids) ||
        !body.ids.length ||
        body.ids.length > 20
      )
        return fail("Mapa ili odabir se promijenio. Ponovi pregled.", 409);
      const selected = plan.items.filter(
        (i) => body.ids.includes(i.id) && !i.reason,
      );
      if (selected.length !== body.ids.length)
        return fail(
          "Neke su epizode već spremljene ili se odabir promijenio. Ponovi pregled.",
          409,
        );
      let saved = 0;
      for (const file of selected) {
        const minutes = roundedMinutes(file.ms);
        const draft = manualDraft(
          {
            key: row.key,
            season: String(body.season),
            number: String(file.number),
            video: "https://drive.google.com/file/d/" + file.id + "/preview",
            duration: minutes ? String(minutes) : "",
            name: file.episodeTitle,
          },
          [row],
        );
        const { error } = await client.rpc("add_drive_video", {
          draft,
          fresh: false,
          actor,
        });
        if (error)
          return reply(
            {
              saved,
              error:
                "Uvoz je zaustavljen kod epizode " +
                file.number +
                ". Osvježi pregled prije nastavka.",
            },
            409,
          );
        saved++;
      }
      return reply({ saved });
    }
    if (action === "manual") {
      if (!client) return fail("Potreban je Supabase.");
      if (size > 32000) return fail("Prevelik unos.");
      const body = await req.json();
      const rows = await loadRows();
      let draft: Row;
      try {
        draft = manualDraft(body, rows);
      } catch (e) {
        return fail(e instanceof Error ? e.message : "Provjeri unos.");
      }
      if (!body.key) {
        const reserved = await client
          .from("redirects")
          .select("path")
          .eq("path", draft.path)
          .maybeSingle();
        if (reserved.error)
          return fail("Provjera poveznice nije uspjela.", 503);
        if (reserved.data)
          return fail("Poveznica je rezervirana za postojeći naslov.", 409);
      }
      const { error } =
        !body.key && !draft.videos.length
          ? await client.rpc("import_wxr", {
              entries: [draft],
              stats: { izvor: "Ručna skica bez videa" },
              actor,
            })
          : await client.rpc("add_drive_video", {
              draft,
              fresh: !body.key,
              actor,
            });
      if (error)
        return fail(
          error.code === "23505"
            ? "Naslov, datoteka ili broj epizode već postoji."
            : error.code === "PGRST202"
              ? "Pokreni 003_manual.sql u Supabase SQL Editoru."
              : "Spremanje nije uspjelo. Osvježi popis i provjeri unos.",
        );
      return reply({ key: draft.key });
    }
    if (action === "delete") {
      if (!client) return fail("Potreban je Supabase.", 503);
      const { scope, key, title, video, confirmation } = await req.json();
      const row = (await loadRows()).find(
        (item) => item.key === key && item.title === title,
      );
      if (
        !row ||
        confirmation !== "OBRIŠI" ||
        !["title", "source"].includes(scope)
      )
        return fail("Provjeri odabir i potvrdu.");
      if (scope === "source" && (!video || typeof video.url !== "string"))
        return fail("Odaberi izvor.");
      const result = await removeItem(
        client,
        actor,
        row,
        scope,
        scope === "source" ? video : undefined,
      );
      if (!result.deleted)
        return fail(
          result.missing
            ? migration
            : "Brisanje nije uspjelo. Osvježi popis i provjeri odabir.",
          409,
        );
      return reply(result);
    }
    if (action === "drive-review") {
      const { ids, hideTerms, purge } = await req.json();
      if (hideTerms === true && !client)
        return fail("Potrebna je veza sa Supabaseom.", 503);
      if (
        !Array.isArray(ids) ||
        !ids.length ||
        ids.length > 12 ||
        !ids.every((id) => typeof id === "string" && /^[\w-]{10,150}$/.test(id))
      )
        return fail("Neispravan odabir datoteka.");
      const rows = await loadRows();
      const known = new Set(
        rows.flatMap((r) =>
          r.videos
            .filter((v) => v.provider === "drive" && !v.download)
            .map((v) => v.id),
        ),
      );
      const unique = [...new Set<string>(ids)];
      if (unique.some((id) => !known.has(id)))
        return fail("Nepoznata datoteka.");
      const results = [];
      for (let i = 0; i < unique.length; i += 4)
        results.push(
          ...(await Promise.all(
            unique
              .slice(i, i + 4)
              .map(async (id) => ({ id, ...(await inspectDrive(id)) })),
          )),
        );
      if (purge === true) {
        if (!client || hideTerms === true)
          return fail("Nedopušten način provjere.");
        const deleted = [],
          skipped = [];
        let warnings = 0;
        for (const row of rows)
          for (const v of row.videos) {
            const status = await purgeHidden(
              client,
              actor,
              row,
              v,
              results.find((r) => r.id === v.id),
            );
            if (!status) continue;
            if (status.missing) return fail(migration, 409);
            if (status.warning) warnings++;
            const label =
              row.title + (v.number ? " · S" + v.season + " E" + v.number : "");
            if (status.deleted) deleted.push(label);
            else skipped.push(label);
          }
        return reply({ deleted, skipped, warnings });
      }
      if (hideTerms === true && client) {
        const blocked = new Set(
          results.filter((r) => r.termsBlocked === true).map((r) => r.id),
        );
        const hidden: { key: string; id: string }[] = [];
        const failed: { key: string; id: string }[] = [];
        if (blocked.size) {
          const live = await client
            .from("titles")
            .select("id,catalog")
            .eq("published", true)
            .in(
              "id",
              rows
                .filter((row) => row.videos.some((v) => blocked.has(v.id)))
                .map((row) => row.key),
            );
          if (live.error)
            return fail("Ne mogu provjeriti objavljene naslove.", 503);
          for (const title of live.data) {
            const row = rows.find((r) => r.key === title.id);
            if (!row) continue;
            for (const id of blocked) {
              const link = "https://drive.google.com/file/d/" + id + "/preview";
              if (
                !row.videos.some(
                  (v) =>
                    v.provider === "drive" &&
                    v.id === id &&
                    !v.download &&
                    v.url === link,
                ) ||
                !title.catalog?.episodes?.some(
                  (e: { url: string }) => e.url === link,
                )
              )
                continue;
              const { error } = await client.rpc("apply_check", {
                k: row.key,
                link,
                result: "Ograničen pristup",
              });
              if (error) {
                failed.push({ key: row.key, id });
                continue;
              }
              hidden.push({ key: row.key, id });
              await client.from("audit_logs").insert({
                admin_id: actor,
                action: "Google zabrana · " + row.key + " · " + id,
              });
            }
          }
        }
        return reply({ results, hidden, failed });
      }
      return reply({ results });
    }
    if (action === "hide-drive" && client) {
      const { key, id } = await req.json();
      const row = (await loadRows()).find((r) => r.key === key);
      const video = row?.videos.find(
        (v) => v.id === id && v.provider === "drive" && !v.download,
      );
      if (!video) return fail("Nepoznata datoteka.");
      const { error } = await client.rpc("apply_check", {
        k: key,
        link: video.url,
        result: "Ograničen pristup",
      });
      if (error) return fail("Skrivanje nije uspjelo.", 503);
      await client.from("audit_logs").insert({
        admin_id: actor,
        action: "Skriven Drive izvor " + key + " " + id,
      });
      return reply({ ok: true });
    }
    if (action === "image-start" || action === "image-finish") {
      if (!client || size > 2048) return fail("Provjeri zahtjev za prijenos.");
      const input = await req.json();
      const row = (await loadRows()).find((r) => r.key === input.key);
      if (
        !row ||
        typeof input.slot !== "string" ||
        typeof input.onlyMissing !== "boolean" ||
        !Number.isSafeInteger(input.size) ||
        input.size <= 4000000 ||
        input.size > 50000000 ||
        !["image/png", "image/jpeg", "image/webp"].includes(input.type)
      )
        return fail("Provjeri naslov, format i veličinu do 50 MB.");
      try {
        if (action === "image-start") {
          const id = randomUUID();
          return reply({ id, signedUrl: await stageImage(client, actor, id) });
        }
        if (typeof input.id !== "string" || !/^[a-f0-9-]{36}$/.test(input.id))
          return fail("Neispravan prijenos.");
        return await finishImage(
          client,
          actor,
          input.id,
          input.size,
          input.type,
          row,
          input.slot,
          input.onlyMissing,
        );
      } catch {
        return fail(
          "Prijenos nije uspio. Provjeri privatni spremnik mojfilm-image-uploads i ograničenje u Supabaseu.",
          503,
        );
      }
    }
    if (action === "image") {
      if (!client) return fail("Potrebna je veza sa Supabaseom.");
      const form = await req.formData();
      const file = form.get("image");
      const row = (await loadRows()).find((p) => p.key === form.get("key"));
      if (!row || !(file instanceof File))
        return fail("Odaberite objavu i sliku.");
      try {
        return await saveImage(
          client,
          actor,
          row,
          String(form.get("slot")),
          file,
          form.get("onlyMissing") !== "1",
        );
      } catch {
        return fail(
          "Provjerite privatni spremnik mojfilm-images i raspoloživi prostor u Supabaseu.",
          503,
        );
      }
    }
    if (action === "automate" && client) {
      const { key, offset, expected, confirmed } = await req.json();
      if (
        confirmed !== true ||
        typeof key !== "string" ||
        !/^[a-f0-9]{64}$/.test(key) ||
        !Number.isSafeInteger(offset) ||
        offset < 0 ||
        !Array.isArray(expected)
      )
        return fail("Provjeri odabir i potvrdu.");
      try {
        return reply(await automate(client, actor, key, offset, expected));
      } catch {
        return fail("Provjeri naslov i vezu sa Supabaseom.", 503);
      }
    }
    if (action === "batch") {
      if (!client) return fail("Potrebna je veza sa Supabaseom.");
      const { keys, rights, verified } = await req.json();
      if (
        rights !== true ||
        verified !== true ||
        !Array.isArray(keys) ||
        !keys.length ||
        keys.length > 10 ||
        !keys.every((k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k))
      )
        return fail("Provjerite odabir, prava i reprodukciju.");
      const records = await client
        .from("migration_records")
        .select("payload")
        .in("id", keys);
      if (records.error) return fail("Dohvat skica nije uspio.", 503);
      const results: Record<string, string> = {};
      for (const key of new Set<string>(keys)) {
        const row: Row = records.data.find(
          (r) => r.payload.key === key,
        )?.payload;
        if (!row) {
          results[key] = "Skica nije pronađena.";
          continue;
        }
        const reason = batchProblem(row);
        if (reason) {
          results[key] = reason;
          continue;
        }
        const live = await client
          .from("titles")
          .select("published,rights,catalog")
          .eq("id", key)
          .single();
        if (live.data?.catalog && !live.data.rights) {
          results[key] = "Povučen naslov. Provjeri prava i objavi pojedinačno.";
          continue;
        }
        if (live.error || live.data.published) {
          results[key] = live.error
            ? "Provjera nije uspjela."
            : "Već objavljeno";
          continue;
        }
        const { error } = await client.rpc("publish_catalog", {
          k: key,
          entry: entry(row, row.videos.filter(eligible)),
          actor,
        });
        results[key] = error
          ? "Objava nije uspjela. Provjeri izvore."
          : "Objavljeno";
      }
      return reply({ results });
    }
    if (action === "publish") {
      if (!client) return fail("Objavljivanje zahtijeva Supabase.");
      const { key, ids, rights } = await req.json();
      const row = (await loadRows()).find((p) => p.key === key);
      if (!row || rights !== true || !Array.isArray(ids))
        return fail("Potvrdite prava i izvore.");
      const chosen = row.videos.filter(
        (v, i) => ids.includes(i) && eligible(v),
      );
      if (
        !chosen.length ||
        new Set(chosen.map((v) => v.url)).size !== chosen.length ||
        new Set(chosen.map((v) => v.season + "-" + v.number)).size !==
          chosen.length
      )
        return fail("Odaberite različite i provjerene epizode.");
      const catalog = entry(row, chosen);
      const { error } = await client.rpc("publish_catalog", {
        k: key,
        entry: catalog,
        actor,
      });
      if (error) throw error;
      return reply({ message: "Objava spremljena." });
    }
    const files = (await req.formData()).getAll("xml");
    if (
      !files.length ||
      files.length > 10 ||
      files.some(
        (f) => !(f instanceof File) || !f.name.toLowerCase().endsWith(".xml"),
      )
    )
      return fail("Odaberite do 10 XML datoteka.");
    const report = parse(
      await Promise.all((files as File[]).map((f) => f.text())),
    );
    const existing = await loadRows();
    const matches = report.rows.filter((p) =>
      existing.some((x) => x.key === p.key),
    ).length;
    if (action === "preview") return reply({ ...report, matches });
    if (action !== "save" || !report.rows.length)
      return fail("Nema objava za uvoz.");
    await verify(report);
    if (client) {
      const { error } = await client.rpc("import_wxr", {
        entries: report.rows,
        stats: report.summary,
        actor,
      });
      if (error) throw error;
    } else {
      await mkdir(dir!, { recursive: true, mode: 0o700 });
      const tmp = path + randomUUID();
      const rows = [
        ...existing,
        ...report.rows.filter((p) => !existing.some((x) => x.key === p.key)),
      ];
      await writeFile(tmp, JSON.stringify({ rows }), { mode: 0o600 });
      await rename(tmp, path);
    }
    return reply({
      ...report,
      matches,
      message: "Uvoz dovršen. Dodano skica: " + (report.rows.length - matches),
    });
  } catch {
    return fail("Provjerite WXR format, veličinu i vezu s bazom.");
  }
}
