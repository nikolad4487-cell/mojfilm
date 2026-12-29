import Legal from "../Legal";
import { pageMetadata } from "../../lib/metadata";
export const metadata = pageMetadata(
  "/politika-privatnosti/",
  "Politika privatnosti | MojFilm.hr",
  "Kako MojFilm obrađuje podatke, koristi kolačiće i omogućuje promjenu privole za oglase.",
);
export default function Page() {
  return (
    <Legal title="Politika privatnosti">
      <p>
        Ovdje možeš provjeriti koje podatke MojFilm.hr koristi dok pregledavaš
        katalog, gledaš video ili sudjeluješ u zajednici te kako možeš
        upravljati svojim podacima.
      </p>
      <h2>Račun i zajednica</h2>
      <p>
        Za otvaranje računa i prijavu koristimo adresu e-pošte i podatke za
        autentifikaciju. Ako uneseš ime i prezime, koristimo ih za profil. Uz
        komentare, teme i odgovore drugi posjetitelji mogu vidjeti tvoje
        prikazano ime i tekst objave. U objave nemoj upisivati privatne podatke.
      </p>
      <p>
        Za pružanje usluga koje zatražiš obrađujemo i tvoje ocjene, spremljene
        naslove i povijest gledanja kad se te funkcije koriste. Pravna osnova je
        izvršavanje ugovora o korištenju usluge. Za zaštitu računa,
        ograničavanje zloupotrebe i otklanjanje grešaka obrađujemo tehničke
        podatke poput IP adrese i vremena zahtjeva na temelju legitimnog
        interesa za sigurnost usluge.
      </p>
      <h2>Kolačići i lokalna pohrana</h2>
      <p>
        Kolačići služe održavanju prijave i odabiru načina rada Google diska. U
        pregledniku se mogu čuvati postavke gledanja, lokalna lista, položaj
        reprodukcije i odluka o oglasima. Brisanje podataka stranice uklanja
        lokalne postavke i može te odjaviti. Time se ne briše račun.
      </p>
      <h2>Google AdSense i privola</h2>
      <p>
        Nakon lokalnog prihvaćanja pokrećemo Googleov sustav za upravljanje
        privolama. Skriptu za oglase učitavamo samo uz dodatnu potvrdu tog
        sustava. U katalogu pod „Postavke oglasa” možeš ponovno otvoriti
        Googleove postavke privole kada su dostupne. Prihvaćanjem dopuštaš
        Googleu i njegovim oglašivačkim partnerima upotrebu kolačića i drugih
        identifikatora, IP adrese te podataka o uređaju i posjetima radi
        prikaza, personalizacije i mjerenja oglasa. Pročitaj{" "}
        <a href="https://policies.google.com/technologies/partner-sites?hl=hr">
          kako Google koristi podatke
        </a>{" "}
        i pregledaj{" "}
        <a href="https://myadcenter.google.com/">postavke Google oglasa</a>.
      </p>
      <p>
        Odluka vrijedi do 180 dana u tom pregledniku. U podnožju odaberi
        „Postavke oglasa” pa „Odbij oglase” za povlačenje privole. Povlačenje ne
        utječe na zakonitost ranije obrade niti samo briše već spremljene
        kolačiće drugih pružatelja. Njima možeš upravljati u pregledniku.
      </p>
      <p>
        Promotivne e-poruke imaju zasebnu privolu. Možeš je povući uklanjanjem
        kvačice za promotivne poruke u postavkama računa i spremanjem promjene.
      </p>
      <h2>Vanjske usluge i prijenosi podataka</h2>
      <p>
        Za smještaj i isporuku stranice koristimo Vercel, a za račune, bazu i
        slike Supabase. Pri učitavanju ugrađenog playera Google Drive ili
        YouTube prima mrežne podatke poput IP adrese i podataka o pregledniku,
        neovisno o odabiru oglasa. Ako Filmko koristi Google Gemini, šalje mu
        tvoje pitanje i do dva prethodna pitanja radi odgovora. Ne upisuj
        osjetljive podatke.
      </p>
      <p>
        Pružatelji mogu obrađivati podatke izvan Europskog gospodarskog
        prostora. Informacije o primjenjivim zaštitnim mjerama za konkretan
        prijenos možeš zatražiti putem kontakta u nastavku.
      </p>
      <h2>Čuvanje i tvoja prava</h2>
      <p>
        Podatke računa čuvamo dok je račun aktivan, a javne objave dok su
        objavljene. Sigurnosne zapise zadržavamo koliko je potrebno za istragu
        zloupotrebe. Pojedine podatke možemo zadržati dulje kada to zahtijeva
        zakon ili je nužno za pravne zahtjeve.
      </p>
      <p>
        Možeš zatražiti pristup, ispravak, brisanje, ograničenje obrade i
        prijenos podataka kada su za to ispunjeni uvjeti. Imaš pravo prigovoriti
        obradi na temelju legitimnog interesa i podnijeti pritužbu{" "}
        <a href="https://azop.hr/">Agenciji za zaštitu osobnih podataka</a>.
      </p>
    </Legal>
  );
}
