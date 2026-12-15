# Jelly

Ein kleiner Desktop-Begleiter für die LAN am Umwelt-Campus Birkenfeld im November 2026. Ein
minimalistisches 3D-Pet schwebt über einer kompakten Glas-Leiste. Essen und Getränke werden auf
Vertrauensbasis selbst gemeldet, Events per Code. Über XP entscheidet der Jelly-Server
(`apps/server`).

Der erste Prototyp ist eine **Tauri-Desktop-App mit Rust-Backend** und einer
**React-/TypeScript-Oberfläche mit React Three Fiber und Three.js**. Die 3D-Figur ist ein
austauschbarer Platzhalter mit eigenen Shadern.

## Starten

Benötigt: Node.js 24 LTS mit pnpm (Monorepo-Root `joint`), aktuelles Rust stable sowie die
[Tauri-Systemvoraussetzungen](https://v2.tauri.app/start/prerequisites/). Unter Windows sind
insbesondere MSVC-Buildtools und WebView2 nötig. Linux benötigt unter anderem WebKitGTK 4.1 und die
in der Tauri-Dokumentation für die jeweilige Distribution aufgeführten Entwicklungspakete. macOS
benötigt Xcode Command Line Tools.

```sh
pnpm install
pnpm run tauri dev
```

`pnpm install` läuft im Monorepo-Root, die übrigen Befehle in `apps/client`.

Das öffnet das transparente Desktop-Pet. Über die Punkte oben links wird es verschoben; oben rechts
lässt es sich minimieren oder schließen. Eine minimierte App lässt sich über die Taskleiste wieder
aufrufen.

Falls dein Node-Versionsmanager noch keine aktive Version hat, aktiviere zuerst Node 24; die
getestete Version steht in `.nvmrc` im Monorepo-Root.

Die pnpm-Skripte für Tauri und Rust ergänzen für ihre Unterprozesse automatisch `$CARGO_HOME/bin`
beziehungsweise `~/.cargo/bin`. Damit funktioniert eine bereits installierte Rustup-Toolchain auch
dann, wenn ein noch offenes Terminal den bei der Installation ergänzten Suchpfad noch nicht
übernommen hat. Die globale PATH-Konfiguration wird dabei nicht verändert. Direkte Rust-Befehle
lassen sich über `pnpm run rust -- <Cargo-Argumente>` ausführen.

Nur die Oberfläche im Browser ansehen:

```sh
pnpm run webpreview:dev
```

Die Vorschau liegt unter [localhost:1420](http://127.0.0.1:1420). Dort lassen sich die Panels und
das Aussehen mit Beispieldaten ausprobieren. **Konto, XP-Aktionen und Speicherung laufen
ausschließlich über das native Rust-Backend.** Im Browser sind XP-Aktionen deaktiviert und nichts
wird gespeichert. Den Einstieg spielt die Vorschau ohne Server durch: `/#join`, `/#join-again`,
`/#join-lost` und `/#join-nolan`. Der Code `falsch` zeigt den Fehler, der Code `offen` lässt die
laufende LAN offen. Den Zauberladen zeigt `/shop.html`, mit `?optimized`, `?ruhig` und `?fps=30` und diesen Hashes:

| Hash            | Zustand                                    |
| --------------- | ------------------------------------------ |
| `#shop-pleite`  | 0 Münzen                                   |
| `#shop-reich`   | 12 Münzen, nichts gekauft                  |
| `#shop-alles`   | alles gekauft                              |
| `#shop-zu`      | keine LAN, der Laden ist zu                |
| `#shop-leer`    | kein Jelly                                 |
| `#shop-laden`   | bleibt beim Laden                          |
| `#shop-fehler`  | der Kauf scheitert nach 400 ms             |
| `#shop-langsam` | der Kauf wird erst nach 2 s bestätigt      |
| `#shop-muenzen` | nach 5 s eine Münze und ein Level mehr     |
| `#shop-nacht`   | 23 Uhr                                     |
| `#shop-doesen`  | schläfrig nach 4 s, eingeschlafen nach 8 s |
| `#shop-runen`   | die Zustände des Runenkreises              |
| `#shop-anprobe` | die Anprobe in Schleife                    |
| `#shop-zauber`  | der Kaufzauber in Schleife                 |
| `#shop-nerven`  | das Jelly trägt den geklauten Hut 9 s lang |
| `#shop-hutlos`  | Mo trägt den Hut noch vier Minuten         |

Ohne Hash bestätigt die Vorschau einen Kauf nach 250 ms.

Die Karte zeigt `/map.html` mit der Halle der Server-Demo, auch mit `?optimized`, `?ruhig` und
`?fps=60`. `#news` spielt die Jelly-News, `#home` zeigt das Wohnzimmer, das ohne laufende LAN statt
der Halle dasteht, und `#lan-ende` lässt die LAN nach 10 Sekunden enden und nach weiteren 20 wieder
beginnen, immer im Wechsel.

## Server

Die App braucht einen laufenden Jelly-Server. Rust spricht mit ihm über HTTP und hält das Secret,
die Oberfläche bekommt nur den fertigen Stand. Die Adresse steht beim Bauen fest:

```sh
JELLY_SERVER_URL=https://jelly.example.org pnpm run tauri build   # ohne Angabe: http://localhost:8080
```

Für die Entwicklung einen lokalen Server mit laufender LAN starten (in `apps/server`):

```sh
export JELLY_DB=/tmp/jelly.db JELLY_STAGE_KEY=buehne JELLY_ADMIN_SECRET=admin
JELLY_JOIN_CODE=1234 go run ./cmd/jelly-server create-lan -slug test -name Test-LAN \
  -from 2026-11-01T00:00:00+01:00 -to 2026-11-30T00:00:00+01:00
go run ./cmd/jelly-server
```

Danach `pnpm run tauri dev`: Die App fragt nach Name, Farbe und dem gemeinsamen Code `1234`. Sitzplatz-Codes
vergibt der Admin, sie gelten einmal. Beim Start prüft sie
`GET /version` und bittet um ein Update, wenn der Server eine neuere App verlangt.

## Im Prototyp enthalten

- Transparentes, rahmenloses, verschiebbares Fenster, stets im Vordergrund.
- Animiertes Jelly-Pet mit Raymarching-Shader; drei Farben und ein eigener Name.
- Cosmetics aus dem Shop, von Events und von der Orga. Jeder Level-Aufstieg bringt Münzen
  (`coins_per_level`), der Shop im eigenen Fenster verkauft dafür Cosmetics (`POST /v1/purchases`).
  Er ist ein Zauberladen bei Kerzenlicht: Hinter der Theke sitzt Funkelbart, ein uralter Zauberer-Jelly mit
  geknicktem Spitzhut, Bart, Robe und Kristallkugel, gegenüber probiert das eigene Jelly auf einem Runenkreis im
  Mondlicht an. Wählen probiert an, gekauft wird, indem man das Wachssiegel des Kaufbriefs 650 ms hält. Dann wird der
  Kauf zum Zauber: Die Kugel lädt sich, der Stempel fällt, Münzen fliegen aus der Börse in die Schale, ein Komet
  fliegt zum Kunden, und die Runen flammen auf. Erst die Zusage des Servers löst das aus. Kerzen, Kugel, Mond und
  Runen beleuchten beide Jellies, alle Effekte laufen auf einer Canvas, und jeder Ton wird live erzeugt. Funkelbart
  lebt zwischen den Klicks: Er schaut, worauf man zeigt, feilscht, streicht den Bart, liest in der Kugel, döst ein
  und schnarcht. Die 3D-Modelle kommen aus der Blender-Pipeline in `blender/`, bisher gibt es zwei Headsets, Mütze
  und Pixel-Brille. Karte und Beamer zeigen sie mit, die Teile des Zauberers nicht.
- Kleine Glas-Leiste mit LAN-Aktionen, Studio und Einstellungen.
- Studio direkt am Pet: Tropfen auf Kopf, Gesicht, Händen, Körper, Aura und Farbe öffnen flüssige Popovers für
  Cosmetics und Farbe. Sie brechen das Bild dahinter und schillern am Rand wie eine Seifenblase. Die
  Kamera fährt zur Region, das Namensschild unter den Füßen ist das Eingabefeld. Jede Wahl gilt
  sofort.
- Ein LAN- oder Sitzplatz-Code der Orga bringt das Konto in die LAN (`POST /v1/auth/redeem`). Das
  gespeicherte Secret geht mit, dann bleibt das Konto. Ohne Secret legt der Code ein neues Konto an,
  dafür fragt die App nach Name und Farbe. Ein verlorenes Konto holt nur der Wiederherstellungs-Code
  der Orga zurück (`POST /v1/auth/recover`), das alte Secret gilt danach nicht mehr. Bringt ein
  Sitzplatz-Code keinen Sitz (`seat_assigned: false`), sagt das Jelly es, und die Übersicht zeigt die
  Nummer (`player_id`), mit der die Orga den Platz von Hand vergibt.
- Cosmetics liegen auf Plätzen, je Platz eines (`PUT /v1/cosmetics/equipped`). Die App zeigt die Plätze
  Kopf, Gesicht und Aura. Einfärbbare Cosmetics bekommen vorerst die erste Farbe der Palette.
- XP, Level, Cosmetics und Erfolge kommen vom Server. Mit seinen Standardregeln: Stupser +3 XP alle
  15 Minuten, Essen +15 XP, Getränk +10 XP, Event-Codes nach Vorgabe der Orga; je 100 XP ein Level
  und eine Münze für den Shop.
  Die App fragt nur beim Server, wenn ein Stupser wieder etwas bringt.
- Ein Klick auf die Nase des Jellys ist ein Nasenstupser, ein Wisch mit gedrückter Maus oder dem Finger über
  die obere Kopfhälfte streichelt es. Beide zählen beim Server als Stupser, das Streicheln einmal je Geste, und
  haben eigene Bewegung, eigenen Laut und eigene Sprechblase. In der Browser-Vorschau reagieren Stupser,
  Nasenstupser und Streicheln ohne Server und ohne XP.
- Über den Apfel im Dock kannst du dein Jelly auch zwischen den LANs füttern. Tippe auf Erdbeere,
  Melone, Donut oder Keks oder ziehe den Snack zum Gesicht. Mit der Tastatur wählst du per Tab und
  fütterst mit Enter oder Leertaste. Neben dem Gesicht loslassen bricht den Zug ab. Escape oder das
  Kreuz schließt das Tablett. Solange es offen ist, pausieren Stupsen und Streicheln. Füttern bleibt
  lokal und ändert weder XP noch Münzen oder deine eigene Essensmeldung.
- Die Palette rechts am Jelly öffnet das Studio. Der Smiley im Dock öffnet die Emote-Leiste.
  Mit der Maus oder den Pfeiltasten kannst du die Gesten lautlos am Jelly ausprobieren. Ein Klick
  oder Tipp sendet die Geste während einer LAN. Außerhalb der LAN bleibt es bei der Vorschau.
  Zur Auswahl stehen Winken, Tanzen, Jubeln, Lachen, Schlafen,
  Herz, Schulterzucken, Zeigen, Grübeln, Wütend, Traurig und Schüchtern. Die Hände haben
  drei Finger und einen Daumen und drehen sich mit der Geste. Das Gesicht wechselt dazu Augenform
  (offen, `^^`, `>_<`, geschlossen), zeigt Brauen, Röte und eigene Mundformen. Jede Emotion hat
  eine eigene Stimmlage und ein eigenes Tempo: Wut klingt tief und schnell, Trauer tief und langsam,
  Freude hoch und flott. Bewegung und Laut laufen dabei im selben Takt.
- Die Oberfläche hat leise Geräusche: Tippen, Auf- und Zuklappen, Wählen, Sperren, Schalter,
  Öffnen und Schließen von Karte, Shop und Pet-Fenster, Erfolg und Fehler. Dazu klingen XP (Münze), neue
  Erfolge, Einladungen zu Partner-Emotes und das Schlüpfen. Die Töne stammen aus der Bibliothek von
  [reactsounds.com](https://www.reactsounds.com) (MIT, `src/sounds/LICENSE`), außer dem eigenen Jingle der Jelly-News (`src/sounds/news/`), liegen im Bundle,
  sind aufeinander abgestimmt laut und folgen dem Schalter und dem Regler der Geräusche. Ein neuer
  Ton kommt nach `src/sounds/`, in `UI_SOUND_NAMES` (`src/pet/uiSounds.ts`) sowie in `SOUNDS` und
  `LEVELS` in `src/uiSound.ts`. Nach Bestätigung
  durch `POST /v1/emotes` spielt das Jelly die Geste für drei
  Sekunden. Die Bühne nutzt dieselben Gesten aus `@jelly/scene`; reduzierte Bewegung zeigt eine
  ruhige Pose. In der Browser-Vorschau funktionieren die Gesten ohne Server und ohne Fortschritt.
  Escape und ein Klick außerhalb schließen die Auswahl, ohne das Jelly anzustupsen.
- Emotes anderer Geräte werden lokal nicht wiedergegeben. Der eigene Aufruf startet die Geste
  genau einmal, auch wenn das Jelly von der Orga ausgeblendet ist. Bei einem Netzfehler wird nur
  der Stand neu geladen: Der Server könnte das Emote bereits angenommen haben.
- Der Schild-Tropfen links unten am Jelly öffnet eine Säule aus flüssigen Glas-Kapseln mit den
  Schildern des Servers. Beim Überfahren zeigt das Jelly das Schild zur Probe auf seiner Tafel, nur
  lokal. Die Wahl geht per `PUT /v1/signs/current` raus: Das Jelly hält die Tafel quer vor dem Bauch, und auf
  der Bühne erscheint das Schild über seinem Kopf. Ein Klick auf das gewählte Schild senkt es
  (`DELETE /v1/signs/current`). Im Studio legt das Jelly die Tafel kurz weg. Schilder gibt es nur während einer
  LAN, in der Browser-Vorschau auch ohne Server.
- Der Karten-Tropfen rechts unten am Jelly öffnet die Halle mit allen Jellies in einem eigenen Fenster,
  dieselbe 3D-Bühne wie auf dem Beamer (`@jelly/stage`, Daten aus `GET /v1/stage`). Wo die Jellies laufen,
  plant der Server, die Karte spielt seine Wege nur ab (`moves`, Nachricht `move` im Stream). Das eigene Jelly trägt seine
  Farbe im Namen und eine Markierung über dem Kopf, sein Ziel eine weiße. Unter dem Zeiger zeigt jedes
  Jelly seinen Namen, auch im Gedränge. Ein Klick auf ein fremdes Jelly öffnet daneben ein Fenster mit drei Symbolen:
  „Dazustellen“ lässt das eigene Jelly dorthin laufen (`POST /v1/trips/follow`), beim Ziel steht dort
  „Weggehen“. „Hervorheben“ stellt das Jelly auf allen Bühnen in eine Säule aus Licht mit Halo und Lichtfleck am Boden
  (`POST /v1/highlights`), ist es dafür zu früh, steht die Meldung des Servers in der Statuszeile. „Mich hervorheben“ in der Leiste unten macht dasselbe mit dem eigenen Jelly, „Jelly suchen“ findet jedes andere per Namen, ohne dass man es erst in der Halle entdecken muss. Jeder Spieler leuchtet in seinem eigenen Farbton, berechnet aus seiner ID, so sieht man auch bei mehreren Lichtern, von wem welches kommt. Der Name des Jellys im Licht bleibt auch im Gedränge sichtbar. Das dritte Symbol stapelt: Steht das Jelly auf einem Stapel, klettert das eigene mit „Draufklettern“ oben drauf (`POST /v1/stacks/members`). Ist der Stapel zu weit weg, läuft es erst als Ausflug hin und klettert bei der Ankunft. Steht das Jelly allein, stellt sich das eigene mit „Stapel starten“ dazu und beginnt dort seinen eigenen Stapel (`POST /v1/stacks`), der andere klettert selbst. Im Fenster am eigenen Jelly steht unter den Partner-Emotes „Stapel starten“ oder „Absteigen“ (`DELETE /v1/stacks/current`). Um jeden Stapel liegt ein Ring, der mit seiner Restzeit abläuft. Wer klettert, springt auf die Spitze, der Turm schwankt, und am Ende purzeln alle herunter. Wird die Spitze eines Turms hervorgehoben, kreist von dort ein Lichtkegel durch die Halle. Ein Klick
  auf den freien Boden schickt das eigene Jelly auf einen Ausflug dorthin (`POST /v1/trips/goto`), ein
  Kristall mit Ring markiert das Ziel, bis es angekommen ist. Der
  Knopf „Weggehen“ (× in der Leiste) beendet Dazustellen und Ausflug (`DELETE /v1/trips/current`). Das Pet sagt zu beidem
  etwas, auch wenn der Server sie beendet: `follow.changed` und `trip.changed` melden das Ende auch, wenn
  `follow.ends_at` oder `trip.ends_at` abläuft, die App braucht dafür keine eigene Uhr. Die Karte kostet Grafikleistung nur, solange sie offen ist, sie rechnet ohne
  die doppelte Auflösung des Beamers und schließt sich mit dem Pet. Solange sie offen ist, ist das Pet
  versteckt, danach kommt es zurück. Das Fenster hat keinen Rahmen des Systems: Griff, Minimieren und
  Schließen zeichnet die Seite selbst, das Bild läuft zum Rand hin in die Farbe des Bodens aus. Leiste,
  Suche und Fenster sind Tropfen aus demselben flüssigen Glas wie am Jelly, in dessen Farbe. Die Browser-Vorschau zeigt
  die Halle der Server-Demo in ihrer Größe von 10 × 20,5 m, mit Tischen von 1 × 0,5 m.
- Unten auf der Karte liegt eine Leiste: links, wo das eigene Jelly gerade ist („Am Platz“, „Bei …“,
  „Auf Ausflug“, mit × zum Weggehen), dann Suchen (F) und Mich hervorheben (H), rechts die Kamera mit
  Zoomstufe. Die Knöpfe zeigen nur Symbole, ihr Tooltip nennt Aktion und Taste. Mausrad, Spreizen, `+`/`-`
  und ein Doppelklick zoomen bis 6×, Ziehen und Pfeiltasten oder WASD verschieben den Ausschnitt, der danach
  ausrollt und am Rand der Halle zurückfedert. Herangezoomt folgt die Kamera dem eigenen Jelly, bis man sie
  verschiebt. Leertaste und Fadenkreuz fliegen zurück. Beim Öffnen fliegt die Kamera vom eigenen Jelly auf
  die ganze Halle, Suchtreffer, Hervorheben, Dazustellen und Partnerwahl fliegen zum betroffenen Jelly. Liegt
  etwas außerhalb des Bildes, zeigt ein Hinweis am Rand dorthin: das eigene Jelly, Emotes, neue Level und
  Licht. Ein Klick darauf fliegt hin. Ein Ring am Boden zeigt, welches Jelly ein Klick trifft, eine Welle,
  wohin ein Ausflug geht, und eine kurze Meldung über der Leiste bestätigt jede Aktion. Fenster an einem
  Jelly bleiben bei ihm, auch wenn die Kamera fährt. Die Rechnung steht in `@jelly/stage` (`zoom.ts`,
  `flight.ts`, `cameraControls.ts`), der Beamer zeigt weiter die ganze Halle.
- Partner-Emotes startet man auf der Karte. Ein Klick aufs eigene Jelly öffnet daneben ein Fenster mit den
  Gesten, alle anderen Jellies stehen in einem schimmernden Ring aus Licht. Nach der Wahl leuchten nur noch die in der Nähe, ein Klick auf eines
  fordert es auf (`POST /v1/partner-emotes`). Oben steht dann „Warte auf …“ mit der Restzeit und „Abbrechen“.
  Ob ein Jelly nah genug steht, entscheidet am Ende der Server (`409 too_far`). Der Standardwert von
  `near_distance` steht als Kopie in `src/pet/partner.ts`, die Regel kommt in keiner Antwort an Spieler vor.
  Die Anfrage erscheint beim anderen im Pet-Fenster über dem Dock (`partner_emote.updated`), seine Karte
  schließt sich dafür. Er nimmt an oder lehnt ab (`PATCH /v1/partner-emotes`). Nach einer Annahme schließt
  sich auch die Karte des Auffordernden, er erfährt davon aus dem Stream (`partner.emote` mit seiner ID als
  `partner_id`), die XP kommen als `xp.gained` hinterher. Auf beiden Bildschirmen hüpft dann das Jelly des
  anderen von links herein, beide teilen sich den Platz, machen die Geste abwechselnd und singen dazu, das
  eigene Jelly oben, der Partner tiefer, und es hüpft wieder hinaus. Farbe und Cosmetics kommen aus
  `GET /v1/stage`. Ohne sie tanzt das eigene Jelly allein. Die Tropfen am Jelly sind solange weg, sie kreisten
  sonst mit. In der Browser-Vorschau der Karte nehmen Jellies mit ungerader ID nach zwei Sekunden an, gerade
  lehnen ab. Das Pop-up im Pet lässt sich dort nicht auslösen.
- Die Sprechblase ist flüssiges Glas wie die Tropfen. Neuer Text federt auf und erscheint Silbe für
  Silbe, in Panels und im Studio ist sie weg.
- Das Jelly hat eine eigene Synth-Stimme aus WebAudio, ohne Samples. Es singt die Vokale seiner Sätze
  als kleine Melodie und zeigt dabei je Vokal eine andere Mundform, wie beim Lipsync im Zeichentrick.
  Hüpfer, jede Geste und der Levelaufstieg haben eigene Laute. Vor dem ersten Klick oder Tastendruck
  bleibt es still. In den Einstellungen lässt sich das unter „Geräusche“ abschalten oder per Regler
  leiser stellen, der Mund bewegt sich dann weiter. Bei reduzierter Bewegung lächelt das Jelly nur.
- Ereignisse vom Server (neue XP, Erfolge, Auszeichnungen) kommen per Stream und lösen eine
  Sprechblase aus. Alle 5 Minuten meldet die App, dass sie noch läuft.
- Lokal in `jelly.json` im App-Datenverzeichnis für `de.ucb.jelly` liegen nur Secret, Größe,
  „Weniger Bewegung“, „Optimierter Modus“, Bildrate, „Geräusche“ und Lautstärke. Rust ersetzt die Datei erst nach einem vollständigen Schreibvorgang. Defekte
  oder unbekannte Dateiformate werden nicht still zurückgesetzt, und das Secret wird nie wegen eines
  Netzfehlers gelöscht.
- Eine zweite gestartete Instanz aktiviert das vorhandene Pet, damit nicht zwei unabhängige Prozesse
  denselben Spielstand überschreiben.
- Animation mit 30 Bildern pro Sekunde, einstellbar unter „Bildrate“ von 5 bis 144 FPS oder unbegrenzt,
  begrenzter Pixeldichte und Pause bei verborgenem
  WebView. Die Option „Weniger Bewegung“ reduziert die Animation auf eine statische Darstellung.
  Solange niemand sie gestellt hat, folgt sie der Systemeinstellung (`prefers-reduced-motion`, unter
  Windows „Animationseffekte“); der Schalter zeigt den wirksamen Wert und übersteuert das System.
- „Optimierter Modus“ in den Einstellungen senkt die Grafiklast für ältere PCs: Das flüssige Glas
  entfällt, die Bedienelemente werden feste Flächen, die Pixeldichte bleibt bei 1 und der Körper-Shader
  verzichtet auf den Weg durchs Innere. Jelly behält Form, Mimik, Cosmetics und die eingestellte Bildrate.
  Auf der Karte werden die Knöpfe ebenfalls fest, ihre Bühne und die des Servers bleiben unverändert.
  Eine offene Karte übernimmt die Einstellung beim nächsten Lesen, spätestens wenn sie wieder den Fokus
  bekommt. Wirkung und Messungen stehen in
  [docs/optimized-rendering.md](docs/optimized-rendering.md).

> **Alte Spielstände:** Vor der Server-Anbindung rechnete die App XP lokal in `pet.json`. Diese Datei
> bleibt unberührt, ihr Fortschritt lässt sich aber nicht auf den Server übertragen.

> **Umbenennung:** Bis Ende Oktober 2026 hieß die App „LAN Desk Pet“ mit dem Identifier
> `de.ucb.lan-desk-pet`. Spielstände von damals liegen weiter im alten App-Datenverzeichnis und
> werden nicht übernommen. Wer einen behalten will, kopiert die alte `pet.json` in das neue
> Verzeichnis.

- „Bildrate“ gilt für Jelly, Studio, Duett und die Karte samt ihrem Glas und ist unabhängig vom optimierten
  Modus. „Unbegrenzt“ heißt: kein eigenes Limit, Bildschirm, WebView und Hardware bestimmen die Bildrate. Die
  Server-Bühne bleibt bei 30 FPS. Ältere Versionen der App lehnen das Feld `frameLimit` in `jelly.json` ab.

## Aufbau

```text
src/
  main.tsx            Einstieg: Desktop oder Browser-Vorschau, React starten
  App.tsx             Fenster zusammenstecken: Knöpfe, Bühne, Panel, Dock
  backend.ts          einziger Ort mit Tauri-Aufrufen, ein Wrapper je Rust-Befehl
  usePet.ts           Hooks: Spielstand, Aktionen, Tastatur-Stupser, Größen-Regler
  useGame.ts          Hooks: Stand halten, Aufrufe, Server-Ereignisse, Lebenszeichen
  useSigns.ts         Hook: Schild heben und senken
  useFollow.ts        Hook: was das Pet vom Dazustellen auf der Karte mitbekommt
  useStack.ts         Hook: was das Pet von seinem Stapel mitbekommt
  usePartnerEmote.ts  Hook: auf Aufforderungen antworten und das Duett zeigen
  useStagePopover.ts  Hook: Auswahlen am Jelly schließen, Fokus halten
  useSchedule.ts      Hook: Zeitplan der LAN, Erinnerung kurz vor jedem Punkt
  useJellyVoice.ts    Hook: was das Jelly gerade sagt und welcher Laut erklingt
  voice.ts            Synthesizer der Stimme (WebAudio)
  WindowChrome.tsx    Fensterknöpfe, Kopf- und Fußzeile der Vorschau
  Studio.tsx          Anpassen direkt am Jelly: Blobs, Popovers, Namensschild
  studio/             Bausteine des Studios (Blob, Popover, Namensschild)
  SignPicker.tsx      Schild-Tropfen und Kapsel-Säule
  SnackTray.tsx       Füttern mit den 3D-Snacks aus scene/SnackModels.tsx, Gesten und Zeiten in pet/feeding.ts
  Hatch.tsx           Einstieg auf der Bühne: Ei aus Glas, Name, Farbe, Code und das Schlüpfen
  PopoutDrops.tsx     Tropfen für Karte und Shop
  map/                Karte im eigenen Fenster (map.html), ohne React: Seite, Daten, Partner-Emotes, Vorschau
  shop/               Zauberladen im eigenen Fenster (shop.html): Bühne, Rolle, Kaufbrief und Siegel, Zauberer
    css/              Aussehen je Bereich: Rahmen, Raum, Bühne, Rolle, Brief, Siegel, Zustände
    sound/            Klang des Ladens: ein AudioContext, Geräusche, Kaufritual, Ambiente
    fx/               kurze Effekte auf einer Canvas2D: Wirbel, Münzen, Komet, Einschlag
  fonts/              mitgelieferte Schriften (Cinzel und Alegreya für den Zauberladen, OFL)
  pet/                reine Logik ohne React (spiegelt Server-Vertrag und src-tauri/src/pet.rs)
  panels/             Inhalte der Glas-Panels (XP mit Reitern, Level, Zeitplan, Einstellungen)
  scene/              3D: Canvas, Kamera, Anker und Glas des Studios, Pet, Cosmetics und Schild-Tafel;
                      Jelly, Animation und Modelle aus packages/jelly-scene
    shaders/          GLSL des Studio-Glases, per `?raw` importiert
  ui/                 Design-System-Bausteine (siehe `pnpm ds:bundle`)
  styles.css          Transparenz, Leiste, Panels und Browser-Vorschau
  studio.css          Knöpfe und Vorlagen des Studios
  signs.css           Schild-Tropfen und Kapsel-Säule
  schedule.css        Zeitplan: Karte, Zeitleiste, Punkt am Dock
  optimized.css       feste Flächen statt Glas im optimierten Modus
src-tauri/
  src/main.rs         Desktop-Einstieg, ruft nur jelly_lib::run()
  src/lib.rs          App zusammensetzen: Plugins, State, Befehle
  src/commands.rs     Tauri-Befehle, die die Oberfläche aufruft
  src/commands/session.rs  Sitzung und Spielstand zwischen den Befehlen
  src/api.rs          HTTP-Client und Weitergabe der Server-Typen
  src/api/types.rs    Typen aus dem Server-Vertrag
  src/events.rs       Ereignis-Stream des Servers an die Oberfläche weiterleiten
  src/popout.rs       Fenster von Karte und Shop öffnen und schließen, das Pet solange verstecken
  src/error.rs        alle Fehler mit deutscher Meldung für die Oberfläche
  src/pet.rs          lokaler Stand und reine Regeln, ohne Dateizugriff und Netz
  src/store.rs        lokalen Stand atomar laden und speichern
  tauri.conf.json     Desktop-Fenster und Content Security Policy
  capabilities/       Berechtigungen je Fenster: Fensterbedienung und Server-Ereignisse
blender/              Cosmetic-Pipeline und Referenzkörper für Blender
scripts/              Hilfsskripte (Rust-Pfad, Design-System-Bundle, Blender-Export)
```

Die Oberfläche übermittelt nur die Aktion oder die Anpassung an Rust, Rust nur die Absicht an den
Server. Niemand außer dem Server setzt XP. Das Secret verlässt Rust nie, deshalb bleibt die Content
Security Policy der Oberfläche auf `ipc:` beschränkt.

## Dokumentation und Konventionen

Kommentare und Doku-Kommentare sind auf Deutsch, UI-Texte ebenfalls.

**TypeScript** (TSDoc-Syntax, im Editor beim Überfahren sichtbar):

- Jede Datei beginnt mit `/** … @module */`: welche Rolle sie hat und mit wem sie spricht.
- Jeder Export bekommt `/** … */` mit einem Satz, was er ist. `@param`/`@returns` nur, wenn der
  Name nicht reicht. Typen stehen nie im Kommentar, die kennt TypeScript.
- Werte, die Rust oder der Server erzwingen (Grenzen, XP, Typen), nennen ihr Gegenstück.
- `//` im Code erklärt das Warum, nie das Was.

**Rust** (`cargo doc`):

- `//!` am Kopf jeder Datei, `///` an jedem Item. Funktionen mit `Result` nennen ihre Fehler unter
  `# Fehler`.
- `#![warn(missing_docs)]` ist aktiv. Fehlende Doku an öffentlichen Items lässt `pnpm lint`
  scheitern.

```sh
pnpm run doc:rust   # erzeugt src-tauri/target/doc/jelly_lib/index.html
```

## Prüfen und bauen

```sh
pnpm test
pnpm run test:rust
pnpm lint
pnpm run build
pnpm run rust -- fmt --manifest-path src-tauri/Cargo.toml --check
pnpm run tauri build -- --debug --no-bundle
```

`pnpm lint` prüft TypeScript mit oxlint und Rust mit clippy (Warnungen sind Fehler). Der letzte
Befehl erstellt einen nativen Debug-Build ohne Installer, unter Windows in
`src-tauri/target/debug/jelly.exe`. Ein normales `pnpm run tauri build` baut die fertigen Bundles
und Installer (`.dmg`/`.app` für macOS, `.msi`/`.exe` für Windows, `.deb`/`.rpm`/`.AppImage` für
Linux). In GitHub Actions macht das `.github/workflows/client.yml`: Pull Requests laufen nur durch die
Prüfungen, gebaut wird beim manuellen Start und bei einem Tag. Die Server-Adresse kommt dort aus der
Eingabe des manuellen Starts, sonst aus der Repository-Variable `JELLY_SERVER_URL`. Ohne beide zeigen
die Bundles auf `http://localhost:8080` und taugen nicht für die LAN.

Für Arch Linux baut der Lauf zusätzlich `jelly-bin-<Version>-1-x86_64.pkg.tar.zst`, installiert wird es mit
`sudo pacman -U <Datei>`. Tauri 2.12 hat kein pacman-Ziel, deshalb packt `makepkg` im Container
`archlinux:base-devel` die `.deb` um (`arch/PKGBUILD`). Die Version kommt aus `tauri.conf.json`.

Ein Release entsteht aus einem Tag. Vorher die Version in `src-tauri/tauri.conf.json` anheben, dann:

```sh
git tag v0.2.0
git push origin v0.2.0
```

Der Lauf bricht ab, wenn der Tag nicht zur Version passt, `JELLY_SERVER_URL` fehlt oder der Schlüssel für
Updates fehlt. Ein Bindestrich im Tag (`v0.2.0-alpha.1`) macht daraus eine Vorabversion. Die macOS-Bundles
sind nur ad-hoc signiert: Beim ersten Start blockiert macOS Jelly, freigeben geht unter Systemeinstellungen,
Datenschutz & Sicherheit, „Trotzdem öffnen“.

### Updates

Die App sieht beim Start nach einer neuen Version und spielt sie auf Knopfdruck an Ort und Stelle ein,
danach startet sie neu. Verlangt der Server eine neuere App, steht der Knopf in der Fehlermeldung. Das
übernimmt `tauri-plugin-updater` in Rust (`src-tauri/src/commands/update.rs`), die Oberfläche fragt nur
(`src/useUpdate.ts`, `src/UpdateNotice.tsx`, in der Browser-Vorschau `/#update`). Geladen wird immer das
ganze Paket, kein Unterschied zur alten Version.

Die Liste der Versionen ist `latest.json` am neuesten Release auf GitHub
(`plugins.updater.endpoints` in `tauri.conf.json`). Der Release-Lauf schreibt sie mit
`scripts/updater-manifest.mjs` aus den signierten Paketen: NSIS und MSI unter Windows, AppImage, `.deb` und
`.rpm` unter Linux, `.app.tar.gz` unter macOS. Jede App nimmt das Paket ihrer Installer-Art.
`releases/latest` überspringt Vorabversionen, sie kommen also nie als Update an. Releases für die LAN
bekommen deshalb einen Tag ohne Bindestrich. Eine Vorabversion `v0.3.0-alpha.1` heißt in der App schon
`0.3.0`, ein späteres `v0.3.0` wäre für sie nicht neuer.

Das Arch-Paket steht nicht in der Liste, denn der Updater kann kein pacman-Paket einspielen. Seine Binärdatei
trägt keine Installer-Art, die App findet deshalb keinen Eintrag und bietet kein Update an, auch nicht, wenn
der Server eine neuere App verlangt. Die neue Version kommt dort mit `pacman -U`.

Die Karte zeigt, was seit der installierten Version dazukam. Das steht in `CHANGELOG.md`, von Hand auf
Deutsch gepflegt: je Version `## X.Y.Z`, darunter kurze Zeilen mit `Neu:`, `Besser:` oder `Weg:`. Der
Release-Lauf legt die Datei als `notes` in `latest.json`, die App liest sie mit `src/pet/changelog.ts`. Ein
Tag ohne Abschnitt für seine Version bricht früh ab.

Signiert wird mit einem eigenen Schlüsselpaar, einmalig erzeugt mit:

```sh
pnpm tauri signer generate -w ~/.tauri/jelly.key
```

Der öffentliche Schlüssel (`jelly.key.pub`, der Inhalt, kein Pfad) gehört nach `plugins.updater.pubkey` in
`tauri.conf.json`. Der private Schlüssel und sein Passwort gehören in die Repository-Secrets
`TAURI_SIGNING_PRIVATE_KEY` und `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. **Den privaten Schlüssel sicher
aufheben: Geht er verloren, kann keine installierte App mehr aktualisiert werden.** Die Update-Pakete schaltet
erst `--config src-tauri/tauri.updater.conf.json` ein, ein lokales `pnpm run tauri build` braucht den
Schlüssel deshalb nicht.

Testen lässt sich das nur mit zwei echten Releases: eins installieren, das nächste veröffentlichen, die
installierte App starten. `tauri dev` spielt nichts ein. Die App braucht dafür Zugang zu `github.com`.

`pnpm run check` kombiniert die Frontend-Tests, den Frontend-Build und die Rust-Tests.

Die Emote- und Schild-Hooks und die Stimme lassen sich ohne zusätzliche Test-Bibliothek im Browser prüfen: Nach
`pnpm webpreview:dev` die Seiten `http://127.0.0.1:1420/scripts/emotes-check.html` und
`http://127.0.0.1:1420/scripts/emotes-check.html?preview` öffnen. Sie prüfen die echten React-Hooks
mit dem Tauri-Mock beziehungsweise ohne Backend, rendern die Stimme und melden nach wenigen Sekunden das Ergebnis.

Shader kompilieren erst zur Laufzeit. `http://127.0.0.1:1420/scripts/render-check.html?measure=0` kompiliert
beide Körper-Shader wirklich, schaltet im laufenden Betrieb zwischen den Modi um und meldet das Ergebnis. Ohne
`measure=0` misst die Seite zusätzlich die Zeit pro Bild, mit `fps=60` oder `fps=max` bei anderer Bildrate, siehe [docs/optimized-rendering.md](docs/optimized-rendering.md).

## Bewusste Grenzen und nächste Schritte

1. **Aktivität während des Spielens:** Systemweite Eingaben sind noch nicht angebunden. Zunächst eine
   optionale Windows-Integration und die Möglichkeiten unter Linux/X11 und Wayland separat prüfen. Es
   sollen Aktivitätszähler an das Pet gehen, keine Tasteninhalte. Kompatibilität mit Spielen und
   Anti-Cheat muss praktisch getestet werden.
2. **Desktop-Verhalten:** Transparente Stellen im rechteckigen Fenster sind noch nicht
   durchklickbar. Position und Fenstergröße werden noch nicht gespeichert. Always-on-top garantiert
   keine Sichtbarkeit über exklusivem Vollbild. Linux und macOS brauchen eigene Tests auf echter
   Hardware.
3. **Rest der Server-API:** Emotes anderer Geräte werden im Pet-Fenster nicht abgespielt.
   `sign.changed` braucht das Pet-Fenster nicht, denn nur die eigene App ändert ihr Schild. Die
   Karte verarbeitet diese Ereignisse und `stage.changed` über `@jelly/stage`. Die Server-Adresse
   lässt sich noch nicht zur Laufzeit ändern.
4. **Charakter und Fortschritt:** Den Platzhalter gemeinsam gestalten, dann Reaktionen und kleine
   Belohnungen passend zur LAN festlegen. Die aktuellen XP-Werte sind Prototypwerte. Noch keine
   Hunger-/Durstsimulation.
5. **Rest der API 1.14:** Der Server kann mehr, als die App schon nutzt. Offen sind:
   - `GET /v1/players` und `GET /v1/players/{id}`: Liste und Profil anderer Jellies.
   - `GET /v1/partner-emotes`: offene Aufforderungen nach einem Neustart wiederherstellen. Bis dahin gehen
     sie mit der App verloren und laufen beim Server aus.
   - Farbwahl für `colorable` Cosmetics aus `cosmetic_colors`, dazu das Einfärben der Modelle.
   - Modell für `golden-cup`: Das Studio bietet den Pokal an, gezeichnet wird er erst mit
     `packages/jelly-scene/src/cosmetics/golden-cup.glb`. Für `body` und `aura` führt der Server noch kein Cosmetic.
     Das Studio zeigt die Plätze trotzdem, die App kann sie schon tragen.
   - `follow.ends_at` als Restzeit im Panel anzeigen.

WebGL ist vorerst die Rendering-Basis, damit WebGPU keine Startvoraussetzung ist. Ein späterer
WebGPU-Renderer benötigt auch eine passende Portierung der GLSL-Shader. CSS-Glas ist umgesetzt;
echte Unschärfe des Desktop-Wallpapers ist plattformabhängig und noch nicht integriert. Für
transparente macOS-Fenster ist Tauris Private-API-Option aktiviert; das schließt eine
Mac-App-Store-Veröffentlichung in dieser Form aus.

![Browser-Vorschau des ersten Pet-Prototyps](docs/preview.png)

Design und erster Arbeitsplan (noch unter dem alten Namen) liegen in `docs/superpowers/`.
