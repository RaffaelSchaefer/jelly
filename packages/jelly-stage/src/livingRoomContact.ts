/**
 * Soft contact shadows of the living room: where furniture stands on the floor, or hovers just
 * above it on short feet, the floor darkens under it in a rounded patch the shape of its footprint,
 * as the desks of the hall stand on their zone shadows (`createZoneShadow` in `props.ts`). All of
 * them are one mesh, so they cost a single draw call. They lie on the floor before the shadows of
 * the jellies and everything standing.
 *
 * @module
 */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

import type { RoomBatch } from "./livingRoomMerge.ts";

import { readMaterialKey } from "./livingRoomLayout.ts";
import { readMaterial } from "./livingRoomMerge.ts";
import { FLAT_ORDER } from "./props.ts";
import fragmentShader from "./shaders/roomContact.frag.glsl?raw";
import vertexShader from "./shaders/roomContact.vert.glsl?raw";
import { FLOOR_BLENDING } from "./shadow.ts";

/** Parts whose bottom is higher than this cast no contact shadow. */
const HIGHEST_BOTTOM = 0.45;
/** Parts lower than this lie flat, parts smaller across than this are crumbs. */
const LOWEST_TOP = 0.12;
const SMALLEST_SIDE = 0.12;
/** How dark a part standing on the floor makes it, and how soft its border is. */
const STRENGTH = 0.22;
const SOFTNESS = 0.1;
/** The border softens this much more for every unit a part hovers above the floor. */
const LIFT_SOFTNESS = 0.7;
/** Just above the floor, below the shadows of the jellies. */
const CONTACT_HEIGHT = 0.006;
/** After the floor and the rug, before the shadows of the jellies. */
const CONTACT_ORDER = FLAT_ORDER + 0.95;
/** A violet shadow, as the evening light of the room. */
const CONTACT_COLOR = "#3b2f66";
/** Materials whose parts stand on the floor but cast no contact shadow: walls, floor and rug. */
const NO_CONTACT = ["wall", "floor", "trim", "rug", "rug_rim", "ink"];

/** A footprint on the floor: its middle, the direction of its first side and half its sides. */
interface Footprint {
  middle: Vector3;
  across: Vector3;
  halfAcross: number;
  halfAlong: number;
  bottom: number;
}

/**
 * Returns the footprint of a part from its own box, turned with it, so a part standing at a slant,
 * like the arcade cabinet, gets a slanted patch.
 */
function measureFootprint(mesh: Mesh): Footprint | null {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox;
  if (!box) return null;
  const corner = (x: number, z: number) =>
    new Vector3(x, box.min.y, z).applyMatrix4(mesh.matrixWorld).setY(0);
  const origin = corner(box.min.x, box.min.z);
  const toX = corner(box.max.x, box.min.z).sub(origin);
  const toZ = corner(box.min.x, box.max.z).sub(origin);
  const middle = origin.clone().addScaledVector(toX, 0.5).addScaledVector(toZ, 0.5);
  const world = box.clone().applyMatrix4(mesh.matrixWorld);
  return {
    middle,
    across: toX.clone().normalize(),
    halfAcross: toX.length() / 2,
    halfAlong: toZ.length() / 2,
    bottom: Math.max(0, world.min.y),
  };
}

/** Reports whether a part casts a contact shadow, and returns its footprint then. */
function findFootprint(batch: RoomBatch, mesh: Mesh): Footprint | null {
  if (batch.lying || batch.look.kind === "screen") return null;
  if (NO_CONTACT.includes(readMaterialKey(readMaterial(mesh).name))) return null;
  const footprint = measureFootprint(mesh);
  if (!footprint || footprint.bottom > HIGHEST_BOTTOM) return null;
  mesh.geometry.computeBoundingBox();
  const top = mesh.geometry.boundingBox?.clone().applyMatrix4(mesh.matrixWorld).max.y ?? 0;
  const smallest = 2 * Math.min(footprint.halfAcross, footprint.halfAlong);
  return top < LOWEST_TOP || smallest < SMALLEST_SIDE ? null : footprint;
}

/** Writes the four corners of a patch: where they lie, where in the patch, and its shape. */
function writePatch(arrays: { at: number[]; local: number[]; shape: number[] }, print: Footprint) {
  const lift = print.bottom;
  const softness = SOFTNESS + lift * LIFT_SOFTNESS;
  const strength = STRENGTH * (1 - lift / HIGHEST_BOTTOM) ** 0.5;
  const along = new Vector3(-print.across.z, 0, print.across.x);
  const reachAcross = print.halfAcross + softness;
  const reachAlong = print.halfAlong + softness;
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const point = print.middle
      .clone()
      .addScaledVector(print.across, x * reachAcross)
      .addScaledVector(along, z * reachAlong);
    arrays.at.push(point.x, CONTACT_HEIGHT, point.z);
    arrays.local.push(x * reachAcross, z * reachAlong);
    arrays.shape.push(print.halfAcross, print.halfAlong, softness, strength);
  }
}

/** Builds the contact shadows of the room's parts as one mesh, null when none stands on the floor. */
export function createRoomContact(batches: RoomBatch[]): Mesh | null {
  const arrays = { at: [] as number[], local: [] as number[], shape: [] as number[] };
  for (const batch of batches) {
    for (const mesh of batch.meshes) {
      const print = findFootprint(batch, mesh);
      if (print) writePatch(arrays, print);
    }
  }
  const count = arrays.at.length / 3;
  if (count === 0) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(arrays.at), 3));
  geometry.setAttribute("aLocal", new BufferAttribute(new Float32Array(arrays.local), 2));
  geometry.setAttribute("aShape", new BufferAttribute(new Float32Array(arrays.shape), 4));
  const indices: number[] = [];
  for (let corner = 0; corner < count; corner += 4) {
    indices.push(corner, corner + 2, corner + 1, corner, corner + 3, corner + 2);
  }
  geometry.setIndex(indices);
  const material = new ShaderMaterial({
    uniforms: { uColor: { value: new Color(CONTACT_COLOR) } },
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    ...FLOOR_BLENDING,
  });
  const contact = new Mesh(geometry, material);
  contact.name = "living-room-contact";
  contact.renderOrder = CONTACT_ORDER;
  return contact;
}
