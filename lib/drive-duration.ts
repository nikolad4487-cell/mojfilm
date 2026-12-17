export function roundedMinutes(value: unknown) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const ms = Number(value);
  const minutes = Math.max(1, Math.round(ms / 60000));
  return ms > 0 && minutes <= 9999 ? minutes : null;
}

export async function driveMinutes(
  id: string,
  apiKey = process.env.GOOGLE_DRIVE_API_KEY,
  token = process.env.GOOGLE_DRIVE_ACCESS_TOKEN,
  request = fetch,
) {
  if (!/^[\w-]{10,150}$/.test(id) || (!apiKey && !token))
    return { error: "Nedostaje pristup Google disku." };
  const headers = new Headers();
  if (token) headers.set("Authorization", "Bearer " + token);
  else headers.set("X-Goog-Api-Key", apiKey!);
  try {
    const response = await request(
      "https://www.googleapis.com/drive/v3/files/" +
        id +
        "?supportsAllDrives=true&fields=trashed,mimeType,videoMediaMetadata(durationMillis)",
      {
        headers,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!response.ok)
      return {
        error:
          response.status === 429
            ? "Dosegnuto Googleovo ograničenje."
            : "Google disk nije dopustio dohvat (HTTP " +
              response.status +
              ").",
      };
    const data = await response.json();
    if (data.trashed || !data.mimeType?.startsWith("video/"))
      return { error: "Datoteka nije dostupan video." };
    const ms = data.videoMediaMetadata?.durationMillis;
    const minutes = roundedMinutes(ms);
    return minutes
      ? { minutes, seconds: Math.floor(Number(ms) / 1000) }
      : { error: "Disk nema podatak o trajanju." };
  } catch {
    return { error: "Dohvat nije uspio. Pokušaj ponovno." };
  }
}
