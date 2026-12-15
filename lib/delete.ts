import type { SupabaseClient } from "@supabase/supabase-js";
import type { Row } from "./publish";
import type { DriveResult } from "./drive-review";
export function canPurge(
  v: Row["videos"][number],
  result: DriveResult | undefined,
) {
  return (
    v.provider === "drive" &&
    !v.download &&
    v.status === "Ograničen pristup" &&
    result?.termsBlocked === true &&
    result.status === "Ograničen pristup" &&
    v.url === "https://drive.google.com/file/d/" + v.id + "/preview"
  );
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
