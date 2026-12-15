import type { SupabaseClient } from "@supabase/supabase-js";
import type { Row } from "./publish";
import type { DriveResult } from "./drive-review";
function confirmedBlock(
  v: Row["videos"][number],
  result: DriveResult | undefined,
) {
  return (
    v.provider === "drive" &&
    !v.download &&
    result?.termsBlocked === true &&
    result.status === "Ograničen pristup" &&
    v.url === "https://drive.google.com/file/d/" + v.id + "/preview"
  );
}
export function canPurge(
  v: Row["videos"][number],
  result: DriveResult | undefined,
) {
  return v.status === "Ograničen pristup" && confirmedBlock(v, result);
}

export async function purgeHidden(
  client: SupabaseClient,
  actor: string,
  row: Row,
  v: Row["videos"][number],
  result: DriveResult | undefined,
) {
  if (!confirmedBlock(v, result)) return null;
  // Skica možda nikada nije bila objavljena pa nema zapis prethodnog skrivanja.
  const live = await client
    .from("titles")
    .select("id")
    .eq("published", true)
    .contains("catalog", { episodes: [{ url: v.url }] })
    .limit(1);
  if (live.error || live.data?.length !== 0)
    return { deleted: false, missing: false, warning: false };
  const status = "Ograničen pristup";
  const check = await client.rpc("apply_check", {
    k: row.key,
    link: v.url,
    result: status,
  });
  if (check.error) return { deleted: false, missing: false, warning: false };
  // SQL pod zaključavanjem ponovno provjerava status, evidenciju i javni katalog.
  const checked = { ...v, status };
  if (!canPurge(checked, result))
    return { deleted: false, missing: false, warning: false };
  return removeItem(client, actor, row, "blocked", checked);
}

export async function removeItem(
  client: SupabaseClient,
  actor: string,
  row: Row,
  scope: "title" | "source" | "blocked",
  video?: Row["videos"][number],
) {
  const { data, error } = await client.rpc("delete_catalog_item", {
    k: row.key,
    actor,
    scope,
    expected_title: row.title,
    target: video ?? null,
  });
  if (error)
    return {
      deleted: false,
      missing: error.code === "PGRST202" || error.code === "42883",
    };
  const paths: string[] = (data || []).filter(
    (path: string) =>
      path.startsWith(row.key + "/") &&
      /^[a-f0-9]{64}\/(poster|banner|\d+-\d+)\.webp$/.test(path),
  );
  let warning = false;
  if (paths.length) {
    try {
      const response = await client.storage
        .from("mojfilm-images")
        .remove(paths);
      warning = Boolean(response.error);
    } catch {
      warning = true;
    }
  }
  return { deleted: true, warning };
}
