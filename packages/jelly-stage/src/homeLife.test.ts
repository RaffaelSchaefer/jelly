import assert from "node:assert/strict";
import { test } from "node:test";

import type { FloorPoint } from "./world.ts";

import { findHomeSpot, HOME_ROOM } from "./home.ts";
import {
  findStomp,
  findWishEnd,
  LIFE,
  makeWish,
  planTurn,
  readLamp,
  type HomeGoal,
  type HomeWish,
  type LifeMode,
} from "./homeLife.ts";
import { HURRY_SPEED, placeOf } from "./homePaths.ts";
import { LIVING_ROOM } from "./livingRoomLayout.ts";
import { listHomePlaces } from "./livingRoomPlaces.ts";
import { findMovePosition } from "./walking.ts";
import { measureDistance } from "./world.ts";

const ID = 7;
const START = 1_795_000_000_000;

/** A life with motion, all year. */
const LIVELY: LifeMode = { reducedMotion: false };
/** A life with motion in winter, with the tree. */
const WINTER: LifeMode = { reducedMotion: false, winter: true };

/** Where the resident is at a time, for a wish, null for its own life. */
function locate(wish: HomeWish | null, time: number, mode = LIVELY): FloorPoint {
  const { leg } = planTurn(ID, wish, time, mode);
  return findMovePosition(leg.move, time, HOME_ROOM);
}

/** Asserts that the resident never jumps between two times, stepping `step` milliseconds. */
function assertSmooth(
  wish: HomeWish | null,
  from: number,
  to: number,
  { step = 100, mode = LIVELY } = {},
) {
  // A hop onto or off a seat covers a couple of jelly units in half a second.
  const reach = Math.max(HURRY_SPEED * (step / 1000) * 1.05, (2.4 * step) / 500);
  let last = locate(wish, from, mode);
  for (let time = from + step; time <= to; time += step) {
    const here = locate(wish, time, mode);
    assert.ok(measureDistance(last, here) <= reach, `it jumps at ${time - from} ms`);
    last = here;
  }
}

/** Makes a wish at a time. */
function wish(last: HomeWish | null, goal: HomeGoal, time: number, mode = LIVELY) {
  return makeWish(ID, last, goal, { time, ...mode });
}

test("by itself the resident walks without a jump and never leaves the room", () => {
  assertSmooth(null, START, START + 30 * LIFE.stretchMs);
});

test("its own life visits the tree of December in winter only, without a jump", () => {
  const visits = (mode: LifeMode) =>
    Array.from({ length: 400 }, (_, stretch) => {
      const { leg } = planTurn(ID, null, START + stretch * LIFE.stretchMs, mode);
      return placeOf(leg.to);
    });
  assert.ok(visits(WINTER).includes("tree"), "in winter it visits the tree");
  assert.ok(!visits(LIVELY).includes("tree"), "the rest of the year it does not know it");
  assertSmooth(null, START, START + 30 * LIFE.stretchMs, { mode: WINTER });
});

test("by itself it visits places now and then, comes back to its rug, and never the lamp", () => {
  const visited = new Set<string>();
  let onRug = 0;
  for (let stretch = 0; stretch < 400; stretch++) {
    const { leg } = planTurn(ID, null, START + stretch * LIFE.stretchMs, { reducedMotion: false });
    const place = placeOf(leg.to);
    if (place) visited.add(place);
    else onRug += 1;
  }
  assert.ok(!visited.has("lamp"), "the lamp only switches when asked");
  assert.ok(visited.size >= 5, `it visits ${[...visited].join(", ")}`);
  assert.ok(onRug > 100, "and spends a good part of its time on the rug");
});

test("the same moment is the same leg on every call, so every frame agrees", () => {
  const first = planTurn(ID, null, START + 12_345, { reducedMotion: false });
  const again = planTurn(ID, null, START + 12_345, { reducedMotion: false });
  assert.deepEqual(again, first);
  assert.equal(planTurn(ID, null, START + 12_346, { reducedMotion: false }).key, first.key);
});

test("with reduced motion it stays in the middle of its rug until it is sent somewhere", () => {
  const middle = findHomeSpot();
  for (const time of [START, START + 99_999, START + 10 * LIFE.stretchMs]) {
    assert.ok(measureDistance(locate(null, time, { reducedMotion: true }), middle) < 1e-9);
  }
  const sent = wish(null, { place: "couch" }, START, { reducedMotion: true });
  const late = START + 10 * LIFE.quietMs;
  assert.equal(
    placeOf(planTurn(ID, sent, late, { reducedMotion: true }).leg.to),
    "couch",
    "and stays where it is sent",
  );
});

test("a wish sets off from where the resident is, without a jump, and gets there", () => {
  for (const offset of [0, 3_100, 7_777, 13_999]) {
    const at = START + 5 * LIFE.stretchMs + offset;
    const sent = wish(null, { place: "chair" }, at);
    assert.ok(measureDistance(locate(null, sent.at), locate(sent, sent.at)) < 1e-6);
    assertSmooth(sent, sent.at - 1000, sent.at + 20_000);
    const { leg } = planTurn(ID, sent, sent.at + 30_000, { reducedMotion: false });
    assert.equal(placeOf(leg.to), "chair");
    assert.ok(leg.arriveAt <= sent.at + 30_000, "within half a minute");
  }
});

test("a wish in the middle of a hop waits until the hop is done", () => {
  const sent = wish(null, { place: "couch" }, START);
  const { leg } = planTurn(ID, sent, START, { reducedMotion: false });
  const midHop = (leg.onAt + leg.arriveAt) / 2;
  const next = wish(sent, { place: "beanbag" }, midHop);
  assert.equal(next.at, leg.arriveAt);
  assert.deepEqual(next.from, { place: "couch" });
  assert.equal(
    placeOf(planTurn(ID, next, midHop, { reducedMotion: false }).leg.to),
    "couch",
    "until then the old one",
  );
  assertSmooth(next, midHop - 500, next.at + 15_000);
});

test("after a quiet while its own life takes over from where the wish left it", () => {
  const sent = wish(null, { place: "window" }, START + 1234);
  const end = findWishEnd(sent);
  assert.ok(end >= sent.at + LIFE.quietMs && end % LIFE.stretchMs === 0);
  assert.equal(placeOf(planTurn(ID, sent, end - 1, { reducedMotion: false }).leg.to), "window");
  const back = planTurn(ID, sent, end, { reducedMotion: false });
  assert.deepEqual(back.leg.from, { place: "window" });
  assertSmooth(sent, end - 2000, end + 3 * LIFE.stretchMs);
});

test("from every place, sent at any slot of its life, it gets there and back without a jump", () => {
  const { stretchMs, stretches } = LIFE;
  for (const mode of [LIVELY, WINTER]) {
    for (const place of listHomePlaces(mode.winter === true)) {
      for (let slot = 0; slot < stretches; slot++) {
        const at = START + (7 * stretches + slot) * stretchMs + 4321;
        const sent = wish(null, { place }, at, mode);
        const end = findWishEnd(sent);
        assertSmooth(sent, at - 500, at + 20_000, { step: 250, mode });
        assertSmooth(sent, end - 1000, end + 2 * stretches * stretchMs, { step: 250, mode });
      }
    }
  }
});

test("a wish for the place it is still heading to keeps the wish it follows", () => {
  const sent = wish(null, { place: "arcade" }, START);
  assert.equal(wish(sent, { place: "arcade" }, START + 500), sent);
  const rug = wish(sent, { rug: null }, START + 500);
  assert.notEqual(rug, sent);
  const later = START + 60_000;
  const middle = findHomeSpot();
  assert.ok(measureDistance(locate(rug, later), middle) < 1e-9, "Escape brings it to the middle");
});

test("the lamp switches when the stomp lands, and back on the next visit, never by itself", () => {
  const sent = wish(null, { place: "lamp" }, START);
  const turn = planTurn(ID, sent, START, { reducedMotion: false });
  const stomp = findStomp(turn.leg)!;
  assert.ok(stomp > turn.leg.arriveAt);
  assert.equal(readLamp(turn, stomp), true);
  assert.equal(readLamp(turn, stomp + 400), false);
  const again = wish(sent, { place: "lamp" }, stomp + 5000);
  const second = planTurn(ID, again, stomp + 5000, { reducedMotion: false });
  assert.equal(readLamp(second, stomp + 5000), false);
  assert.equal(readLamp(second, findStomp(second.leg)! + 400), true);
  const end = findWishEnd(sent);
  for (let time = end; time < end + 40 * LIFE.stretchMs; time += LIFE.stretchMs) {
    assert.equal(
      readLamp(planTurn(ID, sent, time, { reducedMotion: false }), time),
      false,
      "its own life leaves it off",
    );
  }
});

test("a spot on the rug is a goal, kept inside the free circle", () => {
  const spot = { x: 1.5, z: 2 };
  const sent = wish(null, { rug: spot }, START);
  const there = locate(sent, START + 30_000);
  assert.ok(measureDistance(there, spot) < 1e-9);
  assert.ok(measureDistance(there, findHomeSpot()) < LIVING_ROOM.free.radius);
});
