/**
 * The game of the arcade cabinet on the check page of the living room, without a page that plays it:
 * a cabinet in a given state, and in `play` a player that knows the way and plays runs one after the
 * other, also with reduced motion, as a game does. `livingRoomPreview.ts` shows it.
 *
 * @module
 */

import { wantsHop } from "./arcadeBot.ts";
import { createArcade, OVER, stepArcade, type ArcadeMachine } from "./arcadeGame.ts";

/**
 * What the cabinet shows: `best` waits with a best score, `play` plays runs, `lost` shows a lost
 * run, `home` one that got home, `record` a lost run with a new best score.
 */
export const PREVIEW_ARCADES = ["best", "play", "lost", "home", "record"] as const;

/** A state of the cabinet for the check page. */
export type PreviewArcade = (typeof PREVIEW_ARCADES)[number];

/** The best score the cabinet knows, and where the player of `lost` stops hopping. */
const KNOWN_BEST = 820;
const MISS_FROM = 420;
/** The course the check page shows, the same on every load. */
const SEED = 7;
/** Frames the cabinet is played ahead with, at 60 per second. */
const FRAME = 1 / 60;

/** Plays a run until it ends, hopping well until `missFrom` pixels of the way. */
function playOut(machine: ArcadeMachine, missFrom: number): void {
  stepArcade(machine, { press: true }, 0);
  while (machine.phase === "play")
    stepArcade(machine, { press: wantsHop(machine, missFrom) }, FRAME);
}

/** Returns a cabinet in a state, played ahead as far as the state needs. */
export function createPreviewArcade(state: PreviewArcade): ArcadeMachine {
  const machine = createArcade(state === "record" ? 0 : KNOWN_BEST, SEED);
  if (state === "lost" || state === "record") playOut(machine, MISS_FROM);
  if (state === "home") playOut(machine, Infinity);
  // The score of an ended run shows a while. A frame moves the cabinet at most a quarter second.
  for (let shown = 0; machine.phase === "over" && shown < OVER.lockSeconds; shown += FRAME) {
    stepArcade(machine, { press: false }, FRAME);
  }
  return machine;
}

/**
 * Moves the cabinet of the check page one frame on: in `play` the player hops and starts the next run
 * soon after one ends, the other states stand.
 */
export function stepPreviewArcade(
  machine: ArcadeMachine,
  state: PreviewArcade,
  seconds: number,
): void {
  if (state !== "play") return;
  const isRestart =
    machine.phase !== "play" && (machine.phase === "ready" || machine.phaseTime > 2);
  stepArcade(machine, { press: isRestart || wantsHop(machine) }, seconds);
}
