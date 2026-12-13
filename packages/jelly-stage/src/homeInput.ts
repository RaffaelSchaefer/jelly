/**
 * What the page can ask the view about the home and tell it: which place lies under a point, where a
 * place shows on screen, where the resident goes, and what it does now. The view decides nothing by
 * itself: a click only sends the resident when the page says so (`StageView.sendResident`).
 *
 * @module
 */

import type { ArcadeReading } from "./homeArcade.ts";
import type { HomeGoal } from "./homeLife.ts";
import type { ScreenPoint } from "./lens.ts";
import type { HomePlaceKey } from "./livingRoomPlaces.ts";
import type { StagePoint } from "./types.ts";
import type { StageMemory } from "./viewMemory.ts";

import { castPickRay, readPickView } from "./floorPicking.ts";
import { HOME_ROOM, keepOnRug } from "./home.ts";
import { readArcade } from "./homeArcade.ts";
import { hitsScreen } from "./arcadeShot.ts";
import { findPlaceAnchor, pickPlace, type PlaceHit } from "./homePicking.ts";
import { sendResident, type Resident } from "./homeResident.ts";
import { bendToLens } from "./lens.ts";
import { isPlaceOpen } from "./livingRoomPlaces.ts";
import { isOwnAt } from "./overlay.ts";
import { isInFront, projectToScreen } from "./scene.ts";
import { toFloorPoint } from "./world.ts";

/** Where the page sends the resident: a place of its room, or a stage position on its rug, null for the middle. */
export type ResidentGoal = { place: HomePlaceKey } | { rug: StagePoint | null };

/** What the resident does at home, as the page reads it after every frame. */
export interface HomeReading {
  /** The place it is at, once it got there, null on its rug and on its way. */
  place: HomePlaceKey | null;
  /** The place it heads for or is at, null for its rug. */
  heading: HomePlaceKey | null;
  lampOn: boolean;
  /** The place under the pointer, null for none or while the own jelly is in front. */
  hovered: HomePlaceKey | null;
  /** The game of the arcade cabinet, null until the room is there. */
  arcade: ArcadeReading | null;
}

/** A finger also hits a place this far beside the point, in these directions. */
const REACH_DIRECTIONS = 8;

/** Returns the place under a point in CSS pixels, null for none. */
function pickAt(memory: StageMemory, point: ScreenPoint): PlaceHit | null {
  const view = readPickView(memory.options.canvas, memory.lens);
  if (view.size.width === 0 || view.size.height === 0) return null;
  const winter = memory.home.home?.winter === true;
  return pickPlace(castPickRay(memory.stage.camera, point, view), winter);
}

/**
 * Returns the place at a point in CSS pixels, null for none and outside the home. With `reach` a
 * point that many pixels beside a place still counts, for a finger.
 */
export function placeAt(memory: StageMemory, point: ScreenPoint, reach = 0): HomePlaceKey | null {
  if (!memory.home.home) return null;
  let nearest = pickAt(memory, point);
  for (let index = 0; !nearest && reach > 0 && index < REACH_DIRECTIONS; index++) {
    const angle = (index / REACH_DIRECTIONS) * 2 * Math.PI;
    const beside = { x: point.x + reach * Math.cos(angle), y: point.y + reach * Math.sin(angle) };
    nearest = pickAt(memory, beside);
  }
  return nearest?.place ?? null;
}

/**
 * Reports whether a point in CSS pixels lies on the screen of the arcade, its bezel included, false
 * outside the home. With `reach` a point that many pixels beside it still counts, for a finger.
 */
export function isOnArcadeScreen(memory: StageMemory, point: ScreenPoint, reach = 0): boolean {
  if (!memory.home.home) return false;
  const view = readPickView(memory.options.canvas, memory.lens);
  if (view.size.width === 0 || view.size.height === 0) return false;
  const meets = (at: ScreenPoint) => hitsScreen(castPickRay(memory.stage.camera, at, view));
  if (meets(point)) return true;
  for (let index = 0; reach > 0 && index < REACH_DIRECTIONS; index++) {
    const angle = (index / REACH_DIRECTIONS) * 2 * Math.PI;
    if (meets({ x: point.x + reach * Math.cos(angle), y: point.y + reach * Math.sin(angle) })) {
      return true;
    }
  }
  return false;
}

/** Finds the place under the pointer for this frame. The own jelly in front takes the click. */
export function hoverPlace(memory: StageMemory): void {
  const { pointer, home } = memory;
  const isFree = pointer !== null && home.home !== null && !isOwnAt(memory, pointer);
  home.hovered = isFree ? placeAt(memory, pointer) : null;
}

/**
 * Returns where the top of a place shows on screen in CSS pixels, the middle of the top of its first
 * box, null when it is not in view. A point just below it picks the place.
 */
export function locatePlace(memory: StageMemory, place: HomePlaceKey): ScreenPoint | null {
  const anchor = findPlaceAnchor(place);
  const { camera } = memory.stage;
  const { home } = memory.home;
  if (!home || !isPlaceOpen(place, home.winter === true) || !isInFront(camera, anchor)) return null;
  const { size, lensStrength } = readPickView(memory.options.canvas, memory.lens);
  return bendToLens(projectToScreen(camera, anchor, size), size, lensStrength);
}

/** Returns where a goal of the page leads on the floor: a spot beside the rug moves onto it. */
function toHomeGoal(goal: ResidentGoal): HomeGoal {
  if ("place" in goal) return goal;
  return { rug: goal.rug && keepOnRug(toFloorPoint(goal.rug, HOME_ROOM)) };
}

/**
 * Sends the resident somewhere, as the page asks. Outside the home it does nothing, nor to a place
 * out of season.
 */
export function sendHome(memory: StageMemory, goal: ResidentGoal): void {
  const playerId = memory.home.players[0]?.id;
  const { home } = memory.home;
  if (!home || playerId === undefined) return;
  const winter = home.winter === true;
  if ("place" in goal && !isPlaceOpen(goal.place, winter)) return;
  const { resident } = memory.home;
  const clock = { time: Date.now(), reducedMotion: memory.reducedMotion, winter };
  sendResident(resident, playerId, toHomeGoal(goal), clock);
}

/** Returns what the resident does now, null outside the home. */
export function readHome(memory: StageMemory): HomeReading | null {
  if (!memory.home.home) return null;
  const { moment }: Resident = memory.home.resident;
  return {
    place: moment.place,
    heading: moment.heading,
    lampOn: moment.lampOn,
    hovered: memory.home.hovered,
    arcade: readArcade(memory.home),
  };
}
