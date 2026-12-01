/**
 * The game of the arcade cabinet in the living room, „Heimweg“: after the LAN the pixel jelly hops
 * home along a night road toward the light of its house, over the leftovers of the LAN, and catches
 * stars on the way. One button: it starts a run, and in a run it hops. A leftover ends the run, the
 * house wins it, and the best score stays on the cabinet.
 *
 * The cabinet as a pure state machine without three.js: `ready` (nobody plays), `play` (a run) and
 * `over` (a run ended and its score shows, until a press starts the next one or it waits too long).
 * {@link stepArcade} moves it on by the clock, not by frames: it runs the run in fixed steps
 * ({@link ARCADE_STEP}) and keeps the rest of a frame for the next, so a run plays the same at 30
 * and at 144 frames per second, and a slow frame never skips over a leftover. The same seed and the
 * same presses give the same run. It changes the machine in place, so a frame allocates nothing.
 *
 * The room module (`livingRoom.ts`) hands it on, so it loads with the room and not with the map.
 *
 * @module
 */

import { createRun, pressRun, resetRun, scoreRun, tickRun, type ArcadeRun } from "./arcadeRun.ts";

/** What the cabinet does: nobody plays, a run plays, or the score of the last run shows. */
export type ArcadePhase = "ready" | "play" | "over";

/** The cabinet with its game. */
export interface ArcadeMachine {
  phase: ArcadePhase;
  /** Seconds since the phase began. */
  phaseTime: number;
  /** The best score on this cabinet. */
  high: number;
  /** The last run beat the best score before it. */
  isNewHigh: boolean;
  /** The last run reached the house. */
  won: boolean;
  /** Points of the run that plays or played last, 0 before the first. */
  score: number;
  /** How many runs began. The seed of each comes from it and {@link ArcadeMachine.baseSeed}. */
  runs: number;
  baseSeed: number;
  /** The seed of the run that plays or played last. */
  seed: number;
  /** Seconds of the last frame not run yet, less than one step. */
  carry: number;
  run: ArcadeRun;
}

/** What the player did since the last step. */
export interface ArcadeInput {
  /** The one button was pressed: start a run or hop. */
  press: boolean;
}

/** The length of one step of a run, in seconds. */
export const ARCADE_STEP = 1 / 240;
/**
 * A longer frame than this, like after a hidden window, only moves the game this far: the run
 * waits instead of running blind. The frames of the stage are never longer.
 */
const LONGEST_FRAME = 0.25;
/**
 * After a run ends, presses wait this long, so a hop pressed right at the crash does not start the
 * next run. Without a press the score shows this long, then the cabinet is free again.
 */
export const OVER = { lockSeconds: 0.7, holdSeconds: 12 };

/** Mixes the number of a run into the seed of the cabinet, so each run lays a new course. */
function seedOf(baseSeed: number, run: number): number {
  return (Math.imul(baseSeed ^ 0x5bd1e995, 0x9e3779b1) + Math.imul(run, 0x85ebca6b)) | 0;
}

/**
 * Creates the cabinet with the best score so far and a seed for its courses. The same seed gives
 * the same courses in the same order.
 */
export function createArcade(high = 0, baseSeed = 1): ArcadeMachine {
  const seed = seedOf(baseSeed, 0);
  return {
    phase: "ready",
    phaseTime: 0,
    high: Math.max(0, Math.floor(high)),
    isNewHigh: false,
    won: false,
    score: 0,
    runs: 0,
    baseSeed,
    seed,
    carry: 0,
    run: createRun(seed),
  };
}

/** Moves the cabinet into a phase. */
function enter(machine: ArcadeMachine, phase: ArcadePhase): void {
  machine.phase = phase;
  machine.phaseTime = 0;
  machine.carry = 0;
}

/** Starts the next run on its own course. */
function startRun(machine: ArcadeMachine): void {
  machine.seed = seedOf(machine.baseSeed, machine.runs);
  machine.runs += 1;
  resetRun(machine.run, machine.seed);
  Object.assign(machine, { score: 0, won: false, isNewHigh: false });
  enter(machine, "play");
}

/** Ends the run: its score stands, and a better one than ever becomes the best. */
function endRun(machine: ArcadeMachine): void {
  machine.score = scoreRun(machine.run);
  machine.won = machine.run.home;
  machine.isNewHigh = machine.score > machine.high;
  machine.high = Math.max(machine.high, machine.score);
  enter(machine, "over");
}

/** Answers a press: it starts a run, hops in one, and after a run starts the next once it may. */
function press(machine: ArcadeMachine): void {
  if (machine.phase === "ready") startRun(machine);
  else if (machine.phase === "play") pressRun(machine.run);
  else if (machine.phaseTime >= OVER.lockSeconds) startRun(machine);
}

/** Runs the run in fixed steps for the time of a frame, and ends it at a leftover or the house. */
function play(machine: ArcadeMachine, seconds: number): void {
  const { run } = machine;
  machine.carry += seconds;
  while (machine.carry >= ARCADE_STEP && !run.crashed && !run.home) {
    tickRun(run, ARCADE_STEP);
    machine.carry -= ARCADE_STEP;
  }
  machine.score = scoreRun(run);
  if (run.crashed || run.home) endRun(machine);
}

/**
 * Moves the cabinet on by `seconds` of a frame, after a press of the player if there was one, and
 * returns it. A press lands at the start of the frame, as near to when it happened as the frame
 * knows.
 */
export function stepArcade(
  machine: ArcadeMachine,
  input: ArcadeInput,
  seconds: number,
): ArcadeMachine {
  const time = Math.min(LONGEST_FRAME, Math.max(0, seconds));
  if (input.press) press(machine);
  const { phase } = machine;
  machine.phaseTime += time;
  if (phase === "play") play(machine, time);
  else if (phase === "over" && machine.phaseTime >= OVER.holdSeconds) enter(machine, "ready");
  return machine;
}

/**
 * Leaves the game: a run that plays is dropped and does not count, the score of an ended one stops
 * showing. The best score stays.
 */
export function leaveArcade(machine: ArcadeMachine): void {
  if (machine.phase !== "ready") enter(machine, "ready");
}

/** Takes a best score from elsewhere, such as the one the page kept, if it is better. */
export function raiseArcadeHigh(machine: ArcadeMachine, high: number): void {
  machine.high = Math.max(machine.high, Math.floor(high));
}
