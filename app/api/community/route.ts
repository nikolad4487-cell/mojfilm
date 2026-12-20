import { cookies } from "next/headers";
import { db } from "../../../lib/db";
import type { Session } from "@supabase/supabase-js";
import { forumApi } from "../../../lib/forum-server";
import { repairLegacyForumAuthors } from "../../../lib/forum-authors";
import {
  accountDisplayName,
  accountMetadata,
  parseAccount,
  readAccount,
} from "../../../lib/account";

const limits = new Map<string, number[]>();
function allow(key: string, max: number) {
  const now = Date.now();
  if (limits.size > 5000)
    for (const [k, v] of limits) if (v.at(-1)! < now - 60000) limits.delete(k);
  const recent = (limits.get(key) || []).filter((n) => n > now - 60000);
  if (recent.length >= max) return false;
  limits.set(key, [...recent, now]);
  return true;
}
const reply = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const uuid = (s: unknown) =>
  typeof s === "string" &&
  /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
export async function POST(req: Request) {
  const origin = URL.parse(req.headers.get("origin") || "");
  if (
    !origin ||
    origin.host !== req.headers.get("host") ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 20000
  )
    return fail("Nedopušten zahtjev.", 403);
  const client = db();
  if (!client)
    return fail("Za korisničke račune i rasprave potreban je Supabase.", 503);
  try {
    const b = await req.json();
    if (!b || typeof b !== "object" || Array.isArray(b))
      return fail("Neispravan zahtjev.");
    const { action, title, topic } = b;
    const ip = req.headers.get("x-real-ip") || "local";
    const jar = await cookies();
    const options = {
      path: "/api/community/",
      httpOnly: true,
      secure: !!process.env.VERCEL || origin.protocol === "https:",
      sameSite: "lax" as const,
    };
    function persist(s: Session | null) {
      jar.set("viewer-access", s?.access_token || "", {
        ...options,
        maxAge: s ? Math.max(1, s.expires_in - 60) : 0,
      });
      jar.set("viewer-refresh", s?.refresh_token || "", {
        ...options,
        maxAge: s ? 31536000 : 0,
      });
    }
    let token = jar.get("viewer-access")?.value;
    const refresh = jar.get("viewer-refresh")?.value;
    if (action === "login" || action === "register") {
      if (!allow("auth" + ip, 12))
        return fail("Pričekaj minutu prije novog pokušaja.", 429);
      const { email, password, name } = b;
      if (
        typeof email !== "string" ||
        !email.includes("@") ||
        typeof password !== "string" ||
        !password
      )
        return fail("Unesi e-poštu i lozinku.");
      const auth = db()!.auth;
      if (action === "register") {
        const nickname = typeof name === "string" ? name.trim() : "";
        if (
          (nickname && !/^[-\p{L}\p{N}_ ]{2,30}$/u.test(nickname)) ||
          password.length < 8
        )
          return fail(
            "Provjeri nadimak (2 do 30 slova ili brojeva) i lozinku (barem 8 znakova).",
          );
        const preferences = parseAccount({
          firstName: b.firstName ?? "",
          lastName: b.lastName ?? "",
          marketing: b.marketing === true,
        });
        if (!preferences) return fail("Provjeri ime i prezime.");
        if (!preferences.firstName && !preferences.lastName && !nickname)
          return fail("Unesi ime i prezime ili javni nadimak.");
        const { data, error } = await auth.signUp({
          email,
          password,
          options: {
            data: { nickname, ...accountMetadata(preferences) },
          },
        });
        if (error)
          return fail(
            "Registracija nije uspjela. Provjeri podatke ili pokušaj kasnije.",
          );
        if (!data.session)
          return reply({
            message: "Provjeri e-poštu za potvrdu računa, zatim se prijavi.",
          });
        persist(data.session);
      } else {
        const { data, error } = await auth.signInWithPassword({
          email,
          password,
        });
        if (error || !data.session)
          return fail("Provjeri e-poštu, lozinku i potvrdu računa.", 401);
        persist(data.session);
      }
      return reply({ ok: true });
    }
    if (!token && refresh) {
      const { data, error } = await db()!.auth.refreshSession({
        refresh_token: refresh,
      });
      if (
        error &&
        (!error.status || error.status >= 500 || error.status === 429) &&
        action !== "logout"
      )
        return fail("Obnova prijave nije uspjela.", 503);
      persist(data.session);
      token = data.session?.access_token;
    }
    if (action === "logout") {
      persist(null);
      if (token) await client.auth.admin.signOut(token, "local");
      return reply({ ok: true });
    }
    const user = token ? (await client.auth.getUser(token)).data.user : null;
    const uid = user?.id;
    if (!allow("api" + (uid || ip), 120))
      return fail("Previše zahtjeva. Pričekaj minutu.", 429);
    const metadata = user?.user_metadata ?? {};
    let profileName: unknown;
    let profileRead = false;
    async function legacyName(candidate: Record<string, unknown>) {
      const current = readAccount(candidate);
      if (uid && !current.firstName && !current.lastName && !profileRead) {
        const { data } = await client!
          .from("profiles")
          .select("display_name")
          .eq("user_id", uid)
          .maybeSingle();
        profileName = data?.display_name;
        profileRead = true;
      }
    }
    await legacyName(metadata);
    const author = accountDisplayName(metadata, profileName);
    if (typeof action === "string" && action.startsWith("forum-"))
      return forumApi(client, b, { uid, author, ip, allow });
    if (action === "session") {
      if (!uid) return reply({ name: null });
      const { data } = await client
        .from("favorites")
        .select("title_id")
        .eq("user_id", uid)
        .throwOnError();
      return reply({ name: author, list: data.map((r) => r.title_id) });
    }
    if (action !== "read" && !uid) return fail("Prijavi se za nastavak.", 401);
    if (action === "account-repair-forum-author" && uid) {
      if (!allow("repair-author:" + uid, 5))
        return fail("Pričekaj minutu prije ponovnog ispravka.", 429);
      const repaired = await repairLegacyForumAuthors(client, uid, author);
      if (!repaired)
        return fail("Najprije spremi svoje ime u postavkama računa.");
      return reply({ ok: true, ...repaired, displayName: author });
    }
    if ((action === "account" || action === "account-update") && user) {
      if (action === "account")
        return reply({
          ...readAccount(metadata, profileName),
          displayName: author,
          email: user.email || "",
        });
      if (!allow("account-update" + uid, 10))
        return fail("Pričekaj minutu prije ponovnog spremanja.", 429);
      const preferences = parseAccount(b);
      if (!preferences)
        return fail("Provjeri ime, prezime i postavku promotivnih poruka.");
      const nextMetadata = {
        ...metadata,
        ...accountMetadata(preferences, metadata),
      };
      const { error } = await client.auth.admin.updateUserById(user.id, {
        user_metadata: nextMetadata,
      });
      if (error) return fail("Spremanje nije uspjelo. Pokušaj ponovno.", 503);
      await legacyName(nextMetadata);
      return reply({
        ok: true,
        ...readAccount(nextMetadata, profileName),
        displayName: accountDisplayName(nextMetadata, profileName),
        email: user.email || "",
      });
    }

    if (title !== undefined) {
      if (typeof title !== "string" || !/^[a-f0-9]{64}$/.test(title))
        return fail("Nepoznat naslov.");
      const { data } = await client
        .from("titles")
        .select("id")
        .eq("id", title)
        .eq("published", true)
        .eq("rights", true)
        .maybeSingle()
        .throwOnError();
      if (!data) return fail("Naslov nije dostupan.", 404);
    }
    if (topic !== undefined && (!uuid(topic) || title))
      return fail("Nepoznata tema.");
    if (action === "save" && title && typeof b.saved === "boolean") {
      const row = { title_id: title, user_id: uid };
      await (
        b.saved
          ? client.from("favorites").upsert(row)
          : client.from("favorites").delete().match(row)
      ).throwOnError();
      return reply({ ok: true });
    }
    if (action === "vote" && title && [-1, 0, 1].includes(b.vote)) {
      const row = { title_id: title, user_id: uid };
      await (
        b.vote
          ? client.from("reactions").upsert({ ...row, vote: b.vote })
          : client.from("reactions").delete().match(row)
      ).throwOnError();
      return reply({ ok: true });
    }
    if (action === "post") {
      if (!allow("post" + uid, 10))
        return fail("Pričekaj minutu prije nove objave.", 429);
      const body = typeof b.body === "string" ? b.body.trim() : "";
      const subject = typeof b.subject === "string" ? b.subject.trim() : "";
      if (
        !body ||
        body.length > 3000 ||
        (!title && !topic && (!subject || subject.length > 150))
      )
        return fail("Provjeri naslov i tekst objave.");
      const row = { user_id: uid, author, body };
      if (title || topic)
        await client
          .from("comments")
          .insert({ ...row, title_id: title, topic_id: topic })
          .throwOnError();
      else
        await client
          .from("topics")
          .insert({ ...row, subject })
          .throwOnError();
      return reply({ ok: true });
    }
    const admin =
      uid &&
      !!(
        await client
          .from("roles")
          .select("role")
          .eq("user_id", uid)
          .eq("role", "admin")
          .maybeSingle()
      ).data;
    if (action === "remove" && uuid(b.id)) {
      const q = client
        .from(b.isTopic === true ? "topics" : "comments")
        .delete()
        .eq("id", b.id);
      await (admin ? q : q.eq("user_id", uid))
        .select("id")
        .single()
        .throwOnError();
      return reply({ ok: true });
    }
    if (action !== "read") return fail("Nepoznat zahtjev.");
    const offset =
      Number.isSafeInteger(b.offset) && b.offset >= 0 ? b.offset : 0;
    const fields = "id,user_id,author,body,created_at";
    const q =
      title || topic
        ? client
            .from("comments")
            .select(fields)
            .eq(title ? "title_id" : "topic_id", title || topic)
        : client
            .from("topics")
            .select("id,user_id,author,body,created_at,subject");
    const { data } = await q
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + 20)
      .throwOnError();
    const rows = data.slice(0, 20).map(({ user_id, ...rest }) => ({
      ...rest,
      canDelete: admin || user_id === uid,
    }));
    const counts = [0, 0];
    let mine = 0;
    if (title) {
      for (const [i, vote] of [1, -1].entries()) {
        const { count } = await client
          .from("reactions")
          .select("vote", { count: "exact", head: true })
          .match({ title_id: title, vote })
          .throwOnError();
        counts[i] = count || 0;
      }
      if (uid)
        mine =
          (
            await client
              .from("reactions")
              .select("vote")
              .match({ title_id: title, user_id: uid })
              .maybeSingle()
              .throwOnError()
          ).data?.vote || 0;
    }
    return reply({ rows, more: data.length > 20, counts, mine });
  } catch {
    return fail("Zahtjev nije uspio. Provjeri vezu ili pokušaj ponovno.", 503);
  }
}
