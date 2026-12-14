# Instalacija i provjera

1. U korijenu repozitorija provjerite node --version i npm --version. Preporuka je Node.js 24 na Linuxu. FFmpeg i ffprobe potrebni su samo za lokalne slike. Chromium je potreban za test sučelja.
2. Pokrenite npm ci. Ako korisnička mapa nije zapisiva, postavite npm_config_cache na privatnu zapisivu mapu.
3. Pokrenite npm run local samo za novu instalaciju. Naredba stvara .env.local s nasumičnim ključem i privatnu mapu pored repozitorija. Nemojte upotrebljavati mapu public za skice. Za Supabase slijedite SUPABASE.md.
4. Pokrenite npm run dev -- -H 127.0.0.1 i otvorite port 3000. Provjerite pretraživanje, listu, promjenu sezone i probni video. Lokalne skice nakon uvoza ostaju u PRIVATE_DIR/skice.json.
5. Zaustavite razvojni proces prije produkcijske izgradnje. Pokrenite npm test, npm run lint, npm run typecheck, npm run build i npm start -- -H 127.0.0.1.
6. Dok poslužitelj radi, pokrenite npm run browser. Po potrebi postavite CHROMIUM na izvršnu datoteku. Za oba originalna izvoza postavite MOJ_TEST_WXR na dvije putanje razdvojene dvotočkom. npm test tada koristi privremenu bazu, a npm run browser uključuje provjeru probnog uvoza. Naredba npm run import-test -- /privatno/filmovi.xml /privatno/serije.xml stvarno sprema skice dvaput. Pokrenite je samo u praznom lokalnom okruženju za ovaj par izvoza.

Ako port nije dostupan, provjerite postojeći proces. Integracijske provjere očekuju port 3000. Nemojte istodobno graditi i posluživati iz iste mape .next.
