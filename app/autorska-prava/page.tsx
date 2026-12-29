import Link from "next/link";
import Legal from "../Legal";
import { pageMetadata } from "../../lib/metadata";
const template = [
  "Naziv djela i nositelj prava",
  "Poveznica na MojFilm.hr",
  "Sezona i epizoda ili dio sadržaja",
  "Opis povrede",
  "Moje pravo ili ovlaštenje",
  "Ime i kontakt za odgovor",
]
  .map((field) => field + ": ")
  .join("\r\n\r\n");
export const metadata = pageMetadata(
  "/autorska-prava/",
  "Prijava povrede autorskih prava | MojFilm.hr",
  "Kako prijaviti neovlaštenu uporabu videa, slike ili teksta na MojFilmu i dostaviti podatke za provjeru.",
);
export default function Page() {
  return (
    <Legal title="Prijava povrede autorskih prava" legal={false}>
      <p>
        Ako smatraš da je na MojFilm.hr bez dopuštenja objavljen video, poster,
        fotografija, prijevod ili tekst na koji polažeš prava, pošalji prijavu
        na <a href="mailto:info@mojfilm.hr">info@mojfilm.hr</a>. Za prijavu ti
        ne treba račun.
      </p>
      <h2>Što uključiti u prijavu</h2>
      <ul>
        <li>Naziv djela i ime ili naziv nositelja prava.</li>
        <li>
          Točnu poveznicu na svaku spornu stranicu. Za seriju dodaj sezonu i
          broj epizode, a za odlomak vremensku oznaku.
        </li>
        <li>
          Kratak opis povrede i objašnjenje svojeg prava ili ovlaštenja za
          zastupanje. Ako postoji, dodaj poveznicu na izvornu objavu.
        </li>
        <li>Ime i adresu e-pošte za odgovor.</li>
      </ul>
      <p>
        <a
          className="report-link"
          href={
            "mailto:info@mojfilm.hr?subject=Prijava%20povrede%20autorskih%20prava&body=" +
            encodeURIComponent(template)
          }
        >
          Otvori predložak e-pošte
        </a>
      </p>
      <p>
        Predložak otvara tvoj program za e-poštu. Dopuni ga i pošalji poruku.
        Ako se program ne otvori, navedene podatke možeš poslati ručno. Nemoj
        slati preslike osobnih isprava ni cijele videodatoteke.
      </p>
      <h2>Što slijedi nakon prijave?</h2>
      <p>
        Pregledat ćemo navedene stranice i po potrebi zatražiti dodatne
        informacije. Ako utvrdimo povredu, uklonit ćemo sadržaj ili onemogućiti
        pristup na MojFilmu. Za uklanjanje izvorne datoteke s vanjske usluge
        obrati se i njezinu pružatelju.
      </p>
      <p>
        Za dopunu ili ispravak odgovori u istoj prepisci. Podatke za provjeru
        šalji privatno, izvan foruma. Pročitaj{" "}
        <Link href="/politika-privatnosti/">Politiku privatnosti</Link>.
      </p>
    </Legal>
  );
}
