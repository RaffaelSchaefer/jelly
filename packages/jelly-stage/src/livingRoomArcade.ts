/**
 * The game of the arcade cabinet on its screen: the state of the game (`arcadeGame.ts`) goes into a
 * few uniforms of the cabinet's screen every frame, and `roomArcadeGame.glsl` draws it from them. The
 * uniforms are made once and only written, so a frame allocates nothing, and no texture is written.
 *
 * @module
 */

import { Vector2, Vector3, Vector4 } from "three";

import type { ArcadeMachine, ArcadePhase } from "./arcadeGame.ts";

import { COURSE, STAR_SLOTS, THING_KINDS, THING_SLOTS, THINGS } from "./arcadeCourse.ts";

/** What the screen of the cabinet reads of the game. */
export interface ArcadeUniforms {
  /** Phase (0 nobody plays, 1 a run, 2 a run ended), seconds in it, points, best points. */
  uGame: { value: Vector4 };
  /** Height of the runner, its way, how far the house is ahead, 1 home plus 2 for a new best. */
  uRun: { value: Vector4 };
  /** Every leftover: how far ahead of the runner, and its kind, -1 for none. */
  uThings: { value: Vector2[] };
  /** Every star: how far ahead, how high, 1 while it hovers. */
  uStars: { value: Vector3[] };
}

const PHASE_CODES: Record<ArcadePhase, number> = { ready: 0, play: 1, over: 2 };

/** What the shader of the cabinet shares with the game: its slots and how tall each leftover is. */
export const ARCADE_DEFINES: Record<string, string> = {
  THING_SLOTS: String(THING_SLOTS),
  STAR_SLOTS: String(STAR_SLOTS),
  THING_HEIGHTS: `vec4(${THING_KINDS.map((kind) => THINGS[kind].height.toFixed(1)).join(", ")})`,
};

/** Creates the uniforms of a cabinet nobody plays. */
export function createArcadeUniforms(): ArcadeUniforms {
  return {
    uGame: { value: new Vector4() },
    uRun: { value: new Vector4() },
    uThings: { value: Array.from({ length: THING_SLOTS }, () => new Vector2(0, -1)) },
    uStars: { value: Array.from({ length: STAR_SLOTS }, () => new Vector3()) },
  };
}

/** Writes the game into the uniforms of the cabinet. Without a game it shows its best of 0. */
export function writeArcade(uniforms: ArcadeUniforms, machine: ArcadeMachine | null): void {
  const { uGame, uRun, uThings, uStars } = uniforms;
  if (!machine) {
    uGame.value.set(0, 0, 0, 0);
    return;
  }
  const { run } = machine;
  const { distance, course } = run;
  const flags = (machine.won ? 1 : 0) + (machine.isNewHigh ? 2 : 0);
  uGame.value.set(PHASE_CODES[machine.phase], machine.phaseTime, machine.score, machine.high);
  uRun.value.set(run.height, distance, COURSE.length - distance, flags);
  for (let index = 0; index < THING_SLOTS; index++) {
    const thing = course.things[index];
    if (thing) uThings.value[index]?.set(thing.at - distance, thing.kind);
  }
  for (let index = 0; index < STAR_SLOTS; index++) {
    const star = course.stars[index];
    if (star) uStars.value[index]?.set(star.at - distance, star.height, star.shown);
  }
}
