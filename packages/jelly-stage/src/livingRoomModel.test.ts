import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
import { LIVING_ROOM_PICTURE_DATA } from "./livingRoomPictureData.ts";

type Vec3 = [number, number, number];
type Axis = 0 | 1 | 2;
type Matrix = number[];

/** A box in the room. */
interface Bounds {
  min: Vec3;
  max: Vec3;
}

/** The parts of the glTF file the tests read. */
interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
  matrix?: number[];
}

interface GltfPrimitive {
  attributes: Record<string, number>;
  material?: number;
}

interface Gltf {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: GltfNode[];
  meshes: { primitives: GltfPrimitive[] }[];
  materials: { name?: string; extras?: { neon?: number } }[];
  accessors: { bufferView?: number; byteOffset?: number; count: number }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
  buffers: { uri?: string }[];
  images?: unknown[];
  textures?: unknown[];
}

/** The model: its JSON chunk and its binary chunk. */
interface Glb {
  gltf: Gltf;
  binary: Buffer;
}

/** One primitive of the model, its corners where they lie in the room. */
interface Piece extends Bounds {
  object: string;
  material: string;
  neon: boolean;
  hasUv: boolean;
  points: Vec3[];
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const TOLERANCE = 0.01;

/** Reads three numbers of the glTF file, `fallback` for each one it leaves out. */
function readVec3(values: number[] | undefined, fallback: number): Vec3 {
  const [x = fallback, y = fallback, z = fallback] = values ?? [];
  return [x, y, z];
}

/** Multiplies two column-major 4×4 matrices. */
function multiply(first: Matrix, second: Matrix): Matrix {
  return Array.from({ length: 16 }, (_, index) => {
    const row = index % 4;
    const column = Math.floor(index / 4);
    let sum = 0;
    for (let step = 0; step < 4; step++) {
      sum += (first[step * 4 + row] ?? 0) * (second[column * 4 + step] ?? 0);
    }
    return sum;
  });
}

/** The matrix of a node from its translation, rotation and scale. */
function compose(node: GltfNode): Matrix {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = readVec3(node.translation, 0);
  const [x, y, z] = readVec3(node.rotation, 0);
  const w = node.rotation?.[3] ?? 1;
  const [sx, sy, sz] = readVec3(node.scale, 1);
  return [
    (1 - 2 * (y * y + z * z)) * sx,
    2 * (x * y + w * z) * sx,
    2 * (x * z - w * y) * sx,
    0,
    2 * (x * y - w * z) * sy,
    (1 - 2 * (x * x + z * z)) * sy,
    2 * (y * z + w * x) * sy,
    0,
    2 * (x * z + w * y) * sz,
    2 * (y * z - w * x) * sz,
    (1 - 2 * (x * x + y * y)) * sz,
    0,
    tx,
    ty,
    tz,
    1,
  ];
}

/** Moves a point by a matrix. */
function transform(matrix: Matrix, [x, y, z]: Vec3): Vec3 {
  const read = (index: number) => matrix[index] ?? 0;
  const along = (axis: Axis) => read(axis) * x + read(4 + axis) * y + read(8 + axis) * z;
  return [along(0) + read(12), along(1) + read(13), along(2) + read(14)];
}

/** The box around several points. */
function surround(points: Vec3[]): Bounds {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const [x, y, z] of points) {
    min[0] = Math.min(min[0], x);
    min[1] = Math.min(min[1], y);
    min[2] = Math.min(min[2], z);
    max[0] = Math.max(max[0], x);
    max[1] = Math.max(max[1], y);
    max[2] = Math.max(max[2], z);
  }
  return { min, max };
}

/** The box around several boxes. */
function unite(boxes: Bounds[]): Bounds {
  return surround(boxes.flatMap((box) => [box.min, box.max]));
}

/** Reads the GLB: its JSON chunk and the binary chunk after it. */
function readGlb(): Glb {
  const file = readFileSync(new URL("livingRoom.glb", import.meta.url));
  const length = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + length).toString("utf8")) as Gltf;
  return { gltf, binary: file.subarray(20 + length + 8) };
}

/** Reads the positions of a primitive, float triples as the exporter writes them. */
function readPositions({ gltf, binary }: Glb, primitive: GltfPrimitive): Vec3[] {
  const accessor = gltf.accessors[primitive.attributes.POSITION ?? -1];
  const view = gltf.bufferViews[accessor?.bufferView ?? -1];
  if (!accessor || !view) return [];
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const stride = view.byteStride ?? 12;
  return Array.from({ length: accessor.count }, (_, index) => {
    const at = start + index * stride;
    return [binary.readFloatLE(at), binary.readFloatLE(at + 4), binary.readFloatLE(at + 8)];
  });
}

/** One primitive of a node, where it lies in the room. */
function readPiece(glb: Glb, node: GltfNode, primitive: GltfPrimitive, matrix: Matrix): Piece {
  const material = glb.gltf.materials[primitive.material ?? -1];
  const points = readPositions(glb, primitive).map((point) => transform(matrix, point));
  return {
    object: node.name ?? "",
    material: material?.name ?? "",
    neon: (material?.extras?.neon ?? 0) > 0,
    hasUv: "TEXCOORD_0" in primitive.attributes,
    points,
    ...surround(points),
  };
}

/** Every primitive of the model with its material and where it lies in the room. */
function listPieces(glb: Glb): Piece[] {
  const { gltf } = glb;
  const pieces: Piece[] = [];
  const visit = (index: number, parent: Matrix) => {
    const node = gltf.nodes[index];
    if (!node) return;
    const matrix = multiply(parent, compose(node));
    const primitives = gltf.meshes[node.mesh ?? -1]?.primitives ?? [];
    pieces.push(...primitives.map((primitive) => readPiece(glb, node, primitive, matrix)));
    for (const child of node.children ?? []) visit(child, matrix);
  };
  for (const root of gltf.scenes[gltf.scene ?? 0]?.nodes ?? []) visit(root, IDENTITY);
  return pieces;
}

const GLB = readGlb();
const GLTF = GLB.gltf;
const PIECES = listPieces(GLB);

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

test("the moving lights still exist and glow", () => {
  for (const prefix of MOVING_OBJECTS) {
    const found = PIECES.filter((piece) => piece.object.startsWith(prefix));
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
      const found = PIECES.filter((piece) =>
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
    const found = PIECES.filter((piece) => piece.object.startsWith(prefix));
    const glowing = found.filter(
      (piece) => findRoomLook(piece.material, piece.neon).kind === "glow",
    );
    assert.ok(glowing.length > 0, `no glowing object ${prefix}`);
  }
  for (const [prefix] of FINISH_BY_OBJECT) {
    assert.ok(
      PIECES.some((piece) => piece.object.startsWith(prefix)),
      `no object ${prefix} to finish`,
    );
  }
});
