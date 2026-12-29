import { catalog } from "../lib/db";
import { forumCategories } from "../lib/forum";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return [
    "/",
    "/crtici/",
    "/filmovi/",
    "/serije/",
    "/forum/",
    "/o-nama/",
    "/kontakt/",
    "/autorska-prava/",
    "/preporuke/",
    "/politika-privatnosti/",
    "/uvjeti-koristenja/",
    ...forumCategories.map((c) => "/forum/" + c.id + "/"),
    ...(await catalog()).map((f) => f.path),
  ].map((path) => ({
    url: (process.env.SITE_URL || "http://localhost:3000") + path,
  }));
}
