import Link from "next/link";
import Legal from "../Legal";
import { pageMetadata } from "../../lib/metadata";
export const metadata = pageMetadata(
  "/kontakt/",
  "Kontakt | MojFilm.hr",
  "Prijavi tehnički problem, predloži naslov ili se obrati MojFilmu zbog privatnosti i autorskih prava.",
);
export default function Page() {
  return (
    <Legal title="Kontakt" legal={false}>
      <p>
        Za opća pitanja, ispravke i pomoć s računom piši na{" "}
        <a href="mailto:info@mojfilm.hr">info@mojfilm.hr</a>. Nemoj slati
        lozinke, kodove za prijavu ili privatne poveznice s pristupnim
        ključevima.
      </p>
      <h2>Video se ne pokreće?</h2>
      <p>
        U poruku dodaj poveznicu na stranicu naslova, sezonu i broj epizode.
        Napiši koji uređaj i preglednik koristiš te koju poruku vidiš. Na snimci
        zaslona prekrij osobne podatke.
      </p>
      <p>
        <a href="mailto:info@mojfilm.hr?subject=Problem%20s%20reprodukcijom">
          Prijavi problem s reprodukcijom
        </a>
      </p>
      <h2>Što želiš gledati?</h2>
      <p>
        Pošalji prijedlog na{" "}
        <a href="mailto:zelje@mojfilm.hr">zelje@mojfilm.hr</a>. Napiši naziv,
        željeni jezik i treba li ti sinkronizacija ili prijevod. Prijedlog možeš
        podijeliti i na <Link href="/forum/">forumu</Link>.
      </p>
      <h2>Prava i privatnost</h2>
      <p>
        Za prijavu sadržaja slijedi{" "}
        <Link href="/autorska-prava/">upute za nositelje prava</Link>. O
        zahtjevima za pristup podacima, ispravak i brisanje pročitaj više u{" "}
        <Link href="/politika-privatnosti/">Politici privatnosti</Link>.
      </p>
    </Legal>
  );
}
