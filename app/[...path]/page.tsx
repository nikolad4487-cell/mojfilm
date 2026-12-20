import HolidayBanners from "../HolidayBanners";
import { pageMetadata } from "../../lib/metadata";
import { cookies } from "next/headers";
import Catalog from "../catalog";
import { catalog, redirectedPath, socialSettings } from "../../lib/db";
import { sections } from "../../lib/catalog";
import { notFound, permanentRedirect } from "next/navigation";
type Props = { params: Promise<{ path: string[] }> };
export async function generateMetadata({ params }: Props) {
  const page = (await params).path.join("/");
  const f = (await catalog()).find((t) => t.path === "/" + page + "/");
  const title = (f?.title || sections[page] || "Katalog") + " | MojFilm";
  return pageMetadata(
    "/" + page + "/",
    title,
    f?.description || undefined,
    f?.poster,
  );
}
export default async function Page({ params }: Props) {
  const page = (await params).path.join("/");
  const [films, social] = await Promise.all([catalog(), socialSettings()]);
  const detail = films.find((t) => t.path === "/" + page + "/");
  if (!detail && !Object.hasOwn(sections, page)) {
    const destination = await redirectedPath("/" + page + "/");
    if (destination && films.some((film) => film.path === destination))
      permanentRedirect(destination);
    notFound();
  }
  const useDriveSession =
    !!detail && (await cookies()).get("mf-drive-mode")?.value === "standard";
  return (
    <>
      <HolidayBanners />
      <Catalog
        films={films}
        social={social ?? undefined}
        detail={detail}
        page={page}
        useDriveSession={useDriveSession}
      />
    </>
  );
}
