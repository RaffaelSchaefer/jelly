/**
 * Which place of the living room lies under a point of the picture, as geometry without three.js:
 * the ray through the point meets the boxes of the places (`livingRoomPlaces.ts`), turned rectangles
 * on the floor with a height, and the nearest box wins. The model itself is never searched, so a
 * click costs a handful of sums, even on the merged meshes of the room.
 *
 * @module
 */

import type { ScenePoint } from "./world.ts";

import {
  listHomePlaces,
  ROOM_PLACES,
  type HomePlaceKey,
  type PlaceBox,
} from "./livingRoomPlaces.ts";

/** A ray in the room: where it starts and which way it goes. */
export interface PickRay {
  origin: ScenePoint;
  direction: ScenePoint;
}

/** A place a ray meets, and how far along the ray. */
export interface PlaceHit {
  place: HomePlaceKey;
  distance: number;
}

/** Returns where a ray enters and leaves a slab between `low` and `high` along one axis. */
function crossSlab(start: number, step: number, low: number, high: number): [number, number] {
  if (Math.abs(step) < 1e-9) return start >= low && start <= high ? [-Infinity, Infinity] : [1, 0];
  const first = (low - start) / step;
  const second = (high - start) / step;
  return first < second ? [first, second] : [second, first];
}

/** Returns how far along a ray it enters a box, null when it misses it or the box lies behind. */
export function measureHit(ray: PickRay, box: PlaceBox): number | null {
  const sine = Math.sin(box.turn);
  const cosine = Math.cos(box.turn);
  // Into the frame of the box, as `toLocalPoint` of `zones.ts` turns a point.
  const dx = ray.origin.x - box.middle.x;
  const dz = ray.origin.z - box.middle.z;
  const { x, y, z } = ray.direction;
  const across = crossSlab(
    dx * cosine - dz * sine,
    x * cosine - z * sine,
    -box.width / 2,
    box.width / 2,
  );
  const along = crossSlab(
    dx * sine + dz * cosine,
    x * sine + z * cosine,
    -box.depth / 2,
    box.depth / 2,
  );
  const up = crossSlab(ray.origin.y, y, box.low, box.high);
  const enter = Math.max(across[0], along[0], up[0]);
  const leave = Math.min(across[1], along[1], up[1]);
  return enter <= leave && leave >= 0 ? Math.max(0, enter) : null;
}

/** Returns the place a ray meets first, null when it meets none. The tree counts in winter only. */
export function pickPlace(ray: PickRay, winter: boolean): PlaceHit | null {
  let nearest: PlaceHit | null = null;
  for (const place of listHomePlaces(winter)) {
    for (const box of ROOM_PLACES[place].boxes) {
      const distance = measureHit(ray, box);
      if (distance !== null && (!nearest || distance < nearest.distance)) {
        nearest = { place, distance };
      }
    }
  }
  return nearest;
}

/** Returns the top of a place as the camera sees it: the middle of the top of its first box. */
export function findPlaceAnchor(place: HomePlaceKey): ScenePoint {
  const box = ROOM_PLACES[place].boxes[0];
  if (!box) return { ...ROOM_PLACES[place].spot };
  return { x: box.middle.x, y: box.high, z: box.middle.z };
}
