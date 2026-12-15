import { load } from "cheerio";
export type DriveResult = {
  termsBlocked?: boolean;
  status: string;
  reason: string;
  name?: string;
  owner?: string;
  drive?: string;
};
const manual = {
  status: "Potrebna ručna provjera",
  reason: "Nema potvrde o reprodukciji.",
};
const temporary = {
  status: "Privremena greška",
  reason: "Google nije odgovorio ili je ograničio broj zahtjeva.",
};
const blocked = {
  termsBlocked: true,
  status: "Ograničen pristup",
  reason: "Google je blokirao pristup zbog kršenja uvjeta pružanja usluge.",
};
export function classify(html: string, code: number): DriveResult {
  if (code >= 500 || code === 429) return temporary;
  const $ = load(html);
  $("script,style,noscript,template,title").remove();
  const text = $("body")
    .text()
    .replace(/\s+/g, " ")
    .replace(/[’‘]/g, "'")
    .trim();
  if (
    /(?:toj stavci ne možete pristupiti|ne možete pristupiti (?:ovoj|toj) stavci) jer krši naše uvjete pružanja usluge|(?:you can(?:'t|not)|you are unable to) (?:view or )?access this item because it (?:is in violation of|violates) (?:our |google'?s )?terms of service/i.test(
      text,
    )
  )
    return blocked;
  if (code === 404)
    return {
      ...manual,
      reason: "Datoteka nije pronađena ili nije vidljiva bez prijave.",
    };
  if (
    code === 401 ||
    code === 403 ||
    /you need access|request access|zatraži(?:te)? pristup|potreban vam je pristup/i.test(
      text,
    )
  )
    return {
      ...manual,
      reason:
        "Potreban je pristup ili prijava. Razlog ograničenja nije potvrđen.",
    };
  return manual;
}
export async function inspectDrive(
  id: string,
  apiKey = process.env.GOOGLE_DRIVE_API_KEY,
): Promise<DriveResult> {
  if (!/^[\w-]{10,150}$/.test(id))
    return { ...manual, reason: "Neispravan ID datoteke." };
  const options = {
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  } as const;
  const page = async () => {
    const res = await fetch(
      "https://drive.google.com/file/d/" + id + "/preview?hl=hr",
      options,
    );
    if (res.status >= 300 && res.status < 400)
      return {
        ...manual,
        reason: "Google traži preusmjeravanje. Otvori datoteku za provjeru.",
      };
    if (!res.headers.get("content-type")?.includes("text/html"))
      return res.ok ? manual : temporary;
    const reader = res.body?.getReader();
    if (!reader) return temporary;
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (size < 512000) {
        const { value, done } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
    } finally {
      await reader.cancel();
    }
    return classify(Buffer.concat(chunks).toString("utf8"), res.status);
  };
  const meta = async (): Promise<Partial<DriveResult>> => {
    if (!apiKey) return {};
    const res = await fetch(
      "https://www.googleapis.com/drive/v3/files/" +
        id +
        "?supportsAllDrives=true&fields=name,owners(displayName),driveId,trashed,mimeType",
      { ...options, headers: { "X-Goog-Api-Key": apiKey } },
    );
    if (!res.ok) return {};
    const data = await res.json();
    const info = {
      name: data.name,
      owner: data.owners?.[0]?.displayName,
      drive: data.driveId,
    };
    if (data.trashed === true)
      return {
        ...info,
        status: "Obrisani video",
        reason: "Datoteka je u košu na Google disku.",
      };
    if (
      data.mimeType &&
      !data.mimeType.startsWith("video/") &&
      data.mimeType !== "application/octet-stream"
    )
      return {
        ...info,
        status: "Nedostupan",
        reason: "Drive nije prepoznao videodatoteku.",
      };
    return info;
  };
  const [result, details] = await Promise.all([
    page().catch(() => temporary),
    meta().catch(() => ({})),
  ]);
  return result === blocked
    ? { ...details, ...blocked }
    : { ...result, ...details };
}
