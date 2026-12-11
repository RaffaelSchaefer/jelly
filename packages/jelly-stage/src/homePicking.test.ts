import assert from "node:assert/strict";
import { test } from "node:test";

import type { PickRay } from "./homePicking.ts";
import type { PlaceBox } from "./livingRoomPlaces.ts";
import type { ScenePoint } from "./world.ts";

import { findPlaceAnchor, measureHit, pickPlace } from "./homePicking.ts";
import { HOME_PLACES, listHomePlaces, ROOM_PLACES } from "./livingRoomPlaces.ts";

/** A camera of the map: high in front of the room, looking down at the middle. */
const CAMERA: ScenePoint = { x: 0, y: 26, z: 22 };

/** The ray from the camera through a point of the room. */
function aimAt(target: ScenePoint, from = CAMERA): PickRay {
  const x = target.x - from.x;
  const y = target.y - from.y;
  const z = target.z - from.z;
  const length = Math.hypot(x, y, z);
  return { origin: from, direction: { x: x / length, y: y / length, z: z / length } };
}

const BOX: PlaceBox = {
  middle: { x: 2, z: 1 },
  width: 2,
  depth: 1,
  turn: Math.PI / 2,
  low: 0,
  high: 1,
};

test("a ray meets a turned box where it enters, and misses it beside it or behind it", () => {
  // Turned a quarter, the box is 1 wide along x and 2 deep along z.
  const down = { origin: { x: 2.4, y: 5, z: 1.9 }, direction: { x: 0, y: -1, z: 0 } };
  assert.equal(measureHit(down, BOX), 4);
  assert.equal(measureHit({ ...down, origin: { x: 2.6, y: 5, z: 1 } }, BOX), null);
  const away = { origin: { x: 2, y: 0.5, z: 5 }, direction: { x: 0, y: 0, z: 1 } };
  assert.equal(measureHit(away, BOX), null, "the box lies behind the ray");
  const inside = { origin: { x: 2, y: 0.5, z: 1 }, direction: { x: 1, y: 0, z: 0 } };
  assert.equal(measureHit(inside, BOX), 0);
});

test("the camera of the map picks every place at the top of each of its boxes", () => {
  for (const place of listHomePlaces(true)) {
    const tops = ROOM_PLACES[place].boxes.map(({ middle, high }) => ({
      ...middle,
      y: high - 0.05,
    }));
    const anchor = findPlaceAnchor(place);
    for (const target of [...tops, { ...anchor, y: anchor.y - 0.05 }]) {
      const hit = pickPlace(aimAt(target), true);
      assert.equal(hit?.place, place, `${place} at ${JSON.stringify(target)}`);
    }
  }
});

test("the open middle of the room picks no place", () => {
  for (const target of [
    { x: 0, y: 0, z: 0.78 },
    { x: -3, y: 0, z: -3 },
    { x: 3, y: 0, z: 2 },
  ]) {
    assert.equal(pickPlace(aimAt(target), true), null);
  }
});

test("the tree of December is a place in winter only", () => {
  const { middle, high } = ROOM_PLACES.tree.boxes[0]!;
  const top = { ...middle, y: high - 0.05 };
  assert.equal(pickPlace(aimAt(top), true)?.place, "tree");
  assert.equal(pickPlace(aimAt(top), false)?.place ?? null, null);
  assert.ok(!HOME_PLACES.includes("tree" as never), "the year round places keep their eight");
});
