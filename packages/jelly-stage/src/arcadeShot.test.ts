import assert from "node:assert/strict";
import { test } from "node:test";

import { PerspectiveCamera } from "three";

import type { NewsView } from "./newsCamera.ts";

import { hitsScreen, planScreenShot, readCameraPose, SCREEN_SHOT } from "./arcadeShot.ts";
import { JELLY_TALL } from "./homePaths.ts";
import { LIVING_ROOM } from "./livingRoomLayout.ts";
import { ARCADE_SCREEN, ROOM_PLACES } from "./livingRoomPlaces.ts";
import { projectNews } from "./newsCamera.ts";
import { applyNewsPose } from "./newsCameraRig.ts";

/** Pictures of the map: wide, the small window, and a tall one. Bands as the map leaves them. */
const VIEWS: Record<string, NewsView> = {
  wide: { aspect: 1280 / 720, top: 44 / 720, bottom: 650 / 720 },
  small: { aspect: 520 / 460, top: 44 / 460, bottom: 390 / 460 },
  tall: { aspect: 420 / 760, top: 44 / 760, bottom: 690 / 760 },
};

/** The resident at the controls hops this high at most while it plays along. */
const HOP = 0.3;

for (const [name, view] of Object.entries(VIEWS)) {
  test(`the shot fits the whole screen into the free band of the ${name} picture`, () => {
    const pose = planScreenShot(view);
    const shares = ARCADE_SCREEN.map((corner) => {
      const seen = projectNews(pose, corner, view.aspect);
      return { across: seen.x, down: (1 - seen.y) / 2, depth: seen.depth };
    });
    for (const share of shares) {
      assert.ok(share.depth > 1, "the screen lies in front of the camera");
      assert.ok(Math.abs(share.across) <= SCREEN_SHOT.widest + 1e-6);
      assert.ok(share.down >= view.top - 1e-6 && share.down <= view.bottom + 1e-6);
    }
    const downs = shares.map((share) => share.down);
    const height = Math.max(...downs) - Math.min(...downs);
    const width = Math.max(...shares.map((share) => Math.abs(share.across)));
    const filled = Math.max(
      height / ((view.bottom - view.top) * SCREEN_SHOT.fill),
      width / SCREEN_SHOT.widest,
    );
    // Perspective makes the near edge larger than the far one, so the measure is a little cautious.
    assert.ok(
      filled > 0.9 && filled <= 1 + 1e-9,
      `the screen fills ${filled.toFixed(3)} of what it may`,
    );
  });
}

test("the shot looks over the head of the resident at the controls and stays in the room", () => {
  const pose = planScreenShot(VIEWS.wide!);
  const { position } = pose;
  assert.ok(
    Math.abs(position.x) < LIVING_ROOM.width / 2 && Math.abs(position.z) < LIVING_ROOM.depth / 2,
  );
  const { spot } = ROOM_PLACES.arcade;
  const head = JELLY_TALL + HOP;
  for (const corner of ARCADE_SCREEN.slice(0, 2)) {
    // Where the sight line to a low corner passes the resident, it is higher than its head.
    const flat = { x: corner.x - position.x, z: corner.z - position.z };
    const along =
      ((spot.x - position.x) * flat.x + (spot.z - position.z) * flat.z) /
      (flat.x ** 2 + flat.z ** 2);
    const height = position.y + (corner.y - position.y) * Math.min(1, Math.max(0, along));
    assert.ok(height > head, `the sight line passes at ${height.toFixed(2)}, the head at ${head}`);
  }
});

test("a ray through the middle of the screen meets it, one beside the cabinet does not", () => {
  const middle = ARCADE_SCREEN.reduce(
    (sum, corner) => ({
      x: sum.x + corner.x / 4,
      y: sum.y + corner.y / 4,
      z: sum.z + corner.z / 4,
    }),
    { x: 0, y: 0, z: 0 },
  );
  const origin = { x: 4, y: 4, z: 0 };
  const toward = (point: { x: number; y: number; z: number }) => ({
    origin,
    direction: { x: point.x - origin.x, y: point.y - origin.y, z: point.z - origin.z },
  });
  assert.equal(hitsScreen(toward(middle)), true);
  assert.equal(hitsScreen(toward({ ...middle, y: middle.y + 0.9 })), false, "the marquee above");
  assert.equal(hitsScreen(toward({ ...middle, x: middle.x - 1.2 })), false, "beside the cabinet");
  assert.equal(hitsScreen({ origin, direction: { x: -1, y: 0, z: 0 } }), false, "away from it");
});

test("the shot sets off from exactly the picture of the zoomed map, and lands back on it", () => {
  const map = new PerspectiveCamera(30, 1280 / 720, 1, 300);
  map.position.set(2, 21, 17);
  map.lookAt(0, 0, 0);
  map.setViewOffset(1280, 720, 0, 38, 1280, 720);
  map.zoom = 3;
  map.updateProjectionMatrix();
  map.updateMatrixWorld();
  const shot = map.clone();
  applyNewsPose(shot, readCameraPose(map));
  const pairs = [
    [map.projectionMatrix.elements, shot.projectionMatrix.elements],
    [map.matrixWorld.elements, shot.matrixWorld.elements],
  ];
  for (const [wanted, got] of pairs) {
    wanted!.forEach((value, index) => assert.ok(Math.abs(value - got![index]!) < 1e-6));
  }
});
