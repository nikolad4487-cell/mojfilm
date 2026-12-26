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
        status: response.status,
        error:
          response.status === 404
            ? "Drive API ne vidi datoteku (HTTP 404). Provjeri poveznicu i pristup računa. Brisanje nije potvrđeno."
            : response.status === 401
              ? "Googleova prijava nije valjana ili je istekla (HTTP 401)."
              : response.status === 429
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

// Jedna obnova po grupi. Token se ne šalje pregledniku i ne zapisuje u bazu.
export function durationReader(
  env: NodeJS.ProcessEnv = process.env,
  request = fetch,
) {
  const {
    GOOGLE_DRIVE_API_KEY: key,
    GOOGLE_DRIVE_ACCESS_TOKEN: access,
    GOOGLE_CLIENT_ID: clientId,
    GOOGLE_CLIENT_SECRET: secret,
    GOOGLE_DRIVE_REFRESH_TOKEN: refresh,
  } = env;
  const canRefresh = !!(clientId && secret && refresh);
  if (!key && !access && !canRefresh) return null;
  let renewed: Promise<string> | undefined;
  return async (id: string) => {
    let result = await driveMinutes(id, key || "", access || "", request);
    if (access && key && [401, 403, 404].includes(result.status ?? 0)) {
      const publicResult = await driveMinutes(id, key, "", request);
      if (publicResult.minutes || result.status !== 401) result = publicResult;
    }
    if (
      canRefresh &&
      ((!access && !key) || [401, 403, 404].includes(result.status ?? 0))
    ) {
      try {
        renewed ??= renewDriveToken(clientId!, secret!, refresh!, request);
        result = await driveMinutes(id, "", await renewed, request);
      } catch {
        return {
          error: "Obnova Google prijave nije uspjela. Provjeri OAuth postavke.",
          minutes: undefined,
          seconds: undefined,
        };
      }
    }
    return result;
  };
}

export async function renewDriveToken(
  clientId: string,
  secret: string,
  refresh: string,
  request = fetch,
) {
  const response = await request("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId!,
      client_secret: secret!,
      refresh_token: refresh!,
      grant_type: "refresh_token",
    }),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error();
  const token = (await response.json()).access_token;
  if (typeof token !== "string" || !token) throw Error();
  return token;
}
