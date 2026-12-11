/**
 * The life of the resident in its living room, as a pure rule without three.js: what it does at a
 * moment depends only on the clock and on the last wish of the page, like a walk of the server, so it
 * needs nothing kept between frames.
 *
 * By itself it lives in cycles ({@link LIFE}): it wanders on its rug and now and then goes to a place,
 * sits there a while and comes back. A wish of the page (`StageView.sendResident`) sends it to a place
 * or onto the rug at once. It stays there for a quiet while, then its own life takes over again from
 * where the wish left it. With reduced motion it has no life of its own: it stays where it is sent,
 * and without a wish in the middle of its rug. Only a wish to the lamp switches the lamp. In winter
 * its own life also visits the tree of December, the rest of the year it does not know it.
 *
 * @module
 */

import type { FloorPoint } from "./world.ts";

import { findHomeSpot, findWanderSpot, HOME_ROOM } from "./home.ts";
import {
  HURRY_SPEED,
  isInCore,
  JELLY_TALL,
  placeOf,
  planLeg,
  type HomeLeg,
  type HomeStay,
} from "./homePaths.ts";
import { measureFall } from "./leaping.ts";
import { listHomePlaces, ROOM_PLACES, type HomePlaceKey } from "./livingRoomPlaces.ts";
import { calculateRandomValue } from "./random.ts";
import { findMovePosition } from "./walking.ts";

/**
 * The rhythm of the resident's own life: a stretch on the rug, `stretches` of them a cycle. From
 * `visitFrom` on, a cycle may be a visit to a place instead, with this chance. After a wish it waits
 * `quietMs` before its own life takes over again.
 */
export const LIFE = {
  stretchMs: 14_000,
  stretches: 5,
  visitFrom: 2,
  visitChance: 0.6,
  quietMs: 75_000,
  seed: 0x6c696665,
};

/**
 * The places it goes to by itself, all year and in winter. The lamp only switches when the page
 * asks. With the tree the list is one longer, so the same draw may pick another place in December.
 */
const OWN_PLACES = {
  allYear: listHomePlaces(false).filter((place) => !ROOM_PLACES[place].switchesLamp),
  winter: listHomePlaces(true).filter((place) => !ROOM_PLACES[place].switchesLamp),
};

/** What the page asks for: a place, or a spot on the rug, null for its middle. */
export type HomeGoal = { place: HomePlaceKey } | { rug: FloorPoint | null };

/** How the resident lives: whether motion is reduced, and whether it is winter, with the tree. */
export interface LifeMode {
  reducedMotion: boolean;
  winter?: boolean;
}

/** The moment a wish is made: the clock in milliseconds, and how the resident lives. */
export interface LifeClock extends LifeMode {
  time: number;
}

/** A wish of the page, with where the resident was when it set off. */
export interface HomeWish {
  /** When it sets off: at the wish, or after the hop it was in then. */
  at: number;
  from: HomeStay;
  to: HomeStay;
  /** Whether the lamp burned when it set off. */
  lampOn: boolean;
  /** What it did until `at`: the wish before, or null for its own life. */
  before: HomeWish | null;
}

/** A leg of the resident's life and whether the lamp burned when it began. */
export interface HomeTurn {
  leg: HomeLeg;
  lampOn: boolean;
  /** Names the leg: the same key, the same leg, so a view can keep what it built for it. */
  key: string;
}

/** The middle of the rug, where a resident without a life of its own stands. */
function rugMiddle(): HomeStay {
  return { spot: findHomeSpot() };
}

/** Writes a stay as text, for the key of a leg. */
function nameStay(stay: HomeStay): string {
  const place = placeOf(stay);
  if (place) return place;
  const { spot } = stay as { spot: FloorPoint };
  return `${spot.x.toFixed(3)},${spot.z.toFixed(3)}`;
}

/** Returns where the resident's own life puts it in a stretch, and since when it is there. */
function findOwnStay(
  playerId: number,
  stretch: number,
  winter: boolean,
): { stay: HomeStay; since: number } {
  const { stretchMs, stretches, visitFrom, visitChance, seed } = LIFE;
  const cycle = Math.floor(stretch / stretches);
  const slot = stretch - cycle * stretches;
  const visits = calculateRandomValue(playerId, seed + 2 * cycle) < visitChance;
  if (visits && slot >= visitFrom) {
    const pick = calculateRandomValue(playerId, seed + 2 * cycle + 1);
    const places = winter ? OWN_PLACES.winter : OWN_PLACES.allYear;
    const place = places[Math.floor(pick * places.length)] ?? places[0]!;
    return { stay: { place }, since: (cycle * stretches + visitFrom) * stretchMs };
  }
  return { stay: { spot: findWanderSpot(playerId, stretch) }, since: stretch * stretchMs };
}

/** Returns the leg of the resident's own life at a time: from its last stay to the one now. */
function planOwnTurn(playerId: number, time: number, lampOn: boolean, winter: boolean): HomeTurn {
  const now = findOwnStay(playerId, Math.floor(time / LIFE.stretchMs), winter);
  const before = findOwnStay(playerId, Math.floor((now.since - 1) / LIFE.stretchMs), winter);
  const leg = planLeg(playerId, before.stay, now.stay, { at: now.since });
  return { leg, lampOn, key: `own:${now.since}` };
}

/** Returns when the resident's own life takes over again after a wish, at the start of a stretch. */
export function findWishEnd(wish: HomeWish): number {
  return Math.ceil((wish.at + LIFE.quietMs) / LIFE.stretchMs) * LIFE.stretchMs;
}

/** At the lamp the resident stomps on its switch this long after it got there. */
export const LAMP_STOMP_MS = 450;
/** The stomp is a small hop, this many jelly heights per second up. */
export const STOMP_SPEED = 2;
/** The lamp switches when the stomp lands, this long after it began. */
const STOMP_LANDS_MS = Math.round(measureFall(0, STOMP_SPEED, JELLY_TALL) * 1000);

/** Returns when the resident stomps during a leg, null when the leg does not end at the lamp. */
export function findStomp(leg: HomeLeg): number | null {
  const place = placeOf(leg.to);
  return place && ROOM_PLACES[place].switchesLamp ? leg.arriveAt + LAMP_STOMP_MS : null;
}

/** Returns whether the lamp burns at a time: a leg to the lamp switches it when the stomp lands. */
export function readLamp(turn: HomeTurn, time: number): boolean {
  const stomp = findStomp(turn.leg);
  const switched = stomp !== null && time >= stomp + STOMP_LANDS_MS;
  return switched ? !turn.lampOn : turn.lampOn;
}

/**
 * Returns the leg of the resident at a time, for the last wish of the page, null for none yet. With
 * reduced motion it has no life of its own.
 */
export function planTurn(
  playerId: number,
  wish: HomeWish | null,
  time: number,
  mode: LifeMode,
): HomeTurn {
  const { reducedMotion } = mode;
  const winter = mode.winter === true;
  if (!wish) {
    if (!reducedMotion) return planOwnTurn(playerId, time, true, winter);
    const still = rugMiddle();
    return { leg: planLeg(playerId, still, still, { at: 0 }), lampOn: true, key: "still" };
  }
  if (time < wish.at) return planTurn(playerId, wish.before, time, mode);
  // Sent by the page, it hurries.
  const leg = planLeg(playerId, wish.from, wish.to, { at: wish.at, speed: HURRY_SPEED });
  const wished = { leg, lampOn: wish.lampOn, key: `wish:${wish.at}:${nameStay(wish.to)}` };
  const end = findWishEnd(wish);
  if (reducedMotion || time < end) return wished;
  const lampOn = readLamp(wished, end);
  const own = planOwnTurn(playerId, time, lampOn, winter);
  if (own.leg.startAt > end) return own;
  // The first leg of its own life starts where the wish left it.
  const back = planLeg(playerId, wish.to, own.leg.to, { at: end });
  return { leg: back, lampOn, key: `back:${wished.key}:${own.key}` };
}

/** Returns the place a leg's way from or to a door passes at a time, outside the open middle. */
function findEdge(leg: HomeLeg, time: number): HomePlaceKey | null {
  if (time < leg.outAt) return placeOf(leg.from);
  return time > leg.inAt ? placeOf(leg.to) : null;
}

/**
 * Returns where the resident is at a time of a leg, as a stay a new leg can start from, and when it
 * can set off: at once, or after the hop it is in.
 */
function locateResident(leg: HomeLeg, time: number): { stay: HomeStay; at: number } {
  if (time >= leg.arriveAt) return { stay: leg.to, at: time };
  if (time >= leg.onAt) return { stay: leg.to, at: leg.arriveAt };
  const at = Math.max(time, leg.offAt);
  const spot = findMovePosition(leg.move, at, HOME_ROOM);
  const edge = isInCore(spot) ? null : findEdge(leg, at);
  return { stay: edge ? { spot, edge } : { spot }, at };
}

/** Returns where a goal of the page leads: a place, or a spot on the rug. */
function toStay(goal: HomeGoal): HomeStay {
  if ("place" in goal) return { place: goal.place };
  return goal.rug ? { spot: goal.rug } : rugMiddle();
}

/**
 * Makes a wish of the page at a time: the resident sets off from where it is now, after the hop it
 * is in. A wish for the place it is still heading to keeps the wish it follows.
 */
export function makeWish(
  playerId: number,
  last: HomeWish | null,
  goal: HomeGoal,
  clock: LifeClock,
): HomeWish {
  const { time } = clock;
  const turn = planTurn(playerId, last, time, clock);
  const heading = placeOf(turn.leg.to);
  const isOnItsWay = time < turn.leg.arriveAt && turn.key.startsWith("wish:");
  if (last && isOnItsWay && "place" in goal && goal.place === heading) return last;
  const { stay, at } = locateResident(turn.leg, time);
  // Older wishes only count while a hop finishes, so the chain stays one long.
  const before = last && time >= last.at ? { ...last, before: null } : last;
  return { at, from: stay, to: toStay(goal), lampOn: readLamp(turn, at), before };
}
