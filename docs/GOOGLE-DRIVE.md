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

### Player na Androidu

Na Androidu s podrškom za `iframe credentialless` prvi se zahtjev šalje u odvojenom kontekstu bez postojeće Googleove prijave. To pomaže kada javni pregled radi samo u anonimnoj kartici. Ne mijenjaju se dozvole datoteke ni prijava na MojFilm. Ako video zahtijeva Google račun, odaberite „Koristi standardni player”. Za povratak odaberite „Pokreni bez Google prijave”. Izbor se pamti za Drive videozapise u tom pregledniku. Na računalima je standardni način zadani, a preglednici bez podrške zadržavaju obični player. Otvaranje na Google disku i dalje koristi standardnu sesiju preglednika ili aplikaciju.
