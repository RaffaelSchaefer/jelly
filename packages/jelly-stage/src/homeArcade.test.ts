import assert from "node:assert/strict";
import { test } from "node:test";

import type { LivingRoomModule } from "./homeStage.ts";

import { createArcade, leaveArcade, raiseArcadeHigh, stepArcade } from "./arcadeGame.ts";
import {
  forgetArcade,
  leaveHomeArcade,
  pressArcade,
  readArcade,
  setArcadeHigh,
  stepHomeArcade,
  VERDICT_SHOWN,
  type ArcadeFrame,
} from "./homeArcade.ts";
import { planResident, sendResident, stepResident, type ResidentCue } from "./homeResident.ts";
import { createHomeStage, type HomeStage } from "./homeStage.ts";

const ID = 7;
const START = 1_795_000_000_000;
const FRAME = 1 / 30;
const MODULE = {
  createArcade,
  stepArcade,
  leaveArcade,
  raiseArcadeHigh,
} as unknown as LivingRoomModule;

/** A camera that only tracks where the shot heads, as the camera of the view does. */
function fakeCamera() {
  let goal: "screen" | "map" | null = null;
  return {
    showScreen: (on: boolean) => {
      if (on) goal = "screen";
      else if (goal === "screen") goal = "map";
    },
    readScreen: () => goal,
    takeByHand: () => {
      goal = null;
    },
  };
}

/** A home with its room module, the resident sent to the arcade and arrived there. */
function createHome(now = START) {
  const home: HomeStage = { ...createHomeStage(), module: MODULE };
  home.home = { resident: { id: ID, name: "Pixel", color: "mint", equipped: {} } };
  sendResident(home.resident, ID, { place: "arcade" }, { time: now, reducedMotion: false });
  const camera = fakeCamera();
  const clock = { now, seconds: FRAME };
  /** Moves the resident and the game one frame on, as `viewFrame.ts` does. */
  const step = () => {
    clock.now += clock.seconds * 1000;
    planResident(home.resident, ID, clock.now, { reducedMotion: false });
    const frame: ArcadeFrame = { camera, playerId: ID, ...clock, reducedMotion: false };
    const cue = stepHomeArcade(home, frame);
    const seat = { time: clock.now / 1000, seconds: clock.seconds, reducedMotion: false, cue };
    stepResident(home.resident, ID, clock.now, seat);
    return cue;
  };
  // It walks over to the cabinet from the middle of the rug.
  for (let frame = 0; frame < 30 * 12; frame++) step();
  return { home, camera, step, clock };
}

test("a resident the page sent to the cabinet arms it, a press starts a game and the shot", () => {
  const { home, camera, step } = createHome();
  assert.equal(home.resident.moment.place, "arcade");
  assert.equal(readArcade(home)?.session, "armed");
  assert.equal(camera.readScreen(), null);
  assert.equal(pressArcade(home), true);
  step();
  assert.equal(readArcade(home)?.session, "on");
  assert.equal(readArcade(home)?.phase, "play");
  assert.equal(camera.readScreen(), "screen");
  assert.equal(home.resident.scene.arcade, home.arcade.machine);
});

test("a resident at the cabinet by its own life does not arm it", () => {
  const { home, camera, step } = createHome();
  home.resident.turn = { ...home.resident.turn!, key: `own:${START}` };
  assert.equal(readArcade(home)?.session, "off");
  assert.equal(pressArcade(home), false);
  home.arcade.pressed = true;
  step();
  assert.equal(home.arcade.machine?.phase, "ready");
  assert.equal(camera.readScreen(), null);
});

test("a hand on the camera, leaving or walking off ends the game and drops its run", () => {
  for (const end of ["hand", "leave", "walk"] as const) {
    const { home, camera, step, clock } = createHome();
    pressArcade(home);
    for (let frame = 0; frame < 30; frame++) step();
    if (end === "hand") camera.takeByHand();
    if (end === "leave") leaveHomeArcade(home);
    const time = { time: clock.now, reducedMotion: false };
    if (end === "walk") sendResident(home.resident, ID, { place: "couch" }, time);
    step();
    step();
    assert.equal(readArcade(home)?.session === "on", false, end);
    assert.equal(home.arcade.machine?.phase, "ready", end);
    assert.notEqual(camera.readScreen(), "screen", end);
    assert.equal(home.arcade.machine?.high, 0, `${end}: a dropped run never counts`);
  }
});

/** Starts a run and plays it without a hop, until it ends at the first leftover. */
function loseRun(home: HomeStage, step: () => unknown): void {
  pressArcade(home);
  step();
  for (let frame = 0; frame < 30 * 30 && readArcade(home)?.phase === "play"; frame++) step();
}

/** Lets the score show until the session ends. Returns what the resident does then. */
function waitForVerdict(step: () => ResidentCue | null): ResidentCue | null {
  for (let frame = 0; frame < VERDICT_SHOWN * 30 + 2; frame++) step();
  return step();
}

test("after a run its score shows, then the camera leaves and the resident cheers on the map", () => {
  const { home, camera, step } = createHome();
  loseRun(home, step);
  assert.equal(readArcade(home)?.session, "on");
  assert.equal(home.arcade.cue.beat, null, "while the score shows, no gesture");
  const cue = waitForVerdict(step);
  assert.equal(camera.readScreen(), "map");
  const reading = readArcade(home);
  assert.equal(reading?.session, "armed");
  assert.equal(reading?.phase, "over", "the score stays on the cabinet");
  assert.equal(reading?.isNewHigh, true);
  assert.equal(cue?.beat?.key, "cheer", "a first score is a new best: it cheers");
});

test("after a run that is no new best, the resident droops", () => {
  const { home, step } = createHome();
  setArcadeHigh(home, 5000);
  loseRun(home, step);
  assert.equal(waitForVerdict(step)?.beat?.key, "sad");
});

test("a new session does not hop for a hop of the last one", () => {
  const { home, step } = createHome();
  pressArcade(home);
  step();
  home.arcade.cue.kickAt = START;
  leaveHomeArcade(home);
  step();
  pressArcade(home);
  const cue = step();
  assert.equal(cue?.kickAt, Number.NEGATIVE_INFINITY);
});

test("the best score comes from the page, stays higher, and survives leaving the home", () => {
  const { home, step } = createHome();
  setArcadeHigh(home, 300);
  step();
  assert.equal(readArcade(home)?.high, 300);
  setArcadeHigh(home, 120);
  assert.equal(readArcade(home)?.high, 300);
  forgetArcade(home);
  assert.equal(home.arcade.machine, null);
  assert.equal(readArcade(home), null);
  step();
  assert.equal(readArcade(home)?.high, 300);
});

test("while the cabinet waits for the page's player, the resident does not cheer by itself", () => {
  const { home, step } = createHome();
  assert.equal(readArcade(home)?.session, "armed");
  for (let frame = 0; frame < 30 * 20; frame++) {
    step();
    assert.equal(home.resident.moment.beat, null);
  }
});
