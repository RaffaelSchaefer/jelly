/**
 * The course of a run on the arcade cabinet of the living room, as numbers without three.js: the
 * way home after the LAN, a night road toward the light of the house on the horizon, with the
 * leftovers of the LAN on it and stars hovering above. Which leftover lies where and where a star
 * hovers follows from the seed of the run alone, never from what the player does, so the same seed
 * always lays the same course. `arcadeRun.ts` runs it, `roomArcadeGame.glsl` draws it.
 *
 * All lengths are pixels of the cabinet's screen at the depth of the runner: along the road, the
 * runner covers `speedAt` of them per second.
 *
 * @module
 */

/** The leftovers on the road, in the order the shader numbers them. */
export const THING_KINDS = ["cable", "pizza", "can", "tower"] as const;

/** A leftover of the LAN on the road. */
export type ThingKind = (typeof THING_KINDS)[number];

/** How a leftover blocks the road: how deep it is along the road and how high. */
export interface ThingSize {
  depth: number;
  height: number;
}

/**
 * The leftovers: a knot of cable, a stack of pizza boxes, an energy can and a tower of cans. The
 * tower needs a jump right in the middle of the window, so it only lies on the second half.
 */
export const THINGS: Record<ThingKind, ThingSize> = {
  cable: { depth: 4, height: 2 },
  pizza: { depth: 4, height: 3 },
  can: { depth: 2, height: 4 },
  tower: { depth: 2, height: 7 },
};

/**
 * The way home: how long it is, how fast the runner goes at its start and at its end (the speed
 * rises with every pixel), where the first leftover lies and how much of the way before the house
 * stays free. From `towersFrom` of the way on, towers lie on it too.
 */
export const COURSE = {
  length: 1100,
  speed: { start: 16, end: 30 },
  firstAt: 70,
  clearBeforeHome: 70,
  towersFrom: 0.4,
};

/**
 * How far apart two leftovers lie, center to center, in seconds of running: at least as long as a
 * jump with some air to land and kick off again, and up to `spread` more by chance. A gap longer
 * than `starGap` may hold a star in its middle.
 */
export const SPACING = { least: 1.2, spread: 1.15, starGap: 2.35 };

/**
 * How often a star hovers above a leftover, where a jump right in its middle catches it, and how
 * often one hovers in the middle of a long gap, where it takes a jump of its own. Heights are those
 * of the star's middle above the road.
 */
export const STARS = {
  aboveChance: 0.35,
  aboveHeight: 14,
  gapChance: 0.5,
  gapHeight: { lowest: 8, highest: 11 },
};

/** How many leftovers a course holds at once: what the screen can show. */
export const THING_SLOTS = 6;
/** How many stars a course holds at once. */
export const STAR_SLOTS = 4;

/** A leftover is laid this far ahead of the runner, and freed this far behind it. */
const AHEAD = 110;
const BEHIND = 12;

/** A slot for a leftover. `kind` is the index into {@link THING_KINDS}, -1 for an empty slot. */
export interface CourseThing {
  kind: number;
  /** Where its middle lies along the way. */
  at: number;
}

/** A slot for a star. */
export interface CourseStar {
  /** 1 while it hovers, 0 for an empty slot or once caught. */
  shown: number;
  at: number;
  /** Height of its middle above the road. */
  height: number;
}

/** What a course keeps while it is run: its slots and where the next leftover will lie. */
export interface Course {
  things: CourseThing[];
  stars: CourseStar[];
  /** Where the middle of the next leftover lies, Infinity once the way is laid to its end. */
  next: number;
  /** The state of the random numbers, a 32-bit integer. */
  random: number;
}

/** Returns the next random value from 0 to below 1 and moves the state on (mulberry32). */
function draw(course: Course): number {
  course.random = (course.random + 0x6d2b79f5) | 0;
  let mixed = Math.imul(course.random ^ (course.random >>> 15), 1 | course.random);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
}

/** Returns how fast the runner goes at a point of the way, in pixels per second. */
export function speedAt(distance: number): number {
  const { length, speed } = COURSE;
  const share = Math.min(1, Math.max(0, distance / length));
  return speed.start + (speed.end - speed.start) * share;
}

/** Creates the empty slots of a course for a seed. Laying it out starts with {@link layCourse}. */
export function createCourse(seed: number): Course {
  return {
    things: Array.from({ length: THING_SLOTS }, () => ({ kind: -1, at: 0 })),
    stars: Array.from({ length: STAR_SLOTS }, () => ({ shown: 0, at: 0, height: 0 })),
    next: COURSE.firstAt,
    random: seed | 0,
  };
}

/** Starts a course anew for a seed, in the slots it has. */
export function resetCourse(course: Course, seed: number): void {
  for (const thing of course.things) thing.kind = -1;
  for (const star of course.stars) star.shown = 0;
  course.next = COURSE.firstAt;
  course.random = seed | 0;
}

/** Picks the kind of the next leftover: towers only on the second part of the way. */
function pickKind(course: Course, at: number): number {
  const kinds =
    at >= COURSE.length * COURSE.towersFrom ? THING_KINDS.length : THING_KINDS.length - 1;
  return Math.min(kinds - 1, Math.floor(draw(course) * kinds));
}

/** Puts a star into a free slot. Without one it stays away: a star is a gift, not a must. */
function placeStar(course: Course, at: number, height: number): void {
  const slot = course.stars.find((star) => star.shown === 0);
  if (!slot) return;
  slot.shown = 1;
  slot.at = at;
  slot.height = height;
}

/**
 * Lays the next leftover into a free slot, maybe a star above it and one in the gap behind it, and
 * finds where the one after it lies. Every leftover draws the same random numbers, so the course
 * does not depend on its slots. Returns false without a free slot: then it waits.
 */
function layNext(course: Course): boolean {
  const slot = course.things.find((thing) => thing.kind < 0);
  if (!slot) return false;
  const at = course.next;
  slot.kind = pickKind(course, at);
  slot.at = at;
  const speed = speedAt(at);
  const gap = speed * (SPACING.least + SPACING.spread * draw(course));
  const isStarAbove = draw(course) < STARS.aboveChance;
  const isStarInGap = draw(course) < STARS.gapChance && gap >= speed * SPACING.starGap;
  const { lowest, highest } = STARS.gapHeight;
  const gapHeight = lowest + (highest - lowest) * draw(course);
  if (isStarAbove) placeStar(course, at, STARS.aboveHeight);
  if (isStarInGap) placeStar(course, at + gap / 2, gapHeight);
  const next = at + gap;
  course.next = next > COURSE.length - COURSE.clearBeforeHome ? Infinity : next;
  return true;
}

/**
 * Lays the course ahead of the runner at `distance` and frees what lies behind it. Nothing is
 * created: leftovers and stars move through their slots.
 */
export function layCourse(course: Course, distance: number): void {
  for (const thing of course.things) {
    if (thing.kind >= 0 && thing.at < distance - BEHIND) thing.kind = -1;
  }
  for (const star of course.stars) {
    if (star.shown > 0 && star.at < distance - BEHIND) star.shown = 0;
  }
  while (course.next <= distance + AHEAD && layNext(course)) {
    // Lays one leftover after the other until the way ahead is full.
  }
}

/**
 * Lists the whole course of a seed at once, in order along the way: where each leftover lies and
 * which it is. For tests and for a player that knows the way, such as a check script.
 */
export function listCourse(seed: number): { at: number; kind: ThingKind }[] {
  const course = createCourse(seed);
  const laid: { at: number; kind: ThingKind }[] = [];
  for (let distance = 0; distance <= COURSE.length; distance += 1) {
    layCourse(course, distance);
    for (const thing of course.things) {
      const kind = THING_KINDS[thing.kind];
      const isNew = kind && !laid.some((known) => known.at === thing.at);
      if (isNew) laid.push({ at: thing.at, kind });
    }
  }
  return laid.sort((first, second) => first.at - second.at);
}
