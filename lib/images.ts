import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Report } from "./wxr";
const bucket = "mojfilm-images";
export async function encodeImage(file: File, slot: string) {
  if (!file.size || file.size > 50000000) throw Error("Veličina");
  const image = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 24000000,
    failOn: "warning",
  });
  const meta = await image.metadata();
  if (
    !["jpeg", "png", "webp"].includes(meta.format) ||
    file.type !== "image/" + meta.format ||
    (meta.pages || 1) > 1
  )
    throw Error("Format");
  const max = slot === "poster" ? 1200 : slot === "banner" ? 1920 : 640;
  return image
    .rotate()
    .resize(max, max, { fit: "inside" })
    .webp({ quality: 84 })
    .toBuffer();
}
export async function saveImage(
  client: SupabaseClient,
  actor: string,
  row: Report["rows"][number],
  slot: string,
  file: File,
  overwrite = true,
) {
  if (
    !/^[a-f0-9]{64}$/.test(row.key) ||
    !(
      slot === "banner" ||
      slot === "poster" ||
      row.videos.some(
        (v) =>
          !v.download && v.number > 0 && slot === v.season + "-" + v.number,
      )
    )
  )
    return Response.json(
      { error: "Nepoznat naslov ili epizoda." },
      { status: 400 },
    );
  const data = await encodeImage(file, slot).catch(() => null);
  if (!data)
    return Response.json(
      { error: "Odaberi JPG, PNG ili WebP do 50 MB i 24 megapiksela." },
      { status: 400 },
    );
  const storage = client.storage;
  let info = await storage.getBucket(bucket);
  if (!info.data) {
    await storage.createBucket(bucket, {
      public: false,
      allowedMimeTypes: ["image/webp"],
      fileSizeLimit: 4000000,
    });
    info = await storage.getBucket(bucket);
  }
  if (!info.data || info.data.public) throw Error("Spremnik");
  const path = row.key + "/" + slot + ".webp";
  const files = storage.from(bucket);
  const upload = await files.upload(path, data, {
    upsert: overwrite,
    contentType: "image/webp",
    cacheControl: "0",
  });
  if (upload.error) throw upload.error;
  const { error } = await client
    .from("media_assets")
    .upsert({ url: "mojfilm:" + path, title_id: row.key, storage_path: path });
  if (error) throw error;
  await client
    .from("audit_logs")
    .insert({ admin_id: actor, action: "Slika " + path });
  const signed = await files.createSignedUrl(path, 3600);
  if (!signed.data) throw signed.error;
  return Response.json(
    { url: signed.data.signedUrl },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function imageLinks(client: SupabaseClient, keys: string[]) {
  const links: Record<string, string> = {};
  if (!keys.length) return links;
  if (keys.length > 40) {
    for (let i = 0; i < keys.length; i += 40)
      Object.assign(links, await imageLinks(client, keys.slice(i, i + 40)));
    return links;
  }
  const { data } = await client
    .from("media_assets")
    .select("title_id,storage_path")
    .in("title_id", keys)
    .not("storage_path", "is", null);
  const paths = (data || [])
    .map((r) => r.storage_path as string)
    .filter(
      (path) =>
        /^[a-f0-9]{64}\/(poster|banner|\d+-\d+)\.webp$/.test(path) &&
        keys.includes(path.split("/")[0]),
    );
  for (let i = 0; i < paths.length; i += 100) {
    const signed = await client.storage
      .from(bucket)
      .createSignedUrls(paths.slice(i, i + 100), 3600);
    for (const entry of signed.data || [])
      if (entry.path && entry.signedUrl) links[entry.path] = entry.signedUrl;
  }
  return links;
}

const staging = "mojfilm-image-uploads";
const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export async function stageImage(
  client: SupabaseClient,
  actor: string,
  id: string,
) {
  const storage = client.storage;
  let { data } = await storage.getBucket(staging);
  if (!data) {
    await storage.createBucket(staging, {
      public: false,
      fileSizeLimit: 50000000,
      allowedMimeTypes: imageTypes,
    });
    data = (await storage.getBucket(staging)).data;
  }
  if (!data || data.public) throw Error("Potreban je privatni spremnik.");
  const ticket = await storage
    .from(staging)
    .createSignedUploadUrl(actor + "/" + id);
  if (!ticket.data) throw Error("Prijenos nije dostupan.");
  return ticket.data.signedUrl;
}
export async function finishImage(
  client: SupabaseClient,
  actor: string,
  id: string,
  size: number,
  type: string,
  row: Report["rows"][number],
  slot: string,
  onlyMissing: boolean,
) {
  if (
    !/^[a-f0-9-]{36}$/.test(id) ||
    !imageTypes.includes(type) ||
    !Number.isSafeInteger(size) ||
    size <= 4000000 ||
    size > 50000000
  )
    throw Error("Neispravan prijenos.");
  const store = client.storage.from(staging);
  const path = actor + "/" + id;
  const { data } = await store.download(path);
  if (!data) throw Error("Nema slike.");
  try {
    if (data.size !== size || data.type !== type)
      throw Error("Neispravna slika.");
    return await saveImage(
      client,
      actor,
      row,
      slot,
      new File([data], "image", { type }),
      !onlyMissing,
    );
  } finally {
    const { error } = await store.remove([path]);
    if (error) console.warn("Privremena slika nije uklonjena iz spremnika.");
  }
}
