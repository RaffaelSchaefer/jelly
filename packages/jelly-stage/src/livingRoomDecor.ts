/**
 * How the living room reads its models, and its decorations of December. The decorations (tree with
 * bulbs and star, gifts, pine garland, stockings, wreath, a Santa hat on the plush jelly and cocoa)
 * come as a chunk of their own (`livingRoomWinter.ts`) that loads in winter only. Their parts hang
 * into the model of the room before it is sorted into batches, so light, ink, contact shadows and
 * twinkling treat them like everything else in the room.
 *
 * @module
 */

import type { Group, Mesh } from "three";

import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import type { RoomPictureData } from "./livingRoomPictures.ts";

import { pickWinterBulb } from "./livingRoomLayout.ts";
import { readMaterial } from "./livingRoomMerge.ts";

/** Reads a data URL. `GLTFLoader.load` would fetch it, which the CSP of the app refuses. */
function decodeDataUrl(url: string): ArrayBuffer {
  const base64 = url.slice(url.indexOf(",") + 1);
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)).buffer;
}

/**
 * Parses a model of the room from its data URL.
 *
 * @throws When the model cannot be read.
 */
export async function parseRoomModel(url: string): Promise<Group> {
  const { scene } = await new GLTFLoader().parseAsync(decodeDataUrl(url), "");
  return scene;
}

/**
 * Loads the decorations of December and hangs them into the model of the room, after all its parts,
 * so the bulbs of the garland keep their numbers in their batch. Returns their pictures.
 *
 * @throws When their chunk or their model cannot be loaded.
 */
export async function addWinterDecor(model: Group): Promise<RoomPictureData> {
  const winter = await import("./livingRoomWinter.ts");
  // Both roots grow their parts to the size of the room, so the decorations sit beside the room's
  // root, not inside it.
  model.add(await parseRoomModel(winter.WINTER_MODEL));
  return winter.WINTER_PICTURE_DATA;
}

/**
 * Dresses the twinkling bulbs in the colors of Christmas, each in turn. Their glow, its light on the
 * wall and their ink all read the color of their material, so each gets its own copy of it: the
 * bulbs share their materials with parts that stand still.
 */
export function dressBulbsForWinter(bulbs: Mesh[]): void {
  bulbs.forEach((bulb, index) => {
    const material = readMaterial(bulb).clone();
    material.color.set(pickWinterBulb(index));
    bulb.material = material;
  });
}
