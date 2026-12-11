/**
 * The places of the living room where its resident can be, as numbers without three.js: where it
 * sits or stands at a piece of furniture, where it gets on, what it looks at there and the box a click
 * picks the place by. The numbers come from the objects of `livingRoom.glb` named in each place, and
 * `livingRoomPlaces.test.ts` checks them against the model, as `livingRoomModel.test.ts` checks the
 * room. `homeLife.ts` decides when the resident goes where.
 *
 * The middle of the room is open floor ({@link HOME_CORE}): nothing stands there. Every place has a
 * door on its edge, from where the way to the place is free, so a walk from place to place goes from
 * door to door through the open middle and never through the furniture.
 *
 * The tree of December (`livingRoomWinter.glb`) is a place in winter only ({@link WINTER_PLACES}):
 * the rest of the year no life, click, marker or page knows it, see {@link listHomePlaces}.
 *
 * @module
 */

import type { FloorPoint, FloorRect, ScenePoint } from "./world.ts";
import type { Placement } from "./zones.ts";

/** The places of the room, in the order the page numbers them. */
export const HOME_PLACES = [
  "couch",
  "beanbag",
  "chair",
  "arcade",
  "window",
  "lamp",
  "pouf",
  "plush",
] as const;

/** The places that stand only in winter, with the decorations of December, after the others. */
export const WINTER_PLACES = ["tree"] as const;

/** A place of the room where the resident can be. */
export type HomePlaceKey = (typeof HOME_PLACES)[number] | (typeof WINTER_PLACES)[number];

const ALL_YEAR: readonly HomePlaceKey[] = HOME_PLACES;
const IN_WINTER: readonly HomePlaceKey[] = [...HOME_PLACES, ...WINTER_PLACES];

/** Lists the places of the room in a season: in winter the tree of December, too. */
export function listHomePlaces(winter: boolean): readonly HomePlaceKey[] {
  return winter ? IN_WINTER : ALL_YEAR;
}

/** Reports whether a place stands in a season: the tree only in winter. */
export function isPlaceOpen(place: HomePlaceKey, winter: boolean): boolean {
  return listHomePlaces(winter).includes(place);
}

/** A box a click picks a place by: a turned rectangle on the floor, from `low` up to `high`. */
export interface PlaceBox extends Placement {
  low: number;
  high: number;
}

/** A place of the room, in jelly units. */
export interface RoomPlace {
  /** The object of the model the resident sits or stands on, or stands at. */
  object: string;
  /** Where its feet end up: on the seat and sunk in a little, or on the floor in front of the thing. */
  spot: ScenePoint;
  /**
   * Where the marker under the pointer lies (`homeMarker.ts`): over the spot, on top of the cushion
   * the resident sinks into, or on the floor where it stands.
   */
  mark: ScenePoint;
  /** Where it hops on and off, on the floor in front. The spot itself where it stands on the floor. */
  approach: FloorPoint;
  /** Where its way enters the open middle of the room, {@link HOME_CORE}. */
  door: FloorPoint;
  /** What it looks at while there. */
  look: FloorPoint;
  /** How much it squashes there, 0 not at all. */
  squash: number;
  /** How far it leans back there, in radians. */
  lean: number;
  /** What a click picks the place by: the furniture as seen from the camera. */
  boxes: PlaceBox[];
  /**
   * A chore instead of a place to stay: the resident stomps on the switch of the lamp there, and
   * only goes there when asked.
   */
  switchesLamp?: true;
}

/**
 * The open middle of the room: no furniture stands nearer to it than a jelly is wide, so the resident
 * walks freely between any two points in it. It holds the free circle as far as the resident wanders.
 */
export const HOME_CORE: FloorRect = { minX: -4.3, maxX: 4.4, minZ: -5.3, maxZ: 3.6 };

/** The middle of the TV, what the couch and the beanbags look at. */
const TV: FloorPoint = { x: 0, z: -7.48 };

/**
 * The couch faces into the room along this yaw, as a jelly turns (0 toward the open front): each of
 * its three seats is a box this turned, as wide as a seat along the couch and as deep as the couch.
 */
const COUCH_FACING = -1.83;
const SEAT_BOX = { width: 2.48, depth: 3.15, turn: COUCH_FACING, low: 0, high: 2.4 };

/** A beanbag is round, its box the square around it. */
const BEANBAG_BOX = { width: 2.55, depth: 2.55, turn: 0, low: 0, high: 1.3 };

/**
 * How the box of the arcade cabinet is turned. The round tree beside it gets a square turned alike,
 * which ends right before the cabinet's box, so a click on either never finds the other.
 */
const ARCADE_TURN = 1.021;

/** Every place of the room. */
export const ROOM_PLACES: Record<HomePlaceKey, RoomPlace> = {
  // The front seat of the couch, the one with the best view of the TV.
  couch: {
    object: "couch_seat.002",
    spot: { x: 6.46, y: 1.15, z: 3.27 },
    mark: { x: 6.46, y: 1.32, z: 3.27 },
    approach: { x: 4.72, z: 2.8 },
    door: { x: 4.4, z: 2.8 },
    look: TV,
    squash: 0.1,
    lean: 0.06,
    boxes: [{ middle: { x: 6.99, z: 3.41 }, ...SEAT_BOX }],
  },
  // The lilac beanbag, sunk into its hollow, which faces the TV.
  beanbag: {
    object: "beanbag",
    spot: { x: -6.5, y: 0.58, z: 5.25 },
    mark: { x: -6.5, y: 0.92, z: 5.25 },
    approach: { x: -4.96, z: 4.15 },
    door: { x: -4.3, z: 3.6 },
    look: TV,
    squash: 0.16,
    lean: 0.2,
    boxes: [{ middle: { x: -6.85, z: 5.36 }, ...BEANBAG_BOX }],
  },
  // The gaming chair at the desk, facing the monitors. It hops in from the side, over the arm.
  chair: {
    object: "chair_seat",
    spot: { x: -6.56, y: 1.4, z: -1.49 },
    mark: { x: -6.56, y: 1.5, z: -1.49 },
    approach: { x: -6.4, z: 0.5 },
    door: { x: -4.3, z: 0.5 },
    look: { x: -9.64, z: -1.56 },
    squash: 0.08,
    lean: 0.04,
    boxes: [
      { middle: { x: -6.38, z: -1.56 }, width: 2.2, depth: 2.01, turn: 1.921, low: 0, high: 3.9 },
    ],
  },
  // In front of the arcade cabinet, on the floor, at its controls.
  arcade: {
    object: "arcade_panel",
    spot: { x: 7.4, y: 0, z: -4.38 },
    mark: { x: 7.4, y: 0.03, z: -4.38 },
    approach: { x: 7.4, z: -4.38 },
    door: { x: 4.4, z: -4.38 },
    look: { x: 8.24, z: -5.72 },
    squash: 0,
    lean: -0.06,
    boxes: [
      {
        middle: { x: 8.43, z: -6.04 },
        width: 1.89,
        depth: 1.82,
        turn: ARCADE_TURN,
        low: 0,
        high: 3.8,
      },
    ],
  },
  // On the back seat of the couch, up against its back, looking out of the window above it.
  window: {
    object: "couch_seat",
    spot: { x: 8.3, y: 1.25, z: -2.0 },
    mark: { x: 8.3, y: 1.3, z: -2.0 },
    approach: { x: 6.17, z: -1.9 },
    door: { x: 4.4, z: -1.9 },
    look: { x: 10.37, z: -2.28 },
    squash: -0.05,
    lean: -0.12,
    boxes: [
      { middle: { x: 10.17, z: -2.27 }, width: 0.5, depth: 3.7, turn: 0, low: 2.5, high: 5.2 },
      { middle: { x: 8.44, z: -1.3 }, ...SEAT_BOX },
    ],
  },
  // Beside the floor lamp in the back corner: it stomps on the switch at its foot.
  lamp: {
    object: "lamp_pole",
    spot: { x: -7.9, y: 0, z: -7.0 },
    mark: { x: -7.9, y: 0.03, z: -7.0 },
    approach: { x: -7.9, z: -7.0 },
    door: { x: -4.3, z: -5.3 },
    look: { x: -9.68, z: -7.08 },
    squash: 0,
    lean: 0,
    boxes: [{ middle: { x: -9.68, z: -7.08 }, width: 1.3, depth: 1.3, turn: 0, low: 0, high: 5.2 }],
    switchesLamp: true,
  },
  // The sky blue beanbag, for a nap in front of the TV.
  pouf: {
    object: "beanbag.001",
    spot: { x: -3.9, y: 0.6, z: 6.0 },
    mark: { x: -3.9, y: 0.88, z: 6.0 },
    approach: { x: -3.4, z: 4.05 },
    door: { x: -3.4, z: 3.6 },
    look: TV,
    squash: 0.16,
    lean: 0.22,
    boxes: [{ middle: { x: -4.07, z: 6.13 }, ...BEANBAG_BOX }],
  },
  // The middle seat of the couch, right beside the plush jelly, cuddling it.
  plush: {
    object: "couch_seat.001",
    spot: { x: 7.15, y: 1.15, z: 1.06 },
    mark: { x: 7.15, y: 1.32, z: 1.06 },
    approach: { x: 5.45, z: 0.45 },
    door: { x: 4.4, z: 0.45 },
    look: { x: 7.43, z: -0.37 },
    squash: 0.1,
    lean: 0.04,
    boxes: [
      { middle: { x: 7.43, z: -0.37 }, width: 1.2, depth: 1.2, turn: 0, low: 1.1, high: 2.6 },
      { middle: { x: 7.72, z: 1.06 }, ...SEAT_BOX },
    ],
  },
  // In winter only: on the floor in front of the tree, between the gifts, looking up at its star.
  tree: {
    object: "tree_body",
    spot: { x: 5.6, y: 0, z: -5.1 },
    mark: { x: 5.6, y: 0.03, z: -5.1 },
    approach: { x: 5.6, z: -5.1 },
    door: { x: 4.4, z: -5.3 },
    look: { x: 6.5, z: -6.63 },
    // It sits down on the floor, leaning back to look up at the star.
    squash: 0.1,
    lean: 0.12,
    boxes: [
      {
        middle: { x: 6.46, z: -6.63 },
        width: 2.2,
        depth: 2.1,
        turn: ARCADE_TURN,
        low: 0,
        high: 3.7,
      },
    ],
  },
};

/**
 * The screen of the arcade cabinet, where its game plays (`arcadeShot.ts` films it): its corners
 * from the lower left, counterclockwise as the room sees it, from the object `arcade_screen`.
 */
export const ARCADE_SCREEN: readonly ScenePoint[] = [
  { x: 7.654, y: 1.875, z: -5.989 },
  { x: 8.74, y: 1.875, z: -5.323 },
  { x: 8.82, y: 2.851, z: -5.454 },
  { x: 7.734, y: 2.851, z: -6.119 },
];
