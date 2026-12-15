# Alle Cosmetics für Jelly

Plan vom 15. Dezember 2026. **Alle 38 tragbaren 3D-Modelle** erhalten einen eigenen Gestaltungsvorschlag und eine Sichtprüfung. Die Strickmütze mit Stern bleibt das erste Muster. Dazu kommen die zwei Auren aus dem Serverkatalog und die vier Snacks beim Füttern, jeweils mit eigenem Ablauf.

Das Jelly behält seinen Fruchtgummiglanz. Wolle wirkt weich und matt, lackierte Flächen spiegeln das Licht in klaren Bögen. Bei 30 % Fenstergröße erkennt man die Gegenstände am Umriss und an großen Farbflächen. Im Studio kommen Maschen, Nähte und kleine Reflexe dazu. Die vorhandenen Designs, ihre Farbwahl, Preise und Freischaltungen bleiben erhalten.

## Stand nach der Umsetzung

Alle 38 tragbaren Modelle, beide Auren und alle vier Snacks sind eingebunden. [Vergleichsbilder, Messwerte und Prüfbericht](../../cosmetic-pictures/atelier/README.md) dokumentieren das Ergebnis. Die folgenden Tabellen beschreiben den Ausgangsstand und die ursprünglichen Gestaltungsziele.

## Bestand vor der Überarbeitung

Abgeglichen mit dem [Serverkatalog](../../../../server/internal/rules/cosmetics.go), der [Auswahl in der App](../../../src/pet/cosmetics.ts), den [Modellschlüsseln](../../../../../packages/jelly-scene/src/cosmeticKeys.ts) und den Sammlungen in Blender. 33 Modelle gibt es im Shop. Die übrigen fünf sind Party-Hut und Fledermausflügel aus Events, der goldene Pokal als Auszeichnung, die Weihnachtsmütze im Dezember und der zeitweise geliehene Zauberhut.

| Platz   | Modelle | Einfärbbar | Mit WebP | Dreiecke | GLB in Bytes | WebP in Bytes |
| ------- | ------: | ---------: | -------: | -------: | -----------: | ------------: |
| Kopf    |      15 |         11 |       15 |  110.378 |    2.260.196 |       133.104 |
| Gesicht |       5 |          2 |        1 |   29.010 |      563.220 |         4.906 |
| Körper  |       8 |          8 |        8 |   49.058 |    1.024.252 |        80.372 |
| Hände   |      10 |          7 |       10 |  115.394 |    2.493.220 |        71.234 |
| Gesamt  |      38 |         28 |       34 |  303.840 |    6.340.888 |       289.616 |

Die Summen zählen jede ausgelieferte Datei einmal. Die vier Modelle ohne Bild sind Pixel-Brille, Kamina-Brille, Piercings und Schnurrhaare. Hier genügen Kontur, Materialfarbe und Glanz. Funkelbarts eigenes Modell gehört zum Laden. Es dient beim Zauberhut als Vergleich.

## Reihenfolge der Überarbeitung

### 1. Die ersten drei Modelle

Zuerst die Mütze mit dem Schal und dann das Headset mit demselben Schal vergleichen. Dadurch lässt sich sehen, wie gut sich Wolle, weiche Polster und glänzende Schalen vom Jelly abheben.

| Modell                     | Form und Material                                                                                                                                                                             | Wichtigster Prüfpunkt                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Mütze (`beanie`)           | Den Umschlag mit weicher Unterkante von der Kappe abheben. Den Bommel aus ungleichen Wollbüscheln formen. Die Maschen laufen zum Scheitel, der glänzende Stern wirft einen schmalen Schatten. | Der Umschlag bleibt beim Wippen geschlossen. Der Stern setzt sich auch von heller Wolle ab.                 |
| Strickschal (`knit-scarf`) | Den oberen Wickel unter dem Knoten leicht eindrücken. Die Maschen mit dem hängenden Ende drehen, die Fransen in kleinen Bündeln auslaufen lassen.                                             | Die drei hellen Streifen bleiben erkennbar. Beim Winken geraten die Fransen nicht in die Hand.              |
| Headset (`headset`)        | Die Bügelenden sauber in die Schalen führen. Die Polster am Kopf abflachen und mit einer weichen Fuge absetzen. Die runden Bärenohren und das Herzmikrofon erhalten.                          | Die Herzform bleibt beim Lächeln neben dem Mund erkennbar. Gitter und Ziernähte flimmern beim Wippen nicht. |

### 2. Stoff, Garn und das zweite Headset

Das schlichte Headset und die Pixel-Brille direkt nach dem ersten Durchgang prüfen. Die Headsets teilen sich das Malskript. Rahmen und Reflex der Brille nutzen Materialien aus der ersten Gruppe.

| Modell                               | Form und Material                                                                                                                                                                  | Wichtigster Prüfpunkt                                                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Headset schlicht (`headset-neutral`) | Den schmalen Bügel bündig in die Schalen laufen lassen. Die weichen Polster vom Graphit des Mikrofonarms trennen und die Naht dem schmaleren Bügel anpassen.                       | Bei dunkler Einfärbung bleiben Polster und Schale unterscheidbar. Das Mikro ist auch auf der Karte sichtbar.                         |
| Pixel-Brille (`pixel-glasses`)       | Stufen am Rahmen gleichmäßig staffeln, die dunklen Scheiben etwas zurücksetzen und die hellen Reflexe am Pixelraster ausrichten.                                                   | Bei 30 % bleiben Stufen und Steg lesbar. Änderungen am Headset lassen das gemeinsam verwendete Rahmen- und Reflexmaterial unberührt. |
| Kapuze (`hood`)                      | Den Stoff an den Kordelaustritten zusammenziehen, kleine Falten zum Kragen führen und die Geweberichtung mitdrehen. Die Kordelenden etwas fester glänzen lassen als die Baumwolle. | Die Gesichtsöffnung bleibt beim Nicken frei. Die Kordeln verschwinden auch zusammen mit dem Schal nicht im Kragen.                   |
| Weihnachtsmütze (`santa-hat`)        | Die Beuge der Spitze durch eine zweite, kurze Druckfalte betonen. Die Fasern der weißen Krempe in Büscheln ausrichten und die Naht im Filz zur Falte hin auslaufen lassen.         | Beim Jubeln verdeckt der Bommel die Hand nicht. Krempe und Bommel bleiben auch bei kräftiger Filzfarbe weiß.                         |
| Halstuch (`bandana`)                 | Die Falten vom seitlichen Knoten zum Saum führen. Die cremefarbenen Punkte mit dem Baumwollstoff wölben und die Stiche entlang der Kante ausrichten.                               | Beim Kopfsenken ragt der gerollte Rand nicht ins Gesicht.                                                                            |
| Mini-Rucksack (`mini-backpack`)      | Die Bauchtasche des Froschs stärker wölben. Plüsch, gewebte Gurte und den glatten Reißverschluss durch unterschiedliche Glanzstärken trennen.                                      | Beim Nicken bleibt der Froschkopf frei und der rechte Gurt schließt an die Tasche an.                                                |
| Wollknäuel (`yarn-ball`)             | Die Wollstränge an Kreuzungen leicht abflachen und in breiteren Bündeln staffeln. Die Lagen mit weichen Schatten trennen.                                                          | Bei 30 % flimmern die Wicklungen beim Schaukeln nicht. Das lose Ende bleibt sichtbar.                                                |

### 3. Plüschtiere und Katzenset

Katzenohren, Schnurrhaare, Schwanz und Pfoten als vollständiges Set betrachten. Bei den Stofftieren sollen Augen, Schnäbel und kleine Metallteile im weichen Plüsch erkennbar bleiben.

| Modell                             | Form und Material                                                                                                                                               | Wichtigster Prüfpunkt                                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Katzenohren (`cat-ears`)           | Den äußeren Plüschrand zum Ansatz hin verbreitern. Die hellen Strähnen in unterschiedlich langen Büscheln staffeln und ihre Schatten auf das rosa Futter legen. | Beim Nicken verdeckt die Kopfkontur beide Ansätze vollständig. Das Futter bleibt bei jeder Fellfarbe rosa. |
| Schnurrhaare (`cat-whiskers`)      | Die drei Bögen je Wange unterschiedlich weit auffächern und zu runden Spitzen verjüngen. Den Glanzpunkt auf der rosa Nase verkleinern.                          | Die dünne Kontur lässt bei 30 % Zwischenräume zwischen allen Haaren. Weiß und Rosa bleiben fest.           |
| Katzenschwanz (`cat-tail`)         | Den Bogen zur hellen Spitze glätten. Die Fellbüschel der Krümmung folgen lassen und die zwei gemalten mit den drei modellierten Streifen abstimmen.             | Beim Winken bleibt der Schwanz hinter Körper und Händen. Die Streifengrenzen zeigen keine Spalten.         |
| Samtpfoten (`cat-paws`)            | Die beiden mittleren Zehen etwas höher wölben. Die rosa Ballen mit einem samtigen Rand ins Fell einbetten.                                                      | Beim Winken bedeckt jede Pfote die zugehörige Hand samt Kontur.                                            |
| Kuschelkätzchen (`kitten`)         | Die Wangenbüschel in weichere Spitzen auslaufen lassen. Die goldene Glocke mit einem kleinen Schatten vom hellen Brustfell trennen.                             | Beim Umfärben bleiben Stirnstreifen, Schnauze und Schwanzspitze erkennbar.                                 |
| Glöckchen-Halsband (`bell-collar`) | Das Polster unter der Glocke leicht eindrücken. Den matten Stoff durch einen schmalen Schatten von der glänzenden goldenen Glocke absetzen.                     | Die Schlüssellochform bleibt auch in der kleinsten Ansicht offen und klar erkennbar.                       |
| Schnörbi-Maske (`schnoerbi-mask`)  | Die Brauen in weich überlappende Locken gliedern. Die goldenen Augenränder abrunden und die Rillen zur Mitte hin auslaufen lassen.                              | Die Pupillen bleiben auch beim Blick in die äußersten Ecken vollständig in den Öffnungen.                  |
| Long Schnörbi (`long-schnoerbi`)   | Den Plüsch an beiden Händen leicht eindrücken. Den Filzherzen einen erhöhten Saum mit wenigen sichtbaren Stichen geben.                                         | Kopf und Füße im ganzen Pet-Fenster bei maximaler Neigung prüfen.                                          |
| Kuschelgans (`goose`)              | Die drei Flügelbögen weich staffeln, die untere Federreihe mit einer schmalen Schattenkante vom Bauch lösen.                                                    | Die Locke bleibt beim Anheben unter der Wange des Jellys.                                                  |
| Kuschelhuhn (`chicken`)            | Die drei Schwanzfedern unterschiedlich weit auffächern. Die cremefarbene Brust mit einer Bogennaht einfassen und den Kamm wie dicken Filz wirken lassen.        | Der Kamm bleibt unter dem Mund, die Füße heben sich vom Bauch ab.                                          |

### 4. Glas, Metall und leuchtende Flächen

Glas braucht eine saubere Durchsicht, Metall klar begrenzte Reflexe. Leuchtende Flächen bleiben im dunklen Laden farbig. Gold an Krone, Glocke und Pokal gemeinsam vergleichen.

| Modell                               | Form und Material                                                                                                                                                       | Wichtigster Prüfpunkt                                                                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Cyber-Katzenohren (`cyber-cat-ears`) | Die Stufen der Metallplatten seitlich abrunden und die Leuchtfelder tiefer einlassen. Die Fugen auf der helleren Innenplatte bündeln, die Neonflächen frei lassen.      | Im dunklen Shop bleiben Lichtstreifen und Gehäuse getrennt. Die Spitzen haben mit Kontur nur etwa 0,003 Einheiten Spielraum nach oben. |
| Kamina-Brille (`kamina-glasses`)     | Den Übergang vom Steg zu den Spitzen glätten. Die weißen Reflexe auf dem getönten Glas als offene, einseitige Flächen führen.                                           | Keine dunklen Innenlinien beim Schrägblick. Die Augen bleiben durch das Glas sichtbar.                                                 |
| Piercings (`piercings`)              | Die Ringe mit gleichmäßiger Stärke um die Kopfrundung führen. Poliertes Silber durch kurze, schmale Glanzstreifen vom dunkleren Stahl absetzen.                         | Bei 30 % bleiben die drei Ringöffnungen getrennt, beim Lachen die Mundwinkel frei.                                                     |
| Krone (`crown`)                      | Die Fassungen um Herz und Steine leicht anheben. Den Samt unter dem Goldreif stauchen und den Flor in den Falten abdunkeln.                                             | Nur der Samt nimmt die Wunschfarbe an. Die höchste Perle hat mit Kontur weniger als 0,01 Einheiten Platz bis zur Sprechblase.          |
| Goldener Pokal (`golden-cup`)        | Die Henkel am Kelch weicher auslaufen lassen. Mattes Band, gewölbten Stern und glänzenden Goldrand mit unterschiedlichen Reflexen trennen.                              | Beim Neigen bleiben die Henkelöffnungen sichtbar und der Stern hebt sich vom Band ab.                                                  |
| Nasalhelm (`nasal-helmet`)           | Die Wölbung der Stahlflächen am Scheitel gleichmäßiger auslaufen lassen. Am Stirnband mit weichen Schatten unter den Nieten und dezenter Hammerschlagstruktur arbeiten. | Der Mittelsteg lässt beide Augen frei. Aus der tiefen Pet-Kamera ist unter dem Stirnband keine hintere Kante zu sehen.                 |
| Hohlhelm (`hollow-helmet`)           | Die Übergänge zwischen Schale und Hörnern glätten. Den Porzellanrand an den Wangen weich abrunden und die feinen Wachstumsringe zur Spitze hin ausblenden.              | In der Pet-Kamera bleibt die Gesichtsaussparung auch an den Wangen frei von der Rückseite.                                             |
| Normannenschild (`kite-shield`)      | Das goldene Motiv mit einer feinen Farbkante von der ruhigen Holzmaserung abheben. Die Rundung der Ziernieten im Licht betonen.                                         | Das Motiv bleibt auch bei heller Wunschfarbe und aus der Ferne klar.                                                                   |
| Ritternagel (`nail-sword`)           | Dem stilisierten Spielobjekt eine ruhige, perlmuttfarbene Oberfläche und eine klare, dunkle Kontur geben.                                                               | Die feste Farbgebung bleibt vor hellen und dunklen Jellies gut lesbar.                                                                 |
| BFG (`bfg`)                          | Die leuchtende Wunschfarbe mit ruhigen, matten Farbflächen einrahmen. Die Lichtakzente im Comicstil bündeln.                                                            | Auch in der dunklen Shopansicht bleiben Gesicht und Leuchtfarbe klar getrennt.                                                         |

### 5. Flügel, Pflanzen und bewegte Figuren

Zuerst die Silhouette aus der Ferne beurteilen. Beim Oktopus die stärkste Verformung prüfen und den Zauberhut mit der Vorlage auf Funkelbarts Kopf vergleichen.

| Modell                            | Form und Material                                                                                                                                                                | Wichtigster Prüfpunkt                                                                                                                                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Spross (`sprout`)                 | Die Blätter entlang der Mittelrippe leicht falten und die Blattspitzen unterschiedlich neigen. Die Seitenadern zu den Rändern hin verjüngen.                                     | Die Adern folgen der neuen Wölbung auf beiden Blättern. Die Spitzen bleiben unter der Sprechblase.                                                                       |
| Party-Hut (`party-hat`)           | Die Rüsche an den Falten stauchen. Den Papierkegel matt lassen, die erhöhten Folienstreifen mit schmalen Lichtkanten und den Bommel mit weichem Flor versehen.                   | Auf der schrägen Kappe bleibt die Spirale auch beim Wippen geschlossen. Nur der Kegel wechselt die Farbe.                                                                |
| Oger-Ohren (`ogre-ears`)          | Die Trichter an der Unterseite voller ausformen und den Übergang zum Stiel weicher ziehen. Die Vertiefung mit einem durchgehenden Helligkeitsverlauf aus der Geometrie betonen.  | Am Innenrand bleiben die Flächen bündig. Über die vielen UV-Inseln dürfen keine gestrichelten Falten entstehen.                                                          |
| Chibi-Oktopus (`octopus`)         | Die eingerollten Spitzen der sechs Arme unterschiedlich weit öffnen und die hellen Saugnäpfe zu den Enden verkleinern. Den Kopf glatt und glänzend lassen.                       | Beim Wedeln folgen die Konturen den Armen ohne Versatz. Beim Strecken bleibt der Oktopus auf dem Kopf sitzen und lässt die Sprechblase frei.                             |
| Lag-Schneckenhaus (`snail-shell`) | Die Wölbungen zur Spiralmitte hin enger staffeln. Die helle Kordel in die Rille einbetten und die Wachstumslinien zum Rand hin verbreitern.                                      | Die Spirale bleibt bei heller Einfärbung bis zum Mittelpunkt lesbar.                                                                                                     |
| Feenflügel (`fairy-wings`)        | Den oberen Flügel leicht über den unteren wölben. Die Adern im matten Filz sanft auslaufen lassen und die goldenen Sterne glänzend abheben.                                      | Bei heller Farbe bleiben die Sterne sichtbar und beide Flügellappen voneinander getrennt.                                                                                |
| Fledermausflügel (`bat-wings`)    | Die Flughaut zwischen den Rippen leicht einsenken. Die drei Bögen am unteren Rand weich ausrunden und die Falten zum Gelenk führen.                                              | Auch in dunkler Einfärbung bleiben die drei Bögen und die kleine Kralle sichtbar.                                                                                        |
| Zauberhut (`wizard-hat`)          | Den Filz unter dem Band eindrücken, den Flicken leicht aufwölben und die Stiche entlang der Krempe klarer zeichnen. Für das große Modell besonders den 1024-Pixel-Export prüfen. | Die volle Höhe ist die bestehende Ausnahme für die Sprechblase. Die Überdeckung der Spitze darf nicht zunehmen. Änderungen am gemeinsamen Hut auch an Funkelbart prüfen. |

## Auren

Beide Auren sind im Serverkatalog eingetragen. Sie haben kein GLB und fehlen in der aktuellen Modellauswahl der App. Die Bühne zeichnet das Hervorheben bereits mit Licht. Für die Effekte ist deshalb ein eigener Schritt in der Darstellung vorgesehen.

| Effekt                        | Gestaltung                                                                                                                                                                                       | Wichtigster Prüfpunkt                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Glüh-Aura (`glow-aura`)       | Für die Auszeichnung einen weichen, körpernahen Lichtsaum hinter dem Jelly entwerfen. Die Mitte bleibt frei. Ein vorhandenes Recht auf die Aura in Studio, Pet, Karte und Bühne berücksichtigen. | Auch auf hellem Desktop bleiben Kontur und Gesicht lesbar. Der Saum stört weder Flügel noch Schilder.                |
| Leuchtaura (`highlight-aura`) | Den bestehenden Lichtkegel, Hof und Bodenfleck auf der Bühne aufeinander abstimmen. Die Silhouette im Gedränge durch eine helle Mitte und einen farbigen Rand hervorheben.                       | Bei einem Stapel folgt der Hof dem Jelly. Nach dem vom Server vorgegebenen Ende erscheint die vorherige Aura wieder. |

## Snacks beim Füttern

Die vier Snacks teilen sich `snacks.glb` und laden erst beim Füttern. Jeder Snack behält seinen Mittelpunkt, seine Größe auf dem Tablett und seinen Schlüssel. Nur der Keks nutzt bisher eine zusätzliche Textur.

| Modell             | Form und Material                                                                                                          | Wichtigster Prüfpunkt                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Erdbeere (`berry`) | Die Blätter unterschiedlich weit aufbiegen, die hellen Nüsschen leicht in die glänzende Frucht einsinken lassen.           | Beim Drehen steht kein Nüsschen frei vor der Frucht.                                          |
| Melone (`melon`)   | Die Spitze weicher runden, die matte Schale und den hellen Saum vom saftigen Fruchtfleisch absetzen.                       | Auf dem Tablett bleiben die drei Farbbänder und fünf dunklen Kerne getrennt erkennbar.        |
| Donut (`donut`)    | Die Glasur in wenigen unterschiedlich langen Tropfen über den matten Teig ziehen und die bunten Streusel leicht einsenken. | Das Loch bleibt bei der stärksten Neigung offen.                                              |
| Keks (`cookie`)    | Den Rand an wenigen Stellen bröselig aufbrechen, die Schokostücke leicht versenken und die Krume am Rand dunkler rösten.   | Beim Flug zum Mund bleibt die vorn projizierte Krume ruhig und die Schokolade klar erkennbar. |

## Bau und Vergleich

### Gemeinsame Quellen

Blender MCP hat 16 Materialien gefunden, die mehrere Sammlungen verwenden. Beim parallelen Arbeiten bearbeitet jede Gruppe ihre eigenen Skripte und eine eigene Kopie der Blender-Datei. Eine Person oder ein Agent führt die Änderungen je Sammlung zusammen und erzeugt das gemeinsame Datenmodul. Das schützt vor gegenseitigem Überschreiben der Binärdatei.

- **Mütze, Headset und Pixel-Brille.** `Creme` färbt Bommel, Ohrpolster, Mikrofonarm und Brillenreflex. `Erdbeere` steckt in Headset und Brille. Den neuen Woll- und Polstermaterialien eigene Namen geben und die Malskripte entsprechend anpassen. Als Ausgangswert für die Wolle dient `fluff = 0.85` vom Schal. Die Umfärbung der Kappe und des Umschlags mit `tint` 1 und 0,91 bleibt erhalten.
- **Halsband und Kätzchen.** Gold und dunkle Öffnung der beiden Glöckchen stimmen überein. Beide Größen vor dem Export nebeneinander prüfen.
- **Schnörbi-Maske und Long Schnörbi.** Fünf Materialien verbinden Goldrand, Schnabel, Brauen und Wangen. Änderungen an der Maske auch auf dem Plüschtier prüfen.
- **Zauberhut und Funkelbart.** Sieben Materialien und der Hutgenerator sind gemeinsam. Änderungen der Grundform in `build_wizard.py` vornehmen, die Anpassung für das Pet in `build_wizard_hat.py`. Das Shopmodell nur bei betroffenen Änderungen neu exportieren.

### Werkzeuge und Ausgabe

- Blender MCP hat die Änderungen der drei Modellgruppen zusammengeführt. Die Generatoren und der abschließende Formschritt in `refine_head.py` erhalten die Änderungen beim Neubau. Die vier von Hand modellierten Teile bleiben in der Blender-Datei.
- MaterialCraft CLI erzeugt das Wollmuster und die Krume des Kekses. VectorCraft CLI erzeugt die Prägung der Polster aus der SVG-Vorlage.
- TextureCraft CLI legt Struktur, Kontaktschatten, Gitter und Ziernähte auf die neu exportierten UVs. PhotoCraft CLI schärft die Details nach dem Verkleinern. ImageMagick kodiert die WebPs und stellt die Vergleichsbilder aus den Aufnahmen zusammen.
- Sechs Bilder haben 1024 Pixel Kantenlänge und ein Budget von je 120.000 Bytes. Die anderen 28 haben 512 Pixel und je 40.000 Bytes. Die Grenzen stehen in `packages/jelly-scene/art/cosmeticSizes.json`.
- Die Prüfungen für Client, Rust, Szene, Bühne und Server sind durchgelaufen. Das gebaute Frontend wurde mit den Bildregeln der App in Chrome geprüft. Ein manueller Durchlauf im nativen Fenster steht aus.
