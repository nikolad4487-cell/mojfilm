import "./style.css";
import { site, siteDescription } from "../lib/metadata";
export const metadata = {
  metadataBase: site,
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
