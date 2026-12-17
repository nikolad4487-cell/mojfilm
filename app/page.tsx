import { pageMetadata } from "../lib/metadata";
import Catalog from "./catalog";
import { catalog } from "../lib/db";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "/",
  "MojFilm.hr – Filmovi, serije i crtići",
);
export default async function Page() {
  return <Catalog films={await catalog()} />;
}
