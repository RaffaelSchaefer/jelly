import assert from "node:assert/strict";
import { test } from "node:test";

import { wantsHop } from "./arcadeBot.ts";
import { COURSE, listCourse, SPACING, speedAt, THINGS, type ThingKind } from "./arcadeCourse.ts";
import {
  ARCADE_STEP,
  createArcade,
  leaveArcade,
  OVER,
  stepArcade,
  type ArcadeMachine,
} from "./arcadeGame.ts";
import { HOP, POINTS, RUNNER, scoreRun } from "./arcadeRun.ts";

const SEED = 42;
const NO_PRESS = { press: false };
const PRESS = { press: true };

/** What a played run left: its presses, in seconds after its start, and what it reached. */
interface Played {
  presses: number[];
  machine: ArcadeMachine;
}

/** Starts a run on a new cabinet: the press that starts it lands before the first frame. */
function startGame(seed = SEED): ArcadeMachine {
  const machine = createArcade(0, seed);
  stepArcade(machine, PRESS, 0);
  return machine;
}

/** Plays a run with the good player at `fps` until it ends or `seconds` passed. */
function playWell(fps: number, seconds = 90): Played {
  const machine = startGame();
  const presses: number[] = [];
  for (let frame = 0; frame < seconds * fps && machine.phase === "play"; frame++) {
    const press = wantsHop(machine);
    if (press) presses.push(machine.phaseTime);
    stepArcade(machine, { press }, 1 / fps);
  }
  return { presses, machine };
}

/**
 * Plays a run with presses at given times at `fps`: a press counts in the first frame that reaches
 * its time, and lands at the start of that frame, as the page hands it on. Calls `look` after
 * every frame.
 */
function replay(presses: number[], fps: number, look?: (machine: ArcadeMachine) => void) {
  const machine = startGame();
  let next = 0;
  for (let frame = 0; frame < 120 * fps && machine.phase === "play"; frame++) {
    const end = (frame + 1) / fps;
    let press = false;
    while (next < presses.length && (presses[next] ?? Infinity) < end) {
      press = true;
      next += 1;
    }
    stepArcade(machine, { press }, 1 / fps);
    look?.(machine);
  }
  return machine;
}

test("the course lays leftovers far enough apart to land and hop again, and frees the way home", () => {
  for (const seed of [1, 2, 3, SEED, 1234]) {
    const course = listCourse(seed);
    assert.ok(course.length > 20, `seed ${seed} lays only ${course.length} leftovers`);
    for (let index = 1; index < course.length; index++) {
      const before = course[index - 1]!;
      const after = course[index]!;
      const least = speedAt(before.at) * SPACING.least;
      assert.ok(after.at - before.at >= least - 1e-9, `too close at ${after.at}`);
    }
    const last = course.at(-1)!;
    assert.ok(last.at <= COURSE.length - COURSE.clearBeforeHome);
    const firstTower = course.find((thing) => thing.kind === "tower");
    assert.ok(!firstTower || firstTower.at >= COURSE.length * COURSE.towersFrom);
  }
});

test("the same seed lays the same course, another seed another one", () => {
  assert.deepEqual(listCourse(7), listCourse(7));
  assert.notDeepEqual(listCourse(7), listCourse(8));
});

test("every leftover can be cleared even at the slowest speed", () => {
  const air = (height: number) =>
    2 * Math.sqrt((2 * (HOP.speed ** 2 / (2 * HOP.gravity) - height)) / HOP.gravity);
  for (const kind of Object.keys(THINGS) as ThingKind[]) {
    const { depth, height } = THINGS[kind];
    const slowest = kind === "tower" ? speedAt(COURSE.length * COURSE.towersFrom) : speedAt(0);
    const over = (depth + 2 * RUNNER.halfDepth) / slowest;
    // The window to kick off in: at least a fifth of a second for every leftover.
    assert.ok(air(height) - over > 0.18, `${kind}: window ${(air(height) - over).toFixed(3)} s`);
  }
});

test("a run without a hop is lost at the first leftover", () => {
  const machine = startGame();
  for (let frame = 0; frame < 60 * 30 && machine.phase === "play"; frame++) {
    stepArcade(machine, NO_PRESS, 1 / 30);
  }
  const first = listCourse(machine.seed)[0]!;
  assert.equal(machine.phase, "over");
  assert.equal(machine.won, false);
  assert.ok(machine.run.crashed);
  const reach = THINGS[first.kind].depth / 2 + RUNNER.halfDepth;
  assert.ok(Math.abs(machine.run.distance - (first.at - reach)) < 0.2);
});

test("a good player gets home in some tens of seconds, ever faster, and wins the bonus", () => {
  const { machine } = playWell(240);
  const { run } = machine;
  assert.equal(machine.phase, "over");
  assert.equal(machine.won, true);
  assert.ok(run.home && !run.crashed);
  assert.ok(run.time > 40 && run.time < 60, `the run took ${run.time.toFixed(1)} s`);
  assert.ok(run.stars > 0, "a hop right above a leftover catches its star");
  assert.equal(machine.score, scoreRun(run));
  const way = Math.floor(COURSE.length / POINTS.perPixels);
  assert.equal(machine.score, way + run.stars * POINTS.star + POINTS.home);
  assert.equal(speedAt(0), COURSE.speed.start);
  assert.equal(speedAt(COURSE.length), COURSE.speed.end);
  assert.ok(speedAt(COURSE.length / 2) > speedAt(COURSE.length / 4));
});

test("the same presses give the same run at 30 and at 144 frames per second", () => {
  const { presses, machine: recorded } = playWell(240);
  const heights = new Map<number, number>();
  const slow = replay(presses, 30, (machine) => {
    heights.set(Math.round(machine.phaseTime * 30), machine.run.height);
  });
  let largest = 0;
  const fast = replay(presses, 144, (machine) => {
    const frame = machine.phaseTime * 30;
    const slowHeight = heights.get(Math.round(frame));
    if (slowHeight !== undefined && Math.abs(frame - Math.round(frame)) < 1e-6) {
      largest = Math.max(largest, Math.abs(slowHeight - machine.run.height));
    }
  });
  for (const machine of [slow, fast]) {
    assert.equal(machine.won, recorded.won);
    assert.equal(machine.run.stars, recorded.run.stars);
    assert.equal(machine.run.jumps, recorded.run.jumps);
    assert.equal(machine.score, recorded.score);
  }
  // A press lands up to a frame early at 30 fps: the hops stay within a few pixels.
  assert.ok(largest < 3.5, `heights differ by ${largest.toFixed(2)} px`);
});

test("the same presses at the same rate give exactly the same cabinet", () => {
  const { presses } = playWell(240);
  assert.deepEqual(replay(presses, 60), replay(presses, 60));
});

test("a slow frame does not skip over a leftover: a run crashes where it would at 144 fps", () => {
  const crashAt = (fps: number) => {
    const machine = startGame();
    for (let frame = 0; frame < 60 * fps && machine.phase === "play"; frame++) {
      stepArcade(machine, NO_PRESS, 1 / fps);
    }
    return machine.run.distance;
  };
  const step = speedAt(0) * ARCADE_STEP;
  assert.ok(Math.abs(crashAt(4) - crashAt(144)) <= step + 1e-9);
  // A frame longer than the longest one only moves the run that far.
  const machine = startGame();
  stepArcade(machine, NO_PRESS, 10);
  assert.ok(machine.run.time <= 0.25 + 1e-9);
});

test("a press in the air hops right after the landing, an older one is forgotten", () => {
  const machine = startGame();
  stepArcade(machine, PRESS, 1 / 60);
  assert.equal(machine.run.jumps, 1);
  // Just before the landing: the press waits and hops at once.
  const landing = (2 * HOP.speed) / HOP.gravity;
  while (machine.phaseTime < landing - 0.06) stepArcade(machine, NO_PRESS, 1 / 60);
  stepArcade(machine, PRESS, 1 / 60);
  for (let frame = 0; frame < 6; frame++) stepArcade(machine, NO_PRESS, 1 / 60);
  assert.equal(machine.run.jumps, 2);
  // Right after the kick off, a press is too early.
  stepArcade(machine, PRESS, 1 / 60);
  for (let frame = 0; frame < 70; frame++) stepArcade(machine, NO_PRESS, 1 / 60);
  assert.equal(machine.run.jumps, 2);
});

test("a better score becomes the best, a worse one does not, a dropped run never counts", () => {
  const machine = createArcade(10_000, SEED);
  stepArcade(machine, PRESS, 0);
  while (machine.phase === "play") stepArcade(machine, NO_PRESS, 1 / 60);
  assert.equal(machine.isNewHigh, false);
  assert.equal(machine.high, 10_000);
  const fresh = createArcade(3.7, SEED);
  assert.equal(fresh.high, 3);
  stepArcade(fresh, PRESS, 0);
  while (fresh.phase === "play") stepArcade(fresh, NO_PRESS, 1 / 60);
  assert.ok(fresh.score > 3);
  assert.equal(fresh.isNewHigh, true);
  assert.equal(fresh.high, fresh.score);
  // Leaving in the middle of a run drops it: its points never become the best.
  const left = createArcade(0, SEED);
  stepArcade(left, PRESS, 0);
  for (let frame = 0; frame < 120; frame++) stepArcade(left, NO_PRESS, 1 / 60);
  leaveArcade(left);
  assert.equal(left.phase, "ready");
  assert.equal(left.high, 0);
});

test("after a run, presses wait a moment, the score shows a while, then the cabinet is free", () => {
  const machine = startGame();
  while (machine.phase === "play") stepArcade(machine, NO_PRESS, 1 / 60);
  stepArcade(machine, PRESS, 1 / 60);
  assert.equal(machine.phase, "over", "a hop pressed at the crash does not start the next run");
  while (machine.phaseTime < OVER.lockSeconds) stepArcade(machine, NO_PRESS, 1 / 60);
  const seed = machine.seed;
  stepArcade(machine, PRESS, 1 / 60);
  assert.equal(machine.phase, "play");
  assert.notEqual(machine.seed, seed, "every run lays a new course");
  while (machine.phase === "play") stepArcade(machine, NO_PRESS, 1 / 60);
  let shown = 0;
  while (machine.phase === "over") {
    stepArcade(machine, NO_PRESS, 1 / 10);
    shown += 1 / 10;
  }
  assert.equal(machine.phase, "ready");
  assert.ok(Math.abs(shown - OVER.holdSeconds) < 0.11);
});
