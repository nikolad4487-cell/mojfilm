import type { SupabaseClient } from "@supabase/supabase-js";
import {
  categoryById,
  forumOffset,
  forumPageSize,
  forumPost,
  forumSorts,
  forumUuid,
  type ForumReply,
  type ForumTopic,
} from "./forum";

const reply = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => reply({ error }, status);
const fields =
  "id,user_id,category,author,subject,body,created_at,pinned,locked,views,reply_count,last_activity,last_author";

type Identity = {
  uid?: string;
  author: string;
  ip: string;
  allow: (key: string, max: number) => boolean;
};
type PrivateTopic = Omit<ForumTopic, "canDelete" | "canEdit"> & {
  user_id: string;
};
type PrivateReply = Omit<ForumReply, "canDelete" | "canEdit"> & {
  user_id: string;
};
function publicRow<T extends { user_id: string }>(
  row: T,
  uid: string | undefined,
  admin: boolean,
) {
  const { user_id, ...safe } = row;
  return {
    ...safe,
    canDelete: admin || user_id === uid,
    canEdit: admin || user_id === uid,
  };
}
function isMissing(error: unknown) {
  const code = (error as { code?: string })?.code;
  return [
    "42P01",
    "42703",
    "42883",
    "PGRST202",
    "PGRST204",
    "PGRST205",
  ].includes(code || "");
}

export async function forumApi(
  client: SupabaseClient,
  b: Record<string, unknown>,
  { uid, author, ip, allow }: Identity,
) {
  const action = b.action;
  const reads = ["forum-index", "forum-list", "forum-topic"];
  if (!reads.includes(String(action)) && !uid)
    return fail("Prijavi se za nastavak.", 401);
  try {
    let admin = false;
    if (uid) {
      const { data } = await client
        .from("roles")
        .select("role")
        .eq("user_id", uid)
        .eq("role", "admin")
        .maybeSingle()
        .throwOnError();
      admin = !!data;
    }
    const offset = forumOffset(b.offset);
    if (action === "forum-index") {
      const [stats, recent] = await Promise.all([
        client.rpc("forum_overview").throwOnError(),
        client
          .from("forum_topic_index")
          .select(fields)
          .order("last_activity", { ascending: false })
          .order("id")
          .limit(6)
          .throwOnError(),
      ]);
      return reply({
        stats: stats.data ?? [],
        recent: (recent.data as PrivateTopic[]).map((r) =>
          publicRow(r, uid, admin),
        ),
        admin,
      });
    }
    if (action === "forum-list") {
      const category = b.category;
      if (category !== undefined && !categoryById(category))
        return fail("Nepoznata kategorija.", 404);
      const sort = forumSorts.includes(b.sort as (typeof forumSorts)[number])
        ? b.sort
        : "activity";
      const field =
        sort === "newest"
          ? "created_at"
          : sort === "replies"
            ? "reply_count"
            : sort === "views"
              ? "views"
              : "last_activity";
      const search =
        typeof b.search === "string" ? b.search.trim().slice(0, 100) : "";
      let q = client
        .from("forum_topic_index")
        .select(fields, { count: "exact" });
      if (category) q = q.eq("category", category);
      if (search)
        q = q.ilike("subject", "%" + search.replace(/[\\%_]/g, "\\$&") + "%");
      const { data, count } = await q
        .order("pinned", { ascending: false })
        .order(field, { ascending: false })
        .order("id")
        .range(offset, offset + forumPageSize - 1)
        .throwOnError();
      return reply({
        rows: (data as PrivateTopic[]).map((r) => publicRow(r, uid, admin)),
        total: count || 0,
        admin,
      });
    }
    if (action === "forum-topic") {
      if (!forumUuid(b.topic)) return fail("Nepoznata tema.", 404);
      if (
        b.track === true &&
        allow("forum-view:" + (uid || ip) + ":" + b.topic, 1)
      ) {
        await client.rpc("forum_count_view", { topic: b.topic }).throwOnError();
      }
      const { data: topic } = await client
        .from("forum_topic_index")
        .select(fields)
        .eq("id", b.topic)
        .maybeSingle()
        .throwOnError();
      if (!topic) return fail("Tema nije pronađena.", 404);
      const { data, count } = await client
        .from("comments")
        .select("id,user_id,author,body,created_at", { count: "exact" })
        .eq("topic_id", b.topic)
        .order("created_at")
        .order("id")
        .range(offset, offset + forumPageSize - 1)
        .throwOnError();
      return reply({
        topic: publicRow(topic as PrivateTopic, uid, admin),
        rows: (data as PrivateReply[]).map((r) => publicRow(r, uid, admin)),
        total: count || 0,
        admin,
      });
    }
    if (!allow("post" + uid, 10))
      return fail("Pričekaj minutu prije nove objave.", 429);
    if (action === "forum-create") {
      const category = categoryById(b.category);
      const post = forumPost(b.body, b.subject ?? "");
      if (!category || !post)
        return fail("Odaberi kategoriju i unesi naslov te tekst teme.");
      const { data } = await client
        .from("topics")
        .insert({ ...post, category: category.id, user_id: uid, author })
        .select("id")
        .single()
        .throwOnError();
      return reply({ id: data.id });
    }
    if (action === "forum-reply") {
      const post = forumPost(b.body);
      if (!forumUuid(b.topic) || !post) return fail("Unesi valjan odgovor.");
      const { data: topic } = await client
        .from("topics")
        .select("locked")
        .eq("id", b.topic)
        .maybeSingle()
        .throwOnError();
      if (!topic) return fail("Tema nije pronađena.", 404);
      if (topic.locked) return fail("Tema je zaključana.", 409);
      const { error } = await client
        .from("comments")
        .insert({ topic_id: b.topic, user_id: uid, author, body: post.body });
      if (error?.code === "23514")
        return fail("Tema je zaključana ili odgovor nije valjan.", 409);
      if (error) throw error;
      return reply({ ok: true });
    }
    if (action === "forum-moderate") {
      if (!admin)
        return fail("Samo administrator može uređivati status teme.", 403);
      if (!forumUuid(b.topic)) return fail("Nepoznata tema.");
      const update: { pinned?: boolean; locked?: boolean; category?: string } =
        {};
      if (typeof b.pinned === "boolean") update.pinned = b.pinned;
      if (typeof b.locked === "boolean") update.locked = b.locked;
      if (categoryById(b.category)) update.category = String(b.category);
      if (!Object.keys(update).length) return fail("Nema promjene.");
      await client
        .from("topics")
        .update(update)
        .eq("id", b.topic)
        .select("id")
        .single()
        .throwOnError();
      return reply({ ok: true });
    }
    if (action === "forum-edit") {
      const isTopic = b.isTopic === true;
      if (!forumUuid(b.id)) return fail("Nepoznata objava.");
      const post = forumPost(b.body, isTopic ? (b.subject ?? "") : undefined);
      if (!post) return fail("Provjeri sadržaj objave.");
      let q = client
        .from(isTopic ? "topics" : "comments")
        .update(isTopic ? post : { body: post.body })
        .eq("id", b.id);
      if (!admin) q = q.eq("user_id", uid);
      if (!isTopic) q = q.not("topic_id", "is", null);
      const { data } = await q.select("id").maybeSingle().throwOnError();
      if (!data) return fail("Objava nije dostupna ili nije tvoja.", 403);
      return reply({ ok: true });
    }
    return fail("Nepoznat zahtjev.");
  } catch (error) {
    if (isMissing(error))
      return reply(
        {
          migrationRequired: true,
          error: "Potrebna je SQL migracija 009_forum.",
        },
        503,
      );
    return fail("Forum trenutačno nije dostupan. Pokušaj ponovno.", 503);
  }
}
