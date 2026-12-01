import assert from "node:assert/strict";
import { test } from "node:test";

import { BoxGeometry, PlaneGeometry, Triangle, Vector3, type BufferGeometry } from "three";

import { splitLongEdges } from "./livingRoomSplit.ts";

/** Lists the triangles of a geometry. */
function listTriangles(geometry: BufferGeometry): Triangle[] {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const corner = (at: number) =>
    new Vector3().fromBufferAttribute(position, index ? index.getX(at) : at);
  return Array.from({ length: count / 3 }, (_, triangle) => {
    const first = triangle * 3;
    return new Triangle(corner(first), corner(first + 1), corner(first + 2));
  });
}

/** Returns the area of all triangles of a geometry. */
function measureArea(geometry: BufferGeometry): number {
  return listTriangles(geometry).reduce((sum, triangle) => sum + triangle.getArea(), 0);
}

test("long triangles of a lit surface split until no edge is longer, its area as it was", () => {
  const floor = new PlaneGeometry(6, 4);
  const area = measureArea(floor);
  const split = splitLongEdges(floor, 0.8);
  assert.ok(Math.abs(measureArea(split) - area) < 1e-4);
  assert.ok(split.getIndex() !== null, "the split surface shares its vertices");
  for (const { a, b, c } of listTriangles(split)) {
    for (const [from, to] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const) {
      assert.ok(from.distanceTo(to) <= 0.8 + 1e-6, `an edge is ${from.distanceTo(to)} long`);
    }
  }
  // The normal of a flat face stays as it was.
  const normal = split.getAttribute("normal");
  for (let vertex = 0; vertex < normal.count; vertex++) assert.equal(normal.getZ(vertex), 1);
});

test("short triangles and slivers stay as they are", () => {
  const small = new BoxGeometry(0.5, 0.5, 0.5);
  assert.equal(splitLongEdges(small, 0.8), small);
  const sliver = new BoxGeometry(10, 0.05, 0.05);
  assert.equal(listTriangles(splitLongEdges(sliver, 0.8)).length, 12);
});
