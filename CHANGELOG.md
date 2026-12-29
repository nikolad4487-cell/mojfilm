# Promjene

## V1.0 – razvojni presjek
- Dodani Next.js, Tailwind, kategorije, tražilica, lokalna lista i stranice naslova s odabirom sezone te prethodne i sljedeće epizode.
- Dodana SQL migracija s privatnim skicama, ulogama, RLS pravilima i zapisima objave.
- Dodan demo s lokalnim videom i nastavkom gledanja za HTML video.

## V1.1 – djelomično
- Dodani WXR parser, lokalni izvještaj, administracijski probni uvoz, spremanje skica i zaštita od ponavljanja.
- Dodana serverska provjera uloge, ručna potvrda izvora, provjera metapodataka i SQL uklanjanje neispravnog izvora iz objave.
- Dodani testovi za PGlite i Chromium. Provjera stvarnih videa zahtijeva mrežni pristup.

## V1.2 – početak
- Dodan lokalni alat za WebP iz ovlašteno dostupne datoteke. Slanje na Storage još nije provjereno.

## Konfiguracija Vercela

- U vercel.json postavljeni su Next.js, naredba za izgradnju i izlazna mapa .next.

- Prijava na Vercelu koristi Supabase Auth preko poslužitelja. Lokalni ključ dostupan je samo uz izričitu lokalnu konfiguraciju.

## Slike kataloga
- Dodano ručno učitavanje postera, pozadina i slika epizoda uz provjeru formata i privatnu pohranu.

## Grupna objava i kadrovi
- Odabir po kategoriji, potvrda reprodukcije i prava, pojedinačni rezultati i preskakanje objavljenih naslova.
- Radnik za Drive i lokalne kopije s odabirom kadra. YouTube prikazuje službenu sliku.

- Izbornik i oznaka sezone prikazuju se samo za naslove s više dostupnih sezona.

- Administracija pamti Supabase prijavu u HttpOnly kolačićima i obnavlja sesiju pri sljedećem zahtjevu. Odjava briše sesiju u trenutnom pregledniku.
- Dodano skupno označavanje provjerenih reprodukcija u pojedinačnim obrascima bez automatske objave.

- Provjera Google diska prikazuje ID, mjesto u katalogu i izričite zabrane uz mogućnost skrivanja pojedinog izvora.

- Dodana skupna provjera i povlačenje objavljenih izvora s izričitom Googleovom zabranom.

- Dodano ručno trajno brisanje naslova i izvora te skupno brisanje nakon provjere Googleove zabrane i prethodnog skrivanja. Potrebna je migracija 002.

## Ručni unos
Dodani su novi naslovi, sezone i epizode s Google diska u administraciji, uz provjeru duplikata i SQL migraciju 003_manual.sql.

## Administracija nakon brisanja
Skice bez aktivnog izvora izdvojene su iz grupne objave i potvrda.

## Izdvajamo
Cijela slika kraj teksta ili iznad njega na mobitelu. Novi posteri i banneri zadržavaju omjer stranica pri spremanju.

## Googleove zabrane u skicama
Ispravljeno preskakanje potvrđeno blokiranih videa koji nikad nisu bili javni. Dodano brisanje iz izvještaja nakon nove provjere.

## Računi i zajednica
- Prijava, registracija i odjava preko Supabase Autha, lista uz račun, brzi odabir, ocjene, komentari i forum s odgovorima i moderiranjem.
- Odobrenje preuzimanja po Drive izvoru. Potrebna je migracija 004_community.sql.

## Prikaz i uređivanje slika
- Kartice čuvaju cijeli poster. Jezik i brzi odabir su ispod slike.
- Pretpregled kadra, pomicanje, povećanje i zakretanje u administraciji prije spremanja.

## Postavke gledatelja i orijentacija slika
Zupčanik otvara izbor veličine kartica, opisa, podataka ispod naslova i smanjenog kretanja. Postavke ostaju u pregledniku. Kartice i epizode prate orijentaciju slike, a uređivač čuva omjer i pri zakretanju.

## Pouzdanost prikaza
Ponovno učitavanje playera i otvaranje odabrane epizode na službenoj stranici. Manji upiti za slike, obnova isteklih poveznica javnih naslova i zamjenska slika pri pogrešci.

## Google Drive na Androidu
Na podržanim preglednicima na Androidu player počinje u odvojenoj sesiji. Moguće je prebaciti se na standardni način i zapamtiti odabir u pregledniku.

## Automatsko učitavanje Drive playera
Uklonjen je izbor načina rada. Ugrađeni player odmah traži odvojenu sesiju na svim uređajima.

## Grupna preuzimanja
Dodana grupna odobrenja i automatsko odobravanje novih Drive izvora uz migraciju 005_offline.sql.

## Zajednička obrada kataloga
Jedna grupna potvrda za dostupne preglede videa, objavu skica i preuzimanje javnih Drive videa. Izvještaj prikazuje nedostupne slike i pogreške.

## Numeracija epizoda
- Engleski Sailor Moon Cosmos - Movie s dijelovima 2 i 3 u prvoj sezoni prikazuje 1 i 2. Za druge uzastopne nizove koji počinju nakon 1 automatski ispravak vrijedi kad nazivi svih dijelova potvrđuju niz od 1.
- U administraciji pod „Provjera brojeva epizoda” moguće je promijeniti prikaz za pojedinu objavljenu sezonu i vratiti izvorne brojeve. Odluka u postojećoj tablici settings vrijedi za isti popis izvora i brojeva. Izvorni brojevi u administraciji ostaju sačuvani radi sličica i upravljanja videima.

## Grupni prijenos slika
U administraciji se može odabrati više JPG, PNG i WebP datoteka. Uparivanje koristi naziv naslova, slug ili ime prve WordPress slike za poster te oznaku S01E02 za epizodu. Prije prijenosa administrator može isključiti pojedine parove. Grupni prijenos ne prepisuje datoteke u spremniku.

## Skice slika
- Grupni unos zadržava slike bez jasnog para i datoteke s prefiksom `SKICA -` u lokalnim skicama prijavljenog administratora. Slike istog sadržaja spremaju se jednom.
- Skica ima pretpregled, ručni izbor naslova i mogućnost uklanjanja. Spremanje postera ne stvara naslov i ne prepisuje datoteku u spremniku.

## ZIP s posterima
- Administracija lokalno raspakirava izvorni ZIP, prepoznaje provjerene postere prema sadržaju i nudi izravno preuzimanje pripremljene arhive. Za spremanje odabranih slika nije potrebno preuzimati novi ZIP.

## Veći posteri
Podržani su JPG, PNG i WebP do 50 MB i 24 megapiksela te ZIP do 50 MB. Izravno odabrane slike prepoznaju se kao u ZIP-u. Slike iznad 4 MB šalju se u privremeni privatni spremnik, provjeravaju na poslužitelju i spremaju kao optimizirani WebP.

## Uređivanje objavljenih naslova
- Dodano uređivanje naslova i epizoda za filmove, serije i crtiće. Promjena naziva čuva javnu adresu.
- Dodano stvaranje sezone s prvom epizodom i zasebno odobravanje novih epizoda. Migracija 006 sprema skicu i objavu u jednoj transakciji i odbija zastarjelu izmjenu.


## Uređivanje poveznica i prazne skice
- Administracija automatski generira novu poveznicu pri promjeni naslova i dopušta ručno uređivanje završnog dijela te regeneriranje stare adrese.
- Migracija 007 atomarno ažurira objavu i skicu te preusmjerava stare URL-ove. ID i izvori ostaju nepromijenjeni.
- Novi naslov može se spremiti kao privatna skica bez Google Drive videa, uz učitavanje slika i naknadni unos izvora.

## Player na telefonu, tabletu i računalu
- Dodani gumbi „Cijeli zaslon” i „Smanji prikaz” izvan ugrađenih kontrola. Preglednici koji ne dopuštaju cijeli zaslon mogu povećati prikaz do veličine prozora.
- Na uskim zaslonima video koristi punu širinu, a opis slijedi nakon playera. Promjena prikaza zadržava isti ugrađeni video.

## Trajanje filmova i crtića
- Pri dodavanju videa i uređivanju objave moguće je upisati minute za samostalni video ili pojedinu epizodu. Novi film može se odmah dodati u epizodama.
- Gledatelji vide trajanje odabranog videa iznad playera. Prazno polje uklanja prikaz trajanja.

## Skupno spremanje trajanja s Google diska
- Administrator može dohvatiti trajanja filmova, crtića i epizoda u grupama i vidjeti izvorne sekunde te zaokružene minute. Postojeće vrijednosti zamjenjuju se samo uz potvrdu.
- Migracija 008 sprema minute u skice, epizode i postojeće javne prikaze u jednoj transakciji po grupi.

## Pristup trajanju preko Google računa
- Nakon greške pristupa omogućen je ponovni dohvat uz konfiguriranu OAuth obnovu. Izvještaj nudi otvaranje problematičnog videa na Disku i pojašnjava HTTP 404.

## Google prijava u playeru
- Uz automatski odvojeni prikaz dodan je izbor standardnog Google okvira. Preglednik pamti odabir, a gledatelj ga može poništiti iznad videa.

## Numeracija za Pretty Guardian Sailor Moon Cosmos – The Movie
- U prvoj sezoni engleske verzije Part 1 i Part 2 prikazuju se kao epizode 1 i 2. Puni naslov dobio je vlastitu postavku kako ga stara odluka za kraći naziv ne bi vratila na 2 i 3.
- Uređivač objave, slike, provjere i trajanja prikazuju ispravljene brojeve. Datoteke i pohranjeni identifikatori ostaju isti.

## Logotip za dijeljenje i kartice
- Početna stranica i kategorije sada imaju sliku MojFilma 1200 × 630 za Facebook i druge društvene mreže. Pojedinačni naslov zadržava svoj poster ako postoji.
- Dodane su kanonske adrese, hrvatske Open Graph oznake i ikone crvene filmske klape za kartice i početni zaslon.

## Blagdanska čestitka
- Iznad navigacije javnih stranica dodani su božićni i uskrsni banneri. Administratori mogu zasebno uključiti čestitke i zakazati njihovo trajanje prema hrvatskom vremenu.

## Godišnji božićni raspored
- Božićna čestitka automatski se prikazuje od početka 1. prosinca do kraja 1. siječnja po hrvatskom vremenu. Uskrs ostaje ručni. Oba prekidača ostaju dostupna.

## Opis iznad playera
- Opis naslova prikazuje se ispod godine, žanra, trajanja i jezika. Na mobitelu se prikazuju do dva retka, a na širim zaslonima do tri. Duži opisi imaju gumbe „Prikaži više” i „Prikaži manje”.

## Društvene mreže

U administraciji se mogu spremiti Facebook, Instagram i TikTok poveznice. Ikone u podnožju javnih stranica prikazuju se samo za unesene valjane poveznice; brisanjem poveznice skriva se ikona. Postojeća tablica postavki dovoljna je, bez dodatne SQL migracije.

## Forum MojFilm
- Postojeći forum proširen je na pregled devet kategorija, javne stranice kategorija i tema, pretraživanje naslova, sortiranje, broj odgovora i pregleda te posljednju aktivnost.
- Registrirani članovi odmah otvaraju teme i odgovaraju bez odobrenja administratora. Autor može uređivati i brisati vlastite objave. Administrator može prikvačiti, zaključati, premjestiti i moderirati teme.
- Migracija 009_forum.sql čuva stare teme i komentare. Stare teme dobivaju kategoriju „Slobodne rasprave”. Do primjene migracije ostaje dostupan stari popis tema.

## Flimko i korisničke postavke
- Dodan Flimko s lokalnim pretraživanjem objavljenog kataloga, osnovnom pomoći, opcionalnim Gemini odgovorima i postavkama administratora.
- Poslužiteljski ključ, izričit izbor Gemini načina, ograničenja po danu i minuti te povratak na lokalnu pretragu u slučaju greške.
- Registracija i postavke računa podržavaju neobavezno ime i prezime te izričit izbor primanja promotivnih poruka. Početno isključeno; korisnik može povući privolu. Podaci se spremaju u Supabase Auth metapodatke i nisu javni.

## Prikaz imena članova
- Ime i prezime imaju prednost nad nadimkom u zaglavlju, na računu i pri novim forumskim objavama. Stariji računi podržavaju postojeće prikazano ime iz Supabase Auth metapodataka ili profila.
- Odabir prikazanog imena ažurira se odmah nakon spremanja, uz obavijest o javnom prikazu u obrascima objava. E-pošta ostaje privatna, a prethodne objave nisu prepisane.

## Ispravak starog potpisa na forumu
- Član može zamijeniti stari generički potpis „Gledatelj” svojim spremljenim prikazanim imenom na vlastitim forumskim temama i odgovorima. Ostali potpisi, tuđe objave i sadržaj ne mijenjaju se. Forum se nakon ispravka ponovno učitava.

## Filmko
- Ispravljeno ime u sučelju, spremljenim pozdravima i uputama. Gemini automatski odgovara bez odabira načina rada. Zadržane su kvote, obavijest o slanju pitanja Googleu i lokalna pretraga.

## Filmko i pretraga po opisu
- Filmko povezuje česte hrvatske nazive likova i predmeta s engleskim riječima u naslovima i opisima. Kod jakog podudaranja predlaže i drugu kategoriju te pamti tragove pri ispravku kategorije.

## Google AdSense
- Dodana je asinkrona skripta za potvrdu vlasništva na javnim stranicama. Administracija je izostavljena.

## Uvoz sezone i jezik crtića
- Uvoz iz mape Google diska u skice s pregledom duplikata i provjerom sezone.
- Izmjena jezika i prijevoda objavljenih crtića uz čuvanje starih adresa u migraciji 010.

## Brojevi epizoda unutar sezone
- Uvoz iz mape prepoznaje broj iza naziva serije, prikazuje izvorni broj i broj unutar sezone te podržava odabir raspona.

## Jezici po sezonama
- Uređivač podržava neovisan odabir jezika i prijevoda po sezoni. Player i popis epizoda prate odabranu sezonu. Filtri kataloga obuhvaćaju objavljene sezone.

## Sailor Moon S
- U trećoj sezoni prepoznaje se broj iza naziva serijala. Pregled mape upozorava na neprepoznate brojeve u zadanom rasponu.

## Broj na kraju naziva epizode
- Uvoz prepoznaje oznaku grupe poput [drgn] ispred naslova te upozorava kad mapa sadrži broj 1, a upisan je kasniji početak.

## Privatnost i oglasi
- Dodane stranice Politika privatnosti i Uvjeti korištenja, poveznice u podnožju i zapisi u karti weba.
- AdSense čeka prihvaćanje na javnim stranicama kataloga. Izbor vrijedi 180 dana po pregledniku i može se povući u podnožju. Provjera vlasništva koristi metaoznaku.

## Informacije i filmske preporuke
- U podnožje i kartu weba dodane su stranice O nama, Kontakt, Prijava povrede autorskih prava te Preporuke i recenzije s tri osvrta.
- Prijava otvara predložak u programu za e-poštu. Stranica ne šalje podatke automatski.

## Evidencija distribucije i Googleova privola
- Administracija prikazuje objavljene naslove bez evidentirane oznake dokumenta. Oznaka se veže uz verziju zapisa i ne služi kao automatska dozvola.
- Pojedinačno povlačenje zadržava skicu i onemogućuje ponovnu grupnu i automatsku objavu povučenog naslova.
- Dodan je ads.txt. Lokalni pristanak pokreće Googleov sustav za privole, a AdSense čeka zaseban TCF signal.

## Prikaz Googleove privole
- Dodana oznaka googlefcPresent i povratna informacija nakon prihvaćanja oglasa. U slučaju nedostupne skripte ili izostanka odgovora nakon deset sekundi korisnik može pokušati ponovno.
- Prethodno učitani odabir razlikuje se od nove odluke. Googleove postavke moguće je otvoriti iz podnožja kada su dostupne.

## Zakašnjelo učitavanje privole
- MojFilm provjerava dostupnost TCF sučelja i kada postane dostupno nakon Googleove obavijesti. Jedna registracija prati promjene privole.
- Ako Google ne potvrdi dostupnost poruke, postavke prikazuju dokle je stiglo učitavanje bez prikaza privatnih podataka.

## Ponovna provjera Googleove privole
- Neuspješna registracija za praćenje odluke pokreće ograničene ponovne pokušaje. Prilikom otvaranja Googleovih postavki ostaje vidljiva informacija o prethodnom odgovoru ako prikaz izostane.
- Ako Google ne potvrdi otvaranje prozora, može se ponovno učitati stranica umjesto ponavljanja istog poziva.
