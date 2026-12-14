# YouTube Data API v3

U Google Cloud projektu omogućite YouTube Data API v3 uz nadzor dnevnih kvota. Ograničite ključ na taj API i postavite YOUTUBE_API_KEY isključivo na poslužitelju. Za provjeru je potrebna domena www.googleapis.com. Nakon promjene ponovo pokrenite aplikaciju.

U probni WXR uključite vlastiti javni video i jedan primjer s isključenim ugrađivanjem. Provjerite da je za drugi onemogućena objava. Modul koristi videos.list za status, dopuštenje ugrađivanja i regionalna ograničenja. Prazan rezultat zahtijeva ručnu provjeru. Kod prvog primjera provjerite stvarni početak reprodukcije kroz youtube-nocookie.com prije odobrenja.

Nema automatskog preuzimanja ni zaobilaženja ograničenja. Kanali, playliste, trajanje i automatski thumbnailovi predviđeni su za V1.4. Prije automatizacije uvedite grupiranje ID-jeva i ograničenje potrošnje po poslu.
