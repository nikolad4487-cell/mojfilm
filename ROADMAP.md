# Plan razvoja

| Faza | Dostupno sada | Preostali rad |
|---|---|---|
| V1.0 | Demo, kategorije, epizode, tražilica, osnovni SEO i SQL | Integracijski test na Supabaseu, stvarni playeri, popularnost, stari URL-ovi i 301 |
| V1.1 | Administratorski uvoz, probni izvještaj, skice, osnovni Video Checker | Stvarna provjera prava i videa, korisničko sučelje koša, zamjena izvora, uređivanje i grupne radnje, red čekanja za velike uvoze |
| V1.2 | FFmpeg za lokalnu datoteku | TMDB povezivanje, ručni odabir, automatski odabir slike i provjera Storagea |
| V1.3 | Drive player i osnovno čitanje statusa uz ključ | OAuth za više računa, šifrirani tokeni, odabir mapa, radnik za sinkronizaciju i pravila objave |
| V1.4 | YouTube player i provjera metapodataka | Kanali, playliste, kvote, dohvat novih videa |
| V1.5 | Administratorski Auth, lokalna lista i nastavak za probni video | Registracija, oporavak lozinke, profili, favoriti, povijest i sinkronizacija |
| V2.0 | Lokalni testovi | Neovisna sigurnosna provjera, ograničenja po korisniku, nadzor, testovi opterećenja, sigurnosne kopije i deployment |

Produkcijski prijelaz čeka testove u zasebnom projektu te potvrdu distribucijskih prava. U ovoj fazi nema automatske objave ni promjena domene.

Za provjeru Vercela usporedite produkcijsku granu main, korijen projekta ./ i dodijeljenu domenu sa zadnjim uspješnim deploymentom.

Za V1.1 provjeriti prijavu na stvarnom Vercel projektu nakon postavljanja poslužiteljskih varijabli.

V1.2 podržava ručno spremanje slika. Preostaje potvrditi prijenos na stvarnom Supabase projektu i povezati TMDB.

Grupna objava i radnik za kadrove su implementirani. Preostaje provjera stvarnih Drive dozvola, produkcijskog Storagea i povezivanje TMDB-a.

V1.0 automatski prikazuje odabir sezone od druge objavljene sezone nadalje.

Administratorska prijava podržava automatsku obnovu. Provjeriti pravila trajanja sesija u produkcijskom Supabase projektu.
Skupne potvrde reprodukcije dostupne su za jedan naslov i cijeli popis.

Drive provjera prepoznaje izričite poruke u HTML-u. Preostaje provjera stvarnih odgovora i povezivanje više vlasničkih računa.

Skupno povlačenje Drive zabrana treba potvrditi na produkcijskim odgovorima Googlea.

Trajno brisanje zahtijeva primjenu migracije 002 u produkciji. Provjera izvršena u izoliranoj bazi.

## Ručni unos s Diska
Implementirano spremanje pojedinačnih poveznica i iframeova u skice. Preostaje primjena migracije 003 u produkciji i provjera stvarne reprodukcije.

## Popisi za objavu
Dovršeno izdvajanje praznih skica uz zadržavanje ručnog dodavanja i brisanja.

## Izdvojeni naslovi
Prikaz cijele slike implementiran. Za ranije izrezane datoteke potrebno je ponovno učitati izvornik.

## Provjera skica
Dodana provjera javnog kataloga i zapis zabrane prije brisanja skrivenog izvora. Produkcijski rezultat treba provjeriti u administraciji.

## Računi i zajednica
Implementirani su računi, liste, glasovi, forum, komentari i odobrena Drive preuzimanja. Preostaje provjeriti produkcijske potvrde e-pošte, ograničenja Drivea i migraciju 004 na stvarnom projektu.

## Uređivanje slika
Implementirani su prikaz cijelog postera i uređivanje kadra u pregledniku. Preostaje provjera stvarnog spremnika i starih izvornika.

## Postavke prikaza
Dodane su lokalne postavke i prilagodba vodoravnim, okomitim i kvadratnim slikama. Stare slike s ugrađenim rubovima mogu zahtijevati ponovni prijenos izvornika.

## Dijagnostika reprodukcije
Dodane kontrole za ponovno učitavanje i provjeru izvora. Za utvrđivanje uzroka blokade potrebno je usporediti ugrađeni i izravni prikaz u zahvaćenom pregledniku.

## Reprodukcija na mobitelu
Dodan je odvojeni okvir za Google Drive. Potrebna je potvrda reprodukcije na pogođenom Android uređaju s pravim Googleovim playerom.

## Prikaz bez Google prijave
Automatski odvojeni okvir proširen je na sve podržane preglednike. Za privatne datoteke ostaje izravna poveznica na Disk.

## Preuzimanja s Diska
Implementirane grupne dozvole i automatika. Preostaje primjena 005_offline.sql i aktivacija u produkciji.

## Obrada kataloga
Grupna obrada implementirana. Potrebno pokrenuti na produkcijskom katalogu i pregledati izvještaj o nedostupnim slikama.

## Numeracija epizoda
Dodan pregled uzastopnih nizova koji počinju nakon 1 i povratni ispravak prikaza. Preostaje provjera stvarnog produkcijskog kataloga. Nizovi s prazninama ili ponovljenim brojevima ostaju nepromijenjeni.

## Slike s računala
Dostupni su pregled parova i grupno spremanje u Supabase Storage. Potrebno je odabrati stvarne datoteke i provjeriti parove u produkciji. Dvosmislene nazive treba razriješiti pojedinačno.

## Ručno povezivanje postera
Skice slika dostupne su u pregledniku u kojem je obavljen odabir datoteka. Preostaju provjera s produkcijskim katalogom i, po potrebi, sinkronizacija skica među uređajima.

## Arhive slika
Dodana obrada ZIP-a u pregledniku i preuzimanje obrađenih slika. Preostaje provjera s produkcijskim naslovima i spremnikom.

## Veći posteri
Ujednačena priprema pojedinačnih slika i ZIP-a. Ostaje provjera na produkcijskom spremniku.

## Uređivanje objava
- Dostupno nakon migracije 006. Administrator može mijenjati podatke objava i epizoda, dodavati sezone te odabrati nove epizode za objavu.
- Lokalno provjereno u pregledniku sa simuliranim Supabase API-jem i zasebno u PGliteu. Preostaje provjera na stvarnom Supabase projektu nakon primjene SQL-a.


## Poveznice i skice bez videa
Uređivanje poveznice i preusmjeravanje implementirani su u migraciji 007. Prazna skica može se izraditi i dopuniti bez objave. Preostaje provjeriti migraciju i rad na produkcijskom Supabase projektu.

## Prilagodba playera
- Lokalni Chromium pokriva dodir, promjenu orijentacije, povećavanje i smanjivanje na širinama od 320 do 1440 px sa simuliranim ugrađenim sadržajem.
- Preostaje provjera stvarnih kontrola Google diska i YouTubea na fizičkim uređajima s Androidom i iOS-om.

## Trajanje videa
- Ručni unos minuta za samostalne naslove i epizode koristi postojeće podatke kataloga. Za skicu bez videa minute se unose pri dodavanju poveznice.
- Preostaje provjera na produkcijskom katalogu. Automatsko mjerenje trajanja nije dio ovog unosa.

## Google Drive i trajanja
- Dodan je ručno pokrenut skupni dohvat trajanja iz metapodataka Drivea uz migraciju 008. Lokalno su provjereni odgovori simuliranog API-ja i spremanje u PGliteu.
- Preostaje provjera sa stvarnim Google računom i produkcijskim Supabaseom. Gumb ne obrađuje YouTube niti pokreće pozadinsku sinkronizaciju.

## Ovlasti za trajanje na Disku
- Obnova pristupa testirana je simulacijom triju odgovora 404. Preostaje provjera stvarnim ovlaštenim računom. Postavke OAuth klijenta unose se na poslužitelju.

## Prijava u ugrađenom prikazu
- Gledatelj može promijeniti način učitavanja Google diska bez promjene videopoveznice. Potrebna je provjera s pravim Google računom i pravilima kolačića gledatelja.

## Numeracija Cosmosa
- Puni engleski naslov povezan je s ispravkom za prvu sezonu. Administracija koristi iste prikazane brojeve kao javni katalog, dok „Provjera brojeva epizoda” i dalje prikazuje i izvorne vrijednosti za usporedbu.
- Preostaje provjera nad stvarnom objavom nakon implementacije.

## Pregled poveznice
- Slika za dijeljenje i ikone generiraju se naredbom `node scripts/brand.mjs` iz vektorskog znaka. Lokalna provjera obuhvaća HTML za Facebook i dostupnost slika.
- Facebook samostalno osvježava ranije spremljene preglede. Za ručnu provjeru unesite https://mojfilm.hr/ u Facebook Sharing Debugger i odaberite „Scrape Again”.

## Blagdanski banner
- Božić ima godišnji raspored, Uskrs ručne datume. Obje čestitke imaju vlastiti prekidač. Javna stranica provjerava promjenu dana i u otvorenoj kartici.

## Prikaz opisa
- Opis je iznad videa. Otvaranje cijelog teksta zadržava učitani player, a sezone i epizode ostaju ispod njega. Preostaje provjera stvarnih naslova u produkciji.

## Društvene mreže

- [x] Administratorski unos Facebook, Instagram i TikTok profila.
- [x] Automatsko prikazivanje i skrivanje ikona u javnom podnožju, na računalu i mobitelu.

## Forum
- [x] Odvojene kategorije, teme i odgovori, pretraživanje, statistike i posljednje aktivnosti.
- [x] Samostalna registracija i izravno objavljivanje kroz postojeće račune.
- [x] Administratorsko prikvačivanje, zaključavanje, premještanje i moderiranje.
- [ ] Primijeniti migraciju 009_forum.sql u produkciji i provjeriti registraciju te pisanje s pravim računom.

## Filmko i korisnički račun
Filmko automatski koristi Gemini bez prekidača. Lokalna pomoć ostaje dostupna u slučaju pogreške ili dosegnute kvote. Za generativni AI postaviti poslužiteljski ključ i provjeriti raspoloživu kvotu. Implementirani privatni podaci računa i postavka promotivnih e-poruka. Slanje newslettera nije implementirano; prije slanja treba osigurati provjerene adrese, odgovarajući zapis privole i jednostavnu odjavu u svakoj poruci.

## Prikaz imena članova
Dovršeno prikazivanje imena i prezimena, podrška za starije račune i prikaz javnog imena pri novim objavama; postojeće objave nisu mijenjane.

Dodan je samostalni ispravak prethodnih generičkih potpisa vlastitih forumskih objava bez SQL migracije i bez preimenovanja tuđih objava.

## Prepoznavanje naslova po tragovima
- Dodani su hrvatski padeži i engleski pojmovi za dio likova i predmeta. Rječnik treba proširivati stvarnim primjerima iz kataloga.

## Google AdSense
- Nakon objave treba potvrditi vlasništvo u AdSenseu i zatražiti Googleov pregled. Prije prikaza oglasa provjeriti postavke privole i sigurnosnu politiku okvira.

## Sezone i jezične verzije
- Implementirani su jednokratni uvoz mape u skice i uređivanje oznaka crtića. Preostaju primjena migracije 010 u produkciji i provjera s ovlaštenim Google računom.

## Numeracija po sezonama
- Dodani su prepoznavanje neprekinutog niza i ručni raspon u pregledu mape. Preostaje provjera na stvarnoj mapi Google diska.

## Jezici po sezonama
- Dodane su postavke za sezone objavljenih naslova. Oznake opisuju dostupni sadržaj i ne mijenjaju zvuk ni titlove videa.

## Provjera raspona mape
- Dodani su prepoznavanje oznake Sailor Moon S i popis praznina. Preostaje provjera stvarne mape iz administracije.

## Uvoz označenih datoteka
- Dodani su prepoznavanje oznake grupe i povratak na broj 1 iz pregleda. Provjera stvarne mape ostaje u administraciji.

## Privatnost i oglasi
- Dostupne su pravne stranice i lokalni odabir za učitavanje AdSensea.
- Vlasnik treba potvrditi identitet i adresu voditelja obrade, kontakt, stvarne rokove čuvanja i uvjete prijenosa. Prije personaliziranih oglasa u EGP-u, UK-u i Švicarskoj konfigurirati Googleov certificirani CMP, provjeriti CSP, povlačenje privole i stvarne zahtjeve. Lokalni odabir samostalno ne šalje TCF signal.

## Sadržaj i kontakt
- Dostupni su prvi osvrti i upute za prijavu povrede prava. Provjeriti stvarnu dostavu pošte i dokumentaciju o pravima za pojedina djela prije ponovne prijave AdSenseu.

## Provjere prije zahtjeva za novi pregled
- Ugrađeni su evidencija dokumentacije, povlačenje objave i povezivanje s Googleovim sustavom za privole.
- Preostaju objava poruke u AdSenseu, provjera stvarnog TCF signala i ovlaštenja po naslovima, provjera drugih povezanih web-lokacija i odgovori na eventualne mjere u centru za pravila. Detalji u docs/ADSENSE.md.

## Dijagnostika poruke o privoli
- Dodana provjera izostanka odgovora, pogreške skripte i prethodne odluke. Na produkciji provjeriti objavu poruke u AdSenseu i prikaz s aktivnim Googleovim računom izdavača.

## Učitavanje europske poruke
- Dodan test odgođenog TCF sučelja. Poruka je u AdSenseu označena kao objavljena. Još treba provjeriti njezin stvarni prikaz na domeni.

## Odgovori Googleova sučelja
- Dodana obrada neuspjele registracije i razlikovanje nedovršenih odgovora. Potvrda objave u AdSenseu ne potvrđuje isporuku poruke posjetitelju. Provjeriti stvarni prikaz i odgovor u produkciji.
