# Jelly im Vergleich

Auf beiden Seiten trägt dasselbe himmelblaue Jelly die jeweilige Standardfarbe. Links steht der bisherige Stand, rechts die neue Fassung. Für sehr breite und hohe Teile steht die Kamera auf beiden Seiten etwas weiter weg. Bei der Mütze fallen besonders der gerippte Umschlag und die großen Maschen auf. Am Schal folgt die Kontur dem Knoten und den einzelnen Fransen. Beide Headsets haben geprägte Ohrmuscheln und abgesetzte Polster.

[Vier Kombinationen](sets.jpg) · [Kopf 1](kopf1.jpg) · [Kopf 2](kopf2.jpg) · [Gesicht](gesicht.jpg) · [Körper](koerper.jpg) · [Hände 1](haende1.jpg) · [Hände 2](haende2.jpg)

[Glüh-Aura und Leuchtaura](auren.jpg) · [Vier Snacks aus zwei Blickwinkeln](snacks.jpg)

## Bildqualität und Aufwand

Die Texturen entstehen mit 2048 Pixeln Kantenlänge. Die Mütze und der Schal behalten bei 1024 Pixeln klarere Maschen. Auf den beiden Headsets sind die Stiche am Bügel besser getrennt, auf dem Zauberhut die Stiche am Flicken und am Rucksack die Naht an der Froschtasche. Die übrigen 28 Bilder bleiben bei 512 Pixeln. Vier Gesichtsteile kommen mit Materialfarbe, Glanz und Kontur aus.

Die 38 Modelle enthalten zusammen 314.698 Dreiecke, bisher 303.840. Die GLBs wachsen von 6.340.888 auf 6.559.260 Bytes, die WebPs von 289.616 auf 792.858 Bytes vor der Kodierung als Daten-URLs. Die 28 einfärbbaren Teile sind dieselben geblieben.

Für den Vergleich trugen 40 Jellies jeweils vier Modelle. Alle 38 Modelle kamen vor. Gleiche Kamera und Animation, Chrome 159 auf Apple M1 Pro, 1280 × 800 Pixel, ohne Halle, Oberfläche oder Auren. Je Stand liefen drei Durchgänge mit je 36 Aufwärmbildern und 90 Messbildern. Das Auslesen eines Pixels nach jedem Bild wartet auf die GPU. Die Messung zeigt die Kosten dieser Szene auf diesem Gerät. Sie erlaubt keine Prognose für die Bildrate auf anderen Geräten.

| Messwert                                           |    Vorher |   Nachher |
| -------------------------------------------------- | --------: | --------: |
| Zeichenaufrufe je Bild                             |       488 |       488 |
| Bildzeit im Median                                 |    8,5 ms |    8,6 ms |
| Bildzeit am 95. Perzentil                          |   14,1 ms |   16,3 ms |
| Alle Modelle und Bilder laden, Median              |  521,3 ms |  565,6 ms |
| Texturspeicher bei vollem Cache, RGBA8 mit Mipmaps | 45,33 MiB | 69,33 MiB |

Jede sichtbare Aura benötigt zusätzlich einen Zeichenaufruf. Ohne Aura entsteht kein solcher Aufruf. Beim Hervorheben auf der Bühne tritt der getragene Lichtsaum vorübergehend zurück. Bei reduzierter Bewegung steht das Funkeln still.

## Prüfung

- Die gespeicherte [Blender-Datei](../../../blender/cosmetics.blend) lieferte beim erneuten Export 38 bytegleiche GLBs. Die [Bauanleitung](../../../blender/README.md) beschreibt den Ablauf.
- Die [150 Kombinationen](../../superpowers/plans/2026-12-15-jelly-kombinationen.csv) decken alle 515 Paare verschiedener Modellplätze ab. Zusätzlich gab es je Modell eine kleine, helle Ansicht mit optimierter Darstellung und eine große, dunkel eingefärbte Ansicht mit Bewegung. Long Schnörbi und die Griffstellen passen sich im Pet der festen Fensterbreite an.
- Getestet wurden das Studio und das Tablett im gebauten Frontend mit der Content Security Policy der App, alle vier Snacks beim Ziehen und Füttern, das Wohnzimmer, ein Stapel mit Hervorhebung und die lokale Server-Bühne. Der native Debug-Build wurde gebaut. Die Sichtprüfung lief in Chrome.
- In der engen Prüfkameraperspektive kann die Spitze des Zauberhuts wie bisher über den oberen Rand ragen. Die feine Falte am Fledermausflügel und die Glanzabstufungen auf der Kamina-Brille bleiben in starker Vergrößerung sichtbar.

## Dateien je Modell

Alle Größen in Bytes. Die Änderung umfasst Modell und Bild zusammen.

| Modell             | Kantenlänge |     GLB |    WebP | Änderung |
| ------------------ | ----------: | ------: | ------: | -------: |
| Headset            |        1024 | 150.656 |  50.128 |  +41.240 |
| Headset schlicht   |        1024 | 110.616 |  47.856 |  +37.982 |
| Mütze              |        1024 | 181.848 | 100.718 |  +76.680 |
| Spross             |         512 |  40.936 |   5.946 |   +2.836 |
| Party-Hut          |         512 | 156.588 |   9.760 |   +4.648 |
| Weihnachtsmütze    |         512 | 277.236 |  23.808 |  +23.956 |
| Pixel-Brille       |           – | 124.404 |       0 |      +24 |
| Schnörbi-Maske     |         512 | 224.304 |  12.924 |  +49.394 |
| Kapuze             |         512 | 166.472 |  18.628 |   +7.558 |
| Krone              |         512 | 190.320 |  11.616 |   +6.274 |
| Oger-Ohren         |         512 |  91.372 |   4.516 |   +1.552 |
| Piercings          |           – | 117.188 |       0 |   +5.980 |
| Kamina-Brille      |           – |  93.304 |       0 |       +8 |
| Katzenohren        |         512 | 119.680 |   6.456 |   +4.016 |
| Cyber-Katzenohren  |         512 | 131.088 |  10.246 |   +3.710 |
| Nasalhelm          |         512 | 195.032 |  22.212 |   +9.550 |
| Chibi-Oktopus      |         512 | 195.060 |   1.728 |     -954 |
| Hohlhelm           |         512 | 144.176 |   7.346 |   +5.248 |
| Zauberhut          |        1024 | 130.212 |  81.768 |  +66.428 |
| Schnurrhaare       |           – |  51.428 |       0 |      +20 |
| Long Schnörbi      |         512 | 286.372 |   7.422 |  +16.376 |
| Kuschelgans        |         512 | 270.420 |   3.962 |   +1.972 |
| Kuschelhuhn        |         512 | 269.464 |   6.492 |   +2.130 |
| Kuschelkätzchen    |         512 | 288.204 |   6.762 |      +74 |
| Wollknäuel         |         512 | 323.256 |  34.012 |  +40.614 |
| Samtpfoten         |         512 |  98.344 |   5.944 |   +3.464 |
| Normannenschild    |         512 | 223.756 |  21.150 |   +7.690 |
| Ritternagel        |         512 | 202.024 |   6.096 |   +2.200 |
| BFG                |         512 | 392.772 |  17.632 |   +7.072 |
| Goldener Pokal     |         512 | 181.676 |  10.486 |  +10.200 |
| Halstuch           |         512 | 101.872 |  26.886 |  +16.618 |
| Glöckchen-Halsband |         512 |  87.964 |  16.502 |  +10.496 |
| Strickschal        |        1024 | 197.656 |  95.708 | +136.352 |
| Lag-Schneckenhaus  |         512 | 150.536 |   8.812 |   +9.652 |
| Mini-Rucksack      |        1024 | 162.624 |  81.150 |  +70.876 |
| Feenflügel         |         512 | 158.296 |  11.024 |   +5.672 |
| Fledermausflügel   |         512 | 169.256 |  11.194 |  +19.678 |
| Katzenschwanz      |         512 | 102.848 |   5.968 |  +14.328 |
