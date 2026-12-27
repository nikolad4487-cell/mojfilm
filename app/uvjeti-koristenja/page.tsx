import Legal from "../Legal";
import { pageMetadata } from "../../lib/metadata";
export const metadata = pageMetadata(
  "/uvjeti-koristenja/",
  "Uvjeti korištenja | MojFilm.hr",
  "Pravila gledanja, preuzimanja, korištenja računa i sudjelovanja na forumu MojFilm.hr.",
);
export default function Page() {
  return (
    <Legal title="Uvjeti korištenja">
      <p>
        Ovi uvjeti uređuju pregledavanje kataloga, gledanje videa i sudjelovanje
        u zajednici MojFilm.hr. Katalog možeš pregledavati bez računa. Za
        komentiranje, ocjenjivanje i otvaranje tema potrebna je prijava.
      </p>
      <h2>Račun i sigurnost</h2>
      <p>
        Koristi svoju adresu e-pošte i čuvaj pristupne podatke. Ako primijetiš
        neovlašten pristup, promijeni lozinku i javi nam se. Maloljetnici
        trebaju koristiti uslugu uz nadzor roditelja ili skrbnika i poštovati
        dobna ograničenja sadržaja.
      </p>
      <h2>Gledanje i preuzimanje</h2>
      <p>
        Koristi sadržaj samo u granicama dopuštenja nositelja prava i zakona.
        Dostupnost poveznice ili gumba za preuzimanje sama po sebi ne daje pravo
        na kopiranje, daljnju distribuciju, javno prikazivanje ili prodaju. Za
        osobno gledanje izvan mreže preuzimaj samo sadržaj za koji imaš
        dopuštenje.
      </p>
      <p>
        Na ugrađene playere primjenjuju se i pravila njihovih pružatelja.
        Dostupnost ovisi o izvoru, uređaju i postavkama pristupa. Nemoj
        zaobilaziti zaštite ili ometati rad usluge. Neispravan video možeš
        prijaviti slanjem poveznice i broja epizode.
      </p>
      <h2>Komentari i forum</h2>
      <p>
        Objavljuj samo tekst za koji imaš pravo objave. Dopuštaš MojFilmu prikaz
        teksta u raspravi u kojoj je objavljen. Zabranjeni su vrijeđanje,
        prijetnje, govor mržnje, neželjeno oglašavanje, objava tuđih osobnih
        podataka i poveznice na neovlaštene kopije.
      </p>
      <p>
        Možemo ukloniti objavu ili ograničiti pristup računu zbog kršenja
        pravila. Ako smatraš da je došlo do pogreške, pošalji nam poveznicu i
        obrazloženje za ponovnu provjeru.
      </p>
      <h2>Autorska prava i prijave</h2>
      <p>
        Ako smatraš da neki sadržaj krši tvoja prava, pošalji točnu poveznicu,
        naziv djela, opis povrede, podatke za odgovor i objašnjenje svojeg prava
        ili ovlaštenja. Pregledat ćemo prijavu i prema potrebi ograničiti
        pristup ili ukloniti sadržaj.
      </p>
      <h2>Promjene usluge</h2>
      <p>
        Katalog i funkcije mogu se mijenjati. Filmkovi odgovori mogu sadržavati
        pogreške. Izmjene uvjeta objavljujemo na ovoj stranici s datumom
        izmjene. Ovi uvjeti ne ograničavaju prava koja ti pripadaju prema
        obveznim propisima.
      </p>
    </Legal>
  );
}
