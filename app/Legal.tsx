import Link from "next/link";
import { Clapperboard } from "lucide-react";
import PrivacyLinks from "./AdSense";

export default function Legal({
  title,
  children,
  legal = true,
}: {
  title: string;
  legal?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="legal">
      <Link className="logo" href="/">
        <Clapperboard size={31} strokeWidth={2.6} />
        Moj<span>Film</span>
      </Link>
      <main>
        <h1>{title}</h1>
        {legal && <small>Posljednja izmjena 27. prosinca 2026.</small>}
        {children}
        {legal && (
          <>
            <h2>Kontakt</h2>
            <p>
              Za pitanja i zahtjeve piši na{" "}
              <a href="mailto:info@mojfilm.hr">info@mojfilm.hr</a>. Nemoj slati
              lozinke ni pristupne kodove.
            </p>
          </>
        )}
      </main>
      <footer>
        <PrivacyLinks />
        <Link href="/">Povratak na početnu</Link>
      </footer>
    </div>
  );
}
