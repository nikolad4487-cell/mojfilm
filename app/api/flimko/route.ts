import { db, flimkoSettings } from "../../../lib/db";
import { cleanMessage } from "../../../lib/flimko";
import { answerFlimko } from "../../../lib/flimko-server";
export const maxDuration = 20;
const limits = new Map<string, { count: number; minute: number }>();
function allow(ip: string) {
  const minute = Math.floor(Date.now() / 60000);
  if (limits.size > 2000)
    for (const [k, v] of limits) if (v.minute !== minute) limits.delete(k);
  if (!limits.has(ip) && limits.size >= 2000) return false;
  const old = limits.get(ip);
  const count = old?.minute === minute ? old.count + 1 : 1;
  if (count > 8) return false;
  limits.set(ip, { count, minute });
  return true;
}
const reply = (value: object, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(req: Request) {
  const origin = URL.parse(req.headers.get("origin") || "");
  if (
    !origin ||
    origin.host !== req.headers.get("host") ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 5000
  )
    return reply({ error: "Nedopušten zahtjev." }, 403);
  if (!allow(req.headers.get("x-real-ip") || "local"))
    return reply({ error: "Previše zahtjeva. Pričekaj minutu." }, 429);
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 5000)
      return reply({ error: "Prevelik zahtjev." }, 413);
    const b = JSON.parse(raw);
    const message = cleanMessage(b?.message);
    if (!message || b?.consent !== true)
      return reply(
        { error: "Unesi kratko pitanje i odaberi Gemini način rada." },
        400,
      );
    const history = Array.isArray(b.history)
      ? b.history
          .slice(-2)
          .map(cleanMessage)
          .filter((x: unknown): x is string => typeof x === "string")
      : [];
    if (
      [message, ...history].some((s) =>
        /\b[^\s@]+@[^\s@]+\.[^\s@]+\b|\b(?:lozinka|password|api[ _-]?key)\s*[:=]/i.test(
          s,
        ),
      )
    )
      return reply(
        {
          error:
            "Nemoj slati e-poštu, API ključeve ni lozinke. Ukloni osobne podatke iz razgovora.",
        },
        400,
      );
    const client = db(),
      config = await flimkoSettings(client);
    if (
      !client ||
      !config?.enabled ||
      !config.gemini ||
      !process.env.GEMINI_API_KEY?.trim()
    )
      return reply({ error: "Gemini nije uključen." }, 503);
    return reply(await answerFlimko(client, config, message, history));
  } catch {
    return reply({ error: "Flimko trenutačno nije dostupan." }, 503);
  }
}
