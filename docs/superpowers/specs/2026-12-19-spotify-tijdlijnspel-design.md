# Ontwerp: Spotify-tijdlijnspel ("antwoordenboekje")

Datum: 19 december 2026 · Voor: Patrick de Vries

## Bedoeling en waarom

Een raadspel voor familie en vrienden, in de geest van Hitster, maar met een zelfgekozen Spotify-afspeellijst (zoals de Top 2000 van NPO Radio 2, of een eigen themalijst). Het programma speelt blind een fragment van een willekeurig nummer. De speler die aan de beurt is, schrijft artiest en titel op een briefje en legt dat op zijn of haar tijdlijn. Daarna toont het programma jaartal, artiest en titel. Ligt het briefje op de goede plek in de tijdlijn, dan mag de speler het houden; anders is de volgende aan de beurt.

Het programma is **alleen het antwoordenboekje en de dj**. Beurten, scores en kaartjes worden aan tafel bijgehouden.

## Doelen

- Draait op een iPhone (en werkt ook op een laptop).
- Kiest bij elk spel opnieuw een afspeellijst, dus thema's wisselen is makkelijk.
- Vraagt vooraf het aantal spelers of groepen en geeft elk een startkaartje: een echt nummer uit de gekozen lijst, met jaartal, artiest en titel.
- Speelt een fragment pas af als de telefoon op de kop ligt. Zo ziet niemand de titel op het scherm.
- Toont bij de onthulling een betrouwbaar jaartal: het jaar van de oorspronkelijke uitgave, niet dat van een remaster of verzamelalbum.

## Geen doelen

- Geen beurten, scores of tijdlijnen bijhouden in het programma.
- Geen meerdere telefoons of spelers die op hun eigen toestel antwoorden.
- Geen App Store-app en geen eigen muziekbestanden.
- Geen ondersteuning voor afspeellijsten die Spotify zelf maakt (die zijn sinds eind 2024 afgesloten voor nieuwe apps).

## Anti-doelen (dan is het mislukt, ook als het technisch werkt)

- Het antwoord is zichtbaar of hoorbaar te achterhalen vóór de onthulling, bijvoorbeeld via de titel op het scherm of in de paginatitel.
- Je bent tijdens het spel aan het prutsen: inloggen, apparaat kiezen, of veel tikken per ronde.
- Er staan structureel verkeerde jaartallen bij, zoals remasterjaren.
- Hetzelfde nummer komt twee keer langs in één spel.

## Vaste keuzes

- **Platform:** een webpagina die in Safari draait en die je op het beginscherm van de iPhone kunt zetten. Patrick koos hiervoor (optie A) en niet voor een echte iPhone-app.
- **Afspelen:** via Spotify Connect. De pagina laat de Spotify-app op de iPhone, of een verbonden speaker, het nummer afspelen. Daarvoor is Spotify Premium nodig, plus een eigen (gratis) ontwikkelaarsapp bij Spotify.
- **Op de kop leggen:** het fragment start pas als de telefoon met het scherm naar beneden ligt (keuze van Patrick).
- **Jaartal:** via MusicBrainz, het oudste uitgavejaar van de opname. Lukt dat niet, dan het jaar van Spotify (keuze van Patrick).
- **Aantal spelers of groepen** wordt vooraf opgegeven; de startkaartjes komen uit de gekozen lijst (keuze van Patrick).

## Afgewogen aanpakken

| Aanpak | Voordelen | Nadelen | Besluit |
|---|---|---|---|
| A. Webpagina in Safari die Spotify Connect aanstuurt | Geen Mac of installatie nodig, werkt ook op een laptop, makkelijk aan te passen | Spotify toont de titel op het vergrendelscherm (opgelost door de telefoon op de kop te leggen); de Spotify-app moet als apparaat beschikbaar zijn | **Gekozen** |
| B. Echte iPhone-app (Swift + Spotify iOS SDK) | Meer controle over het afspelen | Mac met Xcode nodig; zonder betaald ontwikkelaarsaccount elke 7 dagen opnieuw installeren | Afgewezen: te veel gedoe voor een spel |
| C. Webpagina die zelf de muziek afspeelt (Web Playback SDK) | Geen aparte Spotify-app nodig | Werkt niet op iOS | Valt af |

## Spelverloop zoals de speler het ervaart

**1. Eenmalig instellen** (handleiding voor Patrick):

- Spotify-ontwikkelaarsapp aanmaken, met de webadres-URL als redirect-URI. Inloggen gebeurt in de browser met PKCE, dus zonder server.
- Pagina online zetten (zie "Hosting").

**2. Startscherm:**

- Inloggen met Spotify (één keer; daarna onthoudt de pagina de sessie met een refresh-token).
- Afspeellijst kiezen: uit de eigen opgeslagen lijsten, of door een Spotify-link te plakken.
- Aantal spelers of groepen invullen (1–10).
- Knop "Start spel".

**3. Startkaartjes:** per speler of groep één scherm (of één lijst) met een willekeurig nummer uit de lijst: jaartal groot, artiest en titel eronder. Deze nummers worden uit de pot gehaald.

**4. Ronde:**

1. Het scherm toont alleen **"Volgend nummer"**, nooit een titel.
2. Na de tik staat er: **"Leg de telefoon op de kop."**
3. Ligt de telefoon op de kop, dan start het fragment.
4. Pakt iemand de telefoon op, dan pauzeert de muziek. Het scherm toont **"Onthul"** en **"Nog eens luisteren"** (die tweede vraagt weer om de telefoon op de kop te leggen en speelt hetzelfde fragment opnieuw).
5. Na **"Onthul"** verschijnen jaartal (heel groot), artiest en titel, met een knop **"Volgend nummer"**.

**5. Einde:** de pot is leeg, of je tikt op "Stop". Dan terug naar het startscherm.

**Instellingen** (klein, op het startscherm):

- Lengte van het fragment: standaard 30 seconden.
- Startpunt: "begin van het nummer" of "willekeurig in het midden" (standaard: willekeurig, tussen 20% en 60% van de duur).

## Regels die ertoe doen

- Elk nummer komt maar één keer per spel langs. De pot = alle afspeelbare nummers uit de lijst, zonder lokale bestanden en zonder nummers die niet beschikbaar zijn.
- Tot aan de onthulling verschijnt er nergens informatie over het nummer, ook niet in de paginatitel, in de console of als `title` van een element.
- Het jaartal wordt opgehaald terwijl het fragment speelt, zodat de onthulling meteen kan.

## Jaartal via MusicBrainz

1. Haal de ISRC van het nummer op bij Spotify (`external_ids.isrc`).
2. Zoek de opname(s) bij die ISRC op in MusicBrainz en neem de vroegste `first-release-date`.
3. Geen resultaat? Zoek dan op artiest en titel en neem de vroegste datum van opnames met een hoge zoekscore. Sla live-versies en covers over als dat herkenbaar is.
4. Nog steeds niets? Gebruik het jaar van het Spotify-album en toon dan een klein teken (bijvoorbeeld "≈") dat dit jaartal minder zeker is.
5. Houd je aan de limiet van MusicBrainz: maximaal 1 verzoek per seconde. Voor de startkaartjes worden de jaartallen dus na elkaar opgehaald.

## Op de kop leggen: zo werkt het

- Bewegingssensor van de browser (`DeviceMotionEvent` / `DeviceOrientationEvent`). Op iOS moet je die eerst toestaan met een tik; dat gebeurt bij "Start spel".
- De zwaartekracht wijst langs de as van het scherm naar boven → de telefoon ligt op de kop. Een korte vertraging (zo'n 0,5 s) voorkomt dat het fragment start terwijl iemand de telefoon nog aan het draaien is.
- Het scherm blijft aan via de Screen Wake Lock API, anders vergrendelt de iPhone en stopt de pagina.
- Op een laptop (geen sensor) verschijnt in plaats daarvan een knop "Speel fragment".

## Bekende risico's

- **De Spotify-app op iOS verdwijnt soms als apparaat** wanneer hij een tijdje op de achtergrond staat. Opvang: geeft Spotify bij het afspelen "geen actief apparaat", dan toont de pagina een duidelijke melding ("Open Spotify even en kom terug") of een keuzelijst met beschikbare apparaten, zoals een speaker.
- **Ontwikkelmodus van Spotify:** een nieuwe ontwikkelaarsapp werkt alleen voor gebruikers die op de toegangslijst staan, en Spotify kan daar eisen aan stellen (zoals Premium voor de eigenaar). Voor één gebruiker (Patrick) is dat geen probleem. Check bij het bouwen de actuele regels en eindpunten (namen van het afspeellijst-eindpunt zijn in 2026 mogelijk veranderd).
- **Fouten in jaartallen** blijven mogelijk bij obscure nummers of als MusicBrainz meerdere versies door elkaar haalt.

## Hosting

- De pagina is statisch: HTML en JavaScript, zonder server.
- Keuze van Claude: GitHub Pages. Gratis, met https (dat Spotify vereist voor de redirect-URI) en een vast webadres.
- Een alternatief met hetzelfde resultaat, zoals Netlify, mag ook.

## Aan de bouwer overgelaten

- Code-opbouw en of je een framework gebruikt: voorkeur voor eenvoudig, één pagina, geen bouwstap nodig.
- De precieze drempelwaarde voor "op de kop".
- Hoe de afspeellijst wordt opgehaald en gecachet (lijsten tot zo'n 2000+ nummers, in pagina's van 100).
- Uitwerking van de vormgeving binnen deze richting.

## Vormgeving (keuze van Patrick)

- Feestelijk thema rond muziekklassiekers, geen Firda-huisstijl.
- Richting: een draaiende vinylplaat tijdens het fragment, goud- en dieprode accenten op een donkere achtergrond (spelavond), en een paar subtiele feestelijke details zoals glinstering of confetti bij de onthulling.
- Grote knoppen en tekst die je van een afstand kunt lezen; het jaartal bij de onthulling is het grootste element.
