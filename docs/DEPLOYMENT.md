# Priprema probne objave

1. Izradite privatni GitHub repozitorij ili koristite postojeći. Pregledajte git status i popis datoteka. Isključite sve izvoze, izvještaje, .env.local i privatne podatke. Ne učitavajte cijeli roditeljski direktorij.
2. Na odvojenoj testnoj bazi primijenite migraciju prema SUPABASE.md. Konfigurirajte administratorski račun i provjerite RLS.
3. U Vercelu povežite projekt s korijenom repozitorija i odaberite Next.js, Node.js 24, npm ci te npm run build. Prvo provjerite dopušta li besplatni paket namjeravanu uporabu. Ne aktivirajte naplatu automatski.
4. Unesite poslužiteljske varijable kroz postavke projekta. Dva javna Supabase podatka moraju odgovarati testnoj bazi. SITE_URL postavite na odobrenu adresu pregleda bez završne kose crte. Ne postavljajte PRIVATE_DIR ni LOCAL_ADMIN_TOKEN. Nemojte povezivati postojeću produkcijsku domenu.
5. Provjerite /admin/, anonimni pristup skicama, uvoz vlastitog uzorka, prava distribucije, stvarni player, sitemap.xml i robots.txt. Provjerite da privatni podaci nisu u javnim datotekama. Uključite zaštitu pregleda i nadzor kvota.
6. Raspored provjera aktivirajte ručno tek nakon provjere trajanja i kvota prema WORDPRESS-MIGRATION.md. Za veće pakete koristite zasebnu pozadinsku obradu. Prije produkcije uvedite distribuirano ograničenje zahtjeva, provjeru svih izvora, potpune sigurnosne kopije i plan vraćanja. Trenutačna zaštita od previše zahtjeva vrijedi samo za pojedinu instancu.

Nijedan od ovih koraka ne zahtijeva promjenu DNS-a postojeće stranice.
