/**
 * One run on the arcade cabinet, as numbers without three.js: the pixel jelly runs home along the
 * course of `arcadeCourse.ts` by itself, ever faster, and hops when the player presses. It catches
 * the stars it hops through, and a leftover it runs into ends the run. Reaching the house wins it.
 * {@link tickRun} moves it one fixed step on: `arcadeGame.ts` calls it as often as a frame needs, so
 * a slow frame takes more steps and nothing can be skipped over.
 *
 * @module
 */

import {
  COURSE,
  createCourse,
  layCourse,
  resetCourse,
  speedAt,
  THING_KINDS,
  THINGS,
  type Course,
} from "./arcadeCourse.ts";

/**
 * The hop of the runner: how fast it kicks off and how fast it falls, in pixels per second. It
 * peaks about 12 pixels high and lasts about a second, enough for the tallest leftover.
 */
export const HOP = { speed: 52, gravity: 110 };
/**
 * The runner as it collides: half its depth along the road, and how tall it is above its feet. A
 * little smaller than its sprite, so a close call counts as cleared.
 */
export const RUNNER = { halfDepth: 2.5, tall: 6 };
/** A star counts as caught this close, along the road and in height. */
const STAR_REACH = { along: 1.5, height: 1.5 };
/** A press up to this long before landing still hops right after it, in seconds. */
export const PRESS_BUFFER = 0.12;
/** Points: one per this many pixels of the way, per star, and for reaching the house. */
export const POINTS = { perPixels: 5, star: 25, home: 250 };

/** A run: where the runner is, how it hops and what it caught. */
export interface ArcadeRun {
  /** How far along the way it is, in pixels. */
  distance: number;
  /** How high its feet are above the road, and how fast they move up. */
  height: number;
  velocity: number;
  /** How long a press made in the air still waits to hop, 0 for none. */
  buffered: number;
  /** How many hops it made: a new one shows as a change. */
  jumps: number;
  stars: number;
  crashed: boolean;
  /** It reached the house. */
  home: boolean;
  /** Seconds since the run began. */
  time: number;
  course: Course;
}

/** Creates a run for a seed, standing at the start. */
export function createRun(seed: number): ArcadeRun {
  const run: ArcadeRun = {
    distance: 0,
    height: 0,
    velocity: 0,
    buffered: 0,
    jumps: 0,
    stars: 0,
    crashed: false,
    home: false,
    time: 0,
    course: createCourse(seed),
  };
  resetRun(run, seed);
  return run;
}

/** Starts a run anew at the start, for a seed, in the objects it has. */
export function resetRun(run: ArcadeRun, seed: number): void {
  Object.assign(run, {
    distance: 0,
    height: 0,
    velocity: 0,
    buffered: 0,
    jumps: 0,
    stars: 0,
    crashed: false,
    home: false,
    time: 0,
  });
  resetCourse(run.course, seed);
  layCourse(run.course, 0);
}

/** Reports whether the runner stands on the road and can kick off. */
export function isGrounded(run: ArcadeRun): boolean {
  return run.height <= 0 && run.velocity <= 0;
}

/** A press of the player: a hop at once on the road, or right after the landing in the air. */
export function pressRun(run: ArcadeRun): void {
  run.buffered = PRESS_BUFFER;
}

/** Kicks off when a press waits and the runner stands. A press waits only so long. */
function hopIfPressed(run: ArcadeRun, seconds: number): void {
  if (run.buffered <= 0) return;
  if (isGrounded(run)) {
    run.velocity = HOP.speed;
    run.buffered = 0;
    run.jumps += 1;
    return;
  }
  run.buffered = Math.max(0, run.buffered - seconds);
}

/** Moves the feet along their arc, exactly as a thrown thing flies, and lands them on the road. */
function fly(run: ArcadeRun, seconds: number): void {
  if (run.height <= 0 && run.velocity <= 0) return;
  run.height += run.velocity * seconds - (HOP.gravity * seconds * seconds) / 2;
  run.velocity -= HOP.gravity * seconds;
  if (run.height <= 0) {
    run.height = 0;
    run.velocity = 0;
  }
}

/** Reports whether the runner overlaps a leftover: along the road and below its top. */
function hitsThing(run: ArcadeRun): boolean {
  for (const thing of run.course.things) {
    const kind = THING_KINDS[thing.kind];
    if (!kind) continue;
    const size = THINGS[kind];
    const isAlong = Math.abs(thing.at - run.distance) < size.depth / 2 + RUNNER.halfDepth;
    if (isAlong && run.height < size.height) return true;
  }
  return false;
}

/** Catches every star the runner touches. */
function catchStars(run: ArcadeRun): void {
  for (const star of run.course.stars) {
    if (star.shown === 0) continue;
    const isAlong = Math.abs(star.at - run.distance) < STAR_REACH.along + RUNNER.halfDepth;
    const isLow = star.height >= run.height - STAR_REACH.height;
    const isHigh = star.height <= run.height + RUNNER.tall + STAR_REACH.height;
    if (isAlong && isLow && isHigh) {
      star.shown = 0;
      run.stars += 1;
    }
  }
}

/**
 * Moves a run one step of `seconds` on: hop, run, lay the course ahead, catch stars, and end it on a
 * leftover or at the house. A run that ended stays as it is.
 */
export function tickRun(run: ArcadeRun, seconds: number): void {
  if (run.crashed || run.home) return;
  hopIfPressed(run, seconds);
  run.time += seconds;
  run.distance += speedAt(run.distance) * seconds;
  fly(run, seconds);
  layCourse(run.course, run.distance);
  catchStars(run);
  if (hitsThing(run)) run.crashed = true;
  else if (run.distance >= COURSE.length) run.home = true;
}

/** Returns the points of a run so far: its way, its stars, and the house once it got there. */
export function scoreRun(run: ArcadeRun): number {
  const way = Math.floor(Math.min(run.distance, COURSE.length) / POINTS.perPixels);
  return way + run.stars * POINTS.star + (run.home ? POINTS.home : 0);
}
