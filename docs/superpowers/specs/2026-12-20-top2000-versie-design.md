# Ontwerp: Tijdlijnspel – Top 2000-versie

Datum: 20 december 2026 · Voor: Patrick de Vries · Bouwt voort op het ontwerp van 19 december 2026

## Bedoeling

De app wordt eenvoudiger en de jaartallen moeten kloppen. Er wordt alleen gespeeld met de NPO Radio 2 Top 2000. Het jaartal komt uit de officiële lijst van NPO. Aanleiding: MusicBrainz gaf bij Yellow Submarine 1999, het jaar van een remix uit dat jaar, in plaats van 1966.

## Doelen

- Bij de onthulling staat altijd het officiële NPO-jaartal, zonder "≈" en zonder giswerk.
- Je hoeft geen afspeellijst te kiezen: het spel gebruikt de officiële Top 2000-afspeellijst van NPO Radio 2 op Spotify.
- De startkaartjes komen ook uit de Top 2000, met het NPO-jaartal.
- Op het startscherm kies je **"Waar klinkt de muziek?"**: deze telefoon, een tweede telefoon of een speaker.

## Geen doelen

- Geen weetjes (op verzoek van Patrick geschrapt).
- Geen andere afspeellijsten of thema's.
- Geen MusicBrainz meer.

## Anti-doelen

- Er staat een jaartal in beeld dat niet uit de NPO-lijst komt.
- Er klinkt een andere versie dan NPO bedoelt, bijvoorbeeld een live-versie of een cover.

## Gekozen aanpak (A)

Koppelen aan de officiële NPO-afspeellijst. Bij de start haalt de app die afspeellijst op en zoekt bij elk Spotify-nummer de regel in de NPO-lijst, op titel en artiest.

- **Alleen zekere koppelingen doen mee.** Een nummer dat niet zeker te koppelen is, valt weg.
- **Na het laden** meldt de app hoeveel nummers meedoen, bijvoorbeeld "1987 van de 2000 nummers doen mee".

Afgewogen en afgewezen:

- **B. Per nummer zoeken in Spotify.** Zoeken geeft soms de verkeerde versie.
- **C. Combinatie van A en B.** Ook daarbij bestaat het risico van de verkeerde versie.

## Gegevens

- **De bron is de Excel van NPO** (`NPORADIO2TOP2000-2026.xlsx`), met de kolommen Notering, Titel, Artiest en Jaartal.
- **In de app komt een vast bestand `data/top2000-2026.json`** met positie, titel, artiest en jaar. Dit zijn feitelijke lijstgegevens. Het bestand wordt één keer gemaakt uit de Excel. Volgend jaar maak je het opnieuw met de nieuwe Excel.
- **De afspeellijst** is de officiële Top 2000-afspeellijst van NPO Radio 2 op Spotify, ID `1DTzz7Nh2rJBnyFbjsH1Mh` (aangeleverd door Patrick; NPO werkt dezelfde lijst elk jaar bij). De link zit vast in de app. Onder Instellingen kun je de link vervangen. Nummers die er nog van een vorig jaar in staan, koppelen niet aan de lijst van 2026 en doen dus niet mee.

## Koppelregels (titel + artiest)

**Normaliseren:**

- kleine letters en geen accenten
- "&", "and" en "en" worden gelijk behandeld
- leestekens weg
- "the" vooraan weg
- toevoegingen tussen haakjes of na " - " weg, zoals "Albumversie", "Remastered 2011", "Single Version", "Radio Edit" en "Mono"
- bij de artiest: "feat."/"ft." en alles daarna weg

**Koppelen:**

- Een koppeling geldt als de genormaliseerde titel gelijk is én de artiest overeenkomt. De artiest komt overeen als de genormaliseerde namen gelijk zijn, of als een Spotify-artiest de NPO-artiest bevat of andersom (bijvoorbeeld "Prince" bij "Prince & The Revolution").
- Elke NPO-regel wordt hooguit één keer gekoppeld.

## Spelverloop (wijzigingen)

**Startscherm:**

- het aantal spelers of groepen
- Waar klinkt de muziek? (lijst met Spotify-apparaten, met een knop "Vernieuwen"; de keuze wordt onthouden)
- Instellingen: fragmentlengte, startpunt en de link naar de afspeellijst

**Verder:**

- Het "Open Spotify"-scherm verschijnt zodra Spotify geen apparaat heeft. Een knop opent de Spotify-app. Bij terugkomst controleert de app opnieuw en gaat dan verder.
- Al het andere blijft zoals het is: op de kop leggen, fragment, Onthul, Nog eens luisteren en het thema.

## Wat de bouwer zelf mag invullen

- De precieze uitwerking van de normalisatie, zolang de testvoorbeelden kloppen: "Africa (Albumversie)" hoort bij Africa – Toto, en "Purple Rain (Albumversie)" bij Prince & The Revolution.
- Hoe de lijst met apparaten eruitziet.
