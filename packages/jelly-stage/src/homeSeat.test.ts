import assert from "node:assert/strict";
import { test } from "node:test";

import { createMoment, type HomeMoment } from "./homeMoment.ts";
import { STOMP_SPEED } from "./homeLife.ts";
import { HOP_OFF_SPEED, JELLY_TALL, measureHopOff, measureHopOn } from "./homePaths.ts";
import { createHomeSeat, stepHomeSeat, type HomeSeat } from "./homeSeat.ts";

const FRAME = 1 / 60;

/** Steps a seat through `seconds` of frames toward a moment, returns the highest rise it reached. */
function run(seat: HomeSeat, moment: HomeMoment, seconds: number, reducedMotion = false): number {
  let highest = 0;
  for (let time = 0; time < seconds; time += FRAME) {
    const pose = stepHomeSeat(seat, moment, { time, seconds: FRAME, reducedMotion }, JELLY_TALL);
    highest = Math.max(highest, pose.rise);
  }
  return highest;
}

/** A moment that wants a seat this high, squashed this much. */
function sitOn(seat: number, squash = 0.1, lean = 0.2): HomeMoment {
  return { ...createMoment(), seat, squash, lean };
}

test("a new resident sits where it belongs at once, without a hop", () => {
  const seat = createHomeSeat();
  const pose = stepHomeSeat(
    seat,
    sitOn(1.15),
    { time: 0, seconds: FRAME, reducedMotion: false },
    JELLY_TALL,
  );
  assert.equal(pose.rise, 1.15);
  assert.ok(Math.abs(pose.stretch - 0.9) < 1e-9);
});

test("onto a seat it hops in an arc above it, lands in the time the leg gave and squashes", () => {
  const seat = createHomeSeat();
  run(seat, sitOn(0), 0.1);
  const moment = sitOn(1.15);
  let landedAt = -1;
  let highest = 0;
  let flattest = 1;
  for (let time = 0; time < 1.5; time += FRAME) {
    const pose = stepHomeSeat(
      seat,
      moment,
      { time, seconds: FRAME, reducedMotion: false },
      JELLY_TALL,
    );
    highest = Math.max(highest, pose.rise);
    // A hard landing bounces once, it counts where it first comes down to the seat.
    if (landedAt < 0 && highest > 1.4 && seat.height < 1.2) landedAt = time;
    if (landedAt >= 0) flattest = Math.min(flattest, pose.stretch);
  }
  assert.ok(highest > 1.3, `it peaks at ${highest}`);
  assert.ok(Math.abs(landedAt - measureHopOn(1.15) / 1000) < 0.05, `it lands after ${landedAt} s`);
  assert.ok(flattest < 0.85, "the landing squashes it");
  assert.ok(Math.abs(seat.height - 1.15) < 1e-6);
  assert.ok(Math.abs(seat.lean - 0.2) < 0.01, "and it leans back into the seat");
});

test("getting up is a small hop down to the floor, as long as the leg says", () => {
  const seat = createHomeSeat();
  run(seat, sitOn(1.15), 0.1);
  const moment = { ...sitOn(0, 0, 0), kickAt: 1000, kickSpeed: HOP_OFF_SPEED };
  let landedAt = -1;
  for (let time = 0; time < 1.5 && landedAt < 0; time += FRAME) {
    stepHomeSeat(seat, moment, { time, seconds: FRAME, reducedMotion: false }, JELLY_TALL);
    if (time > 0 && seat.height < 0.05) landedAt = time;
  }
  assert.ok(Math.abs(landedAt - measureHopOff(1.15) / 1000) < 0.05, `it lands after ${landedAt} s`);
  run(seat, moment, 1.5);
  assert.equal(seat.height, 0);
});

test("a kick happens once, a stomp at the lamp hops it up and back down", () => {
  const seat = createHomeSeat();
  run(seat, sitOn(0, 0, 0), 0.1);
  const stomp = { ...sitOn(0, 0, 0), kickAt: 5000, kickSpeed: STOMP_SPEED };
  const highest = run(seat, stomp, 1);
  assert.ok(highest > 0.2 && highest < 0.6, `it stomps ${highest} high`);
  assert.equal(run(seat, stomp, 1), 0, "the same kick does not come again");
});

test("with reduced motion it glides onto its seat, no higher than the seat, without a bounce", () => {
  const seat = createHomeSeat();
  run(seat, sitOn(0), 0.1, true);
  const highest = run(seat, sitOn(1.15), 1.5, true);
  assert.ok(highest <= 1.15 + 1e-9);
  assert.ok(Math.abs(seat.height - 1.15) < 1e-3);
  const kicked = { ...sitOn(0, 0, 0), kickAt: 9000, kickSpeed: 1.4 };
  assert.ok(run(seat, kicked, 1.5, true) <= 1.15 + 1e-9, "and no kick lifts it");
});
