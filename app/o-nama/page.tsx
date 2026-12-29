import Link from "next/link";
import Legal from "../Legal";
import { pageMetadata } from "../../lib/metadata";
export const metadata = pageMetadata(
  "/o-nama/",
  "O nama | MojFilm.hr",
  "Upoznaj MojFilm, katalog filmova, serija i crtića na hrvatskom jeziku i zajednicu gledatelja.",
);
export default function Page() {
  return (
    <Legal title="O nama" legal={false}>
      <p>
        MojFilm.hr okuplja gledatelje koji traže film za večer, sljedeću epizodu
        omiljene serije ili crtić koji mogu gledati s obitelji. Želimo da prije
        gledanja znaš na kojem je jeziku naslov i ima li prijevod ili
        sinkronizaciju.
      </p>
      <h2>Kako pronaći naslov</h2>
      <p>
        U rubrikama <Link href="/filmovi/">Filmovi</Link>,{" "}
        <Link href="/serije/">Serije</Link> i{" "}
        <Link href="/crtici/">Crtići</Link> odaberi jezik i prijevod. Kod serija
        provjeri i oznaku sezone jer se jezik može razlikovati. Ako se sjećaš
        samo likova ili dijela priče, opiši ih Filmku kad je pomoćnik dostupan.
      </p>
      <h2>Kako biramo preporuke</h2>
      <p>
        U <Link href="/preporuke/">preporukama i recenzijama</Link> pišemo o
        tempu, likovima i detaljima koje vrijedi primijetiti. Pokušavamo ti
        olakšati izbor bez otkrivanja raspleta. Osvrt na djelo ne znači da je
        ono trenutačno dostupno u katalogu.
      </p>
      <h2>Uključi se</h2>
      <p>
        Na <Link href="/forum/">forumu</Link> možeš predložiti temu i
        razmijeniti dojmove. Ako uočiš pogrešan broj epizode, prijevod ili drugi
        podatak, <Link href="/kontakt/">javi nam se</Link>.
      </p>
    </Legal>
  );
}
