import assert from "node:assert/strict";
import { test } from "node:test";

import { LIFE, planTurn } from "./homeLife.ts";
import { placeOf } from "./homePaths.ts";
import { createResident, forgetClosedPlace, planResident, sendResident } from "./homeResident.ts";

const WINTER = { reducedMotion: false, winter: true };

test("a stay at the tree ends with December, also one of its own life", () => {
  let time = 0;
  while (placeOf(planTurn(1, null, time, WINTER).leg.to) !== "tree") {
    time += LIFE.stretchMs;
    assert.ok(time < 1000 * LIFE.stretchMs, "its own life never goes to the tree");
  }
  const resident = createResident();
  planResident(resident, 1, time, WINTER);
  forgetClosedPlace(resident, true);
  assert.notEqual(resident.turn, null);
  forgetClosedPlace(resident, false);
  assert.equal(resident.turn, null);
});

test("a game at the arcade outlives December", () => {
  const resident = createResident();
  sendResident(resident, 1, { place: "arcade" }, { time: 0, ...WINTER });
  const wish = resident.wish;
  planResident(resident, 1, wish!.at + 1000, WINTER);
  forgetClosedPlace(resident, false);
  assert.equal(resident.wish, wish);
  assert.notEqual(resident.turn, null);
});
