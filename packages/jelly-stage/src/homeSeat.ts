/**
 * How the resident gets onto its seat and off it, as state stepped once per frame like a jelly in a
 * tower (`stacking.ts`), with the same physics (`leaping.ts`): it hops up in an arc when its seat
 * rises, lands with a squash, sinks into the cushion as far as its place wants, leans back, and kicks
 * off in a small hop when it gets up. When it hops and how high comes from the pure moment of its
 * life (`homeMoment.ts`), so this only makes the hop look like a hop. With reduced motion it glides
 * up and down instead. `jellies.ts` applies the pose.
 *
 * @module
 */

import type { HomeMoment } from "./homeMoment.ts";
import type { PerchPose } from "./stacking.ts";

import { kick, launch, stepLeaper, type Leaper } from "./leaping.ts";
import { STANDING } from "./stacking.ts";

/** A longer pause than this, like a hidden tab, puts the resident straight where it belongs. */
const SNAP_SECONDS = 0.25;
/** With reduced motion it glides to its seat this fast per second, as in a tower. */
const GLIDE_RATE = 10;
/** It leans back and sits up this fast per second. */
const LEAN_RATE = 5;
/** A seat this much higher than the last one is a hop, in jelly units. */
const RISE = 0.01;
/** The shadow fades out this many jelly heights over the floor, as in a tower. */
const SHADOW_FADE = 0.8;
/** Squash stays within this, negative is stretched, as in a tower. */
const SQUASH_RANGE = { min: -0.3, max: 0.42 } as const;

/** What the resident's seat remembers between frames. */
export interface HomeSeat extends Leaper {
  /** The seat it wanted in the last frame. */
  wanted: number;
  /** The last kick it made, so each one happens once. */
  kickAt: number;
  /** How far it leans back right now. */
  lean: number;
  /** It has not been stepped yet: it starts where it belongs, without a hop. */
  isNew: boolean;
  pose: PerchPose;
}

/** What {@link stepHomeSeat} needs of a frame. */
export interface SeatClock {
  /** Local time in seconds, for the physics. */
  time: number;
  /** Seconds since the last frame. */
  seconds: number;
  reducedMotion: boolean;
}

/** Creates the seat of a resident that has not been placed yet. */
export function createHomeSeat(): HomeSeat {
  return {
    height: 0,
    velocity: 0,
    airborne: false,
    squash: 0,
    squashVelocity: 0,
    level: 0,
    tower: null,
    wanted: 0,
    kickAt: Number.NEGATIVE_INFINITY,
    lean: 0,
    isNew: true,
    pose: { ...STANDING },
  };
}

/** Puts the resident where its moment wants it, at rest, without a hop. */
function snap(seat: HomeSeat, moment: HomeMoment): void {
  Object.assign(seat, {
    height: moment.seat,
    velocity: 0,
    airborne: false,
    squash: moment.squash,
    squashVelocity: 0,
    lean: moment.lean,
    isNew: false,
  });
}

/** Glides toward the seat with reduced motion: no hop, no bounce. */
function glide(seat: HomeSeat, moment: HomeMoment, seconds: number): void {
  const step = 1 - Math.exp(-GLIDE_RATE * seconds);
  seat.height += (moment.seat - seat.height) * step;
  Object.assign(seat, { velocity: 0, airborne: false, squashVelocity: 0 });
  seat.squash += (moment.squash - seat.squash) * step;
  seat.lean += (moment.lean - seat.lean) * step;
}

/** Hops: kicks off when the moment kicked, jumps when the seat rose, falls when it dropped. */
function hop(seat: HomeSeat, moment: HomeMoment, clock: SeatClock, jellyHeight: number): void {
  if (moment.kickAt > seat.kickAt) kick(seat, moment.kickSpeed, jellyHeight);
  if (moment.seat > seat.wanted + RISE) launch(seat, moment.seat - seat.height, jellyHeight);
  else if (moment.seat < seat.wanted - RISE) seat.airborne = true;
  const { time, seconds } = clock;
  const leap = {
    seat: moment.seat,
    load: moment.squash,
    isNewSeat: false,
    jellyHeight,
    time,
    seconds,
  };
  stepLeaper(seat, leap);
  seat.lean += (moment.lean - seat.lean) * (1 - Math.exp(-LEAN_RATE * seconds));
}

/** Writes the pose of the seat: how high it is, squashed and leaning back, and its shadow. */
function poseSeat(seat: HomeSeat, jellyHeight: number): PerchPose {
  const { pose } = seat;
  const squash = Math.min(SQUASH_RANGE.max, Math.max(SQUASH_RANGE.min, seat.squash));
  pose.rise = Math.max(0, seat.height);
  pose.stretch = 1 - squash;
  // Leaning back is a somersault backward, around the middle of the jelly.
  pose.flip = -seat.lean;
  pose.shadow = Math.max(0, 1 - pose.rise / (SHADOW_FADE * jellyHeight));
  return pose;
}

/** Moves the seat of the resident one frame on and returns how it sits. */
export function stepHomeSeat(
  seat: HomeSeat,
  moment: HomeMoment,
  clock: SeatClock,
  jellyHeight: number,
): PerchPose {
  if (seat.isNew || clock.seconds > SNAP_SECONDS) snap(seat, moment);
  else if (clock.reducedMotion) glide(seat, moment, clock.seconds);
  else hop(seat, moment, clock, jellyHeight);
  // A kick that came while it glided or snapped is done, it does not come late.
  seat.kickAt = moment.kickAt;
  seat.wanted = moment.seat;
  return poseSeat(seat, jellyHeight);
}
