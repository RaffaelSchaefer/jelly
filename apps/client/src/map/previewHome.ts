/**
 * Die Karte ohne LAN in der Browser-Vorschau. `map.html#home` zeigt von Anfang an das Wohnzimmer
 * mit dem eigenen Jelly. `map.html#lan-ende` beginnt in der Halle, die LAN endet nach
 * {@link LAN_ENDS.runsMs} und beginnt nach {@link LAN_ENDS.pauseMs} wieder, immer im Wechsel. Wie
 * in der App liest die Karte dann neu, hier sofort über `onReset` statt beim nächsten Lesen.
 *
 * @module
 */

import type { StagePlayer, StreamListener } from "@jelly/stage";

import type { Resident } from "../pet";

/** So lange läuft die LAN bei `#lan-ende`, so lange ist danach keine. */
export const LAN_ENDS = { runsMs: 10_000, pauseMs: 20_000 };
/** So oft sieht die Vorschau nach, ob die LAN gerade begonnen oder geendet hat. */
const WATCH_MS = 250;
const HASH_HOME = "#home";
const HASH_LAN_ENDS = "#lan-ende";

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
 * Ob bei diesem Hash `elapsed` Millisekunden nach dem ersten Lesen eine LAN läuft. Ohne einen der
 * beiden Hashes läuft sie immer.
 */
export function isLanRunningAt(hash: string, elapsed: number): boolean {
  if (hash === HASH_HOME) return false;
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
