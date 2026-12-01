/**
 * The ink outlines of the living room, in the style of the jelly's own outline: a confident line
 * around every part, in a darker, more saturated shade of the part's own color, never black.
 *
 * Like the outline of a cosmetic (`outline.vert.glsl` in `@jelly/scene`) each part is drawn a
 * second time, pushed out and seen from behind, so only a rim around it shows. All parts of the
 * room share one such hull, one draw call, plus one for the sheets, leaves and chips, whose
 * outline grows from their open edges ({@link shapeOutline}). The width is the jelly's, 0.035
 * jelly units, at least a CSS pixel wide from far away and never wider than 0.3 of a part's
 * breadth, so posts and rods do not turn into sausages ({@link INK_WIDTH}, `roomInk.vert.glsl`).
 *
 * Where a part rests on something, the floor, the desk or a cushion, its outline stays on that
 * instead of dipping under it, so every foot keeps the line where it meets what holds it. A part
 * flush against a wall pulls its outline out of the wall, toward the camera.
 *
 * @module
 */

import {
  BackSide,
  Box3,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  Vector2,
  type BufferGeometry,
  type Color,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { RoomBatch } from "./livingRoomMerge.ts";
import type { PictureSamples } from "./livingRoomPictures.ts";

import { findInk, measureBody, measureOpenness, shapeOutline } from "./livingRoomInkShape.ts";
import { isInkedGlow, LIVING_ROOM, readMaterialKey } from "./livingRoomLayout.ts";
import { readMaterial, readObjectName } from "./livingRoomMerge.ts";
import { PROP_ORDER } from "./props.ts";
import fragmentShader from "./shaders/roomInk.frag.glsl?raw";
import vertexShader from "./shaders/roomInk.vert.glsl?raw";

/** Every mesh of the outlines is named with this, so a page can find and hide them. */
export const INK_NAME = "living-room-ink";
/** Width of the outline in jelly units: the jelly's own (`OUTLINE` in `jelly.frag.glsl`). */
export const INK_WIDTH = 0.035;
/** An outline is never wider than this share of the breadth of its part: a rod's diameter. */
const THIN_SHARE = 0.3;
/** The outline of a body against a wall comes toward the camera by this share of its thickness. */
const PULL_SHARE = 0.6;
/** A part whose outline could not be this wide gets none: wires, specks, thin stripes. */
const THINNEST_INK = 0.008;
/** A part with more than this share of open edges is a sheet. */
const SHEET_OPENNESS = 0.2;
/** Materials that get no outline: the ink itself, and what lies flat on the floor. */
const INKLESS_MATERIALS = ["ink", "rug", "rug_rim"];
/** The outlines draw after everything standing, so most of their pixels are hidden early. */
const INK_ORDER = PROP_ORDER + 0.5;

/** Reports whether an object of the room is one of its ink outlines. */
export function isInk(object: Object3D): boolean {
  return object.name.startsWith(INK_NAME);
}

/** Returns the middle side of a sheet's box, in room units: how wide a leaf or a chip is. */
function measureSheetWidth(mesh: Mesh): number {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox;
  if (!box) return 0;
  const sides = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z];
  const middle = sides.sort((a, b) => a - b)[1] ?? 0;
  return middle * mesh.matrixWorld.getMaxScaleOnAxis();
}

/** Parts this close to a wall stand against it. */
const AGAINST_WALL = 0.06;

/**
 * Reports whether a part stands against a wall of the room, like a shelf or a frame: its outline
 * would push into the wall and hide there, leaving a gap between the part and its line.
 */
function isAgainstWall(mesh: Mesh): boolean {
  const box = new Box3().setFromObject(mesh);
  const side = LIVING_ROOM.width / 2 - AGAINST_WALL;
  const back = -LIVING_ROOM.depth / 2 + AGAINST_WALL;
  return box.min.x < -side || box.max.x > side || box.min.z < back;
}

/** Reports whether a part of a batch gets an outline at all. */
function isInked(batch: RoomBatch, mesh: Mesh): boolean {
  const { look } = batch;
  if (look.kind === "screen") return false;
  if (look.kind === "glow") return isInkedGlow(readObjectName(mesh));
  if (batch.lying) return false;
  return !INKLESS_MATERIALS.includes(readMaterialKey(readMaterial(mesh).name));
}

/** The pictures of the room, as the ink reads them: the mean color of each, or its pixels. */
export type InkPictures = ReadonlyMap<string, PictureSamples>;

/** Returns the color a part shows, linear: its material, times its picture where it has one. */
function findPartColor(batch: RoomBatch, mesh: Mesh, pictures: InkPictures): Color {
  const color = readMaterial(mesh).color.clone();
  const picture = batch.look.kind === "matte" ? batch.look.picture : null;
  const samples = picture ? pictures.get(picture) : undefined;
  return samples ? color.multiply(samples.average(mesh)) : color;
}

/** Builds the outline of one part, null when it gets none. */
function outlinePart(batch: RoomBatch, mesh: Mesh, pictures: InkPictures): BufferGeometry | null {
  if (!isInked(batch, mesh)) return null;
  const sheet = measureOpenness(mesh) > SHEET_OPENNESS;
  const body = sheet ? null : measureBody(mesh);
  const cap = THIN_SHARE * (body ? body.breadth : measureSheetWidth(mesh));
  if (cap < THINNEST_INK) return null;
  const ink = findInk(findPartColor(batch, mesh, pictures));
  // A body flush against a wall pulls its outline out of the wall, but not through itself.
  const pull = body && isAgainstWall(mesh) ? PULL_SHARE * body.thickness : 0;
  const geometry = shapeOutline(mesh, { ink, cap, pull, sheet });
  geometry.userData.sheet = sheet;
  return geometry;
}

/** What the outlines of a room read on every frame: the size of a pixel. */
interface InkUniforms {
  uWidth: { value: number };
  /** Two over the height of the drawing buffer: a pixel, at depth 1 and a focal length of 1. */
  uPixel: { value: number };
  /** Drawing buffer pixels per CSS pixel. */
  uDensity: { value: number };
}

/** Reused for the size of the drawing buffer, so measuring it allocates nothing. */
const BUFFER = new Vector2();

/** Creates the material of a hull: bodies from behind, sheets from both sides, pushed back. */
function createInkMaterial(uniforms: InkUniforms, sheet: boolean): ShaderMaterial {
  return new ShaderMaterial({
    defines: sheet ? { SHEET: "" } : {},
    uniforms: { ...uniforms },
    vertexShader,
    fragmentShader,
    side: sheet ? DoubleSide : BackSide,
    toneMapped: false,
  });
}

/** Merges outlines into one mesh named for the ink, null without any. */
function mergeInk(outlines: BufferGeometry[], material: ShaderMaterial, name: string): Mesh | null {
  if (outlines.length === 0) return null;
  const merged = mergeGeometries(outlines);
  if (!merged) throw new Error("living room: the outlines do not fit together");
  const mesh = new Mesh(merged, material);
  mesh.name = `${INK_NAME}-${name}`;
  mesh.renderOrder = INK_ORDER;
  return mesh;
}

/**
 * Builds the ink outlines of the room's parts: one mesh for the bodies, one for the sheets. They
 * learn the size of a pixel just before they draw.
 *
 * @throws When the outlines do not fit together, which a mistake in their attributes would cause.
 */
export function createRoomInk(batches: RoomBatch[], pictures: InkPictures): Mesh[] {
  const outlines = batches.flatMap((batch) =>
    batch.meshes.flatMap((mesh) => outlinePart(batch, mesh, pictures) ?? []),
  );
  const uniforms: InkUniforms = {
    uWidth: { value: INK_WIDTH },
    uPixel: { value: 0.001 },
    uDensity: { value: 1 },
  };
  const bodies = outlines.filter((outline) => outline.userData.sheet !== true);
  const sheets = outlines.filter((outline) => outline.userData.sheet === true);
  const meshes = [
    mergeInk(bodies, createInkMaterial(uniforms, false), "bodies"),
    mergeInk(sheets, createInkMaterial(uniforms, true), "sheets"),
  ].flatMap((mesh) => mesh ?? []);
  for (const outline of outlines) outline.dispose();
  const measurePixel = (renderer: WebGLRenderer) => {
    renderer.getDrawingBufferSize(BUFFER);
    uniforms.uPixel.value = 2 / Math.max(1, BUFFER.y);
    uniforms.uDensity.value = renderer.getPixelRatio();
  };
  for (const mesh of meshes) mesh.onBeforeRender = measurePixel;
  return meshes;
}
