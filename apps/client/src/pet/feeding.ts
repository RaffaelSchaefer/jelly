/**
 * Snacks für das eigene Jelly. Alle Zeiten in Millisekunden ab dem Loslassen.
 *
 * @module
 */

import type { MouthFrame } from "@jelly/scene";

import type { HeadSpots, ScreenPoint } from "./headZones";

import { dragThreshold, reachOf } from "./pointerKinds";

/** Die Reihenfolge auf dem Tablett. Die Schlüssel stehen als `part` im Blender-Modell. */
export const SNACKS = [
  { key: "berry", label: "Erdbeere", reply: "Mmmh, die schmeckt nach Sommer!" },
  { key: "melon", label: "Melone", reply: "Schlürf! Die war schön saftig." },
  { key: "donut", label: "Donut", reply: "Hab ich noch Streusel im Gesicht?" },
  { key: "cookie", label: "Keks", reply: "Knusper! Sogar mit Schokostückchen!" },
] as const;

/** Ein Snack mit seinem Namen und dem Satz nach dem Bissen. */
export type Snack = (typeof SNACKS)[number];

/** Bei weniger Bewegung verschwindet der Snack ohne Flug. */
export const STILL_BITE_MS = 420;
/** Das Jelly schluckt, dann freut es sich noch kurz. */
export const SWALLOW_MS = 1420;
/** Danach darf es den nächsten Snack nehmen. */
export const NEXT_SNACK_MS = 1980;

/** Ein Snack unter dem Zeiger. Auch ein Zug zurück zum Ausgangspunkt bleibt ein Zug. */
export interface Drag {
  snack: Snack;
  id: number;
  pointer: string;
  start: ScreenPoint;
  point: ScreenPoint;
  moved: boolean;
}

/** Verfolgt einen Zug bis zum letzten Punkt beim Heben, auch ohne vorheriges Bewegen. */
export function moveSnack(drag: Drag, point: ScreenPoint) {
  drag.point = point;
  drag.moved ||=
    Math.hypot(point.x - drag.start.x, point.y - drag.start.y) >= dragThreshold(drag.pointer);
}

/** Ein Tipp reicht immer. Beim Ziehen trifft das ganze Gesicht, auch wenn der Kopf wippt. */
export function acceptsSnack(drag: Drag, head?: HeadSpots) {
  if (!drag.moved) return true;
  if (!head) return false;
  const { x, y } = drag.point;
  return Math.hypot(x - head.nose.x, y - head.nose.y) <= head.radius + reachOf(drag.pointer);
}

/** Ein bestätigter Bissen. Ohne Startpunkt geht es direkt vom Tablett los. */
export interface Bite {
  snack: Snack;
  start?: ScreenPoint;
  at: number;
}

/** Die kurze Strecke vom Gesicht dauert weniger lang als der Flug vom Tablett. */
export function biteAt(bite: Bite, now: number, still: boolean) {
  const age = Math.max(0, now - bite.at);
  const approach = bite.start ? 180 : 560;
  const travel = still ? 1 : Math.min(1, age / approach);
  const biteTime = age - approach;
  const eaten = still ? Number(age >= STILL_BITE_MS) : Math.min(1, Math.max(0, biteTime / 260));
  const chew = Math.max(0, biteTime - 260);
  return { travel: travel * travel * (3 - 2 * travel), eaten, chew, happy: age >= SWALLOW_MS };
}

/** Weit auf, dreimal kauen, dann grinsen. Bei weniger Bewegung nur zwei ruhige Posen. */
export function biteMouth(frame: ReturnType<typeof biteAt>, still: boolean): MouthFrame {
  if (frame.happy) return { shape: "grin", width: 1.2, height: 1.1, nod: 0 };
  if (frame.eaten < 1) return { shape: "a", width: 1.7, height: 1.6, nod: 0 };
  const nod = still ? 0 : (1 - Math.cos((frame.chew * Math.PI) / 105)) / 2;
  return { shape: nod > 0.6 ? "u" : "m", width: 1.3, height: 1.2, nod };
}
