import assert from "node:assert/strict";
import { test } from "node:test";

import type { FloorPoint } from "./world.ts";

import { JELLY_TALL } from "./homePaths.ts";
import { readMaterialKey } from "./livingRoomLayout.ts";
import { listObjectPoints, WINTER_ROOM, type Vec3 } from "./livingRoomModel.fixture.ts";
import {
  ARCADE_SCREEN,
  HOME_CORE,
  HOME_PLACES,
  isPlaceOpen,
  listHomePlaces,
  ROOM_PLACES,
  type HomePlaceKey,
  type PlaceBox,
} from "./livingRoomPlaces.ts";
import { containsPoint, toLocalPoint, toRoomPoint } from "./zones.ts";

/**
 * Every place of the room in winter, the tree of December among them. Its decorations stand then,
 * so the checks run against the room and its decorations together: they must block no way.
 */
const PLACES = listHomePlaces(true);

/** Half the width of a jelly, a little less than its body, as a walking jelly brushes past things. */
const BODY = 0.7;
/** The open middle keeps more room, a jelly walks along its edges. */
const CORE_BODY = 0.85;
/** What lies on the floor, on the walls or above the jelly is no obstacle on its way. */
const NOT_IN_THE_WAY = ["floor", "rug", "rug_rim", "wall", "trim", "ink"];
/** Things lower than this, such as pizza boxes, cans and cables, it steps over. */
const LOWEST_OBSTACLE = 0.3;
/**
 * The stockings of December hang from the front of the TV sideboard, a little nearer to the open
 * middle than a jelly is wide, but above the feet of a jelly walking past.
 */
const HANGING = ["stocking_"];

/** Where each place looks, by the objects it looks at. */
const LOOKS: Record<HomePlaceKey, string[]> = {
  couch: ["tv_screen"],
  beanbag: ["tv_screen"],
  pouf: ["tv_screen"],
  chair: ["monitor_screen", "monitor_screen.001"],
  arcade: ["arcade_screen"],
  window: ["window_sky"],
  lamp: ["lamp_pole"],
  plush: ["lounge_plush_body"],
  tree: ["tree_body", "tree_body.001", "tree_body.002", "tree_body.003", "tree_body.004"],
};

/** What a click on each place must hit: the furniture as the camera sees it. */
const PICKED: Record<HomePlaceKey, string[]> = {
  couch: ["couch_seat.002", "couch_cushion.002"],
  beanbag: ["beanbag"],
  pouf: ["beanbag.001"],
  chair: ["chair_seat", "chair_back", "chair_arm", "chair_arm.001", "chair_pillow"],
  arcade: ["arcade_body", "arcade_side", "arcade_side.001", "arcade_panel", "arcade_marquee"],
  window: ["window_sky", "couch_seat", "couch_cushion"],
  lamp: ["lamp_foot", "lamp_pole", "lamp_shade"],
  plush: ["lounge_plush_body", "lounge_plush_head", "couch_seat.001"],
  tree: [
    ...LOOKS.tree,
    "tree_star",
    ...Array.from({ length: 16 }, (_, index) =>
      index === 0 ? "tree_bulb" : `tree_bulb.${String(index).padStart(3, "0")}`,
    ),
    ...["blue", "gold", "lilac", "peach", "rose"].map((color) => `winter_baubles_${color}`),
  ],
};

/** Returns the middle of the box around points, on the floor. */
function findMiddle(points: Vec3[]): FloorPoint {
  const xs = points.map(([x]) => x);
  const zs = points.map(([, , z]) => z);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    z: (Math.min(...zs) + Math.max(...zs)) / 2,
  };
}

/** Returns the convex hull of points on the floor, counterclockwise. */
function findHull(points: Vec3[]): FloorPoint[] {
  const sorted = points.map(([x, , z]) => ({ x, z })).sort((a, b) => a.x - b.x || a.z - b.z);
  const turn = (o: FloorPoint, a: FloorPoint, b: FloorPoint) =>
    (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const half = (list: FloorPoint[]) => {
    const hull: FloorPoint[] = [];
    for (const point of list) {
      while (hull.length >= 2 && turn(hull.at(-2)!, hull.at(-1)!, point) <= 0) hull.pop();
      hull.push(point);
    }
    hull.pop();
    return hull;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** Returns how far a point lies from a convex hull, 0 inside it. */
function measureGap(hull: FloorPoint[], point: FloorPoint): number {
  let isInside = hull.length > 2;
  let gap = Infinity;
  hull.forEach((a, index) => {
    const b = hull[(index + 1) % hull.length]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    if ((point.x - a.x) * dz - (point.z - a.z) * dx > 0) isInside = false;
    const share = Math.max(
      0,
      Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx * dx + dz * dz || 1)),
    );
    gap = Math.min(gap, Math.hypot(point.x - a.x - share * dx, point.z - a.z - share * dz));
  });
  return isInside ? 0 : gap;
}

/** The furniture a jelly could bump into: each object's hull up to the jelly's height. */
const OBSTACLES = [...new Set(WINTER_ROOM.map((piece) => piece.object))].flatMap((object) => {
  const pieces = WINTER_ROOM.filter((piece) => piece.object === object);
  const isAside = pieces.every((piece) => NOT_IN_THE_WAY.includes(readMaterialKey(piece.material)));
  const points = pieces.flatMap((piece) => piece.points).filter(([, y]) => y < JELLY_TALL);
  const isLow = points.every(([, y]) => y < LOWEST_OBSTACLE);
  return isAside || isLow || points.length === 0 ? [] : [{ object, hull: findHull(points) }];
});

/** Returns the nearest obstacle to a point and how far it is. */
function findNearest(point: FloorPoint): { object: string; gap: number } {
  let nearest = { object: "", gap: Infinity };
  for (const { object, hull } of OBSTACLES) {
    const gap = measureGap(hull, point);
    if (gap < nearest.gap) nearest = { object, gap };
  }
  return nearest;
}

test("every place names an object of the model, and seats sink a little into theirs", () => {
  for (const place of PLACES) {
    const { object, spot } = ROOM_PLACES[place];
    const points = listObjectPoints(object);
    assert.ok(points.length > 0, `no object ${object} for ${place}`);
    if (spot.y === 0) continue;
    // The seat of the chair has its corners only, so a wider look finds its top.
    const near = (reach: number) =>
      points.filter(([x, , z]) => Math.hypot(x - spot.x, z - spot.z) < reach);
    const under = near(0.4).length > 0 ? near(0.4) : near(0.9);
    assert.ok(under.length > 0, `${place} sits beside its ${object}`);
    const top = Math.max(...under.map(([, y]) => y));
    assert.ok(top - spot.y >= 0 && top - spot.y <= 0.45, `${place} sits ${top - spot.y} deep`);
  }
});

test("the marker of a place lies over its spot, on the cushion it sinks into or on the floor", () => {
  for (const place of PLACES) {
    const { object, spot, mark } = ROOM_PLACES[place];
    assert.ok(Math.hypot(mark.x - spot.x, mark.z - spot.z) < 1e-9, `${place} marks another spot`);
    if (spot.y === 0) {
      assert.ok(mark.y > 0 && mark.y < 0.05, `${place} marks the floor at ${mark.y}`);
      continue;
    }
    const points = listObjectPoints(object);
    const topWithin = (reach: number) => {
      const under = points.filter(([x, , z]) => Math.hypot(x - spot.x, z - spot.z) < reach);
      return under.length > 0 ? Math.max(...under.map(([, y]) => y)) : null;
    };
    // Between the hollow right at the spot and the rim around it, on a seat just on its cushion.
    const rim = topWithin(0.6)!;
    const hollow = topWithin(0.3) ?? rim;
    assert.ok(mark.y > spot.y, `${place} marks below its feet`);
    assert.ok(mark.y >= hollow - 0.05 && mark.y <= rim + 0.05, `${place} at ${mark.y}`);
  }
});

test("every place looks at what it is about: the TV, the monitors, the window, the lamp", () => {
  for (const place of PLACES) {
    const middle = findMiddle(LOOKS[place].flatMap((name) => listObjectPoints(name)));
    const { look } = ROOM_PLACES[place];
    assert.ok(Math.hypot(look.x - middle.x, look.z - middle.z) < 0.1, `${place} looks beside it`);
  }
});

test("the way from a door to its place is free, and a jelly fits where it stands", () => {
  for (const place of PLACES) {
    const { door, approach, spot } = ROOM_PLACES[place];
    for (let share = 0; share <= 1; share += 0.1) {
      const point = {
        x: door.x + (approach.x - door.x) * share,
        z: door.z + (approach.z - door.z) * share,
      };
      const nearest = findNearest(point);
      assert.ok(nearest.gap >= BODY, `${place}: ${nearest.object} stands in the way at ${share}`);
    }
    if (spot.y === 0) assert.ok(findNearest(spot).gap >= BODY, `${place} has no room to stand`);
  }
});

test("nothing stands in the open middle of the room or nearer to it than a jelly is wide", () => {
  const { minX, maxX, minZ, maxZ } = HOME_CORE;
  for (const { object, hull } of OBSTACLES) {
    if (HANGING.some((prefix) => object.startsWith(prefix))) continue;
    for (const point of hull) {
      const dx = Math.max(minX - point.x, 0, point.x - maxX);
      const dz = Math.max(minZ - point.z, 0, point.z - maxZ);
      assert.ok(Math.hypot(dx, dz) >= CORE_BODY, `${object} stands at the open middle`);
    }
  }
});

/** Reports whether a point of the room lies in a box, with a little slack. */
function isInBox(box: PlaceBox, [x, y, z]: Vec3, slack: number): boolean {
  const grown = { ...box, width: box.width + 2 * slack, depth: box.depth + 2 * slack };
  return containsPoint(grown, { x, z }) && y >= box.low - slack && y <= box.high + slack;
}

test("a click on a piece of furniture finds its place: the boxes hold the furniture", () => {
  for (const place of PLACES) {
    const { boxes } = ROOM_PLACES[place];
    for (const name of PICKED[place]) {
      const points = listObjectPoints(name);
      assert.ok(points.length > 0, `no object ${name}`);
      const outside = points.filter((point) => !boxes.some((box) => isInBox(box, point, 0.15)));
      assert.equal(outside.length, 0, `${name} pokes out of the boxes of ${place}`);
    }
  }
});

/** Returns the corners of a box on the floor. */
function listCorners(box: PlaceBox): FloorPoint[] {
  const halfX = box.width / 2;
  const halfZ = box.depth / 2;
  return [
    { x: -halfX, z: -halfZ },
    { x: halfX, z: -halfZ },
    { x: halfX, z: halfZ },
    { x: -halfX, z: halfZ },
  ].map((corner) => toRoomPoint(corner, box));
}

/** Reports whether all corners of `other` lie beyond one side of `box`, on the floor. */
function isParted(box: PlaceBox, other: PlaceBox): boolean {
  const local = listCorners(other).map((corner) => toLocalPoint(corner, box));
  const halfX = box.width / 2;
  const halfZ = box.depth / 2;
  return (
    local.every(({ x }) => x >= halfX) ||
    local.every(({ x }) => x <= -halfX) ||
    local.every(({ z }) => z >= halfZ) ||
    local.every(({ z }) => z <= -halfZ)
  );
}

/** Reports whether two boxes share floor and height: no side of either one parts them. */
function overlaps(first: PlaceBox, second: PlaceBox): boolean {
  if (first.high <= second.low || second.high <= first.low) return false;
  return !isParted(first, second) && !isParted(second, first);
}

test("the box of the tree overlaps no other place, so a click finds one of them only", () => {
  for (const place of HOME_PLACES) {
    for (const box of ROOM_PLACES[place].boxes) {
      for (const tree of ROOM_PLACES.tree.boxes) {
        assert.ok(!overlaps(tree, box), `the boxes of the tree and ${place} overlap`);
      }
    }
  }
});

test("the tree of December is a place in winter only, after the eight of the year", () => {
  assert.deepEqual(listHomePlaces(false), HOME_PLACES);
  assert.deepEqual(listHomePlaces(true), [...HOME_PLACES, "tree"]);
  assert.ok(!isPlaceOpen("tree", false));
  assert.ok(isPlaceOpen("tree", true) && isPlaceOpen("couch", false));
});

test("the screen of the arcade is where the model has it", () => {
  const points = listObjectPoints("arcade_screen");
  assert.equal(points.length, ARCADE_SCREEN.length);
  for (const corner of ARCADE_SCREEN) {
    const nearest = Math.min(
      ...points.map(([x, y, z]) => Math.hypot(x - corner.x, y - corner.y, z - corner.z)),
    );
    assert.ok(nearest < 0.002, `no corner of the screen at ${JSON.stringify(corner)}`);
  }
});
