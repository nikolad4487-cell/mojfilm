import HolidayBanners from "./HolidayBanners";
import { pageMetadata } from "../lib/metadata";
import Catalog from "./catalog";
import { catalog, socialSettings } from "../lib/db";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "/",
  "MojFilm.hr – Filmovi, serije i crtići",
);
export default async function Page() {
  const [films, social] = await Promise.all([catalog(), socialSettings()]);
  return (
    <>
      <HolidayBanners />
      <Catalog films={films} social={social ?? undefined} />
    </>
  );
}
