/**
 * The ways of the resident through its living room, as numbers without three.js: one leg goes from
 * where it is, a place or a spot on the floor, to where it goes next. It hops off its seat, walks from
 * door to door through the open middle ({@link HOME_CORE}), hops onto its new seat or stops at its
 * spot. The leg is a move of the stage, so it walks like every jelly, and it says when it hops, so
 * `homeSeat.ts` lifts it in time. `homeLife.ts` decides which leg runs when.
 *
 * @module
 */

import type { StageMove } from "./types.ts";
import type { FloorPoint } from "./world.ts";

import { HOME_ROOM } from "./home.ts";
import { measureFall, measureJump } from "./leaping.ts";
import { HOME_CORE, ROOM_PLACES, type HomePlaceKey } from "./livingRoomPlaces.ts";
import { fromFloorPoint, measureDistance } from "./world.ts";

/**
 * From the feet to the top of the head, in jelly units: `JELLY_HEIGHT` of `jellies.ts`, which this
 * module cannot import without three.js. `homeSeat.test.ts` keeps both the same.
 */
export const JELLY_TALL = 2.33;
/** Jelly units per second, as the resident wanders on its rug. */
export const HOME_SPEED = 1.3;
/** Sent somewhere by the page, it hurries a little: jelly units per second. */
export const HURRY_SPEED = 2;
/** Getting off a seat is a small hop, this many jelly heights per second up. */
export const HOP_OFF_SPEED = 2.2;
/** The kind of move the stage plays as an ordinary walk at home. */
const HOME_WALK = "home";
/** Closer than this, two points of a way count as one. */
const SAME_POINT = 1e-3;

/** Where the resident is between two legs: at a place, or on the floor. */
export type HomeStay =
  | { place: HomePlaceKey }
  /**
   * On the floor. `edge` names the place whose way from its door it stands on, outside the open
   * middle: from there it goes back through that door, unless it heads for that very place.
   */
  | { spot: FloorPoint; edge?: HomePlaceKey };

/** One leg of the resident's life at home, all times in milliseconds of the clock. */
export interface HomeLeg {
  from: HomeStay;
  to: HomeStay;
  /** The walk of the leg, hops included. Without a way it stays where it is. */
  move: StageMove;
  startAt: number;
  /** When it has hopped off its seat and stands on the floor. */
  offAt: number;
  /** When it passes the door of the place it left, and the door of the place it heads for. */
  outAt: number;
  inAt: number;
  /** When it hops onto its new seat, and when it is there: landed, or standing at its spot. */
  onAt: number;
  arriveAt: number;
}

/** Reports whether a stay is a place, and which. */
export function placeOf(stay: HomeStay): HomePlaceKey | null {
  return "place" in stay ? stay.place : null;
}

/** Returns the height of the seat of a place, 0 for a place on the floor and for the floor. */
export function seatOf(stay: HomeStay): number {
  const place = placeOf(stay);
  return place ? ROOM_PLACES[place].spot.y : 0;
}

/** Reports whether a point lies in the open middle of the room. */
export function isInCore(point: FloorPoint): boolean {
  const { minX, maxX, minZ, maxZ } = HOME_CORE;
  const slack = SAME_POINT;
  return (
    point.x >= minX - slack &&
    point.x <= maxX + slack &&
    point.z >= minZ - slack &&
    point.z <= maxZ + slack
  );
}

/** Returns where a stay stands on the floor: the spot of a place, or its spot on the floor. */
export function locateStay(stay: HomeStay): FloorPoint {
  const place = placeOf(stay);
  if (!place) return (stay as { spot: FloorPoint }).spot;
  const { x, z } = ROOM_PLACES[place].spot;
  return { x, z };
}

/** Returns how long hopping onto a seat this high takes, in milliseconds, 0 on the floor. */
export function measureHopOn(seat: number): number {
  return seat > 0 ? Math.round(measureJump(seat, JELLY_TALL) * 1000) : 0;
}

/** Returns how long hopping off a seat this high takes, in milliseconds, 0 on the floor. */
export function measureHopOff(seat: number): number {
  return seat > 0 ? Math.round(measureFall(seat, HOP_OFF_SPEED, JELLY_TALL) * 1000) : 0;
}

/** The points the resident walks through from the floor under its first stay, with their doors. */
interface Way {
  points: FloorPoint[];
  /** How many points lie before the door it leaves through, and before the door it enters by. */
  outIndex: number;
  inIndex: number;
}

/** Returns the way out of a stay: where its walk starts and the door it leaves through, if any. */
function leave(from: HomeStay, to: HomeStay): FloorPoint[] {
  const place = placeOf(from);
  if (place) {
    const { approach, door } = ROOM_PLACES[place];
    return isInCore(approach) ? [approach] : [approach, door];
  }
  const { spot, edge } = from as { spot: FloorPoint; edge?: HomePlaceKey };
  return edge && edge !== placeOf(to) ? [spot, ROOM_PLACES[edge].door] : [spot];
}

/** Returns the way into a stay: the door it enters by, if any, and where its walk ends. */
function enter(from: HomeStay, to: HomeStay): FloorPoint[] {
  const place = placeOf(to);
  if (!place) return [locateStay(to)];
  const { approach, door } = ROOM_PLACES[place];
  const isOnItsEdge = "edge" in from && from.edge === place;
  return isInCore(approach) || isOnItsEdge ? [approach] : [door, approach];
}

/** Returns the way between two stays, without repeated points. */
function findWay(from: HomeStay, to: HomeStay): Way {
  const out = leave(from, to);
  const into = enter(from, to);
  const points: FloorPoint[] = [];
  for (const point of [...out, ...into]) {
    const last = points.at(-1);
    if (!last || measureDistance(last, point) > SAME_POINT) points.push(point);
  }
  return {
    points,
    outIndex: Math.min(out.length, points.length) - 1,
    inIndex: Math.max(0, points.length - into.length),
  };
}

/** A point of a move: where, in stage percent, and when, in milliseconds after its start. */
function stamp(point: FloorPoint, t: number) {
  return { ...fromFloorPoint(point, HOME_ROOM), t };
}

/** Returns the times the walk passes each point of a way, after it starts at `begin`. */
function timeWay(points: FloorPoint[], begin: number, speed: number): number[] {
  let time = begin;
  return points.map((point, index) => {
    const before = points[index - 1];
    if (before) time += Math.round((measureDistance(before, point) / speed) * 1000);
    return time;
  });
}

/**
 * Plans a leg from one stay to another, starting `at` a time, walking at `speed` ({@link HOME_SPEED}
 * when left out). A leg from a place to the same place goes nowhere: the resident stays and is there
 * at once.
 */
export function planLeg(
  playerId: number,
  from: HomeStay,
  to: HomeStay,
  start: { at: number; speed?: number },
): HomeLeg {
  const { at: startAt, speed = HOME_SPEED } = start;
  const move: StageMove = {
    player_id: playerId,
    kind: HOME_WALK,
    start_at: startAt,
    stack_level: 0,
    points: [],
  };
  const isStay = placeOf(from) !== null && placeOf(from) === placeOf(to);
  if (isStay) {
    move.points.push(stamp(locateStay(to), 0));
    const at = startAt;
    return { from, to, move, startAt, offAt: at, outAt: at, inAt: at, onAt: at, arriveAt: at };
  }
  const off = measureHopOff(seatOf(from));
  const way = findWay(from, to);
  const times = timeWay(way.points, off, speed);
  if (off > 0) move.points.push(stamp(locateStay(from), 0));
  way.points.forEach((point, index) => move.points.push(stamp(point, times[index] ?? off)));
  const walked = times.at(-1) ?? off;
  const on = measureHopOn(seatOf(to));
  if (on > 0) move.points.push(stamp(locateStay(to), walked + on));
  return {
    from,
    to,
    move,
    startAt,
    offAt: startAt + off,
    outAt: startAt + (times[way.outIndex] ?? off),
    inAt: startAt + (times[way.inIndex] ?? walked),
    onAt: startAt + walked,
    arriveAt: startAt + walked + on,
  };
}
