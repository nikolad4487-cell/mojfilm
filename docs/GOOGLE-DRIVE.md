# Drive i lokalni kadrovi

U vlastitom Google Cloud projektu provjerite kvote prije omogućavanja Drive API-ja. Za javno dostupne datoteke ograničite poslužiteljski ključ na taj API i spremite ga kao GOOGLE_DRIVE_API_KEY. Omogućite izlaz prema www.googleapis.com i pristup playeru drive.google.com. API ključ ne daje ovlasti za privatne datoteke. Odgovor 404 može značiti i da korisnik nema dozvolu. U tom slučaju zadržite ručni pregled.

Uvezeni Drive ID postaje službeni /file/d/ID/preview. Provjerite reprodukciju kao krajnji gledatelj. Ako su zabranjena preuzimanja, ne koristite alat za kadrove. Nemojte mijenjati dijeljenje radi testa.

## Radnik za slike

Za lokalni video kojem imate dopušten pristup instalirajte FFmpeg s libwebp i ffprobe. Pokrenite sljedeće iz korijena projekta.

    node scripts/thumbnail.mjs /privatno/video.mp4 /privatno/kadar.webp
    node scripts/thumbnail.mjs /privatno/video.mp4 /privatno/drugi.webp 24

Prva naredba pokušava kadar na 20, 15, 25 i 40 posto trajanja, odbacuje gotovo potpuno crne kadrove i sprema WebP 640 × 360. Druga ručno bira postotak. Radnik ne mijenja postojeći izlaz. Uz postavljene poslužiteljske varijable i UPLOAD_THUMBNAIL=1 šalje rezultat u spremnik thumbnails. Ime objekta je SHA-256 sadržaja. Prvo provjerite kvotu. Obradu pokrećite izvan Vercela nad pouzdanim lokalnim datotekama.

Za buduće povezivanje više računa rezervirani su GOOGLE_CLIENT_ID i GOOGLE_CLIENT_SECRET. OAuth povratna ruta, pohrana u Vault i praćenje mapa nisu implementirani. Trenutno ne dodajte tajne za OAuth.
