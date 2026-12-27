import "./style.css";
import { site, siteDescription } from "../lib/metadata";
export const metadata = {
  metadataBase: site,
  other: { "google-adsense-account": "ca-pub-7801390256645241" },
  title: "MojFilm – Filmovi, serije i crtići",
  description: siteDescription,
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hr">
      <body>{children}</body>
    </html>
  );
}
