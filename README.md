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
