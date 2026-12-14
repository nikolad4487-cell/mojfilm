import { db } from "../../../lib/db";
import { inspect, manual } from "../../../lib/check";
import type { Report } from "../../../lib/wxr";
export const maxDuration = 60;
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const client = db();
  if (
    !secret ||
    secret.length < 32 ||
    req.headers.get("authorization") !== "Bearer " + secret ||
    !client
  )
    return new Response(null, { status: 403 });
  const { data, error } = await client
    .from("migration_records")
    .select("id,payload")
    .order("id");
  if (error) return new Response(null, { status: 503 });
  let checked = 0;
  const start = Date.now();
  for (const { id, payload } of data) {
    for (const v of (payload as Report["rows"][number]).videos) {
      if (Date.now() - start > 48000)
        return Response.json({ checked, complete: false });
      const result = await inspect(v);
      if (result === manual || result === "Privremena greška") continue;
      const saved = await client.rpc("apply_check", {
        k: id,
        link: v.url,
        result,
      });
      if (saved.error) return new Response(null, { status: 503 });
      checked++;
    }
  }
  return Response.json({ checked, complete: true });
}
