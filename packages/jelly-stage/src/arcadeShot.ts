/**
 * The camera shot onto the screen of the arcade cabinet, while a game plays at home: the camera flies
 * from the map onto the screen and back to the map when the game ends. It looks down over the head
 * of the resident, who stands at the controls right in front of the screen, so the jelly plays along
 * at the bottom of the picture without covering the game. The poses are those of the news camera
 * (`newsCamera.ts`) and go onto the camera the same way. `cameraControls.ts` runs the shot, and a
 * hand on the camera drops it at once, as it drops the news camera.
 *
 * @module
 */

import type { PerspectiveCamera } from "three";

import type { PickRay } from "./homePicking.ts";
import type { NewsPose, NewsView } from "./newsCamera.ts";
import type { ScenePoint } from "./world.ts";

import { ARCADE_SCREEN } from "./livingRoomPlaces.ts";
import { aimFrom, blendPoses, easeInOut, measureSpan, projectNews } from "./newsCamera.ts";

/**
 * How the shot looks at the screen: from this many degrees above it and this far away, in jelly
 * units, so the screen fills this share of the band the page leaves free in height, or this share of
 * the width, whichever comes first. The flight there and back takes this many seconds.
 */
export const SCREEN_SHOT = { elevation: 30, distance: 3.6, fill: 0.76, widest: 0.92, seconds: 1.1 };
/** A press this close beside the screen, in jelly units, still counts as on it: its bezel. */
const SCREEN_MARGIN = 0.12;
/** The field of view the shot is measured with first, in degrees. */
const TRIAL_FOV = 20;
const DEGREE = Math.PI / 180;

/** Where the shot is: on the screen or on its way there, on its way back, or off. */
export interface ScreenShot {
  /** Where it heads: the screen, back to the map, null while the map has the camera. */
  goal: "screen" | "map" | null;
  /** The pose the flight set off from. */
  from: NewsPose;
  /** Seconds since it set off. */
  time: number;
}

/** Creates a shot that is off. */
export function createScreenShot(): ScreenShot {
  const origin = { x: 0, y: 0, z: 0 };
  return { goal: null, from: { position: origin, target: origin, fov: 30, lift: 0 }, time: 0 };
}

/** Returns the middle of the screen and the way out of it along the floor, of length 1. */
function findFacing(): { middle: ScenePoint; out: { x: number; z: number } } {
  const [lowLeft, lowRight, , highLeft] = ARCADE_SCREEN as [
    ScenePoint,
    ScenePoint,
    ScenePoint,
    ScenePoint,
  ];
  const sum = ARCADE_SCREEN.reduce((total, corner) => ({
    x: total.x + corner.x,
    y: total.y + corner.y,
    z: total.z + corner.z,
  }));
  const middle = { x: sum.x / 4, y: sum.y / 4, z: sum.z / 4 };
  const across = { x: lowRight.x - lowLeft.x, z: lowRight.z - lowLeft.z };
  const up = { x: highLeft.x - lowLeft.x, y: highLeft.y - lowLeft.y, z: highLeft.z - lowLeft.z };
  // The normal of the screen, across times up, seen from above.
  const out = { x: -across.z * up.y, z: across.x * up.y };
  const length = Math.hypot(out.x, out.z);
  return { middle, out: { x: out.x / length, z: out.z / length } };
}

/**
 * Returns the pose of the shot for a picture: above and in front of the screen, looking at its
 * middle, which sits in the middle of the free band, as wide as the screen needs to fill it.
 */
export function planScreenShot(view: NewsView): NewsPose {
  const { middle, out } = findFacing();
  const { elevation, distance, fill, widest } = SCREEN_SHOT;
  const flat = Math.cos(elevation * DEGREE) * distance;
  const position = {
    x: middle.x + out.x * flat,
    y: middle.y + Math.sin(elevation * DEGREE) * distance,
    z: middle.z + out.z * flat,
  };
  const look = { fov: TRIAL_FOV, across: 0, down: 0.5 };
  const trial = aimFrom(position, middle, look, view);
  let high = 0;
  let wide = 0;
  for (const corner of ARCADE_SCREEN) {
    const seen = projectNews(trial, corner, view.aspect);
    high = Math.max(high, Math.abs(seen.y - 2 * trial.lift));
    wide = Math.max(wide, Math.abs(seen.x));
  }
  // The picture of a pose shrinks with the tangent of half its field of view.
  const band = Math.max(0.1, view.bottom - view.top);
  const grow = Math.max(high / (fill * band), wide / widest);
  const fov = (2 * Math.atan(measureSpan(TRIAL_FOV) * grow)) / DEGREE;
  return aimFrom(position, middle, { ...look, fov }, view);
}

/** Returns the difference of two points, or the dot product of two directions. */
function minus(first: ScenePoint, second: ScenePoint): ScenePoint {
  return { x: first.x - second.x, y: first.y - second.y, z: first.z - second.z };
}
function dot(first: ScenePoint, second: ScenePoint): number {
  return first.x * second.x + first.y * second.y + first.z * second.z;
}

/**
 * Reports whether a ray meets the screen of the arcade, its bezel included. The screen is a
 * rectangle, so the hit splits into a share along its bottom edge and one up its side.
 */
export function hitsScreen(ray: PickRay): boolean {
  const [lowLeft, lowRight, , highLeft] = ARCADE_SCREEN as [
    ScenePoint,
    ScenePoint,
    ScenePoint,
    ScenePoint,
  ];
  const across = minus(lowRight, lowLeft);
  const up = minus(highLeft, lowLeft);
  const normal = {
    x: across.y * up.z - across.z * up.y,
    y: across.z * up.x - across.x * up.z,
    z: across.x * up.y - across.y * up.x,
  };
  const facing = dot(normal, ray.direction);
  if (Math.abs(facing) < 1e-9) return false;
  const reach = dot(normal, minus(lowLeft, ray.origin)) / facing;
  if (reach <= 0) return false;
  const { origin, direction } = ray;
  const hit = {
    x: origin.x + direction.x * reach,
    y: origin.y + direction.y * reach,
    z: origin.z + direction.z * reach,
  };
  const offset = minus(hit, lowLeft);
  const width = Math.sqrt(dot(across, across));
  const height = Math.sqrt(dot(up, up));
  const along = dot(offset, across) / width;
  const rise = dot(offset, up) / height;
  const isAlong = along >= -SCREEN_MARGIN && along <= width + SCREEN_MARGIN;
  return isAlong && rise >= -SCREEN_MARGIN && rise <= height + SCREEN_MARGIN;
}

/**
 * Returns the pose a camera has now, with its zoom folded into its field of view, so the shot sets
 * off from exactly the picture the map shows.
 */
export function readCameraPose(camera: PerspectiveCamera): NewsPose {
  const elements = camera.matrixWorld.elements;
  const forward = { x: -(elements[8] ?? 0), y: -(elements[9] ?? 0), z: -(elements[10] ?? 1) };
  const { x, y, z } = camera.position;
  // Any point ahead will do: the one on the floor keeps the flight steady.
  const reach = forward.y < -0.05 ? y / -forward.y : 10;
  const target = { x: x + forward.x * reach, y: y + forward.y * reach, z: z + forward.z * reach };
  const fov = (2 * Math.atan(measureSpan(camera.fov) / camera.zoom)) / DEGREE;
  const { view } = camera;
  const lift = view?.enabled ? view.offsetY / view.fullHeight : 0;
  return { position: { x, y, z }, target, fov, lift };
}

/** Sets a shot off toward a goal, from where the camera is now. */
export function aimShot(shot: ScreenShot, goal: "screen" | "map", camera: PerspectiveCamera): void {
  shot.from = readCameraPose(camera);
  shot.goal = goal;
  shot.time = 0;
}

/**
 * Moves a shot one frame on and returns the pose of the camera now, on its way to `to`. With reduced
 * motion it is there at once.
 */
export function stepScreenShot(
  shot: ScreenShot,
  frame: { seconds: number; reducedMotion: boolean },
  to: NewsPose,
): NewsPose {
  shot.time = frame.reducedMotion ? SCREEN_SHOT.seconds : shot.time + frame.seconds;
  return blendPoses(shot.from, to, easeInOut(shot.time / SCREEN_SHOT.seconds));
}

/** Reports whether a shot has arrived where it heads. */
export function hasShotArrived(shot: ScreenShot): boolean {
  return shot.time >= SCREEN_SHOT.seconds;
}
