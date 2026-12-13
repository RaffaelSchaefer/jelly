/**
 * The home of the jellies while no LAN runs, as numbers without three.js: who lives in the living
 * room, where the resident wanders inside the free circle of its rug, and what of the room the camera
 * keeps in view and lets the page pan over. The page decides when the view shows the home
 * (`StageView.setHome`), `homeStage.ts` shows it, and `livingRoom.ts` builds the room. What the
 * resident does there, `homeLife.ts` decides.
 *
 * @module
 */

import type { StagePlayer } from "./types.ts";
import type { FloorPoint, FloorRect, RoomSize, ScenePoint } from "./world.ts";

import { LIVING_ROOM } from "./livingRoomLayout.ts";
import { calculateRandomValue } from "./random.ts";
import { FULL_CIRCLE, fromFloorPoint } from "./world.ts";

/** A jelly that lives in the living room: the own one, as the page knows it without a LAN. */
export interface HomeResident {
  id: number;
  name: string;
  color: string;
  /** What the jelly wears, by slot. */
  equipped: StagePlayer["equipped"];
}

/** What the view shows while no LAN runs: the living room and who lives in it. */
export interface StageHome {
  /** The own jelly. Null leaves the room empty, as on a screen without an own jelly. */
  resident: HomeResident | null;
  /** Builds the room in its cheaper look, as in the optimized mode of the app. */
  optimized?: boolean;
  /**
   * Builds the room in its winter look (`LivingRoomOptions.winter`). The page decides when it is
   * winter, the stage knows no calendar.
   */
  winter?: boolean;
  /**
   * The best score of the arcade cabinet the page kept from earlier visits. The cabinet shows it and
   * raises it, the page reads it back from `readHome().arcade`.
   */
  arcadeHigh?: number;
}

/** The floor of the living room as the stage measures rooms: percentages stretch over it. */
export const HOME_ROOM: RoomSize = { width: LIVING_ROOM.width, depth: LIVING_ROOM.depth };

/** At home the camera gets this close at most: about four jellies across the view. */
export const HOME_CLOSEST = 3;
/**
 * Color behind the room at home: a violet darker than its walls, so the room stands out as a lit
 * box. A page that shows the home paints the same color behind its canvas.
 */
export const HOME_BACKGROUND = "#6a56c9";

/**
 * The page may pan so far behind the back wall and beside the side walls that their tops come into
 * view, as a ray this steep down from the camera sees them. Flatter than the camera itself, because
 * the top of the view looks flatter than its middle.
 */
const WALL_VIEW_PITCH = (42 * Math.PI) / 180;
const SIDE_REACH = 1.2;

/** Where the resident wanders on its rug (`homeLife.ts`): this far inside its rim, by this seed. */
const WANDER = {
  /** It keeps this far inside the rim of the rug, so its body stays on it. */
  margin: 1.3,
  seed: 0x686f6d65,
};

/** Returns where the middle of the rug lies, the spot of a resident that does not wander. */
export function findHomeSpot(): FloorPoint {
  return { x: LIVING_ROOM.free.x, z: LIVING_ROOM.free.z };
}

/**
 * Returns the resident as a player of the stage, at home in the middle of the rug. Levels count per
 * LAN, so at home it has none: level 0, which its label leaves out.
 */
export function toHomePlayer(resident: HomeResident): StagePlayer {
  const home = fromFloorPoint(findHomeSpot(), HOME_ROOM);
  return {
    ...resident,
    level: 0,
    sign: null,
    follow: null,
    area_id: null,
    is_visitor: false,
    home_x: home.x,
    home_y: home.y,
  };
}

/** Returns the spot a resident walks to in a stretch of time, inside the free circle. */
export function findWanderSpot(playerId: number, stretch: number): FloorPoint {
  const reach = LIVING_ROOM.free.radius - WANDER.margin;
  const seed = WANDER.seed + 2 * stretch;
  const angle = FULL_CIRCLE * calculateRandomValue(playerId, seed);
  // The root spreads the spots evenly over the circle instead of crowding its middle.
  const distance = reach * Math.sqrt(calculateRandomValue(playerId, seed + 1));
  const middle = findHomeSpot();
  return { x: middle.x + distance * Math.cos(angle), z: middle.z + distance * Math.sin(angle) };
}

/** Returns a spot on the rug as close to `point` as the resident wanders: inside the free circle. */
export function keepOnRug(point: FloorPoint): FloorPoint {
  const middle = findHomeSpot();
  const reach = LIVING_ROOM.free.radius - WANDER.margin;
  const dx = point.x - middle.x;
  const dz = point.z - middle.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= reach) return { x: point.x, z: point.z };
  return { x: middle.x + (dx / distance) * reach, z: middle.z + (dz / distance) * reach };
}

/**
 * Lists the points of the room the camera keeps on screen: the top of the back wall, the side walls
 * where they start to fall, and the front of the floor slab with the low ends of the side walls.
 */
export function listHomeFramePoints(): ScenePoint[] {
  const { width, depth, wallHeight, wallThickness, shell } = LIVING_ROOM;
  const side = width / 2 + wallThickness;
  const back = -depth / 2 - wallThickness;
  const front = depth / 2;
  return [-side, side].flatMap((x) => [
    { x, y: wallHeight, z: back },
    { x, y: wallHeight, z: -shell.slope },
    { x, y: shell.front, z: front },
    { x, y: shell.bottom, z: front },
  ]);
}

/**
 * Returns the floor the middle of a zoomed view may move over: the room, and behind the back wall
 * and beside the side walls as far as their tops need, so the TV wall stays reachable up close.
 */
export function findHomeBounds(): FloorRect {
  const { width, depth, wallHeight, wallThickness } = LIVING_ROOM;
  const side = width / 2 + wallThickness + SIDE_REACH;
  const behind = wallHeight / Math.tan(WALL_VIEW_PITCH);
  return { minX: -side, maxX: side, minZ: -depth / 2 - wallThickness - behind, maxZ: depth / 2 };
}
