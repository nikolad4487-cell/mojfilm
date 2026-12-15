import { catalog } from "../lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return [
    "/",
    "/crtici/",
    "/filmovi/",
    "/serije/",
    "/forum/",
    ...(await catalog()).map((f) => f.path),
  ].map((path) => ({
    url: (process.env.SITE_URL || "http://localhost:3000") + path,
  }));
}
