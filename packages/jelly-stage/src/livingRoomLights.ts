/**
 * The light of the living room: an evening in a cosy gaming room. The floor lamp pools warm light
 * in its corner, the TV, the monitors, the arcade and the PC spill their colors onto what stands
 * near them, the neon sign throws a halo onto the wall, the moon shines through the window onto the
 * couch with the shadow of the window's cross, the fairy lights twinkle on the back wall and the LED
 * frame of the TV washes the wall around it in the flowing glow colors.
 *
 * Nothing of it is a three.js light: the shaders of the room compute it from the uniforms built
 * here, so the light of the stage, which also lights the hall and the jellies, stays untouched.
 * Where the lights stand comes from the objects of the model, found by their names
 * ({@link LIGHT_OBJECTS}), so it follows the model when the Blender script changes it. An object
 * that is missing leaves its light dark.
 *
 * @module
 */

import { Box3, Color, Mesh, Vector2, Vector3, Vector4, type Object3D } from "three";

import { isObjectNamed, LIGHT_OBJECTS, LIVING_ROOM } from "./livingRoomLayout.ts";
import { findSeed, readMaterial, readObjectName } from "./livingRoomMerge.ts";
import { GLOW_COLORS } from "./props.ts";

/**
 * The lights in the order the shader knows them: the lamp breathes and the TV flickers. The star of
 * the tree comes last and only with the decorations of December.
 */
const LIGHT_ORDER = ["lamp", "tv", "sign", "arcade", "monitor", "monitor", "pc", "star"] as const;
/** Lights that are left out without their object, so the shader does not loop over them. */
const SEASONAL: readonly (typeof LIGHT_ORDER)[number][] = ["star"];

/** How far each light reaches, in jelly units, how bright and in what color, linear. */
const SHINE: Record<(typeof LIGHT_ORDER)[number], { reach: number; color: string; power: number }> =
  {
    lamp: { reach: 6, color: "#ffb36b", power: 1.25 },
    tv: { reach: 5, color: "#8f7dff", power: 0.6 },
    sign: { reach: 3, color: "#ff7dfa", power: 0.6 },
    arcade: { reach: 3, color: "#8d6bff", power: 0.55 },
    monitor: { reach: 2.8, color: "#5fb8ff", power: 0.45 },
    pc: { reach: 2, color: "#b98cff", power: 0.45 },
    star: { reach: 3.6, color: "#ffc25a", power: 1.1 },
  };
/** Screens and the sign light the room a little in front of themselves. */
const LIGHT_FORWARD = 0.7;

/** Where the moon shines from, as the direction its light travels into the room, and its color. */
const MOON_DIRECTION = new Vector3(-0.62, -0.7, 0.3).normalize();
const MOON = { color: "#8ea4ff", power: 0.9 };
/** At most this many bulbs of the garland light the wall. */
const MOST_BULBS = 16;
/** How far the glow of a bulb reaches on the wall, in jelly units (`shineBulbs`). */
const BULB_REACH = 1.1;

/** The uniforms of the room's light, shared by all its surfaces. */
export interface RoomLightUniforms {
  /** xyz: where a light stands in the room, w: how far it reaches, 0 when it is missing. */
  uLights: { value: Vector4[] };
  uLightColors: { value: Color[] };
  /** The middle of the window's opening, and its axes across and up in the plane of the wall. */
  uWindowCenter: { value: Vector3 };
  uWindowAcross: { value: Vector3 };
  uWindowUp: { value: Vector3 };
  /** The part of the window the curtains leave open: from and to across, from and to up. */
  uWindowSpan: { value: Vector4 };
  /** Where the bars of the cross stand, across and up. */
  uWindowBars: { value: Vector2 };
  uMoonDirection: { value: Vector3 };
  /** The box of what stands under the window, which no moonlight crosses on its way to the floor. */
  uMoonBlockLow: { value: Vector3 };
  uMoonBlockHigh: { value: Vector3 };
  /** Black when the model has no window. */
  uMoonColor: { value: Color };
  /** xyz: where a bulb of the garland hangs, w: its seed, as the twinkling of its glow. */
  uBulbs: { value: Vector4[] };
  uBulbColors: { value: Color[] };
  /** The box around the bulbs, as far as their glow on the wall reaches. */
  uBulbLow: { value: Vector3 };
  uBulbHigh: { value: Vector3 };
  /** The middle of the TV's LED frame and half its size, in the plane of its wall. */
  uLedCenter: { value: Vector3 };
  uLedHalf: { value: Vector2 };
  uGlowColors: { value: Color[] };
  /** 0 while the floor lamp burns, 1 when it is off: the room gets darker and cooler. */
  uNight: { value: number };
}

/** What the shaders of the room are compiled with besides the uniforms. */
export interface RoomLightDefines {
  bulbs: number;
  hasLeds: boolean;
}

/** The uniforms and defines of the room's light. */
export interface RoomLighting {
  uniforms: RoomLightUniforms;
  defines: RoomLightDefines;
}

/** Lists the meshes of the model whose object name starts with `prefix`, or is one of `names`. */
function findObjects(model: Object3D, prefix: string | readonly string[]): Mesh[] {
  const found: Mesh[] = [];
  const isWanted = (name: string) =>
    typeof prefix === "string"
      ? name.startsWith(prefix)
      : prefix.some((wanted) => isObjectNamed(name, wanted));
  model.traverse((object) => {
    if (object instanceof Mesh && isWanted(readObjectName(object))) found.push(object);
  });
  return found;
}

/** Returns the box around meshes in room space, empty without any. */
function measure(meshes: Mesh[]): Box3 {
  const box = new Box3();
  for (const mesh of meshes) box.expandByObject(mesh);
  return box;
}

/** Returns where a light stands: in the middle of its object, toward the free circle in front. */
function placeLight(box: Box3, kind: (typeof LIGHT_ORDER)[number]): Vector3 {
  const middle = box.getCenter(new Vector3());
  if (kind === "lamp") return middle;
  const { x, z } = LIVING_ROOM.free;
  const toward = new Vector3(x - middle.x, 0, z - middle.z).normalize();
  return middle.addScaledVector(toward, LIGHT_FORWARD);
}

/** Builds the lights in {@link LIGHT_ORDER}: two monitors take the first and second one found. */
function listLights(model: Object3D): { lights: Vector4[]; colors: Color[] } {
  const monitors = findObjects(model, LIGHT_OBJECTS.monitor);
  const lights: Vector4[] = [];
  const colors: Color[] = [];
  let monitor = 0;
  for (const kind of LIGHT_ORDER) {
    const meshes =
      kind === "monitor"
        ? monitors.slice(monitor, ++monitor)
        : findObjects(model, LIGHT_OBJECTS[kind]);
    const box = measure(meshes);
    if (box.isEmpty() && SEASONAL.includes(kind)) continue;
    const shine = SHINE[kind];
    const at = box.isEmpty() ? new Vector3() : placeLight(box, kind);
    lights.push(new Vector4(at.x, at.y, at.z, box.isEmpty() ? 0 : shine.reach));
    colors.push(new Color(shine.color).multiplyScalar(box.isEmpty() ? 0 : shine.power));
  }
  return { lights, colors };
}

/**
 * Finds the window: the plane of its sky, the cross of its bars and the gap the curtains leave.
 * The axis across is the longer horizontal side of the sky.
 */
function findWindow(
  model: Object3D,
): Pick<
  RoomLightUniforms,
  "uWindowCenter" | "uWindowAcross" | "uWindowUp" | "uWindowSpan" | "uWindowBars" | "uMoonColor"
> {
  const sky = measure(findObjects(model, LIGHT_OBJECTS.window));
  const center = sky.getCenter(new Vector3());
  const size = sky.getSize(new Vector3());
  const across = size.x > size.z ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
  const along = (point: Vector3) => point.clone().sub(center).dot(across);
  const half = new Vector2(Math.max(size.x, size.z) / 2, size.y / 2);
  const span = new Vector4(-half.x, half.x, -half.y, half.y);
  for (const curtain of findObjects(model, LIGHT_OBJECTS.curtains)) {
    const box = measure([curtain]);
    const [from, to] = [along(box.min), along(box.max)].sort((a, b) => a - b) as [number, number];
    // A curtain on the side of the middle closes the window from that side.
    if ((from + to) / 2 < 0) span.x = Math.max(span.x, to);
    else span.y = Math.min(span.y, from);
  }
  const barUp = measure(findObjects(model, LIGHT_OBJECTS.windowBarUp)).getCenter(new Vector3());
  const barAcross = measure(findObjects(model, LIGHT_OBJECTS.windowBarAcross)).getCenter(
    new Vector3(),
  );
  const bars = new Vector2(along(barUp), barAcross.y - center.y);
  const moon = new Color(MOON.color).multiplyScalar(sky.isEmpty() ? 0 : MOON.power);
  return {
    uWindowCenter: { value: center },
    uWindowAcross: { value: across },
    uWindowUp: { value: new Vector3(0, 1, 0) },
    uWindowSpan: { value: span },
    uWindowBars: { value: bars },
    uMoonColor: { value: moon },
  };
}

/**
 * Lists the bulbs of the garland with the seed the merge gives each of them: they are the moving
 * glows of the kind `twinkle`, numbered in the order of the model.
 */
function listBulbs(
  twinkling: Mesh[],
): Pick<RoomLightUniforms, "uBulbs" | "uBulbColors" | "uBulbLow" | "uBulbHigh"> {
  const shown = twinkling.slice(0, MOST_BULBS);
  const box = measure(shown).expandByScalar(BULB_REACH);
  return {
    uBulbLow: { value: box.isEmpty() ? new Vector3() : box.min },
    uBulbHigh: { value: box.isEmpty() ? new Vector3() : box.max },
    uBulbs: {
      value: shown.map((mesh, index) => {
        const middle = measure([mesh]).getCenter(new Vector3());
        return new Vector4(middle.x, middle.y, middle.z, findSeed(index));
      }),
    },
    uBulbColors: { value: shown.map((mesh) => readMaterial(mesh).color.clone()) },
  };
}

/**
 * Finds the light of the room in its model, in room space.
 *
 * @param twinkling - The bulbs of the garland, in the order of their batch.
 */
export function findRoomLighting(model: Object3D, twinkling: Mesh[]): RoomLighting {
  model.updateMatrixWorld(true);
  const leds = measure(findObjects(model, LIGHT_OBJECTS.tvLeds));
  const ledSize = leds.getSize(new Vector3());
  const bulbs = listBulbs(twinkling);
  const block = measure(findObjects(model, LIGHT_OBJECTS.moonBlock));
  // Without anything under the window, an empty box far away blocks nothing.
  if (block.isEmpty()) block.set(new Vector3(1e3, 1e3, 1e3), new Vector3(1e3, 1e3, 1e3));
  const uniforms: RoomLightUniforms = {
    ...listLightUniforms(model),
    ...findWindow(model),
    uMoonDirection: { value: MOON_DIRECTION.clone() },
    uMoonBlockLow: { value: block.min },
    uMoonBlockHigh: { value: block.max },
    ...bulbs,
    uLedCenter: { value: leds.getCenter(new Vector3()) },
    uLedHalf: { value: new Vector2(ledSize.x / 2, ledSize.y / 2) },
    uGlowColors: { value: GLOW_COLORS.map((color) => new Color(color)) },
    uNight: { value: 0 },
  };
  return { uniforms, defines: { bulbs: bulbs.uBulbs.value.length, hasLeds: !leds.isEmpty() } };
}

/** The point lights as uniforms. */
function listLightUniforms(model: Object3D): Pick<RoomLightUniforms, "uLights" | "uLightColors"> {
  const { lights, colors } = listLights(model);
  return { uLights: { value: lights }, uLightColors: { value: colors } };
}
