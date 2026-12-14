import Catalog from "../catalog";
import { catalog } from "../../lib/db";
import { sections } from "../../lib/catalog";
import { notFound } from "next/navigation";
type Props = { params: Promise<{ path: string[] }> };
export async function generateMetadata({ params }: Props) {
  const page = (await params).path.join("/");
  const f = (await catalog()).find((t) => t.path === "/" + page + "/");
  const title = (f?.title || sections[page] || "Katalog") + " | MojFilm";
  return {
    title,
    description: f?.description,
    openGraph: {
      title,
      description: f?.description,
      images: f?.poster ? [f.poster] : [],
    },
  };
}
export default async function Page({ params }: Props) {
  const page = (await params).path.join("/");
  const films = await catalog();
  const detail = films.find((t) => t.path === "/" + page + "/");
  if (!detail && !Object.hasOwn(sections, page)) notFound();
  return <Catalog films={films} detail={detail} page={page} />;
}
