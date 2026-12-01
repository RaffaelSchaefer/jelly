/**
 * A player for the arcade's game that knows the way: it hops so that the hop peaks right above the
 * middle of the next leftover. Tests play runs with it, and the check page of the living room lets it
 * play a run to look at. Leaving out a leftover now and then loses on purpose.
 *
 * @module
 */

import type { ArcadeMachine } from "./arcadeGame.ts";

import { speedAt, THING_KINDS, THINGS } from "./arcadeCourse.ts";
import { HOP, isGrounded } from "./arcadeRun.ts";

/**
 * Reports whether the player presses now: on the road, when the next leftover is so near that a hop
 * now peaks above its middle. From `missFrom` pixels of the way on it stops hopping.
 */
export function wantsHop(machine: ArcadeMachine, missFrom = Infinity): boolean {
  const { run } = machine;
  if (machine.phase !== "play" || !isGrounded(run) || run.distance >= missFrom) return false;
  const reach = speedAt(run.distance) * (HOP.speed / HOP.gravity);
  for (const thing of run.course.things) {
    const kind = THING_KINDS[thing.kind];
    if (!kind) continue;
    const ahead = thing.at - run.distance;
    if (ahead > -THINGS[kind].depth / 2 && ahead <= reach) return true;
  }
  return false;
}
