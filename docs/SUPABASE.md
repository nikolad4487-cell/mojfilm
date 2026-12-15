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

U Spremljenim skicama otvorite naslov, zatim u odjeljku Slike objave odaberite poster, pozadinu ili epizodu. Odaberite JPG, PNG ili WebP do 4 MB i 24 megapiksela. Kliknite Spremi sliku. Pri prvom prijenosu poslužitelj kreira privatni spremnik mojfilm-images. Koristi se postojeća tablica media_assets. Nije potreban novi SQL. Provjerite prikaz nakon ponovnog otvaranja. Zamjena prepisuje odabranu sliku. Sačuvajte izvornike na vlastitom uređaju. Slike objavljenih naslova prikazuju se preko poveznica koje vrijede sat vremena. Za obnovu osvježite stranicu.

## Trajno brisanje iz MojFilma

Nakon prve migracije u SQL Editoru jednom pokrenite cijeli sadržaj supabase/migrations/002_delete_catalog.sql. Skripta dodaje funkciju dostupnu samo poslužitelju. Ne pokreće brisanje.

U administraciji otvorite Spremljene skice. Gumb „Obriši samo blokirane i već skrivene videe” nakon upisa OBRIŠI pokreće skupnu provjeru. Ostavite karticu otvorenu. Poslužitelj mora dobiti izričitu Googleovu poruku o kršenju uvjeta. Baza zasebno traži status ograničenog pristupa u skici i izvoru, zapis ranije provjere i odsutnost poveznice iz svih javnih naslova. Nejasni odgovori i privremene pogreške preskaču se. Prethodni broj skrivenih izvora ne određuje broj brisanja. Prazni naslovi ostaju skice.

Ručni gumbi „Trajno obriši izvor” i „Trajno obriši cijeli naslov” dopuštaju brisanje odabranog sadržaja čak i ako je javno dostupan. Provjerite što piše u potvrdi. Uklanjaju se povezani zapisi i pripadajuće slike u spremniku mojfilm-images. Ako brisanje iz spremnika ne uspije, aplikacija prikazuje upozorenje. Zapisi o administratorskim radnjama ostaju. Brisanje se ne može poništiti iz aplikacije. Izvorne datoteke na Driveu, WordPress i XML ostaju netaknuti. Ponovni uvoz XML-a može vratiti cijeli obrisani naslov.

## Ručni unos s Google diska
Nakon osnovne migracije pokrenite supabase/migrations/003_manual.sql u SQL Editoru. U administraciji otvorite „Dodaj crtić, seriju, film ili epizodu”. Odaberite novi ili postojeći naslov. Za samostalni crtić označite opciju bez epizoda. Za novu sezonu unesite njezin broj i prvu epizodu. Zalijepite HTTPS poveznicu za dijeljenje pojedinačne datoteke ili Googleov iframe. Sprema se samo standardna adresa playera. Mape i poveznice koje zahtijevaju resourcekey nisu podržane. Dozvole ostaju iste.
Nakon spremanja možete odmah dodati sljedeću epizodu. U skicama otvorite naslov, dodajte poster, provjerite reprodukciju i označite sve željene izvore, uključujući ranije objavljene. Potvrdite prava i objavite. Objava zamjenjuje javni popis epizoda odabranim izvorima.

### Zabrane u skicama
„Novo skriveno” broji samo uklanjanja iz javnog prikaza u toj provjeri. Nula je moguća i kad se zabrana odnosi na skicu ili na epizodu izostavljenu iz objave. Nakon provjere odaberite „Obriši skrivene zabrane iz izvještaja” i upišite OBRIŠI. Broj na gumbu označava datoteke za ponovnu provjeru. Poslužitelj ponovno traži izričitu zabranu i provjerava da se poveznica ne nalazi ni u jednoj javnoj objavi. Za skice bez ranijeg skrivanja sada se prije brisanja bilježi rezultat provjere. Funkcija iz 002_delete_catalog.sql ponovno provjerava uvjete u bazi. Javni izvori se preskaču. Nakon završetka provjerite broj obrisanih zapisa i eventualne preskočene izvore.
