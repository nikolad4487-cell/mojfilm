import type { Metadata } from "next";

export const site = new URL("https://mojfilm.hr/");
export const siteDescription =
  "Otkrij filmove, serije i crtiće s hrvatskim prijevodom ili sinkronizacijom. Tvoj film. Tvoja serija. Tvoj izbor.";
const logo = {
  url: new URL("mojfilm-share.png", site).href,
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "MojFilm – crvena filmska klapa i natpis MojFilm",
};

export function pageMetadata(
  path: string,
  title: string,
  description = siteDescription,
  poster?: string,
): Metadata {
  const url = new URL(path, site);
  const image = poster ? { url: poster, alt: title } : logo;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "MojFilm.hr",
      locale: "hr_HR",
      url,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
