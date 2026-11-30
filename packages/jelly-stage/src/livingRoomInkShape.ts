/**
 * The shape and the color of an ink outline. Its color, {@link findInk}, is to the color of its part
 * as the outline of a jelly is to its body. Its shape: for every vertex of a part, how far and where its outline moves
 * out. A pushed-out hull cracks where the model splits its vertices, at hard edges and seams of the
 * pictures, so the directions here belong to the place, not to the split vertex: every vertex at a
 * place moves the same way, along the mean of the normals that meet there, and far enough that each
 * face moves out by the full width. A sheet, such as a leaf, has no back to show as a hull: its
 * outline grows from its open edges outward in its own plane instead.
 *
 * @module
 */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix3,
  SRGBColorSpace,
  Vector3,
  type Mesh,
} from "three";

/** Places closer than this, in jelly units, are one place. */
const PLACE_GRID = 1e4;
/** Normals closer than this count once, so a face split into many triangles does not weigh more. */
const NORMAL_GRID = 1e3;
/** A corner moves out at most this many widths, so a spike stays short. */
const LONGEST_REACH = 2;

/**
 * Returns the ink of a color: as the outline of a jelly is to its body (`colors.ts` in
 * `@jelly/scene`), about half as light, at least as saturated and of the same hue. Grey, white and
 * black parts get a violet navy, like the night of the room.
 */
export function findInk(color: Color, target = new Color()): Color {
  const hsl = color.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
  const isGrey = hsl.s < 0.15;
  const hue = isGrey ? 0.69 : hsl.h;
  const saturation = isGrey ? 0.5 : Math.min(0.95, Math.max(0.55, hsl.s * 1.05 + 0.05));
  const lightness = Math.min(0.27, Math.max(0.06, hsl.l * 0.5));
  return target.setHSL(hue, saturation, lightness, SRGBColorSpace);
}

/** A part in room space: its corners, normals and triangles. */
interface PlacedPart {
  positions: Float32Array;
  normals: Float32Array;
  indices: ArrayLike<number>;
  /** The place of every vertex, the same number for vertices at the same place. */
  places: Uint32Array;
  placeCount: number;
}

/** Reads the corners, normals and triangles of a mesh in room space, and numbers their places. */
function placePart(mesh: Mesh): PlacedPart {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const count = position.count;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const turn = new Matrix3().getNormalMatrix(mesh.matrixWorld);
  const point = new Vector3();
  const byPlace = new Map<string, number>();
  const places = new Uint32Array(count);
  for (let index = 0; index < count; index++) {
    point.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld);
    point.toArray(positions, index * 3);
    const key = `${Math.round(point.x * PLACE_GRID)},${Math.round(point.y * PLACE_GRID)},${Math.round(point.z * PLACE_GRID)}`;
    let place = byPlace.get(key);
    if (place === undefined) {
      place = byPlace.size;
      byPlace.set(key, place);
    }
    places[index] = place;
    if (normal) point.fromBufferAttribute(normal, index).applyMatrix3(turn).normalize();
    else point.set(0, 1, 0);
    point.toArray(normals, index * 3);
  }
  const index = geometry.getIndex();
  const indices = index ? index.array : Array.from({ length: count }, (_, at) => at);
  return { positions, normals, indices, places, placeCount: byPlace.size };
}

/** Reads one vector of a flat array. */
function readVector(array: ArrayLike<number>, index: number, target: Vector3): Vector3 {
  return target.set(array[index * 3] ?? 0, array[index * 3 + 1] ?? 0, array[index * 3 + 2] ?? 0);
}

/** Lists the distinct normals at each place. */
function gatherNormals(part: PlacedPart): Vector3[][] {
  const gathered: Vector3[][] = Array.from({ length: part.placeCount }, () => []);
  const seen = new Set<string>();
  const normal = new Vector3();
  for (let vertex = 0; vertex < part.places.length; vertex++) {
    const place = part.places[vertex] ?? 0;
    readVector(part.normals, vertex, normal);
    const key = `${place}:${Math.round(normal.x * NORMAL_GRID)},${Math.round(normal.y * NORMAL_GRID)},${Math.round(normal.z * NORMAL_GRID)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    gathered[place]?.push(normal.clone());
  }
  return gathered;
}

/**
 * Returns the direction a place moves out along, as long as it must be for every face meeting
 * there to move out by one width: the mean of the directions, lengthened by the most it leans away
 * from any of them.
 */
function reachOut(directions: Vector3[]): Vector3 {
  const mean = new Vector3();
  for (const direction of directions) mean.add(direction);
  if (mean.lengthSq() < 1e-8) return mean;
  mean.normalize();
  let least = 1;
  for (const direction of directions) least = Math.min(least, mean.dot(direction));
  return mean.multiplyScalar(1 / Math.max(least, 1 / LONGEST_REACH));
}

/** Reads a number of a flat array, 0 past its end. */
function at(array: ArrayLike<number>, index: number): number {
  return array[index] ?? 0;
}

/** Returns the key of the edge between two places, the same either way round. */
function edgeKey(from: number, to: number): string {
  return from < to ? `${from}_${to}` : `${to}_${from}`;
}

/** Returns the corner that follows a corner in its triangle. */
function nextCorner(corner: number): number {
  return corner % 3 === 2 ? corner - 2 : corner + 1;
}

/** Counts the triangles at each edge, by the places of its ends. */
function countEdges({ indices, places }: PlacedPart): Map<string, number> {
  const uses = new Map<string, number>();
  for (let corner = 0; corner < indices.length; corner++) {
    const from = at(places, at(indices, corner));
    const key = edgeKey(from, at(places, at(indices, nextCorner(corner))));
    uses.set(key, (uses.get(key) ?? 0) + 1);
  }
  return uses;
}

/** Returns the direction away from the triangle a, b, c across its edge from a to b, in its plane. */
function pointAway(a: Vector3, b: Vector3, c: Vector3): Vector3 {
  const face = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
  const out = new Vector3().subVectors(b, a).cross(face).normalize();
  return out.dot(c.clone().sub(a)) > 0 ? out.negate() : out;
}

/** Lists, for each open edge of a sheet, the direction away from its triangle in its plane. */
function gatherOpenEdges(part: PlacedPart): Vector3[][] {
  const { indices, places, positions } = part;
  const uses = countEdges(part);
  const gathered: Vector3[][] = Array.from({ length: part.placeCount }, () => []);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let corner = 0; corner < indices.length; corner++) {
    const next = nextCorner(corner);
    const [from, to, other] = [corner, next, nextCorner(next)].map((step) => at(indices, step)) as [
      number,
      number,
      number,
    ];
    const [placeFrom, placeTo] = [at(places, from), at(places, to)];
    if (uses.get(edgeKey(placeFrom, placeTo)) !== 1) continue;
    readVector(positions, from, a);
    readVector(positions, to, b);
    const out = pointAway(a, b, readVector(positions, other, c));
    gathered[placeFrom]?.push(out);
    gathered[placeTo]?.push(out.clone());
  }
  return gathered;
}

/** Turns a direction so both sides of a plate count as one: its first non-zero axis positive. */
function turnOneWay(direction: Vector3): Vector3 {
  const first = direction.x !== 0 ? direction.x : direction.y !== 0 ? direction.y : direction.z;
  return first < 0 ? direction.negate() : direction;
}

/** Directions a part is measured across: the axes, the diagonals of the faces and of the cube. */
const ACROSS = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 1, 0],
  [1, -1, 0],
  [1, 0, 1],
  [1, 0, -1],
  [0, 1, 1],
  [0, 1, -1],
  [1, 1, 1],
  [1, 1, -1],
  [1, -1, 1],
  [-1, 1, 1],
].map(([x = 0, y = 0, z = 0]) => new Vector3(x, y, z).normalize());

/**
 * Returns the direction most of a part's surface faces, either way: across a plate, the lid of a
 * box, it is the plate's normal, however the plate is turned.
 */
function findBroadSide(part: PlacedPart): Vector3 {
  const areas = new Map<string, { area: number; direction: Vector3 }>();
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const { indices, positions } = part;
  for (let corner = 0; corner < indices.length; corner += 3) {
    readVector(positions, at(indices, corner), a);
    readVector(positions, at(indices, corner + 1), b);
    readVector(positions, at(indices, corner + 2), c);
    const face = b.sub(a).cross(c.sub(a));
    const area = face.length();
    if (area < 1e-10) continue;
    turnOneWay(face.divideScalar(area));
    const key = `${Math.round(face.x * 6)},${Math.round(face.y * 6)},${Math.round(face.z * 6)}`;
    const known = areas.get(key) ?? { area: 0, direction: new Vector3() };
    known.area += area;
    known.direction.addScaledVector(face, area);
    areas.set(key, known);
  }
  let broadest = { area: 0, direction: new Vector3(0, 1, 0) };
  for (const entry of areas.values()) if (entry.area > broadest.area) broadest = entry;
  return broadest.direction.clone().normalize();
}

/** Returns how far a part reaches along a direction. */
function measureAlong(positions: Float32Array, direction: Vector3): number {
  let low = Infinity;
  let high = -Infinity;
  const point = new Vector3();
  for (let vertex = 0; vertex < positions.length / 3; vertex++) {
    const along = readVector(positions, vertex, point).dot(direction);
    low = Math.min(low, along);
    high = Math.max(high, along);
  }
  return high > low ? high - low : 0;
}

/** How thin a part is. */
export interface BodySize {
  /** The least it reaches across: a lid is as thin as its cardboard. */
  thickness: number;
  /** The least it reaches across its broad side: a lid is as broad as its narrower side, a rod as its diameter. */
  breadth: number;
}

/**
 * Measures how thin a part is, across its broad side and a few fixed directions. Its own box would
 * call a slanted lid as thick as it is long.
 */
export function measureBody(mesh: Mesh): BodySize {
  const part = placePart(mesh);
  const broad = findBroadSide(part);
  const directions = [broad, ...ACROSS];
  const reaches = directions.map((direction) => measureAlong(part.positions, direction));
  const breadths = listInPlane(broad).map((direction) => measureAlong(part.positions, direction));
  const thickness = Math.min(...reaches);
  return { thickness, breadth: Math.max(thickness, Math.min(...breadths)) };
}

/** Lists directions in the plane of a broad side, turning around it in eighths of a half turn. */
function listInPlane(broad: Vector3): Vector3[] {
  const helper = Math.abs(broad.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const first = new Vector3().crossVectors(broad, helper).normalize();
  const second = new Vector3().crossVectors(broad, first);
  return Array.from({ length: 8 }, (_, step) => {
    const angle = (step * Math.PI) / 8;
    return first.clone().multiplyScalar(Math.cos(angle)).addScaledVector(second, Math.sin(angle));
  });
}

/**
 * Reports how much of the edges of a part are open: 0 for a closed body, about 1 for loose
 * triangles. It is measured once per part and kept in its `userData`.
 */
export function measureOpenness(mesh: Mesh): number {
  const known: unknown = mesh.userData.openness;
  if (typeof known === "number") return known;
  const part = placePart(mesh);
  const open = gatherOpenEdges(part).reduce((sum, edges) => sum + edges.length, 0) / 2;
  const openness = open / Math.max(1, part.indices.length / 2);
  mesh.userData.openness = openness;
  return openness;
}

/** What an outline of a part carries besides its shape. */
export interface OutlineLook {
  /** The ink, linear. */
  ink: { r: number; g: number; b: number };
  /** The widest the outline of this part may get, in jelly units. */
  cap: number;
  /**
   * How far its outline comes toward the camera, in jelly units: for a part flush against a wall,
   * whose outline would hide in the wall. Less than its thickness, so its back stays behind its front.
   */
  pull: number;
  /** A sheet grows from its open edges, a body along its normals. */
  sheet: boolean;
}

/** Vertices this close above the bottom of a part rest on what holds it. */
const RESTING = 0.02;
/** Their outline stays this far above the bottom, on what holds the part, never inside it. */
const RESTING_LIFT = 0.004;
/** Vertices higher up may move down freely. */
const FREE = -1e3;

/**
 * Lists for each vertex how low its outline may go: a vertex at the bottom of a part keeps it on
 * what the part rests on, the floor, the desk or a cushion, so it draws a line around the foot
 * instead of hiding in, or flickering with, that surface.
 */
function listLowest(positions: Float32Array): Float32Array {
  const count = positions.length / 3;
  let bottom = Infinity;
  for (let vertex = 0; vertex < count; vertex++)
    bottom = Math.min(bottom, at(positions, vertex * 3 + 1));
  const lowest = new Float32Array(count);
  for (let vertex = 0; vertex < count; vertex++) {
    const resting = at(positions, vertex * 3 + 1) - bottom < RESTING;
    lowest[vertex] = resting ? bottom + RESTING_LIFT : FREE;
  }
  return lowest;
}

/**
 * Builds the outline of a part in room space: its corners and triangles with `aOutline`, where
 * each vertex moves for one unit of width, its ink and `aCap`: the widest width of the part, how
 * far its outline comes toward the camera and how low each vertex may move.
 */
export function shapeOutline(mesh: Mesh, look: OutlineLook): BufferGeometry {
  const part = placePart(mesh);
  const reach = (look.sheet ? gatherOpenEdges(part) : gatherNormals(part)).map(reachOut);
  const count = part.places.length;
  const outline = new Float32Array(count * 3);
  const inks = new Float32Array(count * 3);
  const caps = new Float32Array(count * 3);
  const lowest = listLowest(part.positions);
  for (let vertex = 0; vertex < count; vertex++) {
    reach[at(part.places, vertex)]?.toArray(outline, vertex * 3);
    inks.set([look.ink.r, look.ink.g, look.ink.b], vertex * 3);
    caps.set([look.cap, look.pull, at(lowest, vertex)], vertex * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(part.positions, 3));
  geometry.setAttribute("aOutline", new BufferAttribute(outline, 3));
  geometry.setAttribute("aInk", new BufferAttribute(inks, 3));
  geometry.setAttribute("aCap", new BufferAttribute(caps, 3));
  geometry.setIndex(Array.from(part.indices));
  return geometry;
}
