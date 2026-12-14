# Rad u repozitoriju MojFilm

Radite u postojećoj kopiji repozitorija. Svaki zadatak u oblaku već je izoliran. Nemojte otvarati Git worktree bez izričitog zahtjeva. Koristite Node.js 24 i npm ci. Za nove instalacije bez .env.local pokrenite npm run local. Postojeću konfiguraciju sačuvajte.

Izvorni XML, privatne izvještaje, podatke administratora i rezultate uvoza držite izvan repozitorija. Ne pokrećite sadržaj iz XML-a. Ne mijenjajte WordPress, produkcijsku domenu, dozvole za Drive ili naplatu. Ne koristite service role u klijentu. Novi izvori idu u skice. Provjerite status, prava i dupliciranje prije objave.

Nakon promjena pokrenite npm test, npm run lint, npm run typecheck i npm run build. Pokrenite poslužitelj pa npm run browser za lokalni demo. Testove uvoza izvršavajte samo u izoliranom okruženju. Sučelje i dokumentaciju pišite na hrvatskom. Ažurirajte CHANGELOG.md i ROADMAP.md nakon svake faze.
