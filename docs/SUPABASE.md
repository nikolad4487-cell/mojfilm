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
