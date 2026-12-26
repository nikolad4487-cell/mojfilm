# Drive i lokalni kadrovi

U vlastitom Google Cloud projektu provjerite kvote prije omogućavanja Drive API-ja. Za javno dostupne datoteke ograničite poslužiteljski ključ na taj API i spremite ga kao GOOGLE_DRIVE_API_KEY. Omogućite izlaz prema www.googleapis.com i pristup playeru drive.google.com. API ključ ne daje ovlasti za privatne datoteke. Odgovor 404 može značiti i da korisnik nema dozvolu. U tom slučaju zadržite ručni pregled.

Uvezeni Drive ID postaje službeni /file/d/ID/preview. Provjerite reprodukciju kao krajnji gledatelj. Ako su zabranjena preuzimanja, ne koristite alat za kadrove. Nemojte mijenjati dijeljenje radi testa.

## Radnik za slike

Za lokalni video kojem imate dopušten pristup instalirajte FFmpeg s libwebp i ffprobe. Pokrenite sljedeće iz korijena projekta.

    node scripts/thumbnail.mjs /privatno/video.mp4 /privatno/kadar.webp
    node scripts/thumbnail.mjs /privatno/video.mp4 /privatno/drugi.webp 24

Prva naredba pokušava kadar na 20, 15, 25 i 40 posto trajanja, odbacuje gotovo potpuno crne kadrove i sprema WebP 640 × 360. Druga ručno bira postotak. Radnik ne mijenja postojeći izlaz. Uz postavljene poslužiteljske varijable i UPLOAD_THUMBNAIL=1 šalje rezultat u spremnik thumbnails. Ime objekta je SHA-256 sadržaja. Prvo provjerite kvotu. Obradu pokrećite izvan Vercela nad pouzdanim lokalnim datotekama.

Za buduće povezivanje više računa rezervirani su GOOGLE_CLIENT_ID i GOOGLE_CLIENT_SECRET. OAuth povratna ruta, pohrana u Vault i praćenje mapa nisu implementirani. Trenutno ne dodajte tajne za OAuth.

## Automatski kadrovi za objavljene epizode

Za ovaj postupak nisu potrebne nove SQL tablice. Radnik koristi objavljeni katalog i privatni spremnik mojfilm-images. Pripremite računalo s Node.js 24, aktualnim FFmpegom i ffprobeom. Pokrenite ih pod zasebnim korisnikom bez administratorskih ovlasti. Instalirajte projekt s npm ci. U privatnoj datoteci .env.local na tom računalu postavite SUPABASE_URL i SUPABASE_SERVICE_ROLE_KEY. Vercelove varijable ne prenose se automatski. Ključeve nikada ne objavljujte.

Odaberite način pristupa za Drive epizode.

- Za lokalne kopije postavite EPISODE_DIR na mapu s datotekama nazvanima prema ID-u s Drivea, primjerice ABC12345678.mp4 za /file/d/ABC12345678/preview. Lokalna kopija ima prednost.
- Za javno dostupne videozapise s dopuštenim preuzimanjem postavite GOOGLE_DRIVE_API_KEY za Google Drive API v3. Ovisno o ovlastima Google može zahtijevati OAuth i za javne datoteke.
- Za privatne datoteke koristite GOOGLE_DRIVE_ACCESS_TOKEN ovlaštenog računa s pristupom za čitanje ili za obnovu tokena GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET i GOOGLE_DRIVE_REFRESH_TOKEN. Koristite dopuštenje drive.readonly samo za račun koji ima potrebna prava. Ugrađeni player sam ne daje dozvolu preuzimanja.

Pokrenite npm run frames za jedan prolaz ili npm run frames -- --watch za ponavljanje deset minuta nakon završetka svakog prolaza. Dovoljan je jedan proces. Zaustavite ga s Ctrl+C. Dok je ugašen nove epizode čekaju sljedeće pokretanje. Radnik čita i ranije objavljene epizode. Ne treba ih ponovno objaviti. Video se preuzima pojedinačno u privremenu mapu, obrađuje i briše. Zadana granica po datoteci je 2048 MiB. Provjerite slobodan prostor i kvote prije rada. Neuspjeli pokušaji ponavljaju se u sljedećem prolazu i mogu ponovno potrošiti promet.

FFmpeg uspoređuje pet kadrova između 15 i 25 posto trajanja, odbacuje gotovo crne i jednolične slike i daje prednost detaljima. Sprema WebP 640 × 360 bez prepisivanja postojećih slika. Za izmjenu kadra upotrijebite ručni prijenos u administraciji. YouTube koristi službenu sliku. Zadana slika ostaje ako nije dostupan kadar. Automatski TMDB još nije povezan.

## Pronalaženje ograničenih videa

U administraciji otvorite Spremljene skice → Provjera Google diska → Provjeri sve Drive videozapise. Ostavite karticu otvorenu do kraja. Provjera čita javni prikaz jedne datoteke po ID-u i grupira ponavljanja. Rezultati se prikazuju za svaku epizodu. Dostupnost ovisi o Googleovu odgovoru i jeziku. Ako player traži prijavu, koristi JavaScript ili ne vraća jasnu poruku, provjerite ga ručno. Uz GOOGLE_DRIVE_API_KEY mogu se prikazati dodatni podaci ako ih Drive vrati. ID datoteke ne identificira račun.

Ručna provjera popisa ne mijenja bazu. Gumb Sakrij video iz objave traži potvrdu i povlači taj izvor u odabranom naslovu. Skrivanje posljednjeg izvora pretvara naslov u skicu. Zasebna zakazana provjera koristi apply_check za potvrđena ograničenja. Za pregled pogrešne zabrane upotrijebite vlasnički račun na Google disku i Googleovu opciju za zahtjev za pregled. Obnova računa dostupna je na https://accounts.google.com/signin/recovery.

Gumb „Provjeri i sakrij Googleove zabrane” traži potvrdu za cijeli popis. Poslužitelj ponovno čita Googleov prikaz i povlači samo objavljene izvore s izričitom porukom o kršenju uvjeta. Status 403, privatnost, preusmjeravanje i mrežna pogreška sami ne pokreću povlačenje. Ostavite karticu otvorenu do kraja. Ako se postupak prekine, već spremljene promjene ostaju i provjera se može ponoviti. Izvještaj prikazuje broj jedinstvenih zabrana i broj skrivenih kombinacija naslova i izvora. Ostale epizode ostaju dostupne. Ako nestane posljednji izvor, naslov prelazi u skicu.

### Ako Google u playeru traži prijavu ili kolačiće

MojFilm prvo otvara Drive video u odvojenom okviru bez postojeće Google prijave u preglednicima koji podržavaju `credentialless`. Ako Google zatraži pristup računu, odaberite „Pokušaj s Google računom” iznad videa. Player se ponovno učitava na istoj adresi uz uobičajena pravila preglednika. Reprodukcija se može vratiti na početak. Kolačić MojFilma `mf-drive-mode` pamti samo izbor standardnog prikaza na tom pregledniku do godinu dana. „Vrati prikaz bez Google prijave” uklanja taj izbor. Preglednici bez podrške za odvojeni okvir uvijek koriste standardni prikaz.

Ako se poruka nastavi, otvorite video na Google disku u novoj kartici. Provjerite možete li ga tamo gledati, posebno u anonimnom prozoru. Ako ga vidi samo prijavljeni račun, provjerite s vlasnikom postavke dijeljenja i izvornu poveznicu. Ako radi samo u zasebnoj kartici, moguće je ograničenje kolačića u ugrađenom prikazu. Ne morate mijenjati globalne postavke preglednika. MojFilm ne može potvrditi reprodukciju čitanjem sadržaja Googleova okvira.

## Skupni dohvat trajanja

1. U Supabase SQL Editoru jednom pokrenite [008_drive_minutes.sql](../supabase/migrations/008_drive_minutes.sql) nakon osnovnih migracija. Skripta dodaje poslužiteljsku funkciju i ovlasti. Pri instalaciji ne mijenja katalog.
2. U Google Cloud Console odaberite projekt, otvorite APIs & Services → Library i omogućite Google Drive API. Pod Credentials stvorite API ključ ograničen na Google Drive API. Provjerite kvote. U Vercelu otvorite projekt MojFilm → Settings → Environment Variables. Dodajte GOOGLE_DRIVE_API_KEY za Production i ponovno pokrenite deployment. Ako je ključ već aktivan, taj korak preskočite. Ne unosite ključ u preglednik aplikacije ni u javne varijable.
3. Za privatne datoteke poslužitelj može koristiti važeći GOOGLE_DRIVE_ACCESS_TOKEN s pravom čitanja metapodataka. Taj token ima prednost pred ključem. Gumb ne mijenja dozvole. Za obnovu tokena pogledajte upute u nastavku. Kod pogreške 401 provjerite istek tokena. Kod 403 ili 404 provjerite ovlasti i postavke API-ja.
4. U administraciji otvorite Spremljene skice → Trajanje videa s Google diska → Automatski dohvati trajanje svih videa. Prije toga spremite otvorene izmjene. Obrada se odvija u grupama do deset videa. Ostavite karticu otvorenu do kraja. Gumb Zaustavi završava obradu nakon trenutačne grupe.
5. Prema zadanim postavkama popunjavaju se prazna trajanja dostupnih ili još neprovjerenih Drive izvora. Za novu provjeru već unesenih minuta označite „Zamijeni i postojeća trajanja” i potvrdite zamjenu. Ako nema podatka, trajanje ostaje nepromijenjeno. Nakon prekida osvježite popis i ponovite dohvat praznih trajanja.

Izvor je Google Drive API v3 files.get, polje videoMediaMetadata.durationMillis. Aplikacija čita metapodatke bez preuzimanja videa. Izvještaj prikazuje cijele minute i sekunde te spremljenu vrijednost. Račun se izvodi iz milisekundi. Od 30 sekundi zaokružuje se naviše, primjerice 47 min 34 s daje 48 min. Najmanja vrijednost za video pozitivnog trajanja je jedna minuta. Postupak ne objavljuje skice i ne mijenja redoslijed naslova.

### Ako Google Drive API vrati 404 za trajanje

Otvorite „Otvori na Disku” uz stavku i provjerite je li datoteka vidljiva glavnom računu te u anonimnom prozoru. API ključ ne daje ovlasti vašeg računa. Odgovor 404 sam ne potvrđuje brisanje. Provjerite je li ID isti kao na trenutačnoj poveznici vlasnika i traži li se dodatni resourcekey. U ovom modulu nije podržan unos tog ključa.

Za dohvat s ovlastima glavnog računa u Vercelu za Production postavite tajne GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET i GOOGLE_DRIVE_REFRESH_TOKEN za isti OAuth klijent i ponovno objavite aplikaciju. Token pribavite službenim Google OAuth postupkom za izvanmrežni pristup računu koji vidi datoteke. Za samo čitanje trajanja dovoljan je opseg https://www.googleapis.com/auth/drive.metadata.readonly. Pristupni token nije potrebno ručno postaviti ako je obnova konfigurirana. Tokene nemojte dijeliti u razgovoru ili stavljati u repozitorij.

Ako postoji GOOGLE_DRIVE_ACCESS_TOKEN, dohvat najprije koristi njega. Nakon odgovora 401, 403 ili 404 može pokušati i s dostupnim API ključem. Ako pristup i dalje nije moguć, uz konfiguriranu obnovu jednom po grupi zatražit će novi token i ponoviti dohvat. Bez postavljene OAuth prijave dostupan je samo pokušaj API ključem. Neuspješan dohvat ne mijenja minutažu, vidljivost ili status izvora.

## Uvoz epizoda jedne sezone

U administraciji otvorite „Uredi objavljene naslove”, odaberite crtić ili seriju i otvorite „Dodaj epizodu ili novu sezonu”. Za novu skicu prvo spremite naslov bez videa i odaberite ga u ručnom unosu. Odaberite broj sezone ili „Nova sezona”. Ispod pojedinačnog unosa otvorite „Uvezi epizode iz mape Google diska”. Zalijepite vezu iz opcije „Kopiraj vezu” na Google disku i kliknite „Pregledaj mapu”.

Koristite jednu mapu za svaku sezonu i jezičnu verziju. Najsigurniji su nazivi S02E01.mp4, S02E02.mp4 ili 2x03.mp4. Ako se mapa zove „Sezona 2” ili „2. sezona”, podržani su i nazivi Epizoda 03.mp4 te 03.mp4. Bez oznake sezone na mapi traži se oznaka u nazivu videa. Pomiješane sezone isključuju datoteke bez oznake sezone. Sukob s oznakom mape blokira pregled. Brojevi se ne popunjavaju iz položaja u popisu.

Provjerite naslov, jezik i brojeve te odznačite neželjene datoteke. Program ne analizira sadržaj snimke i ne može prepoznati pogrešno imenovanu datoteku. Uvoz čita samo metapodatke izravnih videodatoteka, bez podmapa, prečaca ili promjena dozvola. Najviše 2000 stavki po mapi. Za popis koristite povezani Google račun s pristupom mapi i opsegom drive.metadata.readonly prema gornjim uputama. Sam API ključ može biti nedovoljan čak i kad poveznica otvara player.

Klikom na „Dodaj u skice” pokreće se jednokratni uvoz u grupama do 20 epizoda. Sezona nastaje s prvom epizodom. Ako je uvoz prekinut, ponovite pregled. Već spremljene datoteke i zauzeti brojevi preskaču se. Prije objave provjerite izvore i prava za svaku epizodu.

### Neprekinuta numeracija kroz više sezona

U mapi „Season 1” nazivi „Sailor Moon 40 - Day of Destiny.mp4” i „Sailor Moon 11 Match Point for Sailor Moon.mp4” daju epizode 40 i 11. Naziv epizode preuzima se iz dijela iza broja. Izvorna datoteka ostaje nepromijenjena.

Ako prethodna sezona ima 40 epizoda, a mapa „Season 2” nastavlja s brojem 41, pregled prikazuje 41 → 1 do 82 → 42. Kada nema prethodnih sezona, automatski pomak predlaže se za neprekinuti niz od najmanje dva broja u označenoj mapi druge ili kasnije sezone. Prije spremanja provjerite predloženi početak. Datoteke s izričitom oznakom poput S02E03 zadano zadržavaju svoj broj.

U polja za prvi i posljednji broj možete upisati 41 i 82, čak i kad neke epizode nedostaju. Ponovno kliknite „Pregledaj mapu”. Brojevi izvan raspona preskaču se. Ako nedostaje 42, datoteka 43 ostaje 3. epizoda. Za datoteke koje već imaju brojeve unutar sezone upišite 1 kao prvi broj. Uvoz ne mijenja ranije spremljene epizode.

U mapi „Season 3” naziv „Sailor Moon S 122 - Naslov.mp4” označava datoteku 122. Pri unosu posljednjeg broja pregled prikazuje i neprepoznate brojeve u rasponu. Ako niz ide od 91 do 127 i broj 91 treba biti prva epizoda, upišite 91 i 127. Ako je početak 83, a prve datoteke nedostaju, ostavite 83 kako bi se sačuvale praznine.

Ako mapa „Season 5” ima datoteke poput „[drgn] Sailor Moon Sailor Stars - 06.mp4”, za brojeve 01–34 ostavite prvi broj prazan ili upišite 1, a kao posljednji upišite 34. Prvi broj označava početak sezone neovisno o redoslijedu na Google disku. Ako pregled otkrije datoteku 01 i viši upisani početak, nudi gumb za povratak na 1.
