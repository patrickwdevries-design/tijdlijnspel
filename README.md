# Tijdlijnspel

Een raadspel met de NPO Radio 2 Top 2000 voor de iPhone. De app speelt blind een fragment uit de officiële Top 2000-afspeellijst op Spotify. Iedereen schrijft artiest en titel op een briefje en legt dat op zijn of haar tijdlijn. Daarna toont de app jaartal, artiest en titel. Ligt het briefje op de goede plek, dan mag je het houden.

Je hebt nodig: **Spotify Premium**, een Spotify-account om een ontwikkelaarsapp mee te maken (gratis), en een plek om de app online te zetten (bijvoorbeeld GitHub Pages, ook gratis).

## 1. De app online zetten (GitHub Pages)

1. Maak een gratis account op github.com.
2. Maak een nieuwe repository, bijvoorbeeld `tijdlijnspel`, en zet hem op **Public**.
3. Upload alle bestanden uit deze map (Add file → Upload files). De mappen `src`, `fonts` en `data` moeten mee. Een map kun je niet slepen: open op GitHub een uploadpagina per map (bijvoorbeeld `…/upload/main/data`) en sleep daar de bestanden uit die map naartoe.
4. Ga naar **Settings → Pages**. Kies bij *Branch* `main` en map `/ (root)` en klik op **Save**.
5. Na een minuut staat de app op een adres als `https://jouwnaam.github.io/tijdlijnspel/`. Noteer dit adres precies, inclusief de `/` aan het eind.

## 2. Een Spotify-ontwikkelaarsapp maken (één keer)

1. Ga naar developer.spotify.com/dashboard en log in met je Spotify-account.
2. Klik op **Create app**.
   - Naam en omschrijving: bijvoorbeeld "Tijdlijnspel".
   - **Redirect URI**: het adres uit stap 1.5, precies zo, met de `/` aan het eind.
   - Vink **Web API** aan.
3. Open de app en kopieer de **Client ID**.
4. Ga naar **User Management** en zet daar het e-mailadres van je eigen Spotify-account. Een app voor persoonlijk gebruik werkt voor maximaal vijf gebruikers die op deze lijst staan.

Je kunt de Client ID op twee manieren gebruiken:
- **Makkelijkst:** open de app en plak de Client ID bij het eerste inloggen. De app onthoudt hem op dat toestel.
- Of zet hem in `src/config.js` bij `CLIENT_ID = '...'`. Dan geldt hij op elk toestel.

## 3. Op de iPhone zetten

1. Open het adres in **Safari**.
2. Tik op het deelicoon → **Zet op beginscherm**.
3. Open de app via het nieuwe icoon en log in met Spotify.

## Spelen

1. Open het Tijdlijnspel en stel het aantal spelers of groepen in.
2. Kies bij **Waar klinkt de muziek?** het apparaat dat de muziek afspeelt. Staat het er niet bij? Open Spotify op dat apparaat, speel even iets af en tik op **Vernieuwen**. De app onthoudt je keuze.
3. Tik op **Start spel**. De iPhone vraagt toestemming voor **beweging en stand**: kies Sta toe. Zo weet de app wanneer de telefoon op de kop ligt.
4. De app laadt de Top 2000 en meldt hoeveel nummers meedoen. Iedere speler of groep krijgt een startkaartje met jaartal. Schrijf ze op en leg ze als begin van de tijdlijn.
5. Tik op **Volgend nummer** en **leg de telefoon op de kop**. Het fragment begint. Pak je de telefoon op, dan stopt de muziek.
6. Tik op **Onthul** voor het antwoord, of op **Nog eens luisteren**.

Onder **Instellingen** kies je de lengte van het fragment, of het vanaf het begin of ergens in het midden begint, en eventueel een andere link naar de Top 2000-afspeellijst.

Op een laptop (zonder bewegingssensor) verschijnt er een knop **Speel fragment**.

Wil je de schermen bekijken zonder Spotify? Zet `?demo=1` achter het adres.

### Tip: speel met twee telefoons

Spotify kan alleen afspelen op een apparaat dat "wakker" is. Een iPhone waarop Spotify op de achtergrond staat, valt na een tijdje weg. Het werkt het fijnst met twee telefoons:

- **Muziektelefoon:** Spotify open, ingelogd op hetzelfde Spotify-account, één keer kort iets afgespeeld. Leg hem op de kop (anders zie je de titel op het scherm) of koppel een bluetooth-speaker.
- **Speltelefoon:** het Tijdlijnspel, met bij *Waar klinkt de muziek?* de muziektelefoon gekozen.

Vindt de app geen apparaat, dan verschijnt het scherm **Waar klinkt de muziek?** met een knop **Open Spotify**. Kom je daarna terug in het spel, dan kijkt de app vanzelf opnieuw.

## Goed om te weten

- **Jaartallen** komen uit de officiële lijst van NPO Radio 2 (`data/top2000-2026.json`). De app koppelt elk nummer uit de Spotify-afspeellijst op titel en artiest aan die lijst. Een nummer dat niet zeker te koppelen is, doet niet mee.
- **Volgend jaar:** download op nporadio2.nl/top2000 de nieuwe Excel-lijst en maak er het bestand van met `python3 scripts/build-top2000.py NPORADIO2TOP2000-<jaar>.xlsx data/top2000-<jaar>.json`. Pas daarna in `src/config.js` de regel `TOP2000_DATA` aan.
- **Inloggen lukt niet vanaf het beginscherm-icoon?** Op sommige iPhones opent Spotify het inloggen in Safari, die zijn eigen opslag heeft. Speel dan gewoon in Safari zelf (de app werkt daar precies hetzelfde).
- Moet je opeens opnieuw inloggen? Dan is de inlog bij Spotify verlopen. Dat gebeurt af en toe.
