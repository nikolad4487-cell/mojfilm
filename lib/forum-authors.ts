import type { SupabaseClient } from "@supabase/supabase-js";

// Korisnik može ispraviti samo vlastiti stari generički potpis na forumu.
// Ne mijenjaju se namjerno odabrani nadimci, tuđe objave, ni komentari naslova.
export async function repairLegacyForumAuthors(
  client: SupabaseClient,
  uid: string,
  author: string,
) {
  if (
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uid) ||
    !author.trim() ||
    author === "Gledatelj" ||
    author.length > 161 ||
    /[@\x00-\x1f\x7f]/.test(author)
  )
    return null;

  const [topics, comments] = await Promise.all([
    client
      .from("topics")
      .update({ author }, { count: "exact" })
      .eq("user_id", uid)
      .eq("author", "Gledatelj"),
    client
      .from("comments")
      .update({ author }, { count: "exact" })
      .eq("user_id", uid)
      .eq("author", "Gledatelj")
      .not("topic_id", "is", null),
  ]);
  if (topics.error || comments.error)
    throw Error("Ispravak potpisa nije dovršen.");
  return { topics: topics.count ?? 0, replies: comments.count ?? 0 };
}
