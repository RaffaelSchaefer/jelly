import assert from "node:assert/strict";
import { test } from "node:test";

import type { Object3D, Scene } from "three";

import type { LivingRoom } from "./livingRoom.ts";

import { createArcade, leaveArcade, raiseArcadeHigh, stepArcade } from "./arcadeGame.ts";
import { HOME_CLOSEST, HOME_ROOM } from "./home.ts";
import {
  buildHomeRoom,
  createHomeStage,
  freeHomeRoom,
  needsHomeRoom,
  readCameraRoom,
  stepHome,
  type HomeScene,
  type HomeStage,
  type LivingRoomModule,
} from "./homeStage.ts";

const HOME = { resident: { id: 7, name: "Pixel", color: "mint", equipped: {} } };
const HALL = { size: { width: 74.8, depth: 54.7 } };

/** A room the stand-in builds, known by its number. */
function fakeRoom(number: number): LivingRoom {
  return { root: { number }, lively: { value: 1 }, textures: [] } as unknown as LivingRoom;
}

/** A scene that only lists what it holds, and the endless floor of the hall. */
function fakeScene(): HomeScene & { held: Set<unknown> } {
  const held = new Set<unknown>();
  const scene = {
    add: (object: unknown) => held.add(object),
    remove: (object: unknown) => held.delete(object),
  } as unknown as Scene;
  return { scene, floor: { visible: true } as Object3D, held };
}

/** A stand-in for `@jelly/stage/living-room` whose builds end when the test says so. */
function fakeModule() {
  const builds: { options: unknown; finish: (failed?: boolean) => void }[] = [];
  const disposed: unknown[] = [];
  let count = 0;
  const module: LivingRoomModule = {
    loadLivingRoom: (options) =>
      new Promise((resolve, reject) => {
        const room = fakeRoom((count += 1));
        builds.push({
          options,
          finish: (failed) => (failed ? reject(new Error("broken")) : resolve(room)),
        });
      }),
    updateLivingRoom: () => {},
    disposeLivingRoom: (room) => disposed.push(room.root),
    createArcade,
    stepArcade,
    leaveArcade,
    raiseArcadeHigh,
  };
  let loads = 0;
  const load = () => {
    loads += 1;
    return Promise.resolve(module);
  };
  return { load, builds, disposed, readLoads: () => loads };
}

/** Waits until the pending promises of a build have moved on. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("the camera shows the hall, or at home the living room with its own bounds", () => {
  const home = createHomeStage();
  assert.deepEqual(readCameraRoom(home, HALL), { room: HALL.size });
  home.home = HOME;
  const room = readCameraRoom(home, HALL);
  assert.equal(room.room, HOME_ROOM);
  assert.equal(room.closest, HOME_CLOSEST);
  assert.ok(room.rect && room.rect.minZ < -HOME_ROOM.depth / 2);
});

test("a built room goes into the scene in place of the endless floor, and out again", async () => {
  const home: HomeStage = { ...createHomeStage(), home: { ...HOME, optimized: true } };
  const parts = fakeScene();
  const fake = fakeModule();
  const building = buildHomeRoom(home, parts, fake.load);
  await settle();
  assert.deepEqual(fake.builds[0]?.options, { optimized: true, winter: false });
  fake.builds[0]?.finish();
  await building;
  assert.equal(parts.held.size, 1);
  assert.equal(parts.floor.visible, false);
  freeHomeRoom(home, parts);
  assert.equal(parts.held.size, 0);
  assert.equal(parts.floor.visible, true);
  assert.deepEqual(fake.disposed, [{ number: 1 }]);
  assert.equal(home.room, null);
});

test("a room that arrives after the page left the home is freed and never shown", async () => {
  const home: HomeStage = { ...createHomeStage(), home: HOME };
  const parts = fakeScene();
  const fake = fakeModule();
  const building = buildHomeRoom(home, parts, fake.load);
  await settle();
  home.home = null;
  freeHomeRoom(home, parts);
  fake.builds[0]?.finish();
  await building;
  assert.equal(parts.held.size, 0);
  assert.equal(parts.floor.visible, true);
  assert.deepEqual(fake.disposed, [{ number: 1 }]);
});

test("the other look builds the room anew and frees the old one, the module loads once", async () => {
  const home: HomeStage = { ...createHomeStage(), home: HOME };
  const parts = fakeScene();
  const fake = fakeModule();
  const first = buildHomeRoom(home, parts, fake.load);
  await settle();
  fake.builds[0]?.finish();
  await first;
  assert.equal(needsHomeRoom(home, true), false, "the same look keeps its room");
  home.home = { ...HOME, optimized: true };
  assert.equal(needsHomeRoom(home, true), true);
  const second = buildHomeRoom(home, parts, fake.load);
  assert.deepEqual(fake.disposed, [{ number: 1 }]);
  await settle();
  fake.builds[1]?.finish();
  await second;
  assert.deepEqual([...parts.held], [{ number: 2 }]);
  assert.equal(fake.readLoads(), 1);
});

test("winter builds the room anew in its winter look, and its end once more", async () => {
  const home: HomeStage = { ...createHomeStage(), home: HOME };
  const parts = fakeScene();
  const fake = fakeModule();
  const first = buildHomeRoom(home, parts, fake.load);
  await settle();
  fake.builds[0]?.finish();
  await first;
  home.home = { ...HOME, winter: true };
  assert.equal(needsHomeRoom(home, true), true);
  const second = buildHomeRoom(home, parts, fake.load);
  await settle();
  assert.deepEqual(fake.builds[1]?.options, { optimized: false, winter: true });
  fake.builds[1]?.finish();
  await second;
  assert.equal(needsHomeRoom(home, true), false, "the same winter keeps its room");
  home.home = { ...HOME, winter: false };
  assert.equal(needsHomeRoom(home, true), true);
});

test("a build that fails leaves the endless floor and reports its error", async () => {
  const home: HomeStage = { ...createHomeStage(), home: HOME };
  const parts = fakeScene();
  const fake = fakeModule();
  const building = buildHomeRoom(home, parts, fake.load);
  await settle();
  fake.builds[0]?.finish(true);
  await assert.rejects(building, /broken/);
  assert.equal(home.room, null);
  assert.equal(parts.floor.visible, true);
  assert.equal(parts.held.size, 0);
});

test("entering the home asks for a room, being at home only for another look", () => {
  const home = createHomeStage();
  assert.equal(needsHomeRoom(home, false), false, "no home, no room");
  home.home = HOME;
  assert.equal(needsHomeRoom(home, false), true);
  assert.equal(needsHomeRoom(home, true), false);
});

test("at home the hall stays hidden, also when it was built anew meanwhile", () => {
  const home = createHomeStage();
  const hall = { furniture: { visible: true }, venue: { visible: true } } as never;
  stepHome(home, hall, { time: 0, reducedMotion: false });
  assert.deepEqual(hall, { furniture: { visible: true }, venue: { visible: true } });
  home.home = HOME;
  stepHome(home, hall, { time: 0, reducedMotion: false });
  assert.deepEqual(hall, { furniture: { visible: false }, venue: { visible: false } });
});
