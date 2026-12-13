import assert from "node:assert/strict";
import { test } from "node:test";

import {
  findRoomLook,
  FINISH_BY_OBJECT,
  FLAT_TOP,
  INKED_GLOWS,
  isFlatKey,
  isObjectNamed,
  LIGHT_OBJECTS,
  LIVING_ROOM,
  MATERIAL_PREFIX,
  MOVING_OBJECTS,
  readMaterialKey,
} from "./livingRoomLayout.ts";
import { type Bounds, GLTF, PIECES, unite, WINTER_ROOM } from "./livingRoomModel.fixture.ts";
import { LIVING_ROOM_PICTURE_DATA } from "./livingRoomPictureData.ts";

const TOLERANCE = 0.01;

function isNear(actual: number | undefined, expected: number): boolean {
  return actual !== undefined && Math.abs(actual - expected) <= TOLERANCE;
}

/** Returns how far the inner face of a wall stands from the middle of the room. */
function measureInnerFace(wall: Bounds): { across: boolean; distance: number } {
  const across = wall.max[0] - wall.min[0] < wall.max[2] - wall.min[2];
  return across
    ? { across, distance: Math.min(Math.abs(wall.min[0]), Math.abs(wall.max[0])) }
    : { across, distance: -wall.max[2] };
}

test("the model holds no pictures, so loading it needs no blob URL", () => {
  assert.equal(GLTF.images?.length ?? 0, 0);
  assert.equal(GLTF.textures?.length ?? 0, 0);
  // Its data lies in the binary chunk, not behind a URI that would be fetched.
  assert.ok(GLTF.buffers.every((buffer) => buffer.uri === undefined));
});

test("one root node `room` grows the whole room, and every material is a room material", () => {
  const roots = GLTF.scenes[GLTF.scene ?? 0]?.nodes ?? [];
  assert.equal(roots.length, 1);
  const root = GLTF.nodes[roots[0] ?? -1];
  assert.equal(root?.name, "room");
  assert.ok(root?.scale?.every((value) => isNear(value, LIVING_ROOM.scale)));
  for (const material of GLTF.materials) {
    assert.ok(material.name?.startsWith(MATERIAL_PREFIX), `${material.name} lacks the prefix`);
  }
});

test("floor and walls have the size the stage counts with", () => {
  const { width, depth, wallHeight, wallThickness } = LIVING_ROOM;
  const floor = unite(PIECES.filter((piece) => piece.material === "room_floor"));
  assert.ok(isNear(floor.max[1], 0), `the floor is at ${floor.max[1]}`);
  assert.ok(isNear(floor.max[2], depth / 2), `the floor ends at ${floor.max[2]}`);
  const walls = PIECES.filter((piece) => piece.material === "room_wall");
  const outside = unite(walls);
  assert.ok(isNear(outside.max[1], wallHeight), `the walls are ${outside.max[1]} high`);
  assert.ok(isNear(outside.min[0], -width / 2 - wallThickness));
  assert.ok(isNear(outside.max[0], width / 2 + wallThickness));
  assert.ok(isNear(outside.min[2], -depth / 2 - wallThickness));
  // Side walls are thin across, the back wall is thin in depth.
  for (const wall of walls) {
    const { across, distance } = measureInnerFace(wall);
    assert.ok(isNear(distance, across ? width / 2 : depth / 2), `a wall stands at ${distance}`);
  }
  // Nothing reaches beyond the walls, the back or the top of the walls.
  const all = unite(PIECES);
  assert.ok(all.min[0] >= -width / 2 - wallThickness - TOLERANCE);
  assert.ok(all.max[0] <= width / 2 + wallThickness + TOLERANCE);
  assert.ok(all.min[2] >= -depth / 2 - wallThickness - TOLERANCE);
  assert.ok(all.max[1] <= wallHeight + TOLERANCE);
});

test("the side walls fall toward the open front and the floor is a slab, as the camera counts", () => {
  const { wallHeight, depth, shell } = LIVING_ROOM;
  const sides = PIECES.filter((piece) => piece.object.startsWith("wall_side"));
  const corners = sides.flatMap((piece) => piece.points);
  const full = corners.filter(([, y]) => y >= wallHeight - TOLERANCE);
  assert.ok(isNear(Math.max(...full.map(([, , z]) => z)), -shell.slope), "where the slope starts");
  // The top of a wall is rounded, so its front end rises a little over the height it is built to.
  const front = corners.filter(([, , z]) => z >= depth / 2 - 0.2).map(([, y]) => y);
  assert.ok(
    Math.abs(Math.max(...front) - shell.front) < 0.06,
    `the front is ${Math.max(...front)}`,
  );
  const floor = PIECES.filter((piece) => piece.material === "room_floor").flatMap((p) => p.points);
  assert.ok(isNear(Math.min(...floor.map(([, y]) => y)), shell.bottom), "the bottom of the slab");
});

test("only the floor and the rug lie in the free circle, low enough to stand on", () => {
  const { x, z, radius } = LIVING_ROOM.free;
  for (const piece of PIECES) {
    const inside = piece.points.filter(([px, , pz]) => Math.hypot(px - x, pz - z) < radius);
    if (inside.length === 0) continue;
    const key = readMaterialKey(piece.material);
    assert.ok(isFlatKey(key), `${piece.object} (${key}) stands in the free circle`);
    const top = Math.max(...inside.map(([, height]) => height));
    assert.ok(top <= FLAT_TOP, `${piece.object} rises to ${top} in the free circle`);
  }
});

// The names of the decorations of December are found in their model, `livingRoomWinter.test.ts`.
test("the moving lights still exist and glow", () => {
  for (const prefix of MOVING_OBJECTS) {
    const found = WINTER_ROOM.filter((piece) => piece.object.startsWith(prefix));
    assert.ok(found.length > 0, `no object ${prefix} in the model`);
    for (const piece of found) {
      const look = findRoomLook(piece.material, piece.neon);
      assert.equal(look.kind, "glow", `${piece.object} has the material ${piece.material}`);
    }
  }
});

test("screens and every surface with a picture carry texture coordinates", () => {
  for (const piece of PIECES) {
    const look = findRoomLook(piece.material, piece.neon);
    const picture = look.kind === "matte" ? look.picture : null;
    const needsUv = look.kind === "screen" || (picture && LIVING_ROOM_PICTURE_DATA[picture]);
    if (needsUv) assert.ok(piece.hasUv, `${piece.object} (${piece.material}) has no UVs`);
  }
});

test("the objects the light comes from still exist, so no light of the room stays dark", () => {
  for (const [light, names] of Object.entries(LIGHT_OBJECTS)) {
    const wanted: readonly string[] = typeof names === "string" ? [names] : names;
    for (const name of wanted) {
      const found = WINTER_ROOM.filter((piece) =>
        typeof names === "string"
          ? piece.object.startsWith(name)
          : isObjectNamed(piece.object, name),
      );
      assert.ok(found.length > 0, `no object ${name} for the light ${light}`);
    }
  }
  // Two monitors, two lights.
  const monitors = PIECES.filter((piece) => piece.object.startsWith(LIGHT_OBJECTS.monitor));
  assert.equal(monitors.length, 2);
});

test("solid glows with ink and every finish still name objects of the model", () => {
  for (const prefix of INKED_GLOWS) {
    const found = WINTER_ROOM.filter((piece) => piece.object.startsWith(prefix));
    const glowing = found.filter(
      (piece) => findRoomLook(piece.material, piece.neon).kind === "glow",
    );
    assert.ok(glowing.length > 0, `no glowing object ${prefix}`);
  }
  for (const [prefix] of FINISH_BY_OBJECT) {
    assert.ok(
      WINTER_ROOM.some((piece) => piece.object.startsWith(prefix)),
      `no object ${prefix} to finish`,
    );
  }
});
