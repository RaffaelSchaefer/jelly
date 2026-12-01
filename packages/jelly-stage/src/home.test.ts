import assert from "node:assert/strict";
import { test } from "node:test";

import {
  findHomeBounds,
  findHomeSpot,
  findWanderSpot,
  HOME_ROOM,
  keepOnRug,
  listHomeFramePoints,
  toHomePlayer,
} from "./home.ts";
import { LIVING_ROOM } from "./livingRoomLayout.ts";
import { measureDistance, toFloorPoint, toRoomRect } from "./world.ts";

const RESIDENT = {
  id: 7,
  name: "Pixel",
  color: "mint",
  equipped: { head: { key: "beanie", color: "#4cc9f0" } },
};
/** A jelly is 1.7 wide, so its middle keeps this far inside the rim of the rug. */
const HALF_JELLY = 0.85;

function isNear(actual: number, expected: number, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not near ${expected}`);
}

test("the resident is a player of the stage at home in the middle of the rug", () => {
  const player = toHomePlayer(RESIDENT);
  assert.deepEqual(
    { id: player.id, name: player.name, color: player.color, equipped: player.equipped },
    RESIDENT,
  );
  assert.equal(player.follow, null);
  assert.equal(player.level, 0, "levels count per LAN");
  assert.equal(player.sign, null);
  const spot = toFloorPoint({ x: player.home_x, y: player.home_y }, HOME_ROOM);
  isNear(spot.x, LIVING_ROOM.free.x);
  isNear(spot.z, LIVING_ROOM.free.z);
  assert.deepEqual(findHomeSpot(), { x: LIVING_ROOM.free.x, z: LIVING_ROOM.free.z });
});

test("the resident wanders on the rug and never leaves it", () => {
  const middle = findHomeSpot();
  for (let stretch = 0; stretch < 500; stretch++) {
    const spot = findWanderSpot(RESIDENT.id, stretch);
    assert.ok(measureDistance(spot, middle) <= LIVING_ROOM.free.radius - HALF_JELLY);
  }
  const spots = new Set(
    Array.from({ length: 50 }, (_, stretch) => JSON.stringify(findWanderSpot(1, stretch))),
  );
  assert.ok(spots.size > 40, "the spots differ from stretch to stretch");
  assert.notDeepEqual(findWanderSpot(1, 3), findWanderSpot(2, 3), "and from jelly to jelly");
});

test("a spot clicked beside the rug is kept on it, one on it stays", () => {
  const reach = LIVING_ROOM.free.radius - 1.3;
  const kept = keepOnRug({ x: 9, z: 0.78 });
  isNear(kept.x, reach);
  isNear(kept.z, 0.78);
  assert.deepEqual(keepOnRug({ x: 1, z: 1 }), { x: 1, z: 1 });
});

test("the camera keeps the top of the back wall and the front of the floor on screen", () => {
  const points = listHomeFramePoints();
  const top = Math.max(...points.map((point) => point.y));
  const back = Math.min(...points.map((point) => point.z));
  const front = Math.max(...points.map((point) => point.z));
  assert.equal(top, LIVING_ROOM.wallHeight);
  assert.ok(back < -LIVING_ROOM.depth / 2);
  assert.equal(front, LIVING_ROOM.depth / 2);
  for (const point of points) assert.ok(Math.abs(point.x) > LIVING_ROOM.width / 2);
});

test("a zoomed view may move over the room and behind its back wall, not in front of it", () => {
  const bounds = findHomeBounds();
  const room = toRoomRect(HOME_ROOM);
  assert.ok(bounds.minX < room.minX && bounds.maxX > room.maxX);
  assert.equal(bounds.maxZ, room.maxZ);
  // Seen at the pitch of the camera, the top of the back wall hides this much floor behind it.
  const hidden = LIVING_ROOM.wallHeight / Math.tan((50 * Math.PI) / 180);
  assert.ok(bounds.minZ < room.minZ - hidden);
});
