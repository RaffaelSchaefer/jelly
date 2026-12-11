import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { test } from "node:test";

import {
  findGlowMotion,
  findRoomLook,
  FINISH_BY_OBJECT,
  isObjectNamed,
  LIGHT_OBJECTS,
  LIVING_ROOM,
  MATERIAL_PREFIX,
  MOVING_OBJECTS,
} from "./livingRoomLayout.ts";
import { PIECES, WINTER_GLTF, WINTER_PIECES } from "./livingRoomModel.fixture.ts";
import { LIVING_ROOM_PICTURE_DATA } from "./livingRoomPictureData.ts";
import { HOME_CORE } from "./livingRoomPlaces.ts";
import { LIVING_ROOM_WINTER_PICTURE_DATA } from "./livingRoomWinterPictureData.ts";

/** The decorations stay small, so the chunk of December loads quickly. */
const BUDGET = { bytes: 300 * 1024, vertices: 15_000 };
/** The objects the stage and its tests know the decorations by. */
const CONTRACT = [
  "tree_body",
  "tree_bulb",
  "tree_star",
  "tree_skirt",
  "gift_0",
  "gift_1",
  "gift_2",
  "gift_3",
  "pine_garland",
  "stocking_0",
  "stocking_1",
  "stocking_2",
  "wreath",
  "plush_santa",
  "cocoa",
];
/** The stockings hang from the front of the TV sideboard, over the edge of the open middle. */
const HANGING = "stocking_";
const TOLERANCE = 0.01;

test("the decorations hold no pictures, so loading them needs no blob URL", () => {
  assert.equal(WINTER_GLTF.images?.length ?? 0, 0);
  assert.equal(WINTER_GLTF.textures?.length ?? 0, 0);
  assert.ok(WINTER_GLTF.buffers.every((buffer) => buffer.uri === undefined));
});

test("the decorations grow like the room from one root and use room materials only", () => {
  const roots = WINTER_GLTF.scenes[WINTER_GLTF.scene ?? 0]?.nodes ?? [];
  assert.equal(roots.length, 1);
  const root = WINTER_GLTF.nodes[roots[0] ?? -1];
  assert.equal(root?.name, "winter");
  assert.ok(root?.scale?.every((value) => Math.abs(value - LIVING_ROOM.scale) < TOLERANCE));
  for (const material of WINTER_GLTF.materials) {
    assert.ok(material.name?.startsWith(MATERIAL_PREFIX), `${material.name} lacks the prefix`);
  }
});

test("the decorations keep to their budget", () => {
  const { size } = statSync(new URL("livingRoomWinter.glb", import.meta.url));
  assert.ok(size <= BUDGET.bytes, `the model has ${size} bytes`);
  const vertices = WINTER_PIECES.reduce((sum, piece) => sum + piece.points.length, 0);
  assert.ok(vertices <= BUDGET.vertices, `the model has ${vertices} vertices`);
});

test("every object the stage knows the decorations by is there, apart from the room's", () => {
  const room = new Set(PIECES.map((piece) => piece.object));
  for (const name of CONTRACT) {
    const found = WINTER_PIECES.filter((piece) => isObjectNamed(piece.object, name));
    assert.ok(found.length > 0, `no object ${name}`);
  }
  for (const piece of WINTER_PIECES) {
    assert.ok(!room.has(piece.object), `${piece.object} is also in the room`);
  }
});

test("the decorations stand in the room and keep out of its open middle", () => {
  const { width, depth, wallHeight, free } = LIVING_ROOM;
  const { minX, maxX, minZ, maxZ } = HOME_CORE;
  for (const piece of WINTER_PIECES) {
    for (const [x, y, z] of piece.points) {
      assert.ok(Math.abs(x) <= width / 2 + TOLERANCE, `${piece.object} pokes through a side wall`);
      assert.ok(z >= -depth / 2 - TOLERANCE && z <= depth / 2, `${piece.object} leaves the floor`);
      assert.ok(y >= -TOLERANCE && y <= wallHeight, `${piece.object} at ${y}`);
      assert.ok(Math.hypot(x - free.x, z - free.z) >= free.radius, `${piece.object} is on the rug`);
      const isInCore = x > minX && x < maxX && z > minZ && z < maxZ;
      if (!piece.object.startsWith(HANGING)) {
        assert.ok(!isInCore, `${piece.object} stands in the open middle`);
      }
    }
  }
});

test("the bulbs of the tree sparkle, its star glows, and its parts find their finish", () => {
  const sparkling = MOVING_OBJECTS.filter((prefix) => findGlowMotion(prefix) === "sparkle");
  assert.deepEqual(sparkling, ["tree_bulb"]);
  const bulbs = WINTER_PIECES.filter((piece) => piece.object.startsWith("tree_bulb"));
  assert.equal(bulbs.length, 16);
  const stars = WINTER_PIECES.filter((piece) => piece.object.startsWith(LIGHT_OBJECTS.star));
  assert.ok(stars.length > 0, "no star");
  for (const piece of [...bulbs, ...stars]) {
    assert.equal(findRoomLook(piece.material, piece.neon).kind, "glow", piece.object);
  }
  assert.ok(stars.every((piece) => piece.material === "room_neon_gold"));
  const room = new Set(PIECES.map((piece) => piece.object));
  const winterly = FINISH_BY_OBJECT.filter(
    ([prefix]) => ![...room].some((o) => o.startsWith(prefix)),
  );
  assert.ok(winterly.length > 0);
  for (const [prefix] of winterly) {
    assert.ok(
      WINTER_PIECES.some((piece) => piece.object.startsWith(prefix)),
      `no ${prefix}`,
    );
  }
});

test("the atlas of December comes with the decorations only, and every part on it has UVs", () => {
  assert.match(LIVING_ROOM_WINTER_PICTURE_DATA.atlas_winter ?? "", /^data:image\/webp;base64,/);
  assert.equal(LIVING_ROOM_PICTURE_DATA.atlas_winter, undefined);
  for (const piece of WINTER_PIECES) {
    const look = findRoomLook(piece.material, piece.neon);
    if (look.kind === "matte" && look.picture === "atlas_winter") {
      assert.ok(piece.hasUv, `${piece.object} has no UVs`);
    }
  }
});
