# Supabase

1. Upotrijebite odvojeni testni projekt. Provjerite ograničenja besplatnog plana. U praznoj bazi primijenite supabase/migrations/001_catalog.sql jednom iz SQL Editora. Prije promjena postojeće baze izradite kopiju.
2. U Auth stvorite korisnika kojem želite povjeriti administraciju. U SQL Editoru zamijenite oznaku njegovim stvarnim UUID-om i pokrenite sljedeći SQL.

       insert into public.roles(user_id,role) values ('UUID_ADMINISTRATORA','admin')
       on conflict(user_id) do update set role=excluded.role;

3. Na Vercelu u Settings → Environment Variables za Production postavite SUPABASE_URL na Project URL i SUPABASE_SERVICE_ROLE_KEY na serverski ključ istog projekta. Podržani su i NEXT_PUBLIC_SUPABASE_URL te SUPABASE_SECRET_KEY. Prijava više ne zahtijeva javni anon ključ. Tajni ključ nikada ne stavljajte u NEXT_PUBLIC varijable. Uklonite lokalni ključ na poslužitelju i pokrenite Redeploy.
4. Prijavite se na /admin/. Ruta koristi Auth getUser i provjerava tablicu roles za svaki zahtjev. Klijent bez ovlasti ne smije vidjeti migration_records ni video_sources. Provjerite i negativan slučaj s običnim računom. Anonimno čitanje naslova ograničeno je na odobrene i objavljene retke. Pristup profilu, favoritima i povijesti vezan je uz auth.uid().
5. Za radnika slika izradite privatni Storage spremnik thumbnails. Dopustite samo WebP i ograničite veličinu. Za dostavu privatnih slika u budućoj integraciji koristite kratkotrajne potpisane URL-ove.

Lokalno testiranje koristi PGlite s privremenom shemom auth. Ono ne provjerava stvarnu Supabase prijavu, mrežu ni Storage. Uloga service_role zaobilazi RLS. Zbog toga ključ ne smije doći u klijentski kod.

## Slike u administraciji

U Spremljenim skicama otvorite naslov, zatim u odjeljku Slike objave odaberite poster, pozadinu ili epizodu. Odaberite JPG, PNG ili WebP do 50 MB i 24 megapiksela. Kliknite Spremi sliku. Pri prvom prijenosu poslužitelj kreira privatni spremnik mojfilm-images. Koristi se postojeća tablica media_assets. Nije potreban novi SQL. Provjerite prikaz nakon ponovnog otvaranja. Zamjena prepisuje odabranu sliku. Sačuvajte izvornike na vlastitom uređaju. Slike objavljenih naslova prikazuju se preko poveznica koje vrijede sat vremena. Za obnovu osvježite stranicu.

## Trajno brisanje iz MojFilma

Nakon prve migracije u SQL Editoru jednom pokrenite cijeli sadržaj supabase/migrations/002_delete_catalog.sql. Skripta dodaje funkciju dostupnu samo poslužitelju. Ne pokreće brisanje.

U administraciji otvorite Spremljene skice. Gumb „Obriši samo blokirane i već skrivene videe” nakon upisa OBRIŠI pokreće skupnu provjeru. Ostavite karticu otvorenu. Poslužitelj mora dobiti izričitu Googleovu poruku o kršenju uvjeta. Baza zasebno traži status ograničenog pristupa u skici i izvoru, zapis ranije provjere i odsutnost poveznice iz svih javnih naslova. Nejasni odgovori i privremene pogreške preskaču se. Prethodni broj skrivenih izvora ne određuje broj brisanja. Prazni naslovi ostaju skice.

Ručni gumbi „Trajno obriši izvor” i „Trajno obriši cijeli naslov” dopuštaju brisanje odabranog sadržaja čak i ako je javno dostupan. Provjerite što piše u potvrdi. Uklanjaju se povezani zapisi i pripadajuće slike u spremniku mojfilm-images. Ako brisanje iz spremnika ne uspije, aplikacija prikazuje upozorenje. Zapisi o administratorskim radnjama ostaju. Brisanje se ne može poništiti iz aplikacije. Izvorne datoteke na Driveu, WordPress i XML ostaju netaknuti. Ponovni uvoz XML-a može vratiti cijeli obrisani naslov.

## Ručni unos s Google diska
Nakon osnovne migracije pokrenite supabase/migrations/003_manual.sql u SQL Editoru. U administraciji otvorite „Dodaj crtić, seriju, film ili epizodu”. Odaberite novi ili postojeći naslov. Za samostalni crtić označite opciju bez epizoda. Za novu sezonu unesite njezin broj i prvu epizodu. Zalijepite HTTPS poveznicu za dijeljenje pojedinačne datoteke ili Googleov iframe. Sprema se samo standardna adresa playera. Mape i poveznice koje zahtijevaju resourcekey nisu podržane. Dozvole ostaju iste.
Nakon spremanja možete odmah dodati sljedeću epizodu. U skicama otvorite naslov, dodajte poster, provjerite reprodukciju i označite sve željene izvore, uključujući ranije objavljene. Potvrdite prava i objavite. Objava zamjenjuje javni popis epizoda odabranim izvorima.

### Zabrane u skicama
„Novo skriveno” broji samo uklanjanja iz javnog prikaza u toj provjeri. Nula je moguća i kad se zabrana odnosi na skicu ili na epizodu izostavljenu iz objave. Nakon provjere odaberite „Obriši skrivene zabrane iz izvještaja” i upišite OBRIŠI. Broj na gumbu označava datoteke za ponovnu provjeru. Poslužitelj ponovno traži izričitu zabranu i provjerava da se poveznica ne nalazi ni u jednoj javnoj objavi. Za skice bez ranijeg skrivanja sada se prije brisanja bilježi rezultat provjere. Funkcija iz 002_delete_catalog.sql ponovno provjerava uvjete u bazi. Javni izvori se preskaču. Nakon završetka provjerite broj obrisanih zapisa i eventualne preskočene izvore.

## Računi gledatelja, forum i preuzimanje

1. U istom projektu u kojem je katalog otvorite SQL Editor i jednom izvršite `supabase/migrations/004_community.sql`. Potrebna je postojeća shema 001. Skripta ne briše podatke. Dodaje teme, komentare, glasove i odobrenja preuzimanja. RLS ograničava izravan pristup. API provjerava prijavu, autora i administratorsku ulogu.
2. U Authentication → Providers uključite Email i registraciju novih korisnika. U URL Configuration upišite javnu adresu MojFilma kao Site URL. Ako je uključena potvrda e-pošte, korisnik mora otvoriti poruku pa se prijaviti. Provjerite ograničenja isporuke pošte. Za slanje izvan tima na Supabaseu može trebati vlastiti SMTP. Nikakva pretplata ne aktivira se ovom migracijom.
3. Na Vercelu koristite postojeći SUPABASE_URL i SUPABASE_SERVICE_ROLE_KEY. Gledatelji imaju odvojene HTTP-only kolačiće od administracije. Za moderiranje prijavite se administratorskim računom i u javnom sučelju. Odjava iz jednog sučelja ne zatvara drugo.
4. Klik na + ispod postera mijenja listu. Gosti imaju lokalnu listu preglednika, a prijavljeni korisnici zasebnu listu na računu. Liste se ne spajaju automatski. Na detaljima naslova prijavljeni korisnici mogu promijeniti ili poništiti glas i komentirati. Forum je na /forum/. Objave su javne, uključujući nadimak. Autor i administrator mogu obrisati objavu. Brisanje teme uklanja i odgovore.
5. U administraciji uz pojedini Drive video pritisnite „Dopusti preuzimanje” samo ako imate prava na distribuciju kopija. Za povlačenje poveznice koristite „Ukini preuzimanje”. Gumb ispod playera otvara službeno Googleovo preuzimanje za odabranu epizodu. Datoteka se za gledanje bez interneta otvara u uređaju. Google može zatražiti prijavu, potvrdu ili odbiti preuzimanje. Aplikacija ne mijenja pravila dijeljenja i ne može povući već preuzete kopije. YouTube nije podržan za preuzimanje.
6. U „Slike objave” odaberite poster, pozadinu ili epizodu. Učitajte novu sliku ili otvorite spremljenu. Provjerite kadar, podesite povećanje i pomake ili zakrenite sliku. „Vrati izvorni kadar” poništava izmjene prije spremanja. Zamjena prepisuje spremljenu sliku, pa sačuvajte izvornik. Za ranije odrezane slike učitajte original ponovno.

## Grupna preuzimanja
Nakon 004_community.sql pokrenite 005_offline.sql u SQL Editoru. Migracija sama ne mijenja postojeća odobrenja. U administraciji pod „Spremljene skice” otvorite „Preuzimanja s Google diska”. Za sadržaje za koje imate pravo distribucije kopija odaberite „Dopusti za sve postojeće i buduće videe” i potvrdite odabir. Automatika se primjenjuje pri dodavanju novog Drive izvora dok je račun koji ju je uključio administrator. Dozvola se može spremiti uz skicu, a gumb gledatelji vide tek nakon objave naslova i videa. Podržani su dostupni i još neprovjereni Drive izvori za reprodukciju. Google i dalje određuje može li se datoteka preuzeti.

„Ukini preuzimanje” isključuje pojedinačni video i nakon ponovne objave. Nova grupna potvrda za postojeće videe ponovno uključuje te iznimke. „Isključi za buduće videe” čuva postojeće dozvole. „Ukini sva preuzimanja” uklanja i ručna odobrenja za Drive i gasi automatiku. Ne mijenja se dijeljenje na Disku i ne povlače se već preuzete datoteke.

## Zajednička obrada kataloga

U „Spremljenim skicama” otvorite „Automatski dodaj slike, objavi i dopusti preuzimanja”. Pregledajte popis naslova. „Obradi sve” traži jednu potvrdu prava distribucije, preuzimanja i provjerene reprodukcije za cijelu grupu. Ako prava nisu jednaka za cijelu grupu, koristite pojedinačne kontrole. Potrebna je tablica offline_permissions iz 004_community.sql. Postavka za buduće videozapise ostaje nepromijenjena.

Postupak radi u skupinama do četiri videa po zahtjevu. Držite karticu otvorenu. Kod ograničenja broja zahtjeva aplikacija čeka i pokušava ponovno. Obrada se može zaustaviti i ponoviti. Ponovljena potvrda obuhvaća i ranije pojedinačno isključena preuzimanja. Ručne slike ostaju sačuvane. Skice s nejasnim oznakama, duplikatima ili nedostupnim izvorima ostaju za pregled. Za već objavljene naslove obrađuju se samo javne epizode.

Aplikacija pokušava spremiti dostupne Google Drive i YouTube preglede u privatni spremnik kao WebP. Pregled prve dostupne snimke koristi se i za naslov bez postera. Ne preuzima se izvorni video i ne izvodi se FFmpeg na Vercelu. Ako pregled nedostaje, objava se nastavlja uz upozorenje. Za stvarni kadar iz autorizirane datoteke postoji zasebni radnik. Preuzimanje u aplikaciji obuhvaća samo dostupne Drive izvore. Googleove dozvole se ne mijenjaju.

### Slike do 50 MB
U postavkama Storagea provjerite dopušta li projekt datoteke do 50 MB. Aplikacija ne mijenja globalne postavke ni plan naplate. Pri prvom većem prijenosu poslužitelj stvara privatni spremnik `mojfilm-image-uploads` s ograničenjem od 50 000 000 bajtova. Ako spremnik već postoji, mora biti privatan i dopuštati image/jpeg, image/png i image/webp do te veličine.

Nakon provjere administratorske uloge aplikacija za slike veće od 4 MB izdaje potpisanu adresu za jednu privremenu putanju. Preglednik šalje sliku izravno u Storage. Poslužitelj provjerava sliku do 24 megapiksela i sprema optimizirani WebP u `mojfilm-images`. Uređivač šalje uređeni kadar. ZIP se raspakirava u pregledniku uz ograničenje od 64 MB za zbroj raspakiranih slika.

Nakon obrade poslužitelj traži brisanje privremene kopije. Prekid veze prije završne potvrde može ostaviti datoteku u privremenom spremniku. Povremeno pregledajte i uklonite zaostale privremene datoteke nakon završetka prijenosa. Računajte na potrošnju prostora i prometa za preuzimanje izvorne slike radi obrade.

## Uređivanje objavljenog naslova

Na postojećem projektu s prethodnim migracijama u Supabase SQL Editoru otvorite New query, zalijepite cijeli sadržaj [006_edit_published.sql](../supabase/migrations/006_edit_published.sql) i kliknite Run. Skripta postavlja funkciju i ovlasti. Sama ne mijenja objave. Za dodavanje videa potrebna je i ranija migracija 003_manual.sql.

1. Na /admin/ otvorite „Spremljene skice” pa „Uredi objavljene naslove”. Odaberite vrstu i naslov. Poveznica „Pogledaj objavu” otvara javnu stranicu.
2. Promijenite naslov, opis, godinu, žanr ili dobnu oznaku. Otvorite sezonu za naziv, opis i trajanje epizode. „Spremi izmjene” odmah ažurira objavu i skicu uz automatski predloženu novu adresu nakon promjene naziva. Ako je drugi administrator u međuvremenu spremio izmjene, kopirajte svoj tekst i osvježite popis prije novog pokušaja.
3. Za samostalni video prvo označite pretvorbu u prvu epizodu i spremite. Pretvorbu nije moguće poništiti iz uređivača.
4. Odaberite „Dodaj epizodu ili novu sezonu”. Za početak sezone kliknite „Nova sezona”. Provjerite brojeve, zalijepite poveznicu ili iframe Google diska i kliknite „Spremi u skice”.
5. Otvorite sezonu, provjerite reprodukciju i označite samo nove epizode koje želite objaviti. Potvrdite prava i kliknite „Spremi izmjene”. Ranije objavljene epizode ostaju dostupne bez ponovne potvrde.


### Poveznice i prazne skice
Nakon migracije 006 pokrenite [007_title_links.sql](../supabase/migrations/007_title_links.sql) u SQL Editoru MojFilm projekta. U uređivaču naziv automatski predlaže završni dio poveznice; završetak „- The Movie” izostavlja se iz prijedloga. Završni dio možete ručno promijeniti ili ponovno generirati za ranije preimenovane objave. Kategorija, jezik, ID naslova, epizode i slike ostaju isti; stara adresa preusmjerava na novu. Poveznice drugih naslova nisu dostupne za preuzimanje.

U obrascu za novi naslov označite „Spremi naslov bez videa” ili ostavite Google Drive polje prazno. Skica se ne objavljuje. U „Skice bez aktivnog izvora” otvorite naslov, dodajte slike po želji i kasnije dodajte Drive video. Tek nakon provjere izvora i potvrde prava objavite naslov.

## Blagdanski banneri

U administraciji otvorite „Blagdanski banneri”. Prekidačem „Uključi banner” možete isključiti ili ponovno uključiti svaku čestitku zasebno. Nakon promjene kliknite „Spremi bannere”. Postavke se spremaju u postojeću tablicu settings pod ključem holiday_banners.

Božićna čestitka zadano je uključena. Prikazuje se svake godine od 1. prosinca u 00:00:00 do kraja 1. siječnja prema vremenskoj zoni Europe/Zagreb. Stari jednokratni datumi za Božić više ne utječu na prikaz. Ako ste prethodno isključili banner, ponovno uključite prekidač.

Uskrsna čestitka zadano je isključena. Datume unesite ručno za svaku godinu. Prikaz počinje u 00:00:00 početnog datuma i traje do 23:59:59 završnog datuma po hrvatskom vremenu. Prazan datum ne ograničava prikaz. Isključivanje zadržava unesene datume.

## Društvene mreže

U administraciji (/admin/) otvorite „Društvene mreže”, unesite HTTPS poveznice na Facebook, Instagram ili TikTok i kliknite „Spremi društvene mreže”. Za skrivanje pojedine ikone obrišite poveznicu iz pripadajućeg polja i ponovno spremite. Ikone se prikazuju u podnožju javnih stranica i otvaraju profile u novoj kartici. Postavke se spremaju u postojeću tablicu settings pod ključem social_links. Nije potreban novi SQL.

## Nadogradnja foruma

U SQL Editoru projektnog Supabase računa jednom pokrenite `supabase/migrations/009_forum.sql` (nakon 004_community.sql). Skripta dodaje kategoriju, status i preglede temama te sigurne poslužiteljske upite za statistiku; čuva sve prijašnje teme i komentare. Stare teme ostaju u „Slobodnim raspravama”. Ne dodjeljuje izravan pristup tablicama gostima ili članovima. Do primjene migracije na početnoj stranici foruma prikazuje se postojeći popis tema.

Na `/forum/` članovi otvaraju teme u devet kategorija, odgovaraju i uređuju ili brišu svoje objave. Objave ne idu na administratorsko odobrenje. Gosti mogu čitati javne rasprave. U Authentication → Providers provjerite da je e-mail registracija uključena (Allow new users to sign up); potvrda e-pošte može ostati uključena, ne zahtijeva intervenciju administratora. U javnom sučelju prijavite se administratorskim računom za prikvačivanje, zaključavanje, premještanje, uređivanje i brisanje tema. Zaključana tema ne prima nove odgovore dok je administrator ponovno ne otključa.

## Jezik i prijevod objavljenih crtića

Nakon migracije 006 pokrenite cijelu datoteku `supabase/migrations/010_cartoon_variant.sql` u SQL Editoru. Dodaje funkciju dostupnu samo poslužiteljskoj ulozi. U „Uredi objavljene naslove” odaberite crtić, promijenite jezik ili prijevod i spremite izmjene. Promjena jezika ažurira putanju i preusmjeravanja u istoj transakciji. Zauzeta adresa zaustavlja spremanje. Promjena vrijedi za cijelu jezičnu verziju. Ne mijenja audiozapis ni titlove u videu.

## Jezik i prijevod po sezoni

U „Uredi objavljene naslove” otvorite naslov, proširite željenu sezonu, odaberite „Jezik sezone” i „Prijevod sezone” te spremite izmjene. Sezona se može uređivati čim ima prvu epizodu, uključujući skicu u objavljenom naslovu. „Kao na naslovu” uklanja zasebnu postavku. Primjerice, za engleski naslov s prijevodom ostavite prve četiri sezone bez izmjena, a za petu odaberite japanski. Ako prijevod ostane „Kao na naslovu”, peta sezona i dalje prikazuje „S prijevodom”.

Postavke se spremaju u polju seasonSettings unutar postojećih JSON zapisa skice i kataloga. Promjena sezone ne mijenja poveznicu, izvorni video ili titlove i ne zahtijeva dodatnu migraciju uz postojeći uređivač.
