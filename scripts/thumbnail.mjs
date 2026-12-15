import { frame as extractFrame } from "./frames.mjs";
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
const [path, output, frame] = process.argv.slice(2);
if (!path || !output || !output.endsWith(".webp"))
  throw Error("Zadajte lokalnu datoteku i odredište .webp");
if (!existsSync(output)) extractFrame(path, output, frame);
if (process.env.UPLOAD_THUMBNAIL === "1") {
  const data = readFileSync(output);
  const key = createHash("sha256").update(data).digest("hex") + ".webp";
  const { error } = await createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  )
    .storage.from("thumbnails")
    .upload(key, data, { contentType: "image/webp", upsert: false });
  if (error && String(error.statusCode) !== "409") throw error;
  console.log(key);
}
