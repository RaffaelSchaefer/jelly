# AGENTS.md

Hinweise für KI-Agenten (Claude Code, Codex & Co.) in diesem Repository. Ausführliche Doku für
Menschen: [apps/client/README.md](apps/client/README.md).

## Projekt

Jelly ist ein Desktop-Begleiter (Tauri 2) für die LAN am Umwelt-Campus Birkenfeld. pnpm-/Turborepo-
Monorepo mit drei Apps: `apps/client` mit Rust-Backend (`src-tauri/`) und React-19-/TypeScript-7-
Oberfläche mit React Three Fiber (`src/`), `apps/server` in Go und `apps/site`, die statische Website
mit Downloads auf GitHub Pages. Das 3D-Jelly steht in
`packages/jelly-scene` (`@jelly/scene`), App und Bühne des Servers zeigen damit dasselbe Jelly. Die
3D-Bühne steht in `packages/jelly-stage` (`@jelly/stage`), Server-Seite und Karte der App zeigen
damit dieselbe Halle. Der Server entscheidet über XP, Level, Cosmetics und Erfolge. In der App spricht
Rust mit ihm und hält das Secret, lokal liegen nur Secret und Geräte-Einstellungen. Die Oberfläche zeigt
nur an. Regeln, Aufbau und Vertrag des Servers stehen in
[apps/server/README.md](apps/server/README.md) und [apps/server/docs/api.md](apps/server/docs/api.md).

## Befehle

`pnpm install` im Root. Für den Server in `apps/server`, die Website in `apps/site` und für beide
Pakete in `packages/`: `pnpm test`, `pnpm lint`, `pnpm run check-types`, `pnpm format` (Server und
Website zusätzlich `pnpm build`).
Alles andere in `apps/client`:

```sh
pnpm test             # Vitest (Frontend und scripts/)
pnpm run test:rust    # cargo test
pnpm lint             # oxlint + clippy -D warnings, muss ohne Warnungen durchlaufen
pnpm run check-types  # tsc --noEmit
pnpm run build        # Typprüfung + Vite-Build
pnpm run format       # oxfmt (ts, tsx, mjs, md) + cargo fmt
pnpm run doc:rust     # cargo doc inkl. privater Items
pnpm run webpreview:dev   # nur Oberfläche im Browser, ohne Backend (127.0.0.1:1420)
pnpm run tauri dev        # echte Desktop-App
```

Nach Änderungen mindestens `pnpm test`, `pnpm run test:rust`, `pnpm lint` und `pnpm run build`
ausführen. Cargo immer über die pnpm-Skripte (`scripts/native.mjs` ergänzt den Cargo-Pfad). Nach
Änderungen in `packages/jelly-scene` dort `pnpm test`, `pnpm lint` und `pnpm run check-types`
ausführen, dazu die Prüfungen von Client und Server, denn beide nutzen das Paket. Dasselbe gilt für
`packages/jelly-stage`.

## Wo was liegt

- `src/backend.ts`: einziger Ort mit `invoke()`. Ein Wrapper je Befehl aus `src-tauri/src/commands.rs`.
- `src/usePet.ts`, `src/useGame.ts`: Spielstand, Aktionen, Server-Ereignisse, Tastatur-Stupser,
  Größen-Regler.
- `src/pet/`: reine Logik ohne React/Three. Spiegelt den Server-Vertrag und `src-tauri/src/pet.rs`. Ein Modul dort tut
  beim Import nichts: `vite.config.ts` erklärt sie für nebenwirkungsfrei, so landet aus `./pet` nur im Chunk eines
  Fensters, was es nutzt (der Verstand des Zauberers nur im Shop).
- `src/Studio.tsx`, `src/studio/`, `src/studio.css`: Anpassen direkt am Jelly. Die Tropfen zeichnet
  `src/scene/LiquidGlass.tsx` per Shader in die Canvas, das DOM liefert Knöpfe und mit `data-liquid`
  die Vorlagen für ihre Form.
- `src/Hatch.tsx`, `src/hatch.css`, `src/pet/hatch.ts`: der Einstieg auf der Bühne. Das Jelly sitzt in einem Ei aus Glas
  (`data-liquid="thin"`), fragt nach Name, Farbe und Code und schlüpft mit Licht und Spritzern aus `LevelUp.tsx`. In der
  Browser-Vorschau zeigen ihn `/#join`, `/#join-again`, `/#join-lost` und `/#join-nolan`, der Code `falsch` zeigt den Fehler, `offen` lässt die laufende LAN offen.
- `src/PetStage.tsx`: Sprechblase, Jelly und seine Overlays. `src/EmotePicker.tsx`, `src/useEmotes.ts`,
  `src/emotes.css`: Emote-Tropfen, Aufruf und laufende Geste. `src/SignPicker.tsx`, `src/useSigns.ts`,
  `src/signs.css`, `src/scene/SignBoard.tsx`: Schild-Tropfen, Kapsel-Säule und die Tafel in den Händen.
  `src/usePetTouch.ts`, `src/pet/headZones.ts`, `src/scene/TouchZones.tsx`: Nasenstupser und Streicheln. Die Szene
  projiziert Kopf und Nase auf den Bildschirm, `headZones.ts` entscheidet Zone und Geste, gemeldet wird als Stupser
  (`interact("poke", touch)`). Die Bewegung steht in `packages/jelly-scene/src/touch.ts`.
  `src/LevelUp.tsx`, `src/levelup.css`: der Levelaufstieg auf der Bühne, im Takt der Fanfare (`LEVEL_UP`). In der
  Browser-Vorschau zeigt ihn `/#levelup`.
- Finger, Stift und Maus (Windows mit Touchscreen): `src/pet/pointerKinds.ts` rechnet Reichweite, Zittern und Schweben
  je `pointerType` für Pet, Shop und Karte, `src/pointerGuards.ts` unterdrückt Kontextmenü, Markieren und Bild-Ziehen
  außerhalb der Felder (eingehängt in `main.tsx` und `shop/main.tsx`). Finger und Stift stupsen beim Heben
  (`isTap`), die Maus per Klick. Hover-Looks stehen in `@media (hover: hover)`, kleine Knöpfe treffen unter
  `(any-pointer: coarse)` per `::before` weiter, höchstens bis zur Mitte der Lücke zum Nachbarn. Ein Regler im Panel
  hält Werte von Finger und Stift zurück, bis der Zug zur Seite geht (`src/ui/useSliderTouch.ts`). „Knöpfe
  ausblenden“: Ein Finger hält alles `TOUCH_SHOW_MS` sichtbar, der erste Tipp auf einen ausgeblendeten Knopf blendet
  nur ein (`src/useIdleView.ts`, `src/pet/idleView.ts`).
- Dazustellen, Ausflug und Hervorheben gehen auf der Karte (`src/map/main.ts`, `src/map/actions.ts`),
  `src/useFollow.ts` lässt das Pet auf Dazustellen und Ausflug reagieren. Partner-Emotes als Aufforderung
  (`POST` und `PATCH /v1/partner-emotes`): Auffordern geht in `src/map/partner.ts`, Antworten und Duett im Pet
  (`src/usePartnerEmote.ts`, `src/panels/PartnerInvitePopup.tsx`). Das andere Jelly erfährt davon per
  `partner_emote.updated`, die Annahme erreicht den Auffordernden per `partner.emote`. Beide Ereignisse schließen
  Karte und Shop (`closes_popouts` in `src-tauri/src/events.rs`).
- Stapel (`POST /v1/stacks`, `POST /v1/stacks/members`, `DELETE /v1/stacks/current`): Die Knöpfe stehen auf der
  Karte (`src/map/stacks.ts`), am fremden Jelly `#jelly-stack`, am eigenen `#own-stack` unter den Gesten. Steht das
  Jelly zu weit weg, läuft es erst hin und handelt bei der Ankunft (`page.stackPlan`), jede andere Bewegung verwirft
  das. `join_stack` antwortet bei `too_far` mit `null` (`unless_too_far` in `commands/stage.rs`), denn Fehler kommen
  in der Oberfläche nur als Text an. `stack.changed` trägt den ganzen Stapel, solange er steht. Ist er weg, kommt nur
  `{"id"}`, mit dem Jelly, das als letztes abstieg, oder ohne, wenn seine Zeit um ist. Die Bühne rechnet daraus den
  Stand (`packages/jelly-stage/src/stackEvents.ts`), `OwnStack` in `src-tauri/src/events.rs` merkt sich den eigenen
  Stapel, damit das Pet auch das Ende des Stapels hört (`src/useStack.ts`,
  `src/pet/stack.ts`). In der Browser-Vorschau steht ein Turm aus drei Jellies (`src/map/previewStacks.ts`), er
  zerfällt nach 60 Sekunden.
- `src/voice.ts` (Synthesizer), `src/useJellyVoice.ts`, `src/pet/voice.ts` und `src/pet/voiceClips.ts`
  (Noten, reine Logik): die Stimme des Jellys. Tonhöhe und Tempo je Geste stehen in `EMOTE_MOODS`
  (`packages/jelly-scene/src/emotes.ts`), Bewegung und Laut teilen sich das Tempo. Abschalten und leiser stellen gehen über `Settings.sound` und `Settings.volume`.
  `src/pet/mouth.ts`: welche Mundform zu welcher Note gehört, die Formen stehen in `mouthShapes.ts` im Paket.
- `src/uiSound.ts`, `src/useUiSounds.ts`, `src/pet/uiSounds.ts`: Geräusche der Oberfläche aus `src/sounds/`
  (von reactsounds.com, MIT, außer dem Jingle der Jelly-News in `src/sounds/news/`). Ein Hörer im Dokument wählt den Ton aus den Attributen des Knopfs
  (`aria-expanded`, `aria-disabled`, `role="tab"`), `data-sound` überschreibt ihn,
  `data-sound="none"` schweigt. Dazu klingen Schalter, Fehler und Momente im Spielstand (XP, Erfolge,
  Einladung, Schlüpfen, `gameSoundFor`). `LEVELS` gleicht die sehr verschieden lauten Töne an. Was ein Fenster schließt, nutzt `playThen`,
  sonst bricht der Ton mit dem Fenster ab. Die MP3s liegen als Daten im Bundle, das Paket
  `react-sounds` lädt per `fetch` und bliebe unter der CSP stumm.
- `src/pet/rendering.ts`, `src/optimized.css`: der optimierte Modus (`Settings.optimizedRendering`). Das Profil
  sagt der Szene, was sie zeichnet, das CSS gibt dem DOM eigene Flächen. Beim Einstieg schaltet ein zu langsames Gerät
  selbst um (`createSlowFrameMeter`). Messung und Shader-Prüfung:
  `scripts/render-check.html` (`render-report.mjs` wertet aus), Ergebnisse in `apps/client/docs/optimized-rendering.md`.
- Fenster auf dem Desktop: `Settings.idleView` (`all`, `bubble`, `none`) blendet Knöpfe, Tropfen samt Glas und bei
  `none` auch die Sprechblase aus, solange kein Zeiger über dem Fenster steht und nichts offen ist. Die Regel steht in
  `src/pet/idleView.ts`, `src/useIdleView.ts` setzt `data-idle-view` an `<html>`, `src/idle.css` schrumpft die Flächen
  auf null, so verschwindet auch ihr Glas. `Settings.alwaysOnTop` wendet Rust an (`src-tauri/src/window.rs`, beim Start
  und in `update_settings`), auf macOS mit eigener Ebene und `fullScreenAuxiliary` am `NSWindow`. Die Größe geht von
  30 bis 150 %: Unter 90 % ragt die Canvas weiter über, damit das Glas Platz behält (`src/scene/useOverscan.ts`),
  Studio, Einstieg und Aufstieg zeigen ein kleines Jelly solange in 70 % (`SHOWCASE_SIZE`). In der Browser-Vorschau
  stellt `?size=30` die Größe.
- `src/pet/frameRate.ts`: der Regler der Bildrate (`Settings.frameLimit`, `null` heißt unbegrenzt).
  `packages/jelly-stage/src/framePacing.ts` entscheidet für Jelly, Karte und Karten-Glas, welche
  Bildschirmaktualisierung ein Bild wird.
- `src/pet/schedule.ts`: der Zeitplan der LAN, reine Rechnung. Das Programm pflegt die Orga auf dem Server
  (`GET /v1/lans/current/schedule`, Befehl `get_schedule`). `src/useSchedule.ts` liest es, auch ohne Konto, und neu
  bei `schedule.changed`, bei einer anderen LAN und nach verworfenen Ereignissen, dazu lässt es das Jelly zehn Minuten
  vor jedem Punkt erinnern. `src/panels/SchedulePanel.tsx` und `src/schedule.css` zeigen ihn hinter dem Kalender im
  Dock. Ein Punkt vor 5 Uhr steht unter dem Vortag. Punkte der Art `news` zeigt er nicht. Die Browser-Vorschau zeigt ein festes Programm
  (`src/pet/previewSchedule.ts`), dort beginnt die LAN am letzten Donnerstag.
- `src/panels/`, `src/scene/` (Canvas, Kamera, Anker und Glas von Studio, Emotes und Schildern,
  Cosmetics), `src/ui/` (Design-System).
- `packages/jelly-scene/src/`: das Jelly als reines Three.js. `jelly.ts` baut und animiert es,
  `body.ts` (geraymarchter Körper, Shader in `shaders/`, volle und optimierte Variante per `JellyQuality`), `face.ts`, `eyeShapes.ts` (Augen und Brauen), `mouthShapes.ts`, `expression.ts` (Gesichtsausdrücke aus diesen Bausteinen), `animation.ts`,
  `emotes.ts` (Schlüssel, Dauer), `emoteAnimation.ts` (Gesten), `touch.ts` (Nasenstupser und Streicheln, nur die App gibt
  `touch` an), `partnerEmotes.ts` (Duett-Posen der
  Partner-Emotes, reine Rechnung), `jellyGeometry.ts` (Maße), `colors.ts` (Farben), `cosmetic.ts` (Cosmetics
  laden und zeichnen, Modelle in `cosmetics/`), `cosmeticPictures.ts` (ihre gemalten Bilder, aus `art/cosmetics/`).
- `packages/jelly-stage/src/`: die Bühne als reines Three.js. `view.ts` startet sie auf einer Canvas,
  `source.ts` beschreibt ihre Daten, `labels.ts` und `picking.ts` zeichnen Namen und finden das Jelly
  unter dem Zeiger, `floorPicking.ts` den Punkt auf dem Boden, `pointer.ts` markiert das Ziel eines
  Ausflugs, `beams.ts` zeichnet das Licht beim Hervorheben, `choiceRings.ts` die Ringe beim Auswählen, `worn.ts` merkt sich, was ein Jelly trägt, `moves.ts` und `walking.ts` spielen die Wege
  des Servers ab. Die Kamera der Karte: `zoom.ts` (Zoom, Gleiten, Grenzen der Halle), `flight.ts`
  (Kamerafahrten), `cameraControls.ts` (was die Seite steuert, samt Einflug), `insets.ts` (Bänder, die die
  Seite mit Knöpfen verdeckt). Über dem Bild: `overlay.ts` (Texte, Hinweise, Treffer), `edgeHints.ts`
  (Hinweise am Rand), `hoverRing.ts` (Ring unter dem Jelly unter dem Zeiger). Ohne Aufrufe der Seite, wie
  auf dem Beamer, zeigt die Kamera die ganze Halle. Der Rest ist der Raum.
- Türme auf der Bühne: `stacking.ts` rechnet je Bild, wie jedes Jelly eines Stapels steht (rein, ohne three),
  mit `towers.ts` (Höhen, Schwanken, Welle nach einer Landung), `leaping.ts` (Sprung, Fall, Stauchen) und
  `fling.ts` (Wurf beim Zerfall). `jellies.ts` wendet die Haltung nur an. `roomMarks.ts` hält alle Marken im
  Raum zusammen, darunter `stackRings.ts` (Ring mit der Restzeit um jeden Stapel) und `lighthouse.ts`
  (kreisender Lichtkegel, solange die Spitze eines Turms hervorgehoben ist), beide rechnen in `stackMarks.ts`.
  Im Turm stehen Namen rechts und Schilder links neben dem Jelly (`labels.ts`). Mit weniger Bewegung gibt es
  nur das weiche Heben. Ansehen ohne Server: `/scripts/stack-check.html?members=4&zoom=8&play=climb,light,leave,decay`
  in der Browser-Vorschau, die Parameter stehen im Kopf von `apps/client/scripts/stack-check.mjs`.
- Polonaise auf der Bühne (Erfolg `conga`): Folgen mindestens drei Jellies einander (mehrere demselben, oder einem,
  der selbst folgt), hängt von Kopf zu Kopf eine Lichterkette in ihren Farben, und alle tanzen im selben Takt: drei
  Schritte, dann ein Kick. `congaLines.ts` rechnet rein aus `players[].follow`, Positionen und Serverzeit, wer
  dazugehört (`findCongaLines`), was davon zu sehen ist (`gatherCongas`: Wer noch quer durch die Halle unterwegs ist,
  hat keine Kette und tanzt nicht) und den Tanz (`calculateCongaPose`). `view.ts` rechnet das einmal je Bild,
  `jellies.ts` legt den Tanz auf die Haltung, `conga.ts` und `shaders/conga.*.glsl` zeichnen alle Ketten in einem
  Aufruf über `roomMarks.ts`. Damit sie auch aus der Ferne auffällt, legt `congaFloor.ts` unter jeden Tänzer einen
  weichen Lichtfleck in seiner Farbe, der mit der Birne auf seinem Kopf blinkt (`calculateCongaPulse`), von fern mit
  einer kleinsten Größe in Pixeln und kräftiger, nah blasser. Zwischen den Köpfen liegt die Kette in der Tiefe weiter hinten (`DEPTH_PUSH`), damit sie
  kein Gesicht kreuzt. Mit weniger Bewegung hängt sie still und leuchtet gleichmäßig, niemand tanzt. Während der
  Jelly-News gibt es keine Polonaise (`readCongas` in `view.ts`), ihre Kamera will ruhige Köpfe. Der Server stellt
  Folgende noch neben ihr Ziel statt in eine Reihe (Issue #18), die Kette folgt deshalb nur den `follow`-Verweisen, nie
  den Plätzen. Ansehen ohne Server: `/scripts/conga-check.html?shape=star&members=5&play=join,walk,leave` in der
  Browser-Vorschau (Parameter im Kopf von `apps/client/scripts/conga-check.mjs`, `row` stellt eine echte Reihe), auf
  der Karte stehen drei Jellies als Polonaise (`src/map/previewConga.ts`), sie endet nach 90 Sekunden.
- Polonaise auf der Karte und im Pet: Auslöser bleibt „Dazustellen“. `src/map/conga.ts` (rein, mit `findCongaLines` aus
  `@jelly/stage/conga`) entscheidet, ob der Knopf am fremden Jelly „Polonaise mitmachen“ oder „Polonaise verlassen“
  heißt, was die Statuszeile meldet („Polonaise! Ihr seid zu viert.“) und was im Dock steht. Fürs Pet lässt `Follows`
  in `src-tauri/src/events.rs` auch `follow.changed` der anderen durch, die mit dem eigenen Jelly verbunden sind
  (Stand aus `GET /v1/stage` beim Start des Streams und nach `reset`). `src/useConga.ts` liest dann die Bühne
  (`get_stage`) und rechnet die eigene Polonaise, `src/pet/conga.ts` sagt, was das Jelly meint. Solange es in einer
  steht, tanzt es mit (`src/scene/congaStep.ts`, nicht bei weniger Bewegung, im Studio oder beim Partner-Emote) und
  spielt ganz leise Musik (`congaBed`, `src/congaBedSound.ts`, `src/sounds/conga/`, gut 7 dB unter der Musik der
  News). Die Jelly-News gehen vor: Solange sie laufen (`newsOnAir` aus `useNews.ts`), schweigt die Musik und das Jelly
  tanzt nicht, wie auf der Bühne. Verpasst das Pet das Ende, endet
  sie mit dem letzten `ends_at` der Polonaise. `CONGA_BEAT_MS` im Paket ist der Schlag dieser Musik (gut 130 je
  Minute): Wer die Musik tauscht, misst ihn neu. In der Browser-Vorschau `/#conga`, hörbar nach dem ersten Klick.
- Jelly-News (`gathering` der Art `news`, Plan in `apps/client/docs/superpowers/plans/2026-11-25-jelly-news.md`): Alles
  steht in `packages/jelly-stage/src/` und rechnet nur aus Gathering und Serverzeit, damit jeder Bildschirm dasselbe
  zeigt, auch wer mitten in der Sendung lädt. `news.ts` plant die Sendung (Beiträge, Takt, Wiederholung, Zufall aus
  `ends_at`), `newsLines.ts` schreibt je Beitrag die Karte (Rubrik, Schlagzeile, Genannte, Bild), `newsDirector.ts`
  hält den Beitrag auf Sendung und startet je Beitrag einmal Licht und Gesten, dazu die rote Eilmeldung bei
  `award.given`. Den Beginn merkt er sich aus `gathering.changed`, solange der Server kein `starts_at` schickt.
  `newsBar*.ts` malt den TV-Look ins Overlay (Vorspann, Bauchbinde, Laufband, Uhr, Karte über der Schulter).
  `newsCamera*.ts` und `newsShots*.ts` sind die News-Kamera: Pose rein aus Beitrag und Fortschritt, Schnitte zwischen
  Beiträgen, Fahrten im Schuss, am Ende zurück in die Totale. Sie filmt von selbst, solange niemand die Kamera
  anfasst (Beamer), mit `newsCamera: "manual"` nur nach `watchNews(true)` (Karte). Solange sie filmt, schaut das
  Publikum zur Bühne und nur Vorleser und Genannte in die Linse. `newsSet*.ts` stellt das Studio (Nachrichtentisch
  vor dem Vorleser, sobald er auf einer Bühnenplattform steht), `newsScreens*.ts` zeigt Logo oder Karte auf den
  Leinwänden (`uOnAir` in `shaders/screen.frag.glsl`). Die Zeichen der Beiträge sind eigene Emojis, damit sie
  auf jedem Rechner gleich aussehen: WebP mit durchsichtigem Grund in `packages/jelly-stage/art/news/`, `pnpm pictures`
  schreibt daraus `newsPictureData.ts` (Daten-URLs, so braucht kein Bundler einen Loader, vom Formatieren
  ausgenommen), `newsPictures.ts` zeichnet sie auf Karte und Leinwand. Dekodiert
  werden sie wie das Testbild aus ihren Bytes (`pictureBytes.ts`), ohne Bild-Adresse: Die Seite der Server-Bühne
  erlaubt Bildern nur `'self'`, ein `Image` mit `data:` bliebe dort leer. Bis eines geladen ist, steht das Emoji des
  Systems. Ansehen ohne Server:
  `/scripts/news-check.html` (Parameter im Kopf von `apps/client/scripts/news-check.mjs`), auf der Karte
  `/map.html#news`.
- Vorspann der Jelly-News in 3D: `newsTitle*.ts` in `packages/jelly-stage/src`. Globus mit Umlaufringen, das Logo als
  zwei Tafeln (`JELLY`, `NEWS`) und Funkeln aus `newsTitle.glb`, erzeugt von `apps/client/blender/build_news_title.py`
  ohne `.blend` (`blender --background --factory-startup --python blender/build_news_title.py -- --export --check`,
  danach Vite neu starten). `newsTitleMotion.ts` rechnet die Pose rein aus Fortschritt und Länge des Vorspanns (Flug,
  Umlauf, Einrasten, Glanz, Schub beim Abgang), `newsTitleLayout.ts` Maße des Modells und das Einpassen für jedes
  Seitenverhältnis, `newsTitleOpener.ts` entscheidet je Vorspann einmal 3D, flaches Logo oder Warten,
  `newsTitleScene.ts` und die Shader `newsTitle*.glsl` zeichnen ihn im Look der Cosmetics mit eigener Kamera. Die
  Bänder aus `newsBarBumper.ts` bleiben das Wischen: Der Titel steht auf dem Band des Logos und wird nach allem
  anderen gemalt (`paintNewsTitle` in `view.ts`), im Canvas des Renderers, nachdem der Raum herauskopiert ist. Bis das
  Modell da ist, steht das flache Logo, ein Vorspann wechselt nie mittendrin. Ansehen:
  `/scripts/news-check.html?slow=4`, mit `notitle` das flache Logo.
- Wohnzimmer der Jellies, die Bühne der Karte, solange keine LAN läuft: `packages/jelly-stage/src/livingRoom.glb` aus `apps/client/blender/build_living_room.py`, ohne
  `.blend` (`blender --background --factory-startup --python blender/build_living_room.py -- --export --check`, danach
  Vite neu starten). Ein Raum mit offener Front (20,8 × 15,6 Jelly-Einheiten), die Mitte des Teppichs bleibt frei für
  etwa 7 Jellies (`FREE`, `--check` prüft Umrisse von oben dagegen). Das GLB trägt keine Bilder (die CSP der App kennt
  kein `blob:`): Ein Material heißt `room_<key>`, sein Bild liegt als `<key>.webp` in
  `packages/jelly-stage/art/living-room/`, `pnpm pictures` schreibt daraus `livingRoomPictureData.ts`. Gekachelt:
  `floor`, `wall`, `couch`, `wood`, `fabric` (fast weiß, `fabric_<farbe>` färbt es mit der Grundfarbe). Eigene UVs von
  0 bis 1: `rug`, `poster_a`, `poster_b`, `arcade_side` und je Bereich ein Atlas `atlas_media`, `atlas_desk`,
  `atlas_lounge`, `atlas_corner` (2048 px). Die Teile stehen in `apps/client/blender/living_room/`: `kit.py`
  (Maße, `MATERIALS`, Bausteine) und ein Modul je Bereich (`AREAS` im Bauskript). Alle einfarbigen Meshes eines
  Bereichs teilen sich eigene UVs (`unwrap`, `project`, `pack`) und das Material `room_atlas_<bereich>`. Projektion und
  Packen richten sich nur danach, wo eine Fläche liegt, nie nach Index: Blender nummeriert Flächen mancher Meshes von
  Lauf zu Lauf anders, und sein eigener Packer legt Inseln jedes Mal anders ab. Wer eine Form ändert, ändert die UVs
  seines Bereichs und malt dessen Atlas neu.
- Wohnzimmer bemalen: Die Bilder stammen aus MaterialCraft (Kacheln, `living_room/textures/`) und TextureCraft (gemalt),
  beide über ihren Steuerkanal bedient (`--control <port>`, Token in `$TMPDIR`, `command.list`, `command.run`), denn
  eine CLI liegt den Apps nicht bei. Je Bereich: `--paint <ordner>` am Bauskript schreibt `<bereich>.glb` (jedes Mesh
  ein Teil `<farbe>__<name>`) und `<bereich>.json`, danach malt `living_room/paint/<bereich>/paint_<bereich>.py` mit
  `paintkit.py` den Atlas von Grund auf: Füllungen je Teil, weich gebackene Schatten, Linien und Formen über
  3D-Punkte auf der Oberfläche, nie über feste UV-Zahlen. Ecke und Lounge brauchen vorher `export.py` bzw.
  `tools/prep.py`. Die TextureCraft-Projekte (`*.tcraft`, je gut 20 MB) liegen daneben und sind von Git ausgenommen.
  Screenshots aus TextureCraft gehen bei verdecktem Fenster nicht, ansehen in Blender mit `paint/tools/look.py`.
- Wohnzimmer auf der Bühne: `@jelly/stage/living-room` (`livingRoom.ts`: `loadLivingRoom`, `updateLivingRoom`,
  `disposeLivingRoom`) baut das GLB als eine `Group`, zusammengefasst zu rund 30 Meshes
  (`livingRoomMerge.ts`). Das Aussehen folgt dem Materialnamen (`livingRoomLayout.ts`, `livingRoomMaterials.ts`),
  Unbekanntes bleibt matt in seiner Grundfarbe, Bild mal Grundfarbe. Bilder kommen als Data-URL über `Image`
  (`livingRoomPictures.ts`), nie über eine blob-URL. Glühbirnen, Lampe und Lüfter erkennt es am Objektnamen
  (`garland_bulb`, `lamp_shade`, `pc_fan`), `led` fließt durch die Leuchtfarben, `screen_tv`, `screen_monitor` und
  `screen_arcade` spielen Pixel-Shader (`shaders/room*.glsl`). Alles läuft am Takt `VENUE_TIME`, mit weniger Bewegung
  steht es still. Der Teppich zeichnet nach dem Boden ohne Tiefe, so fallen die Schatten der Jellies auf ihn.
  `livingRoomModel.test.ts` prüft Maße, freien Kreis und Namen gegen das GLB. Ansehen:
  `/scripts/living-room-check.html?view=whole` in der Browser-Vorschau (Parameter im Kopf von
  `apps/client/scripts/living-room-check.mjs`: Ansichten `whole`, `top`, `low`, `tv`, `desk`, `couch`, `corner`,
  `window`, `arcade`, `shelf`, dazu `still`, `optimized`, `outline=0`, `bench`, `csp` für die CSP der App).
- Look des Wohnzimmers: Das Licht gehört dem Zimmer, die Lichter der Bühne bleiben, wie sie sind
  (`livingRoomLights.ts`, `shaders/roomLight.glsl`, `roomSurface.*`): Himmelslicht mit Verlauf, Toon-Bänder,
  Lichtinseln von Lampe, Fernseher, Neonschild, Automat, Monitoren und PC je Vertex, Mondlicht durchs Fenster und der
  Schein von Lichterkette und LED-Rahmen je Pixel. Wo ein Licht steht, liest es aus den Objektnamen in `LIGHT_OBJECTS`,
  Glanz und Plüsch aus `FINISH_BY_OBJECT`: Wer in Blender ein Objekt umbenennt, schaltet das ab,
  `livingRoomModel.test.ts` prüft jeden Namen. Beleuchtete Meshes teilt `livingRoomSplit.ts` an langen Kanten, weil
  das Licht je Vertex rechnet. Die Tinte (`livingRoomInk.ts`, `livingRoomInkShape.ts`, `shaders/roomInk.*`) folgt dem
  Jelly: Breite `INK_WIDTH` wie dessen Outline, mindestens ein Pixel, höchstens 0,3 der Breite eines Teils, Farbe je
  Teil aus seiner eigenen (`findInk`: halb so hell, gesättigt, nie Schwarz), bei Atlas-Teilen aus dem Bild. Zwei
  zusammengefasste Hüllen, eine für geschlossene Teile und eine für Flächen, im optimierten Modus aus
  (`loadLivingRoom({ optimized })`). Alles zeichnet nur Vorderseiten, offene Teile bekommen beim Zusammenfassen
  gedrehte Kopien. Kontaktschatten unter den Möbeln: `livingRoomContact.ts`.
- Wohnzimmer auf der Karte: Ohne laufende LAN antwortet `GET /v1/stage` mit `409 no_active_lan`. `get_map_state`
  (`commands/stage.rs`, `unless_no_lan`) gibt dann `stage: null` zurück, dazu immer `resident` (das eigene Jelly aus
  `me`). `readState` der Quelle löst mit `null` auf, die Ansicht ruft nur `onNoStage` und wechselt nie von selbst: Die
  Seite ruft `view.setHome({ resident, optimized })` und beim nächsten geglückten Lesen `setHome(null)`
  (`src/map/home.ts`). Das Zimmer kommt über die Option `livingRoom` als eigener Chunk (rund 3,5 MB) und lädt erst
  beim Betreten. Im Paket: `home.ts` (reine Regeln: Bewohner als Spieler mit Level 0, Punkte fürs Einpassen,
  Schwenkbereich), `homeStage.ts` (Zimmer bauen und freigeben, Halle verstecken),
  `homeView.ts`, `homeFit.ts` und `cameraFit.ts` (Kamera zeigt das ganze Zimmer samt Rückwand, nächster Zoom 3×).
  Zu Hause sind Suche, Hervorheben, Ausflug, Dazustellen, Stapel, Partner-Emotes und der News-Knopf aus, auch per
  Taste. Andere Jellies zu Hause bräuchten den Server. Das Zuhause gibt es nur auf der Karte der App: Die Bühne der Server-Seite (Beamer) braucht es nicht und bleibt ohne LAN bei der leeren Halle. In der
  Browser-Vorschau `/map.html#home` und `/map.html#lan-ende` (LAN endet nach 10 Sekunden und beginnt nach 20 wieder).
- Leben im Wohnzimmer: Der Bewohner hat acht Plätze (`livingRoomPlaces.ts`, Export `@jelly/stage/home-places`): Couch,
  zwei Sitzsäcke, Gaming-Stuhl, Automat, Fenster, Stehlampe, neben dem Plüsch-Jelly. Wo ein Platz liegt, wohin das
  Jelly dort schaut und welcher Kasten den Klick fängt, sind Konstanten, die `livingRoomPlaces.test.ts` gegen die
  Objekte des GLB prüft. Was der Bewohner gerade tut, ist eine reine Funktion aus Uhr und letztem Wunsch
  (`homeLife.ts`): Von allein wechselt er in 70-Sekunden-Runden zwischen Teppich und Plätzen (nie zur Lampe), nach einem
  Wunsch bleibt er mindestens 75 Sekunden. Mit weniger Bewegung gibt es kein eigenes Leben und keinen Hüpfer. Wege
  führen über ein freies Rechteck in der Mitte (`homePaths.ts`), das Hinsetzen nutzt die Sprungphysik der Türme
  (`homeSeat.ts`, `leaping.ts`): Das Jelly landet etwas unter der Polsterkante, so verdeckt das Möbel seinen Fuß.
  `homeMoment.ts` sagt Sitz, Blick und Geste eines Augenblicks, `homeResident.ts` wendet es je Bild an. Die Seite sagt
  der Ansicht den Wunsch (`view.sendResident`, `readHome`, `placeAt`, `locatePlace` in `homeInput.ts`), getroffen wird
  über Kästen (`homePicking.ts`), nicht über die zusammengefassten Meshes. Das Zimmer reagiert nur über Uniforms
  (`scene` im Bild des Zimmers, `livingRoomReactions.ts`): Lampe aus heißt Nacht, der Fernseher spielt nur, solange
  jemand zusieht (sonst Standbild), Monitore tippen schneller, am Fenster fallen Sternschnuppen
  (`shaders/roomSky.frag.glsl`). Einzelne Möbel verformen geht nicht, das Zimmer ist nach Material zusammengefasst.
  Gewählt wird nur mit Maus, Finger oder Stift, einen Tastaturweg zu den Plätzen gibt es nicht, Escape steht auf.
  Über einem Platz zeigt ein leuchtender Ring in der Farbe des Bewohners genau die Stelle, an der das Jelly landet
  (`homeMarker.ts`, `shaders/homeMarker.*`, Regel in `homeMark.ts`, Punkt `mark` je Platz): auf dem Polster oder vor
  Automat und Lampe auf dem Boden, für die Tiefe 0,55 zur Kamera gezogen, damit Polster ihn nicht anschneiden. Nach
  Klick oder Tipp bleibt er als Ziel bis zur Ankunft, über dem besetzten Platz und während des Spiels fehlt er. Auf
  der Karte: `src/map/homeVisits.ts`, `homePlaces.ts` (Texte). Hinweise der Statuszeile lassen den Zeiger durch. In der Browser-Vorschau `/map.html#home-couch`, `#home-sitzsack`, `#home-stuhl`,
  `#home-automat`, `#home-fenster`, `#home-lampe`, `#home-nickerchen`, `#home-pluesch`, auf der Prüfseite `place`,
  `lamp=off` und `view=place`.
- Spiel am Automaten („Heimweg“): Das Pixel-Jelly hüpft nach der LAN auf einer Nachtstraße heim, über Kabelknäuel,
  Pizzakartons und Dosen, eine Taste, gut 49 Sekunden bis zum Haus. Reine Logik ohne three in `arcadeCourse.ts`,
  `arcadeRun.ts` und `arcadeGame.ts` (feste Schritte von 1/240 Sekunde, je Lauf ein Seed, bei 30 und 144 Bildern
  derselbe Ausgang), sie lädt nur mit dem Zimmer-Chunk. `homeArcade.ts` führt Spiel und Sitzung je Bild,
  `livingRoomArcade.ts` schreibt den Stand in vier Uniforms, `shaders/roomArcadeGame.glsl` zeichnet ihn, Maße kommen
  als Defines aus `arcadeCourse.ts`. Zum Spielen fährt die Kamera an den Bildschirm (`arcadeShot.ts`, ein Rig wie die
  News-Kamera): Jede Hand an der Kamera, Escape oder ein Klick daneben beendet das Spiel und gibt sie zurück. Ein
  Spiel startet nur der Nutzer, nie das eigene Leben des Jellys. Auf der Karte `src/map/homeGame.ts`: Tasten gehören
  dem Spiel nur, solange die Sitzung `armed` oder `on` ist, Leertaste, Enter oder Klick auf den Automaten startet und
  hüpft, Escape beendet erst nur das Spiel. Der Rekord liegt in `localStorage['jelly.arcade.best']`
  (`arcadeScore.ts`), nie in `jelly.json` und nie auf dem Server. In der Browser-Vorschau `/map.html#home-spiel`, auf
  der Prüfseite `view=screen&arcade=play|lost|home|record|best`.
- Winter im Wohnzimmer (jeden Dezember, Plan in `apps/client/docs/superpowers/plans/2026-12-11-winter-living-room.md`):
  Ob Winter ist, entscheidet nur die Karte (`isWinter` in `src/map/home.ts`, Dezember in der Ortszeit des Geräts) und
  gibt es über `setHome({ …, winter })` an die Bühne (`StageHome.winter`, `loadLivingRoom({ winter })`). Ändert es sich,
  baut die Ansicht das Zimmer neu, ohne Winter bleibt es unverändert. Das Define `WINTER` schaltet die Materialien von
  Fenster (`roomSky.frag.glsl`: Schnee, Schneehügel, Frost, `SKY_GRID` und `PANES` aus dem GLB gemessen), Fernseher
  (`roomTvFire.glsl`: Kaminfeuer, ohne Zuschauer steht es, nur die Glut atmet), Automatenspiel (Schnee, Spiellogik
  unverändert) und Birnen (`WINTER_BULB_COLORS`, `pickWinterBulb` in `livingRoomLayout.ts`). Die Deko (Baum mit
  `tree_bulb` und `tree_star`, Geschenke, Tannengirlande, Strümpfe, Kranz, Mütze auf dem Plüsch-Jelly, Kakao) ist ein
  eigenes GLB `livingRoomWinter.glb` mit Atlas `atlas_winter` aus dem Bereich `winter`
  (`apps/client/blender/living_room/winter.py`, gemalt mit `paint/winter/paint_winter.py`): `-- --export` schreibt beide
  GLBs, `--check` prüft das Budget des Winters (300 KB, 15.000 Vertices), die freie Mitte (Ausnahme `HANGING` für die
  Strümpfe) und dass `livingRoom.glb` gleich bleibt. `livingRoomDecor.ts` lädt `livingRoomWinter.ts` (GLB und
  `livingRoomWinterPictureData.ts` aus `pnpm pictures`) nur im Winter per `import()`, also als eigenen Chunk, und hängt
  die Teile vor `sortIntoBatches` ins Modell des Zimmers. Nichts anderes darf `livingRoomWinter.ts` importieren. Die
  Baumbirnen funkeln als `sparkle` mit eigener Uhr (`uTreeTime`), die 16 Wandlichter bleiben bei der Kette, der Stern
  ist eine eigene Lichtinsel. Der Baum ist im Winter der neunte Platz `tree` (`WINTER_PLACES`, `listHomePlaces(winter)`,
  `isPlaceOpen`), `HOME_PLACES` bleibt bei acht: Außerhalb des Winters fehlt er im eigenen Leben, beim Treffen und auf
  der Seite. Dort sitzt das Jelly und schaut hoch, die Birnen funkeln schneller. In der Browser-Vorschau
  `/map.html#home-winter`, `#home-baum` und `?winter=1|0` (`previewWinter` in `src/map/previewHome.ts`), auf der
  Prüfseite `winter`, `view=tree` und `place=tree` (beide schalten den Winter selbst ein).
- Testbild der Bühnenleinwände: Zwischen den Sendungen zeigen beide Leinwände `art/backdrops/testcard.webp` statt des
  Equalizers. `pnpm pictures` schreibt dazu `src/newsTestCardData.ts` (vom Formatieren ausgenommen, der Test prüft beide
  Datenmodule). `src/newsTestCard.ts` dekodiert das Bild beim ersten Bedarf, bis dahin läuft der Equalizer.
  `showTestCard` in `src/newsScreens.ts` und `shaders/screen.frag.glsl` blenden die Sendung darüber und lassen einen
  leisen Streifen laufen, mit weniger Bewegung nicht.
- Jelly-News auf der Karte: Knopf `#news-watch` oben in der Mitte („Sendung ansehen“, Taste N, `src/map/newsWatch.ts`),
  fest in den Farben der Bauchbinde statt Glas. Beginnt das Zusehen, schließen Fenster am Jelly, Gesten-Wahl und
  Suche. Ein Klick ins Bild, Escape und jede Hand an der Kamera führen zurück zur Karte. Die Vorschau spielt die
  Sendung mit `src/map/previewNews.ts` und `previewNewsWalks.ts` (Plätze vor der Bühne, Wege über die Gänge).
- Jelly-News im Pet: `src/useNews.ts`, `src/pet/news.ts`. `gathering.changed` der Art `news` geht an jedes Pet, das
  erste Gathering danach einmal mit, damit ein vorzeitiges Ende ankommt (`NewsOnAir` in `src-tauri/src/events.rs`).
  `newsCue` entscheidet Rolle und Satz: Vorleser und Genannte (XP vor Turm vor Erfolg) hüpfen, alle anderen bekommen
  einen Hinweis auf die Karte. Zum Beginn spielt einmal je Sendung der eigene Jingle `src/sounds/news/intro.mp3` als
  Geräusch `news` der Oberfläche, das Jelly schweigt dazu. Nach 12,5 Sekunden setzt unter seinem Ausklang leise Musik
  ein (`src/sounds/news/bed.mp3`, Geräusch `newsBed`): Mittelteil des Stücks in Schleife mit Überblendung (`NEWS_BED`,
  `bedSegments` in `src/pet/newsBed.ts`), gespielt in Abschnitten von `src/uiBed.ts` über `src/newsBedSound.ts`, gut
  18 dB unter dem Vorleser, blendet mit der Sendung aus. Der Vorleser spricht zu jedem Beitrag ab dem Schnitt einen
  Satz, mit denselben Beiträgen und Zeiten wie die Bühne (`planShow` aus `@jelly/stage/news`, Beginn `created_at` des
  Ereignisses): Plan in `src/pet/newsSchedule.ts` (`nextAnchorStep`, `listAnchorPhrases`), Satz und Stimme in
  `src/pet/newsAnchor.ts` (zügiges Tempo, Tonfall je Beitrag, fremde Vorleser vier bis sieben Halbtöne tiefer, das
  eigene Jelly mit eigener Stimme und Mund), Wecker in `src/useNewsVoice.ts`, gespielt in `src/useJellyVoice.ts`. Die
  Begrüßung sitzt in der Eröffnung des Jingles, nur um seinen Schlag schweigt er (`JINGLE_ACCENT_MS`), eigene Sätze
  gehen vor (`pickAnchor`). Wer Jingle, Vorleser und Musik hört, steht in `JINGLE_ROLES`, `ANCHOR_ROLES` und
  `BED_ROLES`. Lange Töne laufen nie doppelt und verstummen mit dem Schalter (`LONG_SOUNDS` in `src/uiSound.ts`). In
  der Browser-Vorschau `/#news`, `/#news-tower`, `/#news-achievement`, `/#news-presenter` und `/#news-watching`,
  hörbar nach dem ersten Klick. Hörprobe und WAV einer ganzen Sendung samt einzelner Spuren:
  `/scripts/news-voice-check.html` (Parameter im Kopf von `news-voice-check.mjs`, gerendert in
  `src/newsVoiceRender.ts`).
- `map.html`, `src/map/`: die Karte im eigenen Fenster, ohne React. `main.ts` (Seite, Klicks),
  `page.ts` (Stand der Seite), `commands.ts` (Aktionen mit Bestätigung und Kameraflug), `dock.ts` (Leiste
  unten), `zoom.ts` (Mausrad, Tasten), `gesture.ts` (Ziehen und Spreizen mit Maus, Stift und Fingern),
  `pointers.ts` (Finger und Stift: Reichweite, Hover, kein Kontextmenü), `notice.ts` (Statuszeile),
  `source.ts` (Daten aus Rust), `preview.ts` (Browser-Vorschau), `partner.ts` (Partner-Emote starten),
  `actions.ts` (Fenster am fremden Jelly), `stacks.ts` (Stapel-Knöpfe und der Weg zum Stapel), `search.ts` (Jelly per Namen suchen), `glass.ts` (Glas der Knöpfe, eigene Canvas, Material aus `src/scene/glassMaterial.ts`). `src/PopoutDrops.tsx`: die Glas-Tropfen am Jelly,
  die Karte und Shop öffnen.
- `shop.html`, `src/shop/`: der Shop als Zauberladen im eigenen Fenster, mit React. `Shop.tsx` (Rahmen, Wahl, Klang),
  `ShopHeader.tsx` und `ShopPurse.tsx` (Messingschild, Lederbörse), `ShopStage.tsx` (Bühne: DOM-Ebenen `StageBackdrop`,
  `RuneCircle`, `StageCounter`, `StageAir`, `StageSigns` und `StageBubble` um `src/scene/ShopScene.tsx`), `ShopLedger.tsx`,
  `WareCard.tsx` und `useLedgerKeys.ts` (Rolle mit den Waren), `ShopSeal.tsx`, `BriefParts.tsx` und
  `useSealCeremony.ts` (Kaufbrief, Siegel zum Halten), `useShop.ts` (Stand, Ereignisse, Vorschau ohne Server), `css/`
  (eine Datei je Bereich, Größen S, M und L). Was im Shop steht, rechnet `src/pet/shop.ts`, die Rolle `shopLedger.ts`,
  die Börse `purse.ts`, das Siegel `sealCeremony.ts`, der Brief `shopLore.ts`. In der Browser-Vorschau neben `/#join`:
  `/shop.html` mit `?optimized`, `?ruhig`, `?fps=30` und `#shop-pleite`, `#shop-reich`, `#shop-alles`, `#shop-zu`,
  `#shop-leer`, `#shop-laden`, `#shop-fehler`, `#shop-langsam`, `#shop-muenzen`, `#shop-nacht`, `#shop-doesen`,
  `#shop-runen`, `#shop-anprobe`, `#shop-zauber`, `#shop-nerven` und `#shop-hutlos` (`PREVIEW_SHOP_HASHES` in `src/pet/preview.ts`). Münzen gibt es je
  Level-Aufstieg (`coins_per_level`), gekauft wird mit `POST /v1/purchases`. Der Aufstieg (`src/LevelUp.tsx`) zeigt die
  Münzen und führt zum Shop. Wie die Karte vertritt der Shop das Pet, solange er offen ist.
- Bühne und Takt des Ladens: Kamera, Plätze und benannte Punkte stehen in `src/pet/shopStage.ts`, DOM und WebGL rechnen
  beide daraus (Seitenverhältnis 2,4, `SHOP_VIEW`). `src/pet/shopTimeline.ts` ist der eine Takt: der Kauf ab C
  (`purchaseTimeline`), Anprobe, Anlegen, Ablegen. `src/shop/useSealRitual.ts` (Phasen des Siegels) und
  `useShopMoments.ts` (Wahl) spielen ihn ab, `useStageCues.ts` hält Runenkreis, Abdunkeln und Licht, was ein Moment
  auslöst, rechnet `src/pet/shopRitual.ts`. Es gibt keinen Event-Bus: zwei Objekte je Fenster (`shopSound`, `shopFx`),
  Rückrufe und `data-`-Attribute (`data-item-id`, `data-gaze`, `data-hover-sound`, `data-coin-source`, `.stage-tray`).
- `src/shop/sound/`: der Klang des Ladens mit einem AudioContext je Fenster (`shopSound.ts`, eingebunden mit
  `useShopSound.ts`): Holz, Pergament, Messing und Wachs statt der MP3s, Kaufritual, Ambiente und die Stimme des
  Zauberers über `voiceRoute`. Rein rechnen `src/pet/shopMix.ts`, `shopScore.ts` und `shopAmbience.ts`. Hörprobe:
  `scripts/shop-sound-check.html`.
- `src/shop/fx/`: alle kurzen Effekte auf einer Canvas2D über dem Fenster (`shopFx` in `sparksEngine.ts`, `ShopFx.tsx`,
  gemalt mit `fxAtlas.ts`), geplant in `src/pet/sparks.ts`. Der Takt läuft nur, solange etwas lebt. Die Vorschau spielt
  Anprobe und Kauf mit `useFxReplay.ts`.
- Licht der Szene: `packages/jelly-scene/src/sceneLight.ts`, der Block `<scene-light>` in `jelly.frag.glsl` und
  `toon.frag.glsl` (Zeichen für Zeichen gleich, nur mit dem Define `SCENE_LIGHT`) und `userData.lightable` an Körper und
  Sticker. Nur der Shop schaltet es ein (`src/scene/useSceneLight.ts`, `ShopLights.tsx`, `ShopGlows.tsx`, Werte in
  `src/pet/shopLight.ts`), Pet, Karte und Bühne des Servers bleiben ohne.
- Der Zauberer Funkelbart: `src/scene/Wizard.tsx`, `WizardParts.tsx` (Teile aus `wizard.glb`) und `WizardRig.tsx`
  (Gesten, Blick, Brauen, Schnurrbart, Kugel). Im Paket `wizard.ts` (`@jelly/scene/wizard`), `wizardGestures.ts`,
  `wizardTease.ts`, `wizardMove.ts`, `wizardFace.ts`, `crystal.ts` und `wizardTiming.ts` (`@jelly/scene/wizard-timing`,
  ohne three). Ein `wizard.glb` mit
  14 Teilen aus `apps/client/blender/build_wizard.py`, nicht in `COSMETIC_MODELS` und nicht im Katalog. Nur sein Hut ist
  auch das Cosmetic `wizard-hat` (`build_wizard_hat.py`, dieselbe Geometrie in voller Höhe, die Spitze darf in die Sprechblase ragen), das der Server je LAN einem
  Jelly für ein paar Minuten leiht. Sein Verstand
  steht rein in `src/pet/`: `wizardBrain.ts` (wann), `wizardAgenda.ts` (Vorrang, Warten), `wizardMind.ts`
  (Gedächtnis), `wizardTease.ts` und `wizardHat.ts` (Nerven, Hut beim Server), `wizard.ts` und `wizardIdle.ts`
  (Skripte), `wizardScripts.ts`
  (Typen, Takt), `wizardPick.ts`, `wizardLines.ts` (Sätze), `wizardVoice.ts`, `wizardClips.ts`, `voiceTimbre.ts`,
  `wizardFaceRig.ts`. Abgespielt in `src/shop/useWizard.ts`, `useWizardPlayer.ts`, `useWizardSenses.ts` und
  `wizardEffects.ts`. `src/pet/contracts.test.ts` hält Paket, Verstand, Bühne und Klang beieinander.
- Den Zauberer nerven: Klicks auf Hut und Bart treffen zwei Knöpfe in `src/shop/StageSigns.tsx` (`data-wizard-tease`,
  Flächen `TEASE_SPOTS` in `src/pet/shopStage.ts`). `src/pet/wizardTease.ts` zählt: drei Abwehren, dann ist der Hut
  weg, danach drei Züge am Bart sind „genug genervt“ (`fedUp`). Der Stand lebt im Fenster, nur der geklaute Hut geht
  an den Server (`POST /v1/wizard-hat`, Befehl `steal_wizard_hat`, `useStealHat` in `src/shop/useShop.ts`): Dann trägt
  ihn das Jelly `wizard_hat_seconds` lang, und `me.wizard_hat` bestimmt die Rückkehr (`src/pet/wizardHat.ts`,
  `syncServerHat`). Trägt ihn ein anderes Jelly, steht der Zauberer ohne Hut da, das Schild `src/shop/HatSign.tsx` zählt
  herunter. `wizard_hat.changed` geht an alle Fenster, schließt aber nichts. Ohne LAN oder Netz bleibt alles im Fenster.
  Der Hut ist ein Stand der Haltung (`WizardPose.hat`), keine Geste. Hut und Server ändert nur das Gehirn
  (`wizardBrain.ts`, Ereignisse `hatServer` und `hatTaken`). Zeiten in `TEASE` (`src/pet/shopTimeline.ts`) und
  `TEASE_TIMING` im Paket. In der Browser-Vorschau klaut `/shop.html#shop-nerven` den Hut wie mit Server und gibt ihn
  schneller zurück, mit `#shop-hutlos` trägt ihn gerade Mo.
- Updates der App: `src-tauri/src/commands/update.rs` (`tauri-plugin-updater`, Liste `latest.json` am Release auf
  GitHub, Fortschritt per `Channel`), `src/useUpdate.ts`, `src/UpdateNotice.tsx`, `src/UpdateBanner.tsx` (Rakete als
  SVG in der Jelly-Farbe) und `src/update.css` (Karte über dem Dock, für die Bühne Panel `update`, in der
  Browser-Vorschau `/#update`). Der Changelog steht in `apps/client/CHANGELOG.md`, geht als `notes` in `latest.json`
  und wird in `src/pet/changelog.ts` gelesen.
  `scripts/updater-manifest.mjs` (schreibt `latest.json` im Release-Lauf). Ablauf und Schlüssel: README des Clients.
  `arch/PKGBUILD` baut im selben Lauf das Paket für Arch Linux (`.pkg.tar.zst`), es steht nicht in `latest.json` und
  aktualisiert sich nicht selbst.
- `apps/site`: die Website unter `raffaelschaefer.github.io/jelly/` (Deutsch, umschaltbar auf Englisch), ohne React.
  `pnpm build` holt das neueste Release nach `src/generated/release.json` (mit `GH_TOKEN`, ohne Netz ein Verweis
  auf die Release-Seite) und baut die Seite nach `dist/`. Oben läuft das Jelly aus `@jelly/scene` (`src/hero/`), die
  gewählte Farbe färbt den Akzent der Seite. Im Fuß schaut dasselbe Jelly als großer, angeschnittener Kopf zum
  Zeiger herauf (`FOOTER_VIEW` in `src/hero/views.ts`), eine zweite Szene, die erst kurz vor dem Fuß startet. Die
  Bilder aus der App (`src/assets/shot-*.webp`) stammen aus der Browser-Vorschau des Clients (die Jelly-News aus
  `/map.html#news` nach „Sendung ansehen“, Fenster 1280×720), ihre Marken stehen als `--x` und `--y` in
  `index.html`: Nach einer neuen Aufnahme die Marken nachziehen. „Loslegen“ zeigt Download und ersten Start für das
  gewählte System (`src/tabs.ts`, `src/downloads/`). Die Seite nennt keine bestimmte LAN. Veröffentlicht wird per
  `.github/workflows/pages.yml` bei Änderungen auf `main` und nach jedem Release, Pull Requests prüfen und bauen sie
  dort nur. Einmalig im Repository: Settings › Pages › Source auf „GitHub Actions“ stellen, sonst scheitert der
  erste Deploy.
- `src-tauri/src/`: `lib.rs` (Zusammenbau), `commands.rs`, `commands/session.rs` (Sitzung und Spielstand),
  `commands/partner.rs`, `commands/stage.rs`, `commands/update.rs`, `api.rs` (HTTP), `api/types.rs`, `api/stage.rs` (Server-Typen),
  `events.rs` (Server-Stream), `popout.rs` (Fenster von Karte und Shop), `error.rs`, `pet.rs` (lokaler Stand,
  reine Regeln), `store.rs` (atomares Speichern von `jelly.json`).

## Regeln, die man leicht übersieht

- **Server, Rust und TypeScript spiegeln sich.** Server-Typen stehen in `api/types.rs`, `api/stage.rs` und
  `src/pet/types.ts` mit den snake_case-Namen aus `apps/server/docs/openapi.json`, lokale Typen in
  `pet.rs` und `types.ts`. Immer alle Seiten ändern. Der Server erzwingt, die App zeigt nur an.
- **Server-Typen ohne `deny_unknown_fields`.** Der Server darf Felder, Ereignisse und Fehlercodes
  ergänzen. Nur der lokale Stand (`Local`, `Settings`) lehnt Unbekanntes ab.
- **Server-Adresse** kommt beim Bauen aus `JELLY_SERVER_URL` (sonst `http://localhost:8080`). HTTP
  läuft nur in Rust, die CSP der Oberfläche bleibt bei `ipc:`.
- **Neuer Tauri-Befehl:** in `commands.rs` anlegen, in `lib.rs` bei `generate_handler!` eintragen,
  Wrapper in `src/backend.ts`. Fensterrechte stehen in `src-tauri/capabilities/`, je Fenster eine Datei.
- **Fehler** sind Varianten von `Error` in `error.rs` mit deutscher Meldung. Kein `String` als
  Fehlertyp.
- **`src/ui/*.tsx`**: Jede exportierte Funktion landet als Komponente im Design-System-Bundle
  (`scripts/ds-bundle.mjs`, `window.Jelly`). Hilfsfunktionen gehören in `.ts`-Dateien.
- **Shader** werden per `?raw` importiert. Werte aus TypeScript kommen über `defines` des
  `ShaderMaterial` hinein (siehe `HEAD_R` in `packages/jelly-scene/src/body.ts`), nicht per
  String-Interpolation.
- **Jelly ändern** heißt `packages/jelly-scene` ändern und App und Server-Bühne im Browser ansehen.
  Im Jelly gibt es nur `Object3D`, keine `Group`: Die Bühne sortiert ganze Jellies über ihre äußere
  `Group`. `three` hat in Client, Server und Paket dieselbe Version.
- **Neues Cosmetic:** Export aus `apps/client/blender/` nach `packages/jelly-scene/src/cosmetics/`, dazu eine
  Import-Zeile in `COSMETIC_MODELS` (`cosmetic.ts`). App, Karte und Beamer zeigen es dann, in der App als Sticker,
  auf der Bühne mit echter Tiefe. Die Modelle liegen im Bundle: Die CSP der App verbietet `fetch`, und `tauri dev`
  zeigt das nicht, denn dort gilt keine CSP. Einen Ladefehler sieht man nur im gebauten Binary. Ein Material kann sein
  Leuchten von unten mit der Blender-Eigenschaft `glow` (0 bis 1) dämpfen, sonst wirken dunkle Farben unten grau. Mit
  `fluff` (0 bis 1) wird es zu Plüsch: ohne Glanz, mit Fellkörnung und hellem Rand (`plush` in `toon.frag.glsl`).
  Mit `neon` (0 bis 1) leuchtet es selbst: ohne Schatten und Glanz, satt auch im Dunkel des Shops, am Tonemapping
  vorbei (`toon.frag.glsl`). Mit `glass` (0 bis 1) wird es durchsichtig, zum Rand hin deckt es mehr. Ein Cosmetic mit Glas zeichnet zuletzt in
  seiner Malschicht, erst die Füllung, dann die Outline (`glassOrder` in `cosmetic.ts`), sonst schiene ihre Tinte
  durch. Teile davor brauchen dann eine Fläche ohne Rückseite und Kante, sonst bekommen sie eine Innenlinie.
  Was hinter dem Jelly liegen soll, bekommt `behind` in `COSMETIC_LOOKS`: Es löscht die Tiefe nicht, Körper, Kopf und
  Hände verdecken es. So wachsen die Katzenohren hinter dem Kopf hervor, der Katzenschwanz steht nicht vor den Händen, und die
  BFG zeigt nach vorn: Die linke Hand liegt vor ihrem Griff, ihr hinteres Ende verschwindet im Jelly. Solange das Jelly so etwas
  hält, zeichnet `WornCosmetics` (`Character.tsx`) auch den Körper-Schmuck (Flügel, Rucksack, Schal) mit echter Tiefe dahinter. Was an den Händen sitzt wie die Pfoten,
  steht in `ON_HANDS` (`packages/jelly-scene/src/held.ts`) mit seinen Händen: ein Modell um den Ursprung, an jeder dieser Hände gezeichnet (`HandWorn` in der App, `held.ts` auf der Bühne). Schild und Ritternagel sitzen nur an der linken, die rechte bleibt frei für Winken, Zeigen und Grübeln.
  Wie die Hände etwas zwischen sich halten, steht in `HOLDS` (ebenda): wo sie in Ruhe liegen und wie weit das Gehaltene
  ihnen folgt (`boardPose`), ohne Eintrag wie eine Tafel (`BOARD_HOLD`). Die rechte Hand packt die BFG an der Unterkante ihrer Seite,
  und die BFG bleibt bei Gesten und Stupsern fast stehen, unter dem Gesicht. Liegt eine Hand weiter vorn als z 0,84, zeichnet
  der Körper einen tieferen Kasten (`BOUNDS` in `body.ts`), sonst fiele sie aus dem Raymarching. Vor dem Körper bekommt
  eine Hand ihre eigene Outline (`HAND_GAP` in `jelly.frag.glsl`). Was pulsieren soll wie der Oktopus,
  bekommt `pulse` in `COSMETIC_LOOKS` (Punkt, Stärke, Takt, Schaukeln, Neigung), was mit Armen wedeln soll, `wave` (Punkt, Abstand, Länge, Ausschlag, Takt):
  `pulseCosmetics` (`cosmeticPulse.ts`) staucht, streckt und schaukelt es je Bild wie Wackelpudding und gibt dem Wedeln den Takt, in der App aus `Character.tsx`,
  auf der Bühne aus `jellies.ts`, bei reduzierter Bewegung nicht. Das Wedeln rechnet `waved` in `toon.vert.glsl` und `outline.vert.glsl`,
  in beiden Zeichen für Zeichen gleich. Ein neues Modell groß ansehen:
  `/scripts/cosmetic-check.html?wear=<Schlüssel>&color=<Farbe>&tint=<Hex>` in der Browser-Vorschau.
- **Gemaltes Bild eines Cosmetics:** Ein Cosmetic kann ein Bild tragen (WebP in
  `packages/jelly-scene/art/cosmetics/<Schlüssel>.webp`, 512 px bis 40 KB, für die Auswahl in
  `art/cosmeticSizes.json` 1024 px bis 120 KB). Es multipliziert die Farbe jedes Materials
  (`PICTURE` in `toon.frag.glsl`): Mittelgrau (linear 0,5) lässt sie, dunkler und heller zeichnet Nähte, Strick,
  Maserung oder Fell hinein. So bleibt Einfärbbares einfärbbar, Neon bleibt ohne Bild. `pnpm pictures` im Paket
  schreibt daraus `src/cosmeticPictureData.ts` (Data-URLs, vom Formatieren ausgenommen), `cosmeticPictures.ts` dekodiert
  sie aus ihren Bytes (`createImageBitmap`), ohne Bild-Adresse: So gilt weder die CSP der App noch die der
  Server-Bühne (`img-src 'self'`, dort scheitert auch `data:`). Nie ein Bild in die GLB einbetten, der GLTFLoader
  lüde es über eine blob-URL, die beide verbieten. UVs bekommt nur, was in `TEXTURED` steht
  (`apps/client/blender/unwrap.py`): Der Export legt sie bei jedem Lauf gleich ab und speichert Normalen und UVs
  quantisiert. Gemalt wird mit TextureCraft per CLI (Port 0) oder über dessen Steuerkanal, je
  Cosmetic ein Skript `apps/client/blender/paint/paint_<Schlüssel>.py` mit `paintkit.py`, Kacheln aus MaterialCraft in
  `paint/tiles/`. Ändert sich eine Form, ändern sich ihre UVs: Malskript neu laufen lassen und ansehen. Ablauf in der
  README des Blender-Ordners. Vergleich ohne Bild: `/scripts/cosmetic-check.html?wear=<Schlüssel>&plain`, mit `&csp`
  unter den Bild-Regeln der App.
- **Einfärbbares Cosmetic:** Materialien mit der Blender-Eigenschaft `tint` nehmen die Farbe des Trägers (1 genau,
  darunter dunkler, darüber zu Weiß hin, negativ dasselbe mit ihrer Gegenfarbe wie die Iris des Oktopus), der Rest bleibt. Dazu `Colorable` im Server (`rules/cosmetics.go`, neue
  API-Version), `COLORABLE` in `packages/jelly-scene/src/cosmetic.test.ts` und `colorable` in
  `src/pet/previewCatalog.ts`. Gewählt wird im Studio: Ein Klick auf das angelegte Teil öffnet das Farbrad
  (`src/studio/PaintWheel.tsx`).
- **Saison-Cosmetic:** `unlock: "season"` heißt frei für alle, aber nur in seiner Saison, bisher nur `santa-hat`
  (Weihnachtsmütze) im Dezember in Europe/Berlin (`UnlockSeason`, `SeasonTimeZone` in `rules/cosmetics.go`). Außerhalb
  fehlt es in `cosmetics` und in jedem `equipped`, gefiltert beim Lesen in `internal/store/cosmetics.go` ohne
  Schreiben: Die gespeicherte Wahl kommt im nächsten Dezember wieder. Die App zeigt nur an („Im Dezember gratis“ in
  `src/pet/cosmetics.ts`).
- **Zauberladen ändern:** Vor einem Jelly steht nur DOM oder die Canvas2D der Effekte, denn Sticker übermalen alles
  in 3D davor. DOM und Szene passen nur bei Seitenverhältnis 2,4 und derselben Kamera (`src/pet/shopStage.ts`)
  zusammen. Zeiten kommen aus `src/pet/shopTimeline.ts`, nicht aus eigenen Konstanten. Jede Schleife (CSS, Licht,
  Funken) braucht eine ruhige und eine optimierte Fassung. Ansehen bei 520×460, 720×600, 1200×900 und 1920×1080,
  jeweils auch mit `?optimized` und `?ruhig`, ohne Scrollen.
- **Schriften** liegen als Datei bei (`src/fonts/`, mit Lizenz) und nie als `data:`: Die CSP lädt Schriften nur von
  `'self'`, `vite.config.ts` legt `.woff2` deshalb nie inline.
- **Neuer Knopf mit Glas auf der Karte:** Das Glas zählt jedes `data-liquid`-Element der Reihe nach, bis
  `LAYOUT.maxShapes` in `src/map/glass.ts`. Was darüber liegt, bleibt ohne Glas.
- **Jelly-News ändern:** Kein lokaler Timer und kein Zustand, der davon abhängt, wann ein Bildschirm geladen hat:
  Beitrag, Text, Licht und Kamera folgen aus Gathering und Serverzeit. Die Zahl der Beiträge hängt nur am Gathering,
  nie am laufenden Stand, sonst zählen zwei Bildschirme verschieden. Was aus dem Stand kommt (Schilder, Folgen, Hut),
  gehört in den einen Platz „Vermischtes“. Eine neue Rubrik braucht eine Zeile in `newsLines.ts`, einen Schlüssel in
  `NEWS_PICTURES`, ein Emoji in `art/news` (384×384, durchsichtiger Grund, ohne Text) und `pnpm pictures`. Rechnende Module
  bleiben ohne three und Shader, damit `node --test` sie prüft. Ansehen auf der Prüfseite, auf `pnpm demo` (Start im
  Admin unter „Essens-Event und Siegerehrung“) und auf der Karte, je auch mit weniger Bewegung.
- **News-Kamera ändern** (`packages/jelly-stage/src/newsCamera*.ts`, `newsShots*.ts`): Die Pose ist eine reine Funktion
  von Server-Stand und Server-Zeit, ohne Zustand und ohne Glätten über die Zeit, sonst zeigt ein später geladener
  Bildschirm ein anderes Bild. Requisiten verdecken für die Kamera nur mit ihrer Höhe aus der Tabelle in
  `newsCameraProps.ts`: Ein neues Requisit, das ein Gesicht verdecken kann, braucht dort einen Eintrag, sonst filmt
  sie hindurch. Seinen Weg der Art `news` spielt die Bühne während der Sendung als beendet: Der Vorleser steht vom
  ersten Bild an am Ende dieses Wegs (`playMoves` in `moves.ts`, die View liest Wege nur über `readMoves` in `viewData.ts`).
  Sonst filmt das Studio ihn erst, wenn sein Weg zu Ende ist, und zählt die anderen dort, wo ihre Wege enden
  (`newsShotsStudio.ts`, `frameStudio`). Was er in den Händen hält, blendet `freeHands` (`worn.ts`)
  aus, solange `findPresenter` (`moves.ts`) ihn als Vorleser nennt.
- **Bühne ändern** heißt `packages/jelly-stage` ändern und Server-Seite und Karte der App ansehen.
  Das Paket spricht nicht mit dem Netz: Jeder Nutzer bringt seine `StageSource` mit, die App holt
  alles über Rust. Was nur die Karte braucht (Markierungen, Treffer), bleibt auf dem Beamer aus.
- **Neue Tropfen brauchen auch eine Fläche:** Im optimierten Modus läuft `LiquidGlass` nicht. Jedes neue sichtbare
  `data-liquid`-Element bekommt in `src/optimized.css` einen eigenen Hintergrund, reine Vorlagen werden dort
  ausgeblendet. Jede Schwebe-Animation wird dort abgeschaltet. Die Karte lässt ihr Glas (`src/map/glass.ts`) im
  optimierten Modus ebenfalls weg, ihre `.glass-pill`-Knöpfe bleiben dann einfarbig (`src/map/map.css`).
- **Takt des Jellys:** `src/scene/AnimationClock.tsx` zeichnet mit `advance`, für Pet und Shop. Ein `invalidate` aus einem
  `requestAnimationFrame` käme erst im nächsten Bild an und halbierte die Bildrate am Bildschirmtakt.
- **Identifier** `de.ucb.jelly` nicht ändern, sonst findet die App vorhandene Spielstände nicht mehr.
- **Kein TypeDoc**, solange es TypeScript 7 nicht unterstützt (Begründung in der README).
- **App-Icon** kommt aus `apps/client/public/pet.svg`. Neu erzeugen mit
  `pnpm tauri icon public/pet.svg -o <tmp>` und nur `icon.png`, `icon.ico` und `icon.icns` nach
  `src-tauri/icons/` kopieren.

## Skills

Projekt-Skills liegen in `.claude/skills/` und sind in `skills-lock.json` festgehalten
(Tauri, Rust, Three.js-Shader, React Three Fiber, Vitest, React). Aktualisieren mit
`npx skills update -p`. Wo ein Skill den Regeln oben widerspricht, gelten die Regeln oben.

## Stil

- Kommentare und Doku-Kommentare auf **Deutsch**, ebenso UI-Texte und Fehlermeldungen. Im Server
  und in `packages/jelly-stage`, das aus ihm stammt, sind Code und Kommentare Englisch, siehe
  [apps/server/AGENTS.md](apps/server/AGENTS.md).
- TypeScript: jede Datei mit `/** … @module */`, jeder Export mit `/** … */` (TSDoc). Typen nicht im
  Kommentar wiederholen. `//` erklärt das Warum.
- Rust: `//!` je Datei, `///` je Item, `# Fehler` bei `Result`. `#![warn(missing_docs)]` ist aktiv.
- Lint-Schwellen (oxlint): höchstens 350 Zeilen pro Datei, 60 pro Funktion, Komplexität 12, 4
  Parameter. Lieber kleine Funktionen und Komponenten abspalten als Schwellen anheben.
- Formatierung macht oxfmt bzw. rustfmt. Nicht von Hand formatieren.
- Commits nur auf ausdrücklichen Wunsch.

## Commit-Nachrichten

Commits bleiben klein und häufig, zum Aufräumen wird bei Bedarf gesquasht.

Nach [Conventional Commits](https://www.conventionalcommits.org/de/v1.0.0/), auf Englisch. Die erste
Zeile nennt Typ, optional den Bereich und eine kurze Beschreibung. Darunter steht in Stichpunkten die
Arbeit auf hoher Ebene.

```text
feat(server): add registration and pokes

- create accounts with join code and token
- grant poke XP using the rules of the LAN
- document the API and rule test cases
```

Typen: `feat` (neue Funktion), `fix` (Fehler behoben), `refactor` (Umbau ohne neues Verhalten),
`docs`, `test`, `style`, `perf`, `build`, `ci`, `chore` (Pflege), `revert`. Bereiche: `server`,
`client`, `site` (die Website `apps/site`), `scene` (das Paket `packages/jelly-scene`), `stage` (das Paket
`packages/jelly-stage`). Inkompatible Änderungen tragen ein `!` nach Typ oder Bereich.
