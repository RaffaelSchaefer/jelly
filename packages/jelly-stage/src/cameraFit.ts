/**
 * How the camera of the stage fits a room to the screen: it looks at the room from the front and
 * above, moves back until every point that must stay on screen fits between the bands of the page,
 * and widens its view until the lens no longer pushes any of them off. `scene.ts` uses it for the
 * hall and for the living room, which keep different points on screen.
 *
 * @module
 */

import { MathUtils, Vector3, type PerspectiveCamera } from "three";

import type { RoomSize, ScenePoint } from "./world.ts";

import { findViewCenter, keepHalf, type StageInsets } from "./insets.ts";
import { bendToLens, type ScreenPoint, type ScreenSize } from "./lens.ts";
import { calculateCameraDistance, toRoomRect } from "./world.ts";

/** Vertical field of view of the fitted camera, in degrees. */
export const FIELD_OF_VIEW_DEGREES = 30;
/** How steeply the camera looks down on the room, in degrees. */
export const PITCH_DEGREES = 50;
/** The camera sees at least this far. */
export const FAR_PLANE = 300;
/** Leaves a little air around the room. */
const FRAME_MARGIN = 1.04;
/** The lens pushes the room outward, so the view widens by up to this factor to keep it whole. */
const WIDEST_VIEW = 1.8;
const FIT_STEPS = 12;
/** Rounding of the fit, in CSS pixels. */
const FIT_TOLERANCE = 0.5;
/** Heights the camera keeps on screen in the hall: heads with signs at the back, names at the front. */
const SIGN_TOP = 3.2;
const NAME_REACH = 1.6;

/** The screen a camera is fitted to: its size in CSS pixels, the bands of the page and the lens. */
export interface FitScreen {
  size: ScreenSize;
  /** The room fits between these bands. */
  insets: StageInsets;
  /** The fisheye the picture is shown through. */
  lensStrength: number;
}

/** Lists the points of the hall that must stay on screen. */
export function listHallPoints(room: RoomSize): ScenePoint[] {
  const rect = toRoomRect(room);
  const points: ScenePoint[] = [];
  for (const x of [rect.minX, rect.maxX]) {
    points.push(
      { x, y: 0, z: rect.minZ },
      { x, y: SIGN_TOP, z: rect.minZ },
      { x, y: 0, z: rect.maxZ + NAME_REACH },
    );
  }
  return points;
}

/** Projects a point of the scene onto the screen. */
export function projectToScreen(
  camera: PerspectiveCamera,
  point: ScenePoint,
  size: ScreenSize,
): ScreenPoint {
  const projected = new Vector3(point.x, point.y, point.z).project(camera);
  return {
    x: ((projected.x + 1) / 2) * size.width,
    y: ((1 - projected.y) / 2) * size.height,
  };
}

/**
 * Puts the camera so every point is on screen, looking at the origin from the front and above, and
 * returns how far it stands from there. Leaves `camera.zoom` at 1.
 */
export function fitCamera(
  camera: PerspectiveCamera,
  screen: FitScreen,
  points: ScenePoint[],
): number {
  const { size } = screen;
  camera.aspect = size.width / Math.max(1, size.height);
  const pitch = MathUtils.degToRad(PITCH_DEGREES);
  const view = {
    fov: MathUtils.degToRad(FIELD_OF_VIEW_DEGREES),
    pitch,
    aspect: camera.aspect,
    margin: FRAME_MARGIN,
  };
  const distance = calculateCameraDistance(points, { x: 0, y: 0, z: 0 }, view);
  camera.position.set(0, Math.sin(pitch) * distance, Math.cos(pitch) * distance);
  camera.lookAt(0, 0, 0);
  camera.zoom = 1;
  // Nothing of the room lies farther behind the target than twice its farthest point.
  const reach = Math.max(0, ...points.map((point) => Math.hypot(point.x, point.y, point.z)));
  camera.far = Math.max(FAR_PLANE, distance + 2 * reach);
  fitThroughLens(camera, screen, points);
  return distance;
}

/**
 * Widens the view until the room stays on screen after the lens bends it. Widening also moves the
 * room toward the middle, so the smallest widening that fits is searched step by step.
 */
function fitThroughLens(camera: PerspectiveCamera, screen: FitScreen, points: ScenePoint[]) {
  const { size, lensStrength } = screen;
  const insets = keepHalf(size, screen.insets);
  const middleY = findViewCenter(size, insets).y;
  const halfHeight = (size.height - insets.top - insets.bottom) / 2;
  const tangent = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW_DEGREES) / 2);
  const fits = (widening: number) => {
    camera.fov = MathUtils.radToDeg(2 * Math.atan(tangent * widening));
    centerVertically(camera, { size, insets }, points);
    return points.every((point) => {
      const bent = bendToLens(projectToScreen(camera, point, size), size, lensStrength);
      const reachX = Math.abs(bent.x - size.width / 2) - size.width / 2 / FRAME_MARGIN;
      const reachY = Math.abs(bent.y - middleY) - halfHeight / FRAME_MARGIN;
      return Math.max(reachX, reachY) <= FIT_TOLERANCE;
    });
  };
  if (fits(1)) {
    return;
  }
  let narrowest = 1;
  let widest = WIDEST_VIEW;
  for (let step = 0; step < FIT_STEPS; step++) {
    const widening = (narrowest + widest) / 2;
    if (fits(widening)) {
      widest = widening;
    } else {
      narrowest = widening;
    }
  }
  fits(widest);
}

/**
 * Shifts the picture up or down so the room sits in the middle of what the page leaves free.
 * Perspective makes the back of the room smaller, so the fitted room would otherwise leave more
 * space above it than below.
 */
function centerVertically(
  camera: PerspectiveCamera,
  { size, insets }: Pick<FitScreen, "size" | "insets">,
  points: ScenePoint[],
) {
  camera.clearViewOffset();
  camera.updateMatrixWorld();
  const heights = points.map((point) => new Vector3(point.x, point.y, point.z).project(camera).y);
  const middle = (Math.max(...heights) + Math.min(...heights)) / 2;
  camera.setViewOffset(
    size.width,
    size.height,
    0,
    (-middle * size.height) / 2 + (insets.bottom - insets.top) / 2,
    size.width,
    size.height,
  );
}
