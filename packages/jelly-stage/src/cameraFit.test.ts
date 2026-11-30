import assert from "node:assert/strict";
import { test } from "node:test";

import { PerspectiveCamera } from "three";

import { FIELD_OF_VIEW_DEGREES, fitCamera, listHallPoints, projectToScreen } from "./cameraFit.ts";
import { listHomeFramePoints } from "./home.ts";
import { bendToLens, LENS_RANGE } from "./lens.ts";
import { DEFAULT_ROOM, type ScenePoint } from "./world.ts";

/** The bands of the map in the app: window buttons on top, the dock below. */
const MAP_INSETS = { top: 44, bottom: 70 };
const SCREENS = [
  { width: 1280, height: 720 },
  { width: 900, height: 900 },
  { width: 520, height: 460 },
  { width: 1920, height: 1080 },
  { width: 420, height: 800 },
  { width: 2400, height: 600 },
];
/** Rounding of the fit, in CSS pixels. */
const TOLERANCE = 0.6;

/** Reports where the points land on screen after the lens, as the map shows them. */
function measurePicture(points: ScenePoint[], size: { width: number; height: number }) {
  const camera = new PerspectiveCamera(FIELD_OF_VIEW_DEGREES, 1, 1, 300);
  const screen = { size, insets: MAP_INSETS, lensStrength: LENS_RANGE.usual };
  fitCamera(camera, screen, points);
  camera.updateMatrixWorld();
  const shown = points.map((point) =>
    bendToLens(projectToScreen(camera, point, size), size, LENS_RANGE.usual),
  );
  return { camera, shown };
}

for (const [name, points] of [
  ["living room", listHomeFramePoints()],
  ["hall", listHallPoints(DEFAULT_ROOM)],
] as const) {
  test(`the whole ${name} fits between the bands of the map on any screen`, () => {
    for (const size of SCREENS) {
      const { shown } = measurePicture(points, size);
      for (const point of shown) {
        const where = `${size.width}×${size.height}: ${point.x}, ${point.y}`;
        assert.ok(point.x >= -TOLERANCE && point.x <= size.width + TOLERANCE, where);
        assert.ok(point.y >= MAP_INSETS.top - TOLERANCE, where);
        assert.ok(point.y <= size.height - MAP_INSETS.bottom + TOLERANCE, where);
      }
    }
  });
}

test("the living room fills the free band from edge to edge in one direction", () => {
  for (const size of SCREENS) {
    const { shown } = measurePicture(listHomeFramePoints(), size);
    const xs = shown.map((point) => point.x);
    const ys = shown.map((point) => point.y);
    const freeHeight = size.height - MAP_INSETS.top - MAP_INSETS.bottom;
    const width = (Math.max(...xs) - Math.min(...xs)) / size.width;
    const height = (Math.max(...ys) - Math.min(...ys)) / freeHeight;
    assert.ok(Math.max(width, height) > 0.9, `${size.width}×${size.height}: ${width}, ${height}`);
  }
});

test("the camera looks down from the front and starts unzoomed", () => {
  const { camera } = measurePicture(listHomeFramePoints(), SCREENS[0]!);
  assert.equal(camera.zoom, 1);
  assert.equal(camera.position.x, 0);
  assert.ok(camera.position.y > 0 && camera.position.z > 0);
  assert.ok(camera.far >= 300);
});
