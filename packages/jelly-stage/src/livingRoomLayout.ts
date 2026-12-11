/**
 * The living room of the jellies as numbers, without three.js: its size, the free circle where the
 * jellies stand, and how each material of `livingRoom.glb` is drawn. `apps/client/blender/
 * build_living_room.py` builds the model, and `livingRoomLayout.test.ts` checks these numbers and
 * names against the GLB.
 *
 * Materials are known by their name `room_<key>`. A key not listed here stays a matte surface in its
 * base color, so a new material never breaks the room.
 *
 * @module
 */

/** Every material name of the model starts with this. */
export const MATERIAL_PREFIX = "room_";

/** The room in jelly units, three.js axes: y up, the open front toward +z, the middle at x 0. */
export const LIVING_ROOM = {
  /** Inside, from side wall to side wall. */
  width: 20.8,
  /** Inside, from the back wall to the front edge of the floor. */
  depth: 15.6,
  /** Height of the back wall. */
  wallHeight: 6.76,
  /** Walls and floor reach this far beyond the inside. */
  wallThickness: 0.39,
  /** The whole room grows by this in Blender, so a jelly fits a couch cushion. */
  scale: 1.3,
  /** Nothing but the floor and the rug lies in this circle on the floor: the jellies stand there. */
  free: { x: 0, z: 0.78, radius: 3.9 },
  /**
   * The side walls stand as high as the back wall from the back to `slope` behind the middle
   * (z = -slope), then fall to `front` at the open front. The floor is a slab down to `bottom`.
   */
  shell: { front: 1.82, slope: 1.95, bottom: -0.52 },
} as const;

/** Flat things in the free circle rise at most this high over the floor, so jellies stand on them. */
export const FLAT_TOP = 0.15;

/** Pictures that repeat over a surface, 512 pixels square. */
export const TILING_PICTURES = ["floor", "wall", "couch", "wood", "fabric"] as const;
/** Pictures that cover their surface once, from 0 to 1 in both directions. */
export const UNIQUE_PICTURES = [
  "rug",
  "poster_a",
  "poster_b",
  "arcade_side",
  "atlas_media",
  "atlas_desk",
  "atlas_lounge",
  "atlas_corner",
] as const;
/**
 * Pictures of the decorations of December (`livingRoomWinter.glb`), from 0 to 1 like the unique
 * ones. They load with the decorations only, from `livingRoomWinterPictureData.ts`.
 */
export const WINTER_PICTURES = ["atlas_winter"] as const;

/** The key of a picture in `art/living-room`. */
export type RoomPicture =
  | (typeof TILING_PICTURES)[number]
  | (typeof UNIQUE_PICTURES)[number]
  | (typeof WINTER_PICTURES)[number];

/**
 * Every picture the room shows all year, in `livingRoomPictureData.ts`. A picture without its file is
 * simply not there.
 */
export const ROOM_PICTURES: readonly RoomPicture[] = [...TILING_PICTURES, ...UNIQUE_PICTURES];

/** The screens that play something of their own, the night sky behind the window among them. */
export type RoomScreen = "tv" | "monitor" | "arcade" | "sky";

/**
 * How a self-lit part moves. Parts without one glow steadily in their color. `sparkle` twinkles like
 * `twinkle` on a clock of its own, which runs faster while the resident sits at the tree.
 */
export type GlowMotion = "twinkle" | "sparkle" | "breathe" | "flow";

/** How a material of the room is drawn. */
export type RoomLook =
  /** Lit like the props of the hall, with its picture where it has one. */
  | { kind: "matte"; picture: RoomPicture | null; flat: boolean }
  /** Glows by itself in its color, untouched by the lights. */
  | { kind: "glow"; motion: GlowMotion | null }
  /** Plays a picture of its own, drawn by a shader. */
  | { kind: "screen"; screen: RoomScreen };

/**
 * Self-lit parts that move are known by the name of their object in Blender, because they share
 * their glow materials with parts that stand still. Names of copies such as `garland_bulb.001`
 * start the same.
 */
const MOTION_BY_OBJECT: [string, GlowMotion][] = [
  ["garland_bulb", "twinkle"],
  ["tree_bulb", "sparkle"],
  ["lamp_shade", "breathe"],
  ["pc_fan", "flow"],
];

/** The objects the motions are known by. */
export const MOVING_OBJECTS = MOTION_BY_OBJECT.map(([prefix]) => prefix);

/**
 * The colors of Christmas every twinkling bulb takes in winter instead of the color of its material:
 * red, green, gold and warm white, in sRGB. They are saturated, because a lit bulb shines almost
 * white (`roomGlow.frag.glsl`).
 */
export const WINTER_BULB_COLORS = ["#ff1f3d", "#12d957", "#ffd23f", "#ffe9c2"] as const;

/** Returns the winter color of the twinkling bulb with this number in its batch, taking turns. */
export function pickWinterBulb(index: number): string {
  return WINTER_BULB_COLORS[index % WINTER_BULB_COLORS.length] ?? WINTER_BULB_COLORS[0];
}

const SCREENS: Record<string, RoomScreen> = {
  screen_tv: "tv",
  screen_monitor: "monitor",
  screen_arcade: "arcade",
  sky: "sky",
};

/** Returns the key of a material name, the name itself when it lacks the prefix. */
export function readMaterialKey(name: string): string {
  return name.startsWith(MATERIAL_PREFIX) ? name.slice(MATERIAL_PREFIX.length) : name;
}

/** Returns the picture of a material key: its own, or the fabric for every tinted fabric. */
export function findPicture(key: string): RoomPicture | null {
  if (key.startsWith("fabric_")) return "fabric";
  return [...ROOM_PICTURES, ...WINTER_PICTURES].find((picture) => picture === key) ?? null;
}

/** Reports whether a material lies flat on the floor: the floor itself and every part of the rug. */
export function isFlatKey(key: string): boolean {
  return key === "floor" || key === "rug" || key.startsWith("rug_");
}

/** Returns how a material is drawn, from its name and whether Blender marked it as `neon`. */
export function findRoomLook(name: string, neon: boolean): RoomLook {
  const key = readMaterialKey(name);
  const screen = SCREENS[key];
  if (screen) return { kind: "screen", screen };
  if (key === "led" || key.startsWith("led_")) return { kind: "glow", motion: "flow" };
  if (neon || key.startsWith("neon_") || key.startsWith("screen")) {
    return { kind: "glow", motion: null };
  }
  return { kind: "matte", picture: findPicture(key), flat: isFlatKey(key) };
}

/** Returns how a self-lit object moves, by the name of its object, null when it glows steadily. */
export function findGlowMotion(objectName: string): GlowMotion | null {
  const found = MOTION_BY_OBJECT.find(([prefix]) => objectName.startsWith(prefix));
  return found ? found[1] : null;
}

/**
 * How the surface of a part feels under the light, each 0 to 1: `gloss` shines like the plastic of
 * a cosmetic and darkens toward its rim, `fluff` turns it into plush with a light, fluffy rim.
 */
export interface RoomFinish {
  gloss: number;
  fluff: number;
}

/** Parts that are neither glossy nor plush: wood, paper, walls. */
export const MATTE_FINISH: RoomFinish = { gloss: 0, fluff: 0 };
const GLOSS: RoomFinish = { gloss: 1, fluff: 0 };
const PLUSH: RoomFinish = { gloss: 0, fluff: 1 };

/**
 * The finish of a part by the start of its object's name, first match wins. Plush are the fabrics
 * one would sink into, glossy the plastics, glazes and screens' housings.
 */
export const FINISH_BY_OBJECT: readonly (readonly [string, RoomFinish])[] = [
  ["beanbag", PLUSH],
  // In winter: the rims of the stockings and all of the Santa hat on the plush jelly (`plush_`)
  // are plush, the baubles of the tree glossy glass.
  ["stocking_0.001", PLUSH],
  ["stocking_1.001", PLUSH],
  ["stocking_2.001", PLUSH],
  ["winter_baubles_", GLOSS],
  ["pillow_", PLUSH],
  ["throw", PLUSH],
  ["plush_", PLUSH],
  ["lounge_plush_", PLUSH],
  ["couch_foot", GLOSS],
  ["couch_", PLUSH],
  ["chair_pillow", PLUSH],
  ["chair_bolster", PLUSH],
  ["headset_cushion", PLUSH],
  ["curtain_rod", GLOSS],
  ["curtain_tie", PLUSH],
  ["curtain_l", PLUSH],
  ["curtain_r", PLUSH],
  ["chair_", GLOSS],
  ["tv", GLOSS],
  ["monitor_", GLOSS],
  ["console", GLOSS],
  ["arcade_", GLOSS],
  ["speaker_", GLOSS],
  ["trophy", GLOSS],
  ["shelf_pot", GLOSS],
  ["monstera_pot", GLOSS],
  ["pc", GLOSS],
  ["keyboard", GLOSS],
  ["mouse", GLOSS],
  ["headset_", GLOSS],
  ["controller_", GLOSS],
  ["desk_can", GLOSS],
  ["corner_can", GLOSS],
  ["lamp_", GLOSS],
  ["sideboard_knob", GLOSS],
  ["game_case", GLOSS],
  ["lanbox_switch", GLOSS],
];

/** Returns the finish of a part by the name of its object. */
export function findFinish(objectName: string): RoomFinish {
  const found = FINISH_BY_OBJECT.find(([prefix]) => objectName.startsWith(prefix));
  return found ? found[1] : MATTE_FINISH;
}

/**
 * The objects the light of the room comes from, by the start of their names. The shaders find
 * where they stand when the model loads, so the light follows the model when it changes.
 */
export const LIGHT_OBJECTS = {
  /** The shade of the floor lamp, a warm pool in its corner. */
  lamp: "lamp_shade",
  tv: "tv_screen",
  /** One light per monitor. */
  monitor: "monitor_screen",
  arcade: "arcade_screen",
  /** The neon sign on the back wall, a halo on the wall around it. */
  sign: "neon_sign",
  /** The glass side of the PC, lit by its fans. */
  pc: "pc_window",
  /** The night sky behind the window: the moon shines in through it. */
  window: "window_sky",
  /** The cross of the window throws its shadow into the moonlight. */
  windowBarAcross: "window_bar_h",
  windowBarUp: "window_bar_v",
  /** What stands under the window keeps the moonlight off the floor behind it. */
  moonBlock: "couch_",
  /** Drawn curtains keep the moonlight out: these objects, not their rod and ties. */
  curtains: ["curtain_l", "curtain_r"],
  /** The LED frame around the TV, which lights the wall around it in its colors. */
  tvLeds: "tv_led",
  /** In winter the star on top of the tree, a warm golden pool on the wall and the gifts. */
  star: "tree_star",
} as const;

/** Reports whether an object is the one named, or a copy of it such as `curtain_l.001`. */
export function isObjectNamed(objectName: string, name: string): boolean {
  return objectName === name || objectName.startsWith(`${name}.`);
}

/** Self-lit things that are solid objects, so they still get an ink outline. */
export const INKED_GLOWS = ["corner_can_", "lamp_shade", "tree_star"] as const;

/** Reports whether a self-lit object gets an ink outline, by the name of its object. */
export function isInkedGlow(objectName: string): boolean {
  return INKED_GLOWS.some((prefix) => objectName.startsWith(prefix));
}
