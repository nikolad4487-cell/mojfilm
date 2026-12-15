# WordPress migracija

1. Izvezite WXR iz WordPressa i čuvajte ga izvan repozitorija. Sačuvajte izvornu kopiju. U lokalnom načinu pokrenite npm run report -- /privatno/prvi.xml /privatno/drugi.xml. Rezultat u PRIVATE_DIR obuhvaća izvjestaj.md i analiza.json. Imena su stalna pa prije novog izvještaja arhivirajte prethodni.
2. Prijavite se u /admin/. Odaberite do deset XML datoteka ukupne veličine do 4 MB uključujući tijelo zahtjeva. Kliknite „Probni uvoz”. Provjerite broj pronađenih i postojećih objava, popis epizoda, izvore i upozorenja. Probni uvoz ne šalje zahtjeve video servisima i ne piše u bazu.
3. Kliknite „Provjeri i spremi skice”. U lokalnom načinu koristi se privatna datoteka skice.json. Na Supabaseu se podaci upisuju transakcijski u katalog i zapisnik. Prije uvoza u drugi sustav ponovno učitajte originalni XML. Prijelaz s lokalnog rada ne prenosi podatke automatski.
4. Odaberite „Spremljene skice”. Za svaki podržani player provjerite reprodukciju i u zasebnom pregledniku bez administratorskog računa. Provjerite broj epizode, titlove i jezik. Potvrdite samo ispravne izvore te pripadajuća prava. Ručna objava dostupna je samo uz Supabase. Ponovna objava zamjenjuje javni popis epizoda odabranim izvorima.
5. Nepoznate poveznice ostaju privatne. Prije javne objave provjerite i prava na slike. Slike su URL-ovi, izvorne se datoteke ne kopiraju automatski. Prije gašenja WordPressa osigurajte trajnu pohranu slika.

## Pravila parsera

Parser čita WXR s uobičajenim prefiksima wp i content, CDATA, kategorije, oznake, datume, privitke, _thumbnail_id, Yoast opis i sliku. Sadržaj blokova čita kao HTML bez izvršavanja. Odbija DTD i deklaracije entiteta. Izvozi samo podatke za katalog. Za budući izvoz drugačije teme obvezno usporedite redoslijed natpisa i playera. Podržan je raspored u kojem naslov sezone prethodi playerima, a natpis epizode slijedi iza playera. Neoznačene sezone privremeno dobivaju broj 1. Shortcodeovi se ne pokreću.

Ključ objave izvodi se iz domene i normalizirane putanje. Unutar paketa spajaju se novi izvori za isti ključ. Skice koje su već spremljene preskaču se da se ne izgube ručne izmjene. Promjena sluga može zahtijevati ručno usklađivanje. Isti video na više mjesta ostaje označen do pregleda. Poveznice za preuzimanje ne postaju epizode. Velike izvoze podijelite u WordPressu bez razdvajanja povezanih privitaka. Lokalni način predviđen je za jednog administratora bez istodobnih uvoza.

## Provjera izvora

Bez API ključeva status je „Potrebna ručna provjera”. HTTP 200 sam ne dokazuje reprodukciju. Zasebna ruta /api/check/ prihvaća GET s Authorization Bearer tajnom CRON_SECRET od najmanje 32 znaka. Raspored nije uključen. Tijekom testiranja provjerite polje complete. Ako je false, obrada je dosegla vremensko ograničenje. Za veće kataloge potreban je trajan red poslova. Brojač checked uključuje samo zaključne rezultate. Potvrđeno neispravan izvor dobiva trashed_at. Ograničeni izvor povlači se iz objave, a privremena pogreška ne briše zapis. Skica se ne objavljuje automatski.

## Grupna objava

Nakon prijave odaberite Spremljene skice i kategoriju. Označite naslove ili sve dostupne iz te kategorije. Prije potvrde provjerite reprodukciju i prava za sve odabrane izvore. Grupna objava uključuje sve epizode naslova odjednom. Preuzimanja se izostavljaju. Dostupnost u odabiru znači da sustav nije pronašao zapreku, stvarnu reprodukciju potvrđuje administrator. Već objavljene naslove i naslove s nejasnim izvorima pregledajte pojedinačno. Promjena kategorije poništava odabir. Rezultat je prikazan uz svaki naslov. Nakon prekida osvježite skice i ponovite za preostale naslove.
