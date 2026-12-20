# MojFilm

Razvojna verzija hrvatskog kataloga filmova, serija i crtića. Next.js 16 i React 19 prikazuju katalog, PostgreSQL na Supabaseu sprema objave, a Supabase Auth provjerava administratore. Demo koristi izmišljene naslove i lokalnu probnu snimku. WordPress podaci ostaju privatni i ne učitavaju se u javni demo.

## Lokalno pokretanje

Koristite Node.js 24 i npm. U korijenu projekta pokrenite sljedeće naredbe. Izostavite drugi korak ako već imate .env.local.

    npm ci
    npm run local
    npm run dev -- -H 127.0.0.1

Otvorite početnu stranicu na portu 3000. Putanja /admin/ služi uvozu. Bez Supabasea lokalna prijava koristi LOCAL_ADMIN_TOKEN iz privatne datoteke .env.local. Lokalni ključ nikada ne objavljujte. Ne unosite ga u razgovor. Bez poslužiteljskih postavki na Vercelu nema lokalne prijave ni demo kataloga.

## Priručnici

- [Instalacija i testiranje](docs/INSTALLATION.md)
- [Baza, pristup i administratorske ovlasti](docs/SUPABASE.md)
- [Uvoz WXR datoteka](docs/WORDPRESS-MIGRATION.md)
- [Google Drive i FFmpeg](docs/GOOGLE-DRIVE.md)
- [YouTube](docs/YOUTUBE.md)
- [TMDB](docs/TMDB.md)
- [Priprema za Vercel](docs/DEPLOYMENT.md)
- [Stanje razvoja](ROADMAP.md)

Ova verzija zahtijeva ručnu potvrdu prava i reprodukcije. Ne služi automatskom objavljivanju. Nisu potrebne promjene DNS-a ni postojeće WordPress instalacije.

### Filmko i postavke računa

Filmko automatski koristi Gemini. Ako ključ ili kvota nisu dostupni ili poziv ne uspije, koristi lokalnu pretragu kataloga. Za Gemini izradite Gemini API ključ u Google AI Studiju i u Vercelu dodajte tajnu `GEMINI_API_KEY` u poslužiteljske varijable za Production, zatim ponovno objavite stranicu. Model je zadano `gemini-3.1-flash-lite` (opcionalni `GEMINI_MODEL`). Provjerite dostupnost besplatne kvote i ne uključujte naplatu ako je ne želite. U administraciji je moguće uključiti/isključiti pomoćnika, urediti pozdrav i dodatne upute te postaviti dnevni limit (zadano 40; najviše 100; dodatno najviše 5 zahtjeva u minuti). Ograničenja su zajednička, dan se računa po UTC-u. Potrošnja se vodi u postojećoj Supabase tablici `settings`. Prije slanja posjetitelj vidi obavijest. Googleu se šalje pitanje, najviše dva prethodna pitanja i odabrani javni tekstualni podaci kataloga. Nema novih SQL migracija.

Član može urediti ime, prezime i privolu za novosti u postavkama računa. Ime i prezime imaju prednost pri prikazu računa i novim objavama, uz postojeće prikazano ime ili nadimak za starije račune. Prije slanja objave prikazuje se javno ime autora. Stare objave ne preimenuju se automatski; u postavkama računa član može ispraviti svoj stari potpis „Gledatelj” na forumskim temama i odgovorima. E-pošta je privatna adresa računa. Privola je neobavezna, početno isključena i može se povući. Spremaju se korisnički Supabase Auth metapodaci. Postavka nije sustav za slanje poruka niti nepromjenjiv revizijski zapis; prije eventualnog slanja newslettera treba provjeriti adresu i privolu te dodati odjavu iz svake poruke.
