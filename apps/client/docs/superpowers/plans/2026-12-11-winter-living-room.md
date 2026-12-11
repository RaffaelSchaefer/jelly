# Winter im Wohnzimmer und Weihnachtsmütze

Stand 2026-12-11, Plan vor dem Go. Jeden Dezember trägt das Wohnzimmer der Karte Winterdeko, und jedes Jelly
bekommt gratis eine Weihnachtsmütze.

**Entschieden am 2026-12-11:**

- Server-Variante 1: tragbar nur im Dezember (`unlock: "season"`).
- Die Mütze ist einfärbbar. Der Filz trägt `tint`, Rand und Bommel bleiben weiß. Ohne gewählte Farbe bleibt der
  Filz rot, weil `tintUniform` mit `w = 0` die Grundfarbe lässt.
- Alle drei Stufen der Deko kommen rein.

## Grundsätze

- **Deko ist reiner Client- und Package-Code.** Sie braucht keinen Server und kann für sich allein erscheinen.
- **Die Mütze braucht den Server**, denn `ValidateEquip` und `EquipCosmetic` nehmen nur, was im Katalog steht und
  freigeschaltet ist. Diese Änderung ist eine eigene Entscheidung (siehe unten) und geht erst nach Zustimmung los.
- **Das bestehende Zimmer bleibt byte-gleich.** Jedes neue Mesh in media, desk, lounge oder corner packt den Atlas
  seines Bereichs neu und zwingt zum Neumalen, außerdem hat `livingRoom.glb` nur noch rund 257 KB Luft
  (`BUDGET` in `build_living_room.py`). Die Deko bekommt deshalb einen eigenen Bereich `winter`, ein eigenes GLB
  `livingRoomWinter.glb` und einen eigenen Atlas `atlas_winter.webp`. Der Bau prüft, dass `livingRoom.glb` sich
  nicht ändert.
- **Welche Jahreszeit gilt, entscheidet eine reine Funktion an einer Stelle:** `isWinter(date)` ist Dezember in der
  Ortszeit des Geräts. Die Seite der Karte gibt das Ergebnis an `view.setHome({ resident, optimized, winter })`,
  das Paket kennt keine Uhr und keinen Timer. Dazu gibt es Schalter für Vorschau und Prüfseite (siehe Ansehen).
- Jede Schleife (Funkeln, Schnee, Feuer) steht bei weniger Bewegung still, im optimierten Modus fallen Tinte und
  Kontaktschatten weg wie beim Rest des Zimmers.

## Die Deko

### Stufe 1: nur Shader und Uniforms, ohne neues Modell

- **Schnee vor dem Fenster** (`shaders/roomSky.frag.glsl`, Uniform `uWinter`): fallende Flocken in zwei Ebenen,
  ein weicher Schneehügel unten im Fensterbild und Frost in den Ecken der Scheibe. Die Sternschnuppen bleiben.
- **Lichterkette in Weihnachtsfarben**: Die Birnen der Rückwand (`garland_bulb`) funkeln in Rot, Grün, Gold und
  Warmweiß statt in Mint, Flieder und Pfirsich.
- **Kaminfeuer im Fernseher** (`shaders/roomTv.frag.glsl`): Schaut das Jelly fern, läuft ein Pixel-Kaminfeuer
  statt des Programms.
- **Schnee im Automatenspiel „Heimweg“** (`roomArcadeGame.glsl`): Flocken über der Nachtstraße, sonst nichts am
  Spiel.

### Stufe 2: eigenes Wintermodell (`livingRoomWinter.glb`, Atlas `atlas_winter`)

Es lädt als eigener Chunk nur im Dezember und hängt seine Teile vor `sortIntoBatches` an das Modell des Zimmers.
So kommen Licht, Tinte, Kontaktschatten und Funkeln aus dem vorhandenen Weg, ohne eine zweite Pipeline.

- **Weihnachtsbaum** an der Rückwand zwischen dem rechten Lautsprecher und dem Automaten, unter dem GG-Schild. Eine
  gestufte Toon-Tanne mit Kugeln in den Jelly-Farben, einer Lichterkette (`tree_bulb`, funkelt wie `garland_bulb`),
  einem leuchtenden Stern (`tree_star`, eigene Lichtinsel in `LIGHT_OBJECTS`) und einer Baumdecke.
- **Drei oder vier Geschenke** unter dem Baum, Papiermuster und Schleifen im Atlas.
- **Tannengirlande mit roten Schleifen** über dem Fernseher.
- **Zwei oder drei Strümpfe** in Jelly-Farben am TV-Sideboard.
- **Kranz** an der linken Wand über den Postern oder über dem Fenster, je nachdem, wo Platz ist.
- **Mini-Weihnachtsmütze auf dem Plüsch-Jelly** auf der Couch, als eigenes Objekt im Winter-GLB, ohne den
  Lounge-Atlas.
- **Tasse Kakao** auf dem Beistelltisch neben der Couch.

Feste Objektnamen, an die Bühne und Tests sich halten: `tree_body`, `tree_bulb`, `tree_star`, `tree_skirt`,
`gift_<n>`, `pine_garland`, `stocking_<n>`, `wreath`, `plush_santa`, `cocoa`.

**Platz:** Der Baum steht außerhalb von `FREE` und `HOME_CORE` und außerhalb jeder Tür, jedes Anlaufpunkts und jeder
Klickbox der acht Plätze (`livingRoomPlaces.ts`). `homeFit` zeigt das ganze Zimmer weiter. `--check` und ein Test
`livingRoomWinter.test.ts` prüfen Maße, Namen, Budget (Vorschlag: 300 KB und 15.000 Vertices) und die freie Mitte.

### Stufe 3: Leben (optional)

- **Der Baum als neunter Platz „Baum“**, nur im Dezember: Das Jelly setzt sich davor, schaut hoch, und die Lichter
  funkeln schneller, solange es dort sitzt. Das braucht einen Eintrag in `HOME_PLACES`, einen Klickkasten, `homeLife`
  (der Platz nur im Winter) und Texte in `src/map/homePlaces.ts`.

## Die Weihnachtsmütze

- Schlüssel `santa-hat`, Name „Weihnachtsmütze“, Platz `head`.
- **Form:** weicher roter Filz, dessen Zipfel zur Seite kippt, mit einem dicken weißen Plüschrand und Bommel
  (`fluff`). Kein weiteres Zubehör wie Glöckchen oder Stechpalme. Ragt der Zipfel über die Grenze der Sprechblase,
  wird er abgeschnitten, nie gestaucht (Test-Ausnahme wie beim Zauberhut).
- **Bild** (512 px, höchstens 40 KB): Filzkörnung und Nähte, Fellsträhnen am Rand. Gemalt mit TextureCraft über
  `paint/paint_santa_hat.py`, UVs per `TEXTURED` in `unwrap.py`.
- **Pipeline:** `build_santa_hat.py`, `santa-hat.glb`, eine Zeile in `COSMETIC_MODELS`, `COLORABLE` im Test, falls
  einfärbbar. Im Client ein Eintrag in `COSMETICS`, das Icon `santahat` in `src/ui/Icon.tsx`, ein Eintrag in
  `previewCatalog.ts` und die Freischalt-Beschriftung „Im Dezember gratis“ in `src/pet/cosmetics.ts:134`.
- **Ansehen:** `/scripts/cosmetic-check.html?wear=santa-hat`, im Studio, auf der Karte und auf `pnpm demo`.

### Server: Varianten (Entscheidung des Nutzers)

1. **Jeden Dezember für alle tragbar** (empfohlen). Neuer Wert `unlock: "season"`, frei, solange in Europe/Berlin
   Dezember ist. `rules` bleibt rein, denn `UnlockFacts` bekommt den Monat als Argument. Getragene Mützen außerhalb
   der Saison filtert der Server beim Lesen heraus, so fällt sie im Januar von selbst ab, weil `removeLockedCosmetics`
   nur beim Eintritt in eine LAN und bei Erstattungen läuft. Keine Migration. Alte Apps behandeln `season` wie
   `none` (laut `openapi.json`).
2. **Im Dezember abholen und für immer behalten.** Das braucht neuen Zustand (eine Tabelle samt Migration) und einen
   neuen Weg zum Abholen, zum Beispiel `POST /v1/gifts`, über ein Geschenk unter dem Baum. Im Client kommen ein
   Rust-Befehl und eine Oberfläche dazu.
3. **Immer für alle frei**: am kleinsten, aber nicht zeitlich exklusiv.

Jede Variante erhöht `APIVersion` (dann 1.48.0) und braucht `pnpm openapi`, Texte in `contract_docs.json`, eine
Zeile in `docs/api.md` und Tests in `internal/rules`.

## Ansehen

- Karte: `/map.html#home-winter` (Winter erzwungen), `?winter=0` schaltet ihn im Dezember ab.
- Prüfseite: `/scripts/living-room-check.html?view=whole&winter`, dazu `view=tree`, `still`, `optimized` und `csp`.
- Je mit weniger Bewegung und optimiert, CDP-Aufnahmen wie gehabt (warten auf `livingRoomCheck.ready`).

## Werkzeuge

Die ArtCraft-Brücke (MCP) liefert für TextureCraft und MaterialCraft nichts (`craft_list_apps` ist leer), CLIs
gibt es auf dem Mac nicht. Gemalt wird deshalb wie beim Zimmer über den Steuerkanal: `TextureCraft --control <port>
--empty`, mit einem eigenen Port je Agent, dazu `paintkit.py`. Bilder werden in Blender mit `paint/tools/look.py`
oder auf der Prüfseite angesehen.

## Umsetzung nach dem Go

Subagenten laufen auf Opus xhigh, jeder besitzt seine Dateien.

| Agent                           | Besitzt                                                                                                                                            | Liefert                                                                      |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| A: Wintermodell                 | `blender/living_room/winter.py`, Bau-Split in `build_living_room.py`, `paint/winter/`, `art/living-room/atlas_winter.webp`, `livingRoomWinter.glb` | Modell, UVs, Atlas (Port 7881), `--check`, Beleg für das byte-gleiche Zimmer |
| B: Winter auf der Bühne         | `livingRoom*.ts`, Shader `room*.glsl`, `homeStage`/`homeView`, `src/map/home.ts`, Vorschau und Prüfseite                                           | Stufe 1 sofort, Stufe 2 mit den festen Namen, Tests                          |
| C: Mütze                        | `build_santa_hat.py`, `paint/paint_santa_hat.py`, `jelly-scene` (GLB, Bild, `COSMETIC_MODELS`), Client-Katalog, Icon und Label                     | Modell, Bild (Port 7882), Prüfseite                                          |
| D: Server (nur nach Zustimmung) | `apps/server/internal/rules`, `internal/store`, Doku, OpenAPI                                                                                      | Variante wie entschieden, `go test -race`                                    |

Reihenfolge: A, B und C laufen parallel, D nur nach Freigabe. Bei Stufe 2 wartet B auf das GLB von A. Danach folgen
ein Review und Aufnahmen im Browser durch den Orchestrator, dann alle Prüfungen aus `AGENTS.md`. Committet wird erst
nach dem OK.

Weil Dezember schon läuft, kann die Deko als eigenes Client-Release vorausgehen. Die Mütze folgt, sobald der Server
mit der neuen Version läuft.
