/**
 * Die Karte ohne LAN in der Browser-Vorschau. `map.html#home` zeigt von Anfang an das Wohnzimmer
 * mit dem eigenen Jelly. Mit einem Platz dahinter geht es gleich dorthin, etwa `#home-couch` oder
 * `#home-lampe` ({@link PREVIEW_PLACES}). `#home-spiel` schickt es an den Automaten und startet
 * dort gleich ein Spiel, wie ein Druck auf die Leertaste (`homeGame.ts`). `#home-winter` zeigt das
 * Wohnzimmer im Winter, `#home-baum` dazu das Jelly am Weihnachtsbaum, `?winter=1` und `?winter=0`
 * schalten den Winter an jedem Hash an und aus ({@link previewWinter}).
 * `window.jellyMap.readHome()` nennt für Aufnahmen per DevTools-Protokoll, wie weit der Läufer ist
 * und den Seed seines Kurses. `map.html#lan-ende` beginnt in der Halle, die LAN endet nach
 * {@link LAN_ENDS.runsMs} und beginnt nach {@link LAN_ENDS.pauseMs} wieder, immer im Wechsel. Wie
 * in der App liest die Karte dann neu, hier sofort über `onReset` statt beim nächsten Lesen.
 *
 * @module
 */

import type { HomePlaceKey, StagePlayer, StreamListener } from "@jelly/stage";

import type { Resident } from "../pet";

/** So lange läuft die LAN bei `#lan-ende`, so lange ist danach keine. */
export const LAN_ENDS = { runsMs: 10_000, pauseMs: 20_000 };
/** So oft sieht die Vorschau nach, ob die LAN gerade begonnen oder geendet hat. */
const WATCH_MS = 250;
const HASH_HOME = "#home";
const HASH_LAN_ENDS = "#lan-ende";
const HASH_GAME = "#home-spiel";
/** Hashes, die den Winter erzwingen: Den Baum gibt es nur im Winter. */
const WINTER_HASHES = ["#home-winter", "#home-baum"];

/** Die Plätze der Vorschau hinter `#home-`, auf Deutsch wie die übrigen Hashes. */
export const PREVIEW_PLACES: Record<string, HomePlaceKey> = {
  couch: "couch",
  sitzsack: "beanbag",
  stuhl: "chair",
  automat: "arcade",
  fenster: "window",
  lampe: "lamp",
  nickerchen: "pouf",
  pluesch: "plush",
  spiel: "arcade",
  baum: "tree",
};

/** Der Platz, zu dem das Jelly bei diesem Hash gleich geht, `null` für keinen. */
export function previewPlaceOf(hash: string): HomePlaceKey | null {
  const prefix = `${HASH_HOME}-`;
  return hash.startsWith(prefix) ? (PREVIEW_PLACES[hash.slice(prefix.length)] ?? null) : null;
}

/** Ob das Jelly bei diesem Hash am Automaten gleich ein Spiel startet. */
export function previewStartsGame(hash: string): boolean {
  return hash === HASH_GAME;
}

/**
 * Ob die Vorschau den Winter erzwingt: `?winter=1` an, `?winter=0` aus, `#home-winter` und
 * `#home-baum` an. Sonst `null`, dann gilt der Kalender (`isWinter` in `home.ts`).
 */
export function previewWinter(hash: string, search: string): boolean | null {
  const forced = new URLSearchParams(search).get("winter");
  if (forced === "1") return true;
  if (forced === "0") return false;
  return WINTER_HASHES.includes(hash) ? true : null;
}

/** Was die Vorschau über die LAN weiß. */
export interface HomePreview {
  /** `true`, solange eine LAN läuft. */
  isLanRunning: () => boolean;
  /** Das eigene Jelly im Wohnzimmer. */
  resident: Resident;
  /** Beginnt den Wechsel bei `#lan-ende`, sobald die Bühne hört. */
  start: (listener: StreamListener) => void;
}

/**
 * Ob bei diesem Hash `elapsed` Millisekunden nach dem ersten Lesen eine LAN läuft. `#home` und
 * jeder Platz dahinter zeigen das Wohnzimmer, ohne einen dieser Hashes läuft sie immer.
 */
export function isLanRunningAt(hash: string, elapsed: number): boolean {
  if (hash === HASH_HOME || hash.startsWith(`${HASH_HOME}-`)) return false;
  if (hash !== HASH_LAN_ENDS) return true;
  const period = LAN_ENDS.runsMs + LAN_ENDS.pauseMs;
  return elapsed % period < LAN_ENDS.runsMs;
}

/** Das eigene Jelly der Vorschau zu Hause, gemütlich in Schal und Pfoten. */
function dressForHome(own: StagePlayer): Resident {
  return {
    id: own.id,
    name: own.name,
    color: own.color,
    equipped: {
      head: { key: "headset-neutral", color: null },
      hands: { key: "cat-paws", color: null },
      body: { key: "knit-scarf", color: null },
    },
  };
}

/** Die LAN der Vorschau für den Hash der Adresse und das eigene Jelly. */
export function createHomePreview(hash: string, own: StagePlayer): HomePreview {
  let startedAt: number | null = null;
  const isLanRunning = () => isLanRunningAt(hash, startedAt === null ? 0 : Date.now() - startedAt);
  return {
    isLanRunning,
    resident: dressForHome(own),
    start: (listener) => {
      if (hash !== HASH_LAN_ENDS || startedAt !== null) return;
      startedAt = Date.now();
      let wasRunning = true;
      setInterval(() => {
        if (isLanRunning() === wasRunning) return;
        wasRunning = !wasRunning;
        listener.onReset();
      }, WATCH_MS);
    },
  };
}
