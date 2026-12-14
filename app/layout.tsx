import "./style.css";
export const metadata = {
  title: "MojFilm – Filmovi, serije i crtići",
  description: "Otkrij filmove, serije i crtiće na hrvatskom jeziku.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hr">
      <body>{children}</body>
    </html>
  );
}
