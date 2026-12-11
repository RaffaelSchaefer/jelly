import { BODY_BOTTOM, HEAD } from "@jelly/scene/geometry";
import assert from "node:assert/strict";
import { test } from "node:test";

import type { FloorPoint } from "./world.ts";

import { HOME_ROOM } from "./home.ts";
import {
  isInCore,
  JELLY_TALL,
  locateStay,
  measureHopOff,
  measureHopOn,
  planLeg,
  type HomeStay,
} from "./homePaths.ts";
import { listHomePlaces, ROOM_PLACES } from "./livingRoomPlaces.ts";
import { findArrival, findMovePosition } from "./walking.ts";
import { measureDistance, toFloorPoint } from "./world.ts";

/** Every place, the tree of December among them. */
const PLACES = listHomePlaces(true);

const ID = 7;
const START = 1_795_000_000_000;
const RUG: HomeStay = { spot: { x: 1, z: 1 } };

function isNear(actual: number, expected: number, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not near ${expected}`);
}

/** The floor points of a leg's walk, in order. */
function listPoints(stay: HomeStay, to: HomeStay): FloorPoint[] {
  return planLeg(ID, stay, to, { at: START }).move.points.map((point) =>
    toFloorPoint(point, HOME_ROOM),
  );
}

test("the paths count with the height of the jelly of the stage", () => {
  isNear(JELLY_TALL, HEAD.y + HEAD.radius - BODY_BOTTOM, 1e-9);
});

test("a leg to a seat walks to its approach, then hops on in the time a jump takes", () => {
  for (const place of PLACES) {
    const { spot, approach } = ROOM_PLACES[place];
    const leg = planLeg(ID, RUG, { place }, { at: START });
    const { points } = leg.move;
    const end = toFloorPoint(points.at(-1)!, HOME_ROOM);
    isNear(end.x, spot.x);
    isNear(end.z, spot.z);
    assert.equal(leg.arriveAt, findArrival(leg.move), place);
    assert.equal(leg.arriveAt - leg.onAt, measureHopOn(spot.y), place);
    const atApproach = findMovePosition(leg.move, leg.onAt, HOME_ROOM);
    isNear(atApproach.x, approach.x);
    isNear(atApproach.z, approach.z);
    for (let index = 1; index < points.length; index++) {
      assert.ok(points[index]!.t > points[index - 1]!.t, `${place}: time runs on`);
    }
  }
});

test("between doors the way stays in the open middle, so it never crosses furniture", () => {
  for (const from of PLACES) {
    for (const to of PLACES) {
      if (from === to) continue;
      const points = listPoints({ place: from }, { place: to });
      // From the spot over approach and door, then through the middle, then door, approach, spot.
      const inner = points.filter((point) => isInCore(point));
      for (const point of points) {
        const isEnd = [from, to].some((place) => {
          const { spot, approach, door } = ROOM_PLACES[place];
          return [spot, approach, door].some((end) => measureDistance(end, point) < 1e-6);
        });
        assert.ok(isEnd || isInCore(point), `${from} → ${to} passes ${JSON.stringify(point)}`);
      }
      assert.ok(
        inner.length > 0 || measureDistance(points[0]!, points.at(-1)!) < 3,
        `${from} → ${to}`,
      );
    }
  }
});

test("every door lies in the open middle, and so does every spot of the rug", () => {
  for (const place of PLACES) assert.ok(isInCore(ROOM_PLACES[place].door), place);
  assert.ok(isInCore(locateStay(RUG)));
});

test("getting off a seat is a hop to its approach, the walk goes on from there", () => {
  const leg = planLeg(ID, { place: "couch" }, RUG, { at: START });
  const { spot, approach } = ROOM_PLACES.couch;
  assert.equal(leg.offAt - leg.startAt, measureHopOff(spot.y));
  const first = findMovePosition(leg.move, START, HOME_ROOM);
  isNear(first.x, spot.x);
  const landed = findMovePosition(leg.move, leg.offAt, HOME_ROOM);
  isNear(landed.x, approach.x);
  isNear(landed.z, approach.z);
  assert.ok(leg.outAt >= leg.offAt && leg.inAt <= leg.onAt);
});

test("a leg from a place to the same place goes nowhere, and one to a spot on the floor needs no hop", () => {
  const stay = planLeg(ID, { place: "chair" }, { place: "chair" }, { at: START });
  assert.equal(stay.move.points.length, 1);
  assert.equal(stay.arriveAt, START);
  const walk = planLeg(ID, RUG, { place: "arcade" }, { at: START });
  assert.equal(walk.onAt, walk.arriveAt, "the arcade is a place on the floor");
  assert.equal(measureHopOn(0), 0);
  assert.equal(measureHopOff(0), 0);
});

test("from a spot on a place's edge it goes back through that door, unless it heads there", () => {
  const { door, approach } = ROOM_PLACES.lamp;
  const edge = { x: (door.x + approach.x) / 2, z: (door.z + approach.z) / 2 };
  const back = listPoints({ spot: edge, edge: "lamp" }, RUG);
  assert.ok(measureDistance(back[1]!, door) < 1e-6);
  const on = listPoints({ spot: edge, edge: "lamp" }, { place: "lamp" });
  assert.equal(on.length, 2, "straight on to the lamp");
});
