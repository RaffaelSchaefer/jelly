/**
 * The gaming living room of the jellies, for the time after the LAN: the model from Blender
 * (`livingRoom.glb`, built by `apps/client/blender/build_living_room.py`) in the look of the hall,
 * as one group to put into a scene. TV wall, gaming desk, couch, arcade cabinet and beanbags stand
 * around a free circle on the rug, where the jellies stand. The view does not show it yet: when the
 * room takes the place of the hall is still open.
 *
 * {@link loadLivingRoom} builds it, {@link updateLivingRoom} moves it on every frame and
 * {@link disposeLivingRoom} frees it. The model holds no pictures, they come as data URLs from
 * `livingRoomPictureData.ts`, so loading needs neither a request nor a blob URL, which the CSP of
 * the app forbids.
 *
 * Its floor lies at height 0 and draws first like the floor of the hall, which it replaces. The rug
 * draws after it without depth, the shadows of the jellies lie on it, then everything standing, then
 * the ink outlines (`livingRoomInk.ts`). The light is the room's own, an evening with lamp, screens,
 * fairy lights and moonlight (`livingRoomLights.ts`): the lights of the stage light only the hall and
 * the jellies. The optimized mode leaves out the outlines and keeps a lighter light. In winter
 * (`LivingRoomOptions.winter`) snow falls behind the window, a fire burns on the TV, snow falls in
 * the game of the arcade and the bulbs twinkle in the colors of Christmas. The decorations of
 * December, a tree with its star, gifts, garland and stockings, load then as a chunk of their own
 * (`livingRoomDecor.ts`) and cost a few batches.
 *
 * @module
 */

import { Group, Mesh, type BufferGeometry, type Material, type Texture } from "three";

import type { ArcadeMachine } from "./arcadeGame.ts";
import type { GlowMotion, RoomPicture } from "./livingRoomLayout.ts";
import type { HomePlaceKey } from "./livingRoomPlaces.ts";

import roomModel from "./livingRoom.glb?url&inline";
import { createRoomContact } from "./livingRoomContact.ts";
import { addWinterDecor, dressBulbsForWinter, parseRoomModel } from "./livingRoomDecor.ts";
import { createRoomInk } from "./livingRoomInk.ts";
import { findInk } from "./livingRoomInkShape.ts";
import { readMaterialKey } from "./livingRoomLayout.ts";
import { findRoomLighting, type RoomLighting } from "./livingRoomLights.ts";
import {
  createRoomGlow,
  createRoomMotion,
  createRoomScreen,
  createRoomSurface,
  setLively,
  type InkRing,
  type Lively,
  type SurfaceKind,
} from "./livingRoomMaterials.ts";
import {
  hasUv,
  mergeBatch,
  sortIntoBatches,
  type BatchAttributes,
  type RoomBatch,
} from "./livingRoomMerge.ts";
import { loadRoomPictures, samplePictures } from "./livingRoomPictures.ts";
import {
  createRoomReactions,
  updateRoomReactions,
  type RoomReactions,
  type RoomUse,
} from "./livingRoomReactions.ts";
import { splitLongEdges } from "./livingRoomSplit.ts";
import { FLAT_ORDER, PROP_ORDER, VENUE_TIME } from "./props.ts";

export { FLAT_TOP, LIVING_ROOM } from "./livingRoomLayout.ts";
// The game of the arcade loads with the room, so the map carries nothing of it before.
export { createArcade, leaveArcade, raiseArcadeHigh, stepArcade } from "./arcadeGame.ts";

/** The floor draws first, like the floor of the hall. */
const FLOOR_ORDER = 0;
/**
 * Flat parts above the floor paint bottom up: their height in jelly units is added to
 * {@link FLAT_ORDER}, at most this much, so all of them still draw before the shadows.
 */
const HIGHEST_FLAT = 0.9;
/**
 * What the screens read, what moving glows read, what lit surfaces read, and what plain glows read.
 * Everything draws only its front faces: open parts bring their back faces along, screens are seen
 * from the room only.
 */
const SHADED: BatchAttributes = { normal: false, uv: true, baked: true };
const MOVING: BatchAttributes = { ...SHADED, twoSidedOpen: true };
const LIT: BatchAttributes = {
  normal: true,
  uv: false,
  baked: false,
  finish: true,
  twoSidedOpen: true,
};
const PLAIN: BatchAttributes = { normal: false, uv: false, baked: false, twoSidedOpen: true };

/** A living room, built for a scene. */
export interface LivingRoom {
  /** Everything of the room, in jelly units around the middle of its floor. */
  root: Group;
  /** 1 while the room moves, 0 with reduced motion. */
  lively: Lively;
  /** The pictures of the room, freed with it. */
  textures: Texture[];
  /** The light of the room, which its answers change. */
  lighting: RoomLighting;
  /** How the room answers its resident: lamp, screens and sky. */
  reactions: RoomReactions;
}

/** What {@link updateLivingRoom} needs for a frame. */
export interface LivingRoomFrame {
  /** Seconds since the page opened, the clock of the venue. */
  time: number;
  reducedMotion: boolean;
  /** What the room shows of the jellies in it. Without it the lamp burns and nobody uses a thing. */
  scene?: LivingRoomScene;
}

/**
 * What the room shows of the jellies in it: the room answers where they are with its screens and
 * its light, and the arcade cabinet shows its game.
 */
export interface LivingRoomScene {
  /** Whether the floor lamp burns. Off, the screens, the fairy lights and the moon carry the room. */
  lampOn: boolean;
  /** The place a jelly is at right now, null for none: the TV plays, the monitors get busy. */
  place: HomePlaceKey | null;
  /** The cabinet with its game (`arcadeGame.ts`). Without it the cabinet only waits. */
  arcade?: ArcadeMachine | null;
}

/** Frees what the parsed model holds, once its parts are merged. */
function freeModel(model: Group): void {
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    (object.material as Material).dispose();
  });
}

/** Returns where a batch draws: floor first, then flat parts bottom up, then everything standing. */
function findOrder(batch: RoomBatch): number {
  if (batch.lying) return FLAT_ORDER + Math.min(Math.max(batch.top, 0), HIGHEST_FLAT);
  return batch.look.kind === "matte" && batch.look.flat ? FLOOR_ORDER : PROP_ORDER;
}

/** Puts a merged batch into one mesh with its material. */
function placeBatch(batch: RoomBatch, material: Material, geometry: BufferGeometry): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = batch.key;
  mesh.renderOrder = findOrder(batch);
  return mesh;
}

/**
 * Lit surfaces compute their light per vertex, so no edge of them is longer than this, in jelly
 * units: the pools of the lights stay round on floor, walls and long boards.
 */
const LONGEST_EDGE = 0.8;

/** What every batch of a room is built with. */
interface RoomParts {
  pictures: ReadonlyMap<RoomPicture, Texture>;
  lively: Lively;
  lighting: RoomLighting;
  use: RoomUse;
  optimized: boolean;
  winter: boolean;
}

/** Returns how a lit batch takes the light: walls, floor and rug, or a thing standing in the room. */
function findSurfaceKind(batch: RoomBatch): SurfaceKind {
  if (batch.look.kind === "matte" && batch.look.flat) return "floor";
  return readMaterialKey(batch.source.name) === "wall" ? "wall" : "thing";
}

/** The rim of the rug gets an ink line along its outer edge, as everything standing gets a hull. */
function findRing(batch: RoomBatch, geometry: BufferGeometry): InkRing | undefined {
  if (readMaterialKey(batch.source.name) !== "rug_rim") return undefined;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) return undefined;
  const radius = (box.max.x - box.min.x) / 2;
  const ink = findInk(batch.source.color);
  return { x: (box.max.x + box.min.x) / 2, z: (box.max.z + box.min.z) / 2, radius, ink };
}

/** Builds a lit batch: its picture, its light and, for the rug, its ink line. */
function buildSurface(batch: RoomBatch, parts: RoomParts): Mesh {
  const { look, source } = batch;
  const key = look.kind === "matte" ? look.picture : null;
  const picture = (key && hasUv(batch) && parts.pictures.get(key)) || null;
  const merged = mergeBatch(batch, { ...LIT, uv: picture !== null });
  const geometry = splitLongEdges(merged, LONGEST_EDGE);
  const material = createRoomSurface({
    source,
    picture,
    kind: findSurfaceKind(batch),
    writesDepth: !batch.lying,
    lighting: parts.lighting,
    lively: parts.lively,
    optimized: parts.optimized,
    ring: findRing(batch, geometry),
  });
  return placeBatch(batch, material, geometry);
}

/** Builds the mesh of a batch in its look. */
function buildBatch(batch: RoomBatch, parts: RoomParts): Mesh {
  const { look, source } = batch;
  if (look.kind === "screen" && hasUv(batch)) {
    return placeBatch(
      batch,
      createRoomScreen(look.screen, source, parts),
      mergeBatch(batch, SHADED),
    );
  }
  if (look.kind === "glow" && look.motion) {
    return placeBatch(batch, createRoomMotion(look.motion, parts), mergeBatch(batch, MOVING));
  }
  if (look.kind !== "matte")
    return placeBatch(batch, createRoomGlow(source), mergeBatch(batch, PLAIN));
  return buildSurface(batch, parts);
}

/**
 * Returns the parts that move so, as their batch numbers them: the bulbs of the garland twinkle, the
 * bulbs of the tree sparkle.
 */
function findMoving(batches: RoomBatch[], motion: GlowMotion): Mesh[] {
  const found = batches.find((batch) => batch.look.kind === "glow" && batch.look.motion === motion);
  return found?.meshes ?? [];
}

/** How {@link loadLivingRoom} builds the room. */
export interface LivingRoomOptions {
  /**
   * The optimized rendering mode: no ink outlines and contact shadows, only the light that is
   * computed per vertex, and no more draw calls than the room has batches.
   */
  optimized?: boolean;
  /**
   * The winter look of December: snow behind the window, a fire on the TV, snow in the game of the
   * arcade, the bulbs in the colors of Christmas, and the decorations with the tree. The page
   * decides when it is winter.
   */
  winter?: boolean;
}

/**
 * Builds the living room: parses the model, decodes its pictures and merges its parts into a few
 * dozen meshes.
 *
 * @throws When the model cannot be read or its parts do not fit together.
 */
export async function loadLivingRoom(options: LivingRoomOptions = {}): Promise<LivingRoom> {
  const optimized = options.optimized === true;
  const winter = options.winter === true;
  const model = await parseRoomModel(roomModel);
  const winterPictures = winter ? await addWinterDecor(model) : {};
  const batches = sortIntoBatches(model);
  const wanted = batches.flatMap((batch) =>
    batch.look.kind === "matte" && batch.look.picture && hasUv(batch) ? [batch.look.picture] : [],
  );
  const pictures = await loadRoomPictures(wanted, winterPictures);
  const lively: Lively = { value: 1 };
  const twinkling = findMoving(batches, "twinkle");
  if (winter) dressBulbsForWinter([...twinkling, ...findMoving(batches, "sparkle")]);
  const lighting = findRoomLighting(model, twinkling);
  const reactions = createRoomReactions(lighting);
  const root = new Group();
  root.name = "living-room";
  const parts = { pictures, lively, lighting, use: reactions.use, optimized, winter };
  for (const batch of batches) root.add(buildBatch(batch, parts));
  // Outlines and contact shadows cost draw calls, so the optimized mode does without them.
  if (!optimized) {
    root.add(...createRoomInk(batches, samplePictures(pictures)));
    const contact = createRoomContact(batches);
    if (contact) root.add(contact);
  }
  freeModel(model);
  return { root, lively, textures: [...pictures.values()], lighting, reactions };
}

/**
 * Moves the room one frame on: the clock of the venue, unless motion is reduced. Then the room
 * stands still and evenly lit, as the venue stops with its clock. The lamp and the screens answer
 * what the frame's scene says.
 */
export function updateLivingRoom(room: LivingRoom, frame: LivingRoomFrame): void {
  setLively(room.lively, frame.reducedMotion);
  if (!frame.reducedMotion) VENUE_TIME.value = frame.time;
  updateRoomReactions(room.reactions, room.lighting, frame);
}

/** Frees the geometries, materials and pictures of a room. Take it out of its scene first. */
export function disposeLivingRoom(room: LivingRoom): void {
  room.root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    (object.material as Material).dispose();
  });
  for (const texture of room.textures) texture.dispose();
}
