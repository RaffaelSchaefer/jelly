import assert from "node:assert/strict";
import { test } from "node:test";

import { JELLY_COLORS } from "@jelly/scene/colors";
import {
  BoxGeometry,
  Color,
  Mesh,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
} from "three";

import { findInk, measureBody, measureOpenness, shapeOutline } from "./livingRoomInkShape.ts";

const HSL = () => ({ h: 0, s: 0, l: 0 });

/** Returns the difference of two hues on the color circle, 0 to 0.5. */
function hueGap(first: number, second: number): number {
  const gap = Math.abs(first - second) % 1;
  return Math.min(gap, 1 - gap);
}

/** A mesh of a geometry, placed in the room. */
function place(geometry: BufferGeometry, turn = 0): Mesh {
  const mesh = new Mesh(geometry);
  mesh.rotation.set(turn, turn / 2, 0);
  mesh.updateMatrixWorld(true);
  return mesh;
}

/** Reads one vector of an attribute. */
function readAt(geometry: BufferGeometry, name: string, index: number): Vector3 {
  return new Vector3().fromBufferAttribute(geometry.getAttribute(name), index);
}

test("the ink of a part is to its color as the outline of a jelly is to its body", () => {
  for (const [name, palette] of Object.entries(JELLY_COLORS)) {
    const ink = findInk(new Color(palette.hex)).getHSL(HSL(), SRGBColorSpace);
    const outline = new Color(palette.outline).getHSL(HSL(), SRGBColorSpace);
    assert.ok(Math.abs(ink.l - outline.l) < 0.08, `${name}: ink as light as ${ink.l}`);
    assert.ok(hueGap(ink.h, outline.h) < 0.04, `${name}: ink of hue ${ink.h}`);
    assert.ok(ink.s >= 0.55, `${name}: ink saturated ${ink.s}`);
  }
});

test("grey, white and black parts get a violet navy ink, never black", () => {
  for (const grey of ["#ffffff", "#808080", "#000000"]) {
    const ink = findInk(new Color(grey)).getHSL(HSL(), SRGBColorSpace);
    assert.ok(ink.l >= 0.06, `${grey}: ink as light as ${ink.l}`);
    assert.ok(ink.s >= 0.4 && hueGap(ink.h, 0.69) < 0.02, `${grey}: ink ${JSON.stringify(ink)}`);
  }
});

test("a body's outline moves every vertex at a corner alike, each face out by one width", () => {
  const mesh = place(new BoxGeometry(2, 1, 0.5), 0.4);
  const outline = shapeOutline(mesh, { ink: new Color(), cap: 1, pull: 0, sheet: false });
  const byPlace = new Map<string, Vector3>();
  for (let vertex = 0; vertex < outline.getAttribute("position").count; vertex++) {
    const at = readAt(outline, "position", vertex);
    const move = readAt(outline, "aOutline", vertex);
    const key = at
      .toArray()
      .map((value) => value.toFixed(3))
      .join();
    const known = byPlace.get(key);
    if (known) assert.ok(known.distanceTo(move) < 1e-5, "a corner cracks open");
    byPlace.set(key, move);
    // The box's own normal at this vertex: the face it belongs to moves out by exactly one width.
    const normal = new Vector3()
      .fromBufferAttribute(mesh.geometry.getAttribute("normal"), vertex)
      .transformDirection(mesh.matrixWorld);
    assert.ok(Math.abs(move.dot(normal) - 1) < 1e-4, `a face moves ${move.dot(normal)}`);
  }
  assert.equal(byPlace.size, 8);
});

test("a sheet's outline grows from its open edges in its own plane", () => {
  const mesh = place(new PlaneGeometry(2, 1, 4, 2));
  assert.equal(measureOpenness(place(new BoxGeometry(1, 1, 1))), 0);
  assert.ok(measureOpenness(mesh) > 0.2);
  const outline = shapeOutline(mesh, { ink: new Color(), cap: 1, pull: 0, sheet: true });
  for (let vertex = 0; vertex < outline.getAttribute("position").count; vertex++) {
    const at = readAt(outline, "position", vertex);
    const move = readAt(outline, "aOutline", vertex);
    const isEdge = Math.abs(Math.abs(at.x) - 1) < 1e-5 || Math.abs(Math.abs(at.y) - 0.5) < 1e-5;
    assert.equal(move.length() > 0.5, isEdge, `vertex at ${at.toArray()}`);
    assert.ok(Math.abs(move.z) < 1e-6, "the outline leaves the plane");
    if (isEdge) assert.ok(move.x * at.x >= 0 && move.y * at.y >= 0, "the outline grows inward");
  }
});

test("a slanted lid is as thin as its cardboard and as broad as its narrower side", () => {
  const lid = place(new BoxGeometry(1.2, 0.025, 0.8), 0.7);
  const { thickness, breadth } = measureBody(lid);
  assert.ok(Math.abs(thickness - 0.025) < 0.002, `thickness ${thickness}`);
  assert.ok(Math.abs(breadth - 0.8) < 0.08, `breadth ${breadth}`);
});
