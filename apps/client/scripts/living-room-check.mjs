/**
 * Zeigt das Wohnzimmer der Jellies ohne Server, wie es die Bühne zeichnet: Licht, Linse und Jellies
 * der Bühne, das Zimmer an Stelle der Halle. Unter /scripts/living-room-check.html über den
 * Vite-Server öffnen. Die Ansicht der Bühne zeigt das Zimmer noch nicht, darum baut
 * `@jelly/stage/living-room-preview` die Szene selbst.
 *
 * Parameter: `view` (Kamera: `top` wie die Karte mit ihrer Linse von schräg oben vor der offenen
 * Seite, so eingepasst wie die Halle, also nur bis zur Höhe der Schilder, `whole` ebenso steil ohne
 * Linse und so weit zurück, dass die ganze Rückwand zu sehen ist, sonst `low` auf Augenhöhe vor dem
 * Zimmer, `tv` auf Fernseher und Konsole, `desk` auf den Gaming-Tisch, `couch` auf Couch und
 * Automat, `corner` auf Pflanze, Pizza und Beistelltisch, `window` auf Fenster und Mondlicht über
 * der Couch, `arcade` auf Automat und Leuchtschrift, `shelf` auf Regal, Lampe und Bücher,
 * `beanbags` auf die Sitzsäcke, `tree` auf den Weihnachtsbaum, `place` vor das Jelly an seinem
 * Platz, `screen` wie die Karte beim Spielen auf den Bildschirm des Automaten), `place` (setzt das
 * erste Jelly an einen Platz des Zuhauses, etwa `couch` oder `beanbag`, so wie es dort sitzt, und
 * das Zimmer antwortet darauf, `tree` vor den Weihnachtsbaum), `lamp=off` (die Stehlampe aus),
 * `arcade` (das Spiel „Heimweg“ auf dem Automaten: `best` wartet mit Bestwert, `play` spielt Runde
 * um Runde von selbst, auch mit `still`, `lost` zeigt AUTSCH, `home` DAHEIM, `record` einen neuen
 * Bestwert), `jellies` (so viele Jellies im freien Kreis auf dem Teppich, sonst 5, höchstens 9) und
 * `still` für weniger Bewegung: Dann steht alles still. `winter` zeigt den Look im Dezember: Schnee
 * und Frost am Fenster, Kaminfeuer im Fernseher (mit `place=couch` brennt es, sonst glüht nur die
 * Glut), Schnee im Spiel des Automaten und die Lichterkette in Rot, Grün, Gold und Warmweiß, dazu
 * die Deko des Dezembers mit Weihnachtsbaum, Geschenken, Girlande und Strümpfen. `view=tree` und
 * `place=tree` schalten den Winter von selbst ein, denn ohne ihn steht kein Baum. `optimized` zeigt
 * den optimierten Modus der App (ohne Outlines und Kontaktschatten, nur das Licht je Vertex),
 * `outline=0` blendet nur die Outlines aus. `bench` misst einmal, wie lange ein Bild die GPU
 * braucht (`frameMs`, 60 Bilder hintereinander). `csp` setzt vor dem Laden die CSP der App: Ein
 * Bild über eine blob-URL scheitert dann wie im gebauten Binary, und jede blob-URL meldet sich
 * zusätzlich als Warnung in der Konsole.
 *
 * Für Aufnahmen per DevTools-Protokoll steht der Stand in `window.livingRoomCheck`: `ready` nach
 * dem ersten Bild mit Zimmer, dazu Draw-Calls und Dreiecke des letzten Bilds, Meshes des Zimmers,
 * die gemessene Zeit je Bild, wie lange das Zimmer zum Bauen brauchte, und ein Fehler beim Bauen.
 *
 * @module
 */

import { startLivingRoomPreview } from "@jelly/stage/living-room-preview";

const PARAMS = new URLSearchParams(location.search);
const VIEWS = [
  "top",
  "whole",
  "low",
  "tv",
  "desk",
  "couch",
  "corner",
  "window",
  "arcade",
  "shelf",
  "beanbags",
  "tree",
  "place",
  "screen",
];
const ARCADES = ["best", "play", "lost", "home", "record"];
const view = VIEWS.includes(PARAMS.get("view")) ? PARAMS.get("view") : "top";
const jellies = Number(PARAMS.get("jellies") ?? 5);

const state = {
  ready: false,
  calls: 0,
  triangles: 0,
  roomMeshes: 0,
  frameMs: undefined,
  loadMs: 0,
  blobUrls: 0,
  error: null,
};
window.livingRoomCheck = state;

if (PARAMS.has("csp")) {
  // Zählt blob-URLs, die die CSP der App verbieten würde.
  const create = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (object) => {
    state.blobUrls += 1;
    console.warn("Wohnzimmer: blob-URL erzeugt", object);
    return create(object);
  };
}

startLivingRoomPreview({
  host: document.querySelector("#room"),
  view,
  jellies,
  reducedMotion: PARAMS.has("still"),
  optimized: PARAMS.has("optimized"),
  winter: PARAMS.has("winter") || view === "tree" || PARAMS.get("place") === "tree",
  outlines: PARAMS.get("outline") !== "0",
  bench: PARAMS.has("bench"),
  place: PARAMS.get("place") ?? undefined,
  lampOn: PARAMS.get("lamp") !== "off",
  arcade: ARCADES.includes(PARAMS.get("arcade")) ? PARAMS.get("arcade") : undefined,
  onFrame: (stats) => Object.assign(state, stats, { ready: true }),
}).catch((error) => {
  state.error = String(error);
  console.error("Wohnzimmer: konnte nicht gebaut werden", error);
});
