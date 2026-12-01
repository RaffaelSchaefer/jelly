/**
 * Sorts the meshes of the living room model into batches that draw alike and merges each batch into
 * one geometry in room space, so some 270 objects cost a few dozen draw calls. Steady parts batch by
 * material. Self-lit parts that move batch by their motion across materials and carry the color of
 * their material in every vertex, and a seed per object, so each bulb blinks at its own pace. Flat
 * parts batch also by their height, so the rug paints bottom up.
 *
 * @module
 */

import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { measureOpenness } from "./livingRoomInkShape.ts";
import {
  findFinish,
  findGlowMotion,
  findRoomLook,
  readMaterialKey,
  type RoomLook,
} from "./livingRoomLayout.ts";

/** Seeds of the objects in a batch spread evenly over 0 to 1 when counted on by this. */
const GOLDEN_SHARE = 0.618034;
/** Heights of flat parts are told apart to this many decimals. */
const HEIGHT_DECIMALS = 2;

/** Meshes that draw alike, with the material of the first one standing for all. */
export interface RoomBatch {
  key: string;
  look: RoomLook;
  source: MeshStandardMaterial;
  meshes: Mesh[];
  /** The highest point of the batch above the floor. */
  top: number;
  /** A flat part lying on the floor, such as the rug, which paints bottom up without depth. */
  lying: boolean;
}

/** What a merged geometry of a batch carries besides its positions. */
export interface BatchAttributes {
  normal: boolean;
  uv: boolean;
  /** Color of the material and a seed per object, for the shaders of the room. */
  baked: boolean;
  /** Gloss and fluff of the object, see `findFinish`. */
  finish?: boolean;
  /**
   * Open parts, sheets such as leaves or boxes missing a hidden side, also get their back faces,
   * turned toward the other side, so the batch draws only front faces. The model marks every
   * material as double sided, which would also shade the inner faces of every closed part.
   */
  twoSidedOpen?: boolean;
}

/** Returns the material of a mesh of the model. glTF gives every primitive exactly one. */
export function readMaterial(mesh: Mesh): MeshStandardMaterial {
  return (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as MeshStandardMaterial;
}

/**
 * Returns the name of the object a mesh belongs to, as Blender wrote it. The loader keeps that in
 * `userData.name` and makes `name` unique, without dots: `garland_bulb.012` becomes
 * `garland_bulb012_1`.
 */
export function readObjectName(mesh: Mesh): string {
  const original: unknown = mesh.userData.name;
  return typeof original === "string" ? original : mesh.name;
}

/** Returns how a self-lit mesh moves by the name of its object. */
function findObjectMotion(mesh: Mesh) {
  return findGlowMotion(mesh.name) ?? findGlowMotion(mesh.parent?.name ?? "");
}

/** Returns the seed of the object with this number in its batch, spread evenly over 0 to 1. */
export function findSeed(index: number): number {
  return (index * GOLDEN_SHARE) % 1;
}

/** Returns the highest point of a mesh in room space. */
function measureTop(mesh: Mesh): number {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox?.clone().applyMatrix4(mesh.matrixWorld);
  return box?.max.y ?? 0;
}

/** Returns how a mesh draws, the key of the batch it belongs to and whether it lies on the floor. */
function findBatch(mesh: Mesh): { key: string; look: RoomLook; lying?: boolean } {
  const material = readMaterial(mesh);
  const neon = typeof material.userData.neon === "number" && material.userData.neon > 0;
  const look = findRoomLook(material.name, neon);
  if (look.kind === "glow") {
    const motion = look.motion ?? findObjectMotion(mesh);
    return motion
      ? { key: `motion:${motion}`, look: { kind: "glow", motion } }
      : { key: `glow:${material.name}`, look };
  }
  if (look.kind === "matte" && look.flat && readMaterialKey(material.name) !== "floor") {
    const top = measureTop(mesh).toFixed(HEIGHT_DECIMALS);
    return { key: `flat:${material.name}@${top}`, look, lying: true };
  }
  return { key: `${look.kind}:${material.name}`, look };
}

/** Sorts every mesh of the model into its batch. */
export function sortIntoBatches(model: Object3D): RoomBatch[] {
  model.updateMatrixWorld(true);
  const batches = new Map<string, RoomBatch>();
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const { key, look, lying = false } = findBatch(object);
    const known = batches.get(key);
    const top = measureTop(object);
    if (known) {
      known.meshes.push(object);
      known.top = Math.max(known.top, top);
    } else {
      batches.set(key, { key, look, source: readMaterial(object), meshes: [object], top, lying });
    }
  });
  return [...batches.values()];
}

/** Returns one value per vertex, `size` numbers each. */
function repeat(values: number[], count: number): BufferAttribute {
  const array = new Float32Array(count * values.length);
  for (let index = 0; index < array.length; index++) {
    array[index] = values[index % values.length] ?? 0;
  }
  return new BufferAttribute(array, values.length);
}

/** Copies a mesh into room space with exactly the attributes the batch draws with. */
function placePart(mesh: Mesh, index: number, wanted: BatchAttributes): BufferGeometry {
  const source = mesh.geometry;
  const count = source.getAttribute("position").count;
  const part = new BufferGeometry();
  part.setAttribute("position", source.getAttribute("position").clone());
  if (wanted.normal) part.setAttribute("normal", source.getAttribute("normal").clone());
  if (wanted.uv) {
    // A part without texture coordinates shows the corner of its picture, the same everywhere.
    const uv = source.getAttribute("uv");
    part.setAttribute("uv", uv ? uv.clone() : repeat([0, 0], count));
  }
  if (wanted.baked) {
    const { r, g, b } = readMaterial(mesh).color;
    part.setAttribute("aColor", repeat([r, g, b], count));
    part.setAttribute("aSeed", repeat([findSeed(index)], count));
  }
  if (wanted.finish) {
    const { gloss, fluff } = findFinish(readObjectName(mesh));
    part.setAttribute("aFinish", repeat([gloss, fluff], count));
  }
  const indices = source.getIndex();
  part.setIndex(indices ? indices.clone() : Array.from({ length: count }, (_, at) => at));
  part.applyMatrix4(mesh.matrixWorld);
  return wanted.twoSidedOpen && measureOpenness(mesh) > 0 ? addBackFaces(part) : part;
}

/** Returns a part with a copy of its faces behind them, turned the other way. */
function addBackFaces(part: BufferGeometry): BufferGeometry {
  const back = part.clone();
  const normal = back.getAttribute("normal");
  if (normal) {
    for (let index = 0; index < normal.count; index++) {
      normal.setXYZ(index, -normal.getX(index), -normal.getY(index), -normal.getZ(index));
    }
  }
  const order = back.getIndex();
  if (order) {
    for (let corner = 0; corner < order.count; corner += 3) {
      const second = order.getX(corner + 1);
      order.setX(corner + 1, order.getX(corner + 2));
      order.setX(corner + 2, second);
    }
  }
  const both = mergeGeometries([part, back]);
  part.dispose();
  back.dispose();
  if (!both) throw new Error("living room: a part does not fit its back faces");
  return both;
}

/** Reports whether any mesh of a batch has texture coordinates. */
export function hasUv(batch: RoomBatch): boolean {
  return batch.meshes.some((mesh) => mesh.geometry.getAttribute("uv") !== undefined);
}

/**
 * Merges the meshes of a batch into one geometry in room space.
 *
 * @throws When the parts do not fit together, which a mistake in the attributes would cause.
 */
export function mergeBatch(batch: RoomBatch, wanted: BatchAttributes): BufferGeometry {
  const parts = batch.meshes.map((mesh, index) => placePart(mesh, index, wanted));
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error(`living room: the parts of ${batch.key} do not fit together`);
  return merged;
}
