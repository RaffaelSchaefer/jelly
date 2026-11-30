import assert from "node:assert/strict";
import { test } from "node:test";

import {
  findHomeBounds,
  findHomeSpot,
  findWanderSpot,
  HOME_ROOM,
  listHomeFramePoints,
  listHomeWalks,
  planHomeWalk,
  toHomePlayer,
} from "./home.ts";
import { LIVING_ROOM } from "./livingRoomLayout.ts";
import { findPositions } from "./moves.ts";
import { findArrival, findMovePosition } from "./walking.ts";
import { measureDistance, toFloorPoint, toRoomRect } from "./world.ts";

const RESIDENT = {
  id: 7,
  name: "Pixel",
  color: "mint",
  equipped: { head: { key: "beanie", color: "#4cc9f0" } },
};
const HOME = { resident: RESIDENT };
const STRETCH_MS = 14_000;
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

test("a walk goes on where the last one ended, ends in its stretch and is the same on every call", () => {
  const time = 1_795_000_000_000;
  const walk = planHomeWalk(RESIDENT.id, time);
  assert.deepEqual(planHomeWalk(RESIDENT.id, time + 1), walk);
  assert.ok(walk.start_at <= time && time < walk.start_at + STRETCH_MS);
  assert.ok(findArrival(walk) < walk.start_at + STRETCH_MS, "it stands still before the next");
  const earlier = planHomeWalk(RESIDENT.id, walk.start_at - 1);
  const ended = findMovePosition(earlier, walk.start_at, HOME_ROOM);
  const starts = findMovePosition(walk, walk.start_at, HOME_ROOM);
  isNear(ended.x, starts.x, 1e-9);
  isNear(ended.z, starts.z, 1e-9);
  assert.equal(walk.kind, "wander");
  assert.equal(walk.player_id, RESIDENT.id);
});

test("the stage plays the walk at home like any walk, inside the free circle", () => {
  const player = toHomePlayer(RESIDENT);
  const start = 1_795_000_000_000;
  for (let time = start; time < start + 5 * STRETCH_MS; time += 700) {
    const moves = new Map(listHomeWalks(HOME, time, false).map((walk) => [walk.player_id, walk]));
    const spot = findPositions([player], moves, time, HOME_ROOM).get(player.id)!;
    assert.ok(measureDistance(spot, findHomeSpot()) <= LIVING_ROOM.free.radius - HALF_JELLY);
  }
});

test("with reduced motion or without a resident nobody walks", () => {
  assert.deepEqual(listHomeWalks(HOME, 0, true), []);
  assert.deepEqual(listHomeWalks({ resident: null }, 0, false), []);
  assert.deepEqual(listHomeWalks(null, 0, false), []);
  assert.equal(listHomeWalks(HOME, 0, false).length, 1);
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
