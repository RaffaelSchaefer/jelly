/**
 * What the resident does at one moment of a leg (`homePaths.ts`), as numbers without three.js: the
 * seat it wants under its feet, how it squashes and leans there, when it last kicked off, what it
 * looks at, and the gesture it plays at its place. `homeSeat.ts` turns the seat and the kicks into
 * hops, `homeView.ts` hands the rest to the jellies and the room.
 *
 * @module
 */

import type { EmoteKey } from "@jelly/scene/emotes";

import type { HomeTurn } from "./homeLife.ts";
import type { FloorPoint } from "./world.ts";

import { findStomp, readLamp, STOMP_SPEED } from "./homeLife.ts";
import { HOP_OFF_SPEED, placeOf, seatOf } from "./homePaths.ts";
import { ROOM_PLACES, type HomePlaceKey } from "./livingRoomPlaces.ts";

/** The resident at one moment of its life at home. */
export interface HomeMoment {
  /** How high the seat it wants under its feet is right now, 0 on the floor. */
  seat: number;
  /** How much it squashes and how far it leans back on it. */
  squash: number;
  lean: number;
  /** When it last kicked off up to now, hopping off its seat or onto the switch of the lamp. */
  kickAt: number;
  /** How fast that kick throws it up, in jelly heights per second. */
  kickSpeed: number;
  /** What it looks at, null: into the camera, as everywhere on the stage. */
  look: FloorPoint | null;
  /** The place it is at, once it got there, null on its way and on the rug. */
  place: HomePlaceKey | null;
  /** The place it heads for or is at, null for the rug. */
  heading: HomePlaceKey | null;
  lampOn: boolean;
  /** The gesture it plays now, null for none. */
  beat: HomeBeat | null;
}

/** A gesture at a place, again and again while the resident stays. */
interface BeatRule {
  key: EmoteKey;
  /** How long after it got there the gesture first plays, how long it lasts and how often. */
  afterMs: number;
  seconds: number;
  everyMs: number;
}

/** A gesture playing now: which one, since when and for how long. */
export interface HomeBeat {
  key: EmoteKey;
  startedAt: number;
  seconds: number;
}

/** What the resident does at each place, besides being there. */
const BEATS: Partial<Record<HomePlaceKey, readonly BeatRule[]>> = {
  // Something funny on the TV.
  couch: [{ key: "laugh", afterMs: 7000, seconds: 3, everyMs: 19_000 }],
  // A game on the TV, and now and then it wins.
  beanbag: [{ key: "cheer", afterMs: 6000, seconds: 3, everyMs: 17_000 }],
  // Coding or gaming at the desk: it thinks, and now and then it cheers.
  chair: [
    { key: "think", afterMs: 4000, seconds: 3, everyMs: 22_000 },
    { key: "cheer", afterMs: 15_000, seconds: 3, everyMs: 22_000 },
  ],
  // The arcade's attract mode is over, it plays and cheers.
  arcade: [{ key: "cheer", afterMs: 5000, seconds: 3, everyMs: 12_000 }],
  // It waves at the moon.
  window: [{ key: "wave", afterMs: 3500, seconds: 3, everyMs: 16_000 }],
  // A nap in front of the TV.
  pouf: [{ key: "sleep", afterMs: 7000, seconds: 14, everyMs: 28_000 }],
  // It cuddles the plush jelly.
  plush: [{ key: "love", afterMs: 2500, seconds: 3, everyMs: 12_000 }],
  // It looks up at the tree of December, and now and then its star makes it cheer.
  tree: [{ key: "cheer", afterMs: 4000, seconds: 3, everyMs: 15_000 }],
};

/** Creates a moment to write into, so reading one every frame allocates nothing. */
export function createMoment(): HomeMoment {
  return {
    seat: 0,
    squash: 0,
    lean: 0,
    kickAt: Number.NEGATIVE_INFINITY,
    kickSpeed: 0,
    look: null,
    place: null,
    heading: null,
    lampOn: true,
    beat: null,
  };
}

/** Returns the gesture playing at a place `since` milliseconds after the resident got there. */
function findBeat(place: HomePlaceKey, arriveAt: number, time: number, beat: HomeBeat): boolean {
  for (const rule of BEATS[place] ?? []) {
    const since = time - arriveAt - rule.afterMs;
    if (since < 0) continue;
    const round = Math.floor(since / rule.everyMs);
    if (since - round * rule.everyMs >= rule.seconds * 1000) continue;
    beat.key = rule.key;
    beat.startedAt = arriveAt + rule.afterMs + round * rule.everyMs;
    beat.seconds = rule.seconds;
    return true;
  }
  return false;
}

/** Sets when the resident last kicked off: off its seat at the start, onto the lamp's switch. */
function readKick(turn: HomeTurn, time: number, moment: HomeMoment): void {
  const { leg } = turn;
  const stomp = findStomp(leg);
  moment.kickAt = Number.NEGATIVE_INFINITY;
  if (stomp !== null && time >= stomp) {
    moment.kickAt = stomp;
    moment.kickSpeed = STOMP_SPEED;
  } else if (leg.offAt > leg.startAt && time >= leg.startAt) {
    moment.kickAt = leg.startAt;
    moment.kickSpeed = HOP_OFF_SPEED;
  }
}

/**
 * Reads the resident at a time of its leg into `moment`. `beat` is the gesture to fill when one
 * plays, so the moment keeps the same object.
 */
export function readMoment(turn: HomeTurn, time: number, moment: HomeMoment, beat: HomeBeat): void {
  const { leg } = turn;
  const heading = placeOf(leg.to);
  const place = time >= leg.arriveAt ? heading : null;
  moment.seat = time >= leg.onAt ? seatOf(leg.to) : time < leg.startAt ? seatOf(leg.from) : 0;
  readPlace(place, moment);
  moment.heading = heading;
  moment.lampOn = readLamp(turn, time);
  readKick(turn, time, moment);
  moment.beat = place && findBeat(place, leg.arriveAt, time, beat) ? beat : null;
}

/** Sets how the resident sits at the place it got to, null on its way and on the rug. */
function readPlace(place: HomePlaceKey | null, moment: HomeMoment): void {
  const room = place && ROOM_PLACES[place];
  moment.place = place;
  moment.squash = room ? room.squash : 0;
  moment.lean = room ? room.lean : 0;
  moment.look = room ? room.look : null;
}
