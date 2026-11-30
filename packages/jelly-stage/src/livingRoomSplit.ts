/**
 * Splits the long triangles of a lit batch of the living room. Its light changes slowly over a
 * surface and is computed per vertex (`roomLight.glsl`), so floor, walls and long boards need
 * vertices close enough together for the pools of the lights to stay round. A split triangle shares
 * the middle of its edge with its neighbour, so no seam opens between them. Slivers, such as the
 * rounded edges of a board, stay whole: their light hardly changes across them.
 *
 * @module
 */

import { BufferAttribute, BufferGeometry, Vector3 } from "three";

/** A sliver lower than this, in jelly units, stays whole. */
const SLIVER = 0.15;

/** The vertices of a geometry while it splits: its own, then the middles of the edges split. */
interface Vertices {
  names: string[];
  sources: BufferAttribute[];
  added: number[][];
  count: number;
  middles: Map<string, number>;
}

/** Reads one number of a vertex. */
function readValue(vertices: Vertices, vertex: number, slot: number, item: number): number {
  const source = vertices.sources[slot];
  if (!source) return 0;
  if (vertex < vertices.count) return source.getComponent(vertex, item);
  return vertices.added[slot]?.[(vertex - vertices.count) * source.itemSize + item] ?? 0;
}

/** Reads where a vertex lies. */
function readPoint(vertices: Vertices, vertex: number): Vector3 {
  const slot = vertices.names.indexOf("position");
  return new Vector3(
    readValue(vertices, vertex, slot, 0),
    readValue(vertices, vertex, slot, 1),
    readValue(vertices, vertex, slot, 2),
  );
}

/** Returns the vertex in the middle of an edge, made once for both triangles at the edge. */
function findMiddle(vertices: Vertices, from: number, to: number): number {
  const key = from < to ? `${from}_${to}` : `${to}_${from}`;
  const known = vertices.middles.get(key);
  if (known !== undefined) return known;
  const middle = vertices.count + vertices.middles.size;
  vertices.middles.set(key, middle);
  vertices.sources.forEach((source, slot) => {
    const values = Array.from(
      { length: source.itemSize },
      (_, item) =>
        (readValue(vertices, from, slot, item) + readValue(vertices, to, slot, item)) / 2,
    );
    // A normal between two others keeps its length.
    const isNormal = vertices.names[slot] === "normal";
    const length = isNormal ? Math.hypot(...values) || 1 : 1;
    vertices.added[slot]?.push(...values.map((value) => value / length));
  });
  return middle;
}

/** Splits a triangle at the middle of its longest edge until no edge is longer, or it is a sliver. */
function splitTriangle(vertices: Vertices, corners: number[], longest2: number, out: number[]) {
  const points = corners.map((corner) => readPoint(vertices, corner));
  const edges = [0, 1, 2].map(
    (at) => points[at]?.distanceToSquared(points[(at + 1) % 3] ?? new Vector3()) ?? 0,
  );
  const longestEdge = edges.indexOf(Math.max(...edges));
  const length2 = edges[longestEdge] ?? 0;
  const [a = new Vector3(), b = new Vector3(), c = new Vector3()] = points;
  const height = b.clone().sub(a).cross(c.clone().sub(a)).length() / Math.sqrt(length2 || 1);
  if (length2 <= longest2 || height < SLIVER) {
    out.push(...corners);
    return;
  }
  const [from = 0, to = 0, other = 0] = [0, 1, 2].map((step) => corners[(longestEdge + step) % 3]);
  const middle = findMiddle(vertices, from, to);
  splitTriangle(vertices, [from, middle, other], longest2, out);
  splitTriangle(vertices, [middle, to, other], longest2, out);
}

/**
 * Splits the long triangles of a merged, indexed batch until no edge is longer than `longest`,
 * every attribute interpolated. Returns the batch itself when nothing is long.
 */
export function splitLongEdges(geometry: BufferGeometry, longest: number): BufferGeometry {
  const index = geometry.getIndex();
  if (!index) return geometry;
  const names = Object.keys(geometry.attributes);
  const sources = names.map((name) => geometry.getAttribute(name) as BufferAttribute);
  const vertices: Vertices = {
    names,
    sources,
    added: names.map(() => []),
    count: geometry.getAttribute("position").count,
    middles: new Map(),
  };
  const triangles: number[] = [];
  for (let corner = 0; corner < index.count; corner += 3) {
    const corners = [index.getX(corner), index.getX(corner + 1), index.getX(corner + 2)];
    splitTriangle(vertices, corners, longest * longest, triangles);
  }
  if (vertices.middles.size === 0) return geometry;
  const split = new BufferGeometry();
  sources.forEach((source, slot) => {
    const added = vertices.added[slot] ?? [];
    const array = new Float32Array(source.count * source.itemSize + added.length);
    for (let vertex = 0; vertex < source.count; vertex++) {
      for (let item = 0; item < source.itemSize; item++) {
        array[vertex * source.itemSize + item] = source.getComponent(vertex, item);
      }
    }
    array.set(added, source.count * source.itemSize);
    split.setAttribute(names[slot] ?? "", new BufferAttribute(array, source.itemSize));
  });
  split.setIndex(triangles);
  geometry.dispose();
  return split;
}
