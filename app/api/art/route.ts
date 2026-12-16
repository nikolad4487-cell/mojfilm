import { db } from "../../../lib/db";

// Novi potpis samo za evidentiranu sliku javnog naslova.
export async function GET(req: Request) {
  const path = new URL(req.url).searchParams.get("path") || "";
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  if (!/^[a-f0-9]{64}\/(poster|banner|\d+-\d+)\.webp$/.test(path))
    return missing();
  const client = db();
  if (!client) return missing();
  const { data } = await client
    .from("media_assets")
    .select("storage_path,titles!inner(id)")
    .eq("title_id", path.split("/")[0])
    .eq("storage_path", path)
    .eq("titles.published", true)
    .eq("titles.rights", true)
    .maybeSingle();
  if (!data) return missing();
  const signed = await client.storage
    .from("mojfilm-images")
    .createSignedUrl(path, 300);
  if (!signed.data) return missing();
  return new Response(null, {
    status: 302,
    headers: {
      Location: signed.data.signedUrl,
      "Cache-Control": "private, no-store",
    },
  });
}
