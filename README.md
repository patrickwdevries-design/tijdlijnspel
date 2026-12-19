# Tijdlijnspel

Een raadspel met muziekklassiekers voor de iPhone. De app speelt blind een fragment uit een Spotify-afspeellijst. Iedereen schrijft artiest en titel op een briefje en legt dat op zijn of haar tijdlijn. Daarna toont de app jaartal, artiest en titel. Ligt het briefje op de goede plek, dan mag je het houden.

Je hebt nodig: **Spotify Premium**, een Spotify-account om een ontwikkelaarsapp mee te maken (gratis), en een plek om de app online te zetten (bijvoorbeeld GitHub Pages, ook gratis).

## 1. De app online zetten (GitHub Pages)

1. Maak een gratis account op github.com.
2. Maak een nieuwe repository, bijvoorbeeld `tijdlijnspel`, en zet hem op **Public**.
3. Upload alle bestanden uit deze map (Add file → Upload files). De mappen `src` en `fonts` moeten mee.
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

1. **Open eerst even de Spotify-app** op je iPhone (of zet een speaker aan die met Spotify verbonden is). Daar komt de muziek uit.
2. Open het Tijdlijnspel, kies een afspeellijst of plak een link, en stel het aantal spelers of groepen in.
3. Tik op **Start spel**. De iPhone vraagt toestemming voor **beweging en stand**: kies Sta toe. Zo weet de app wanneer de telefoon op de kop ligt.
4. Iedere speler of groep krijgt een startkaartje met jaartal. Schrijf ze op en leg ze als begin van de tijdlijn.
5. Tik op **Volgend nummer** en **leg de telefoon op de kop**. Het fragment begint. Pak je de telefoon op, dan stopt de muziek.
6. Tik op **Onthul** voor het antwoord, of op **Nog eens luisteren**.

Onder **Instellingen** kies je de lengte van het fragment en of het vanaf het begin of ergens in het midden begint.

Op een laptop (zonder bewegingssensor) verschijnt er een knop **Speel fragment**.

Wil je de schermen bekijken zonder Spotify? Zet `?demo=1` achter het adres.

## Goed om te weten

- **Lijsten die Spotify zelf maakt** (zoals "All Out 80s") werken niet in apps van buiten. Lijsten van anderen, zoals de Top 2000 van NPO Radio 2, en je eigen lijsten werken wel. Wil je toch een lijst van Spotify gebruiken? Kopieer de nummers dan naar een eigen afspeellijst.
- **Jaartallen** komen uit MusicBrainz, het jaar van de eerste uitgave. Vindt de app niets, dan toont hij het jaar van Spotify met een **≈** ervoor. Dat jaartal kan dan van een remaster zijn.
- **"Spotify speelt nergens af"**: open de Spotify-app even, of kies een apparaat in de melding.
- **Inloggen lukt niet vanaf het beginscherm-icoon?** Op sommige iPhones opent Spotify het inloggen in Safari, die zijn eigen opslag heeft. Speel dan gewoon in Safari zelf (de app werkt daar precies hetzelfde).
- Moet je opeens opnieuw inloggen? Dan is de inlog bij Spotify verlopen. Dat gebeurt af en toe.
