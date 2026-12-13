/**
 * Reads `livingRoom.glb` and the decorations of December, `livingRoomWinter.glb`, for the tests,
 * without three.js: every primitive of a model with its object, its material and its corners where
 * they lie in the room. `livingRoomModel.test.ts` checks the room against it,
 * `livingRoomWinter.test.ts` the decorations, `livingRoomPlaces.test.ts` the places of the home.
 *
 * @module
 */

import { readFileSync } from "node:fs";

/** A point in the room: x, y and z. */
export type Vec3 = [number, number, number];
type Axis = 0 | 1 | 2;
type Matrix = number[];

/** A box in the room. */
export interface Bounds {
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

/** The JSON of the model, as far as the tests read it. */
export interface Gltf {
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
export interface Piece extends Bounds {
  object: string;
  material: string;
  neon: boolean;
  hasUv: boolean;
  points: Vec3[];
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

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
export function surround(points: Vec3[]): Bounds {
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
export function unite(boxes: Bounds[]): Bounds {
  return surround(boxes.flatMap((box) => [box.min, box.max]));
}

/** Reads a GLB beside this file: its JSON chunk and the binary chunk after it. */
function readGlb(name: string): Glb {
  const file = readFileSync(new URL(name, import.meta.url));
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

const GLB = readGlb("livingRoom.glb");
const WINTER_GLB = readGlb("livingRoomWinter.glb");

/** The JSON of the model. */
export const GLTF = GLB.gltf;
/** Every primitive of the model, read once for all tests. */
export const PIECES = listPieces(GLB);
/** The JSON of the decorations of December. */
export const WINTER_GLTF = WINTER_GLB.gltf;
/** Every primitive of the decorations of December. */
export const WINTER_PIECES = listPieces(WINTER_GLB);
/** The room as it stands in winter: the model and its decorations. */
export const WINTER_ROOM = [...PIECES, ...WINTER_PIECES];

/**
 * Returns the corners of the object with exactly this name, in the room or in its decorations of
 * December, empty when neither has it.
 */
export function listObjectPoints(name: string): Vec3[] {
  return WINTER_ROOM.filter((piece) => piece.object === name).flatMap((piece) => piece.points);
}
