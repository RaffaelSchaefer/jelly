/**
 * The pictures of the living room at run time: each one the model asks for is decoded once from its
 * data URL in `livingRoomPictureData.ts`, or in winter in `livingRoomWinterPictureData.ts`, into a
 * texture. A data URL goes through an `Image`, never
 * through a blob URL, which the CSP of the app would refuse.
 *
 * @module
 */

import {
  ClampToEdgeWrapping,
  Color,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  Vector3,
  type Mesh,
} from "three";

import { TILING_PICTURES, type RoomPicture } from "./livingRoomLayout.ts";
import { LIVING_ROOM_PICTURE_DATA } from "./livingRoomPictureData.ts";

/** Data URLs of pictures by their key. */
export type RoomPictureData = Partial<Record<RoomPicture, string>>;

/** Floor and walls are seen at a slant from the camera of the map: sharper there. */
const ANISOTROPY = 4;

/** Decodes one picture, null without its file or when it cannot be decoded. */
async function decodePicture(key: RoomPicture, pictures: RoomPictureData): Promise<Texture | null> {
  const data = pictures[key];
  // Outside a browser, as in the tests, there is nothing to decode a picture.
  if (!data || typeof Image === "undefined") return null;
  const image = new Image();
  image.src = data;
  try {
    await image.decode();
  } catch (error) {
    console.warn(`living room: the picture ${key} could not be decoded`, error);
    return null;
  }
  const texture = new Texture(image);
  texture.colorSpace = SRGBColorSpace;
  // glTF counts texture coordinates from the top, so the picture is not turned over.
  texture.flipY = false;
  const wrap = (TILING_PICTURES as readonly string[]).includes(key)
    ? RepeatWrapping
    : ClampToEdgeWrapping;
  texture.wrapS = wrap;
  texture.wrapT = wrap;
  texture.anisotropy = ANISOTROPY;
  texture.needsUpdate = true;
  return texture;
}

/** The colors of a picture as a part shows them, for its ink. */
export interface PictureSamples {
  /** The mean color a part shows of the picture, linear. */
  average: (mesh: Mesh) => Color;
}

/** Pictures are read at this size for their colors: enough for the thinnest strips of an atlas. */
const SAMPLE_SIZE = 256;

/** The linear value of each sRGB byte, so reading a picture converts each byte once. */
const LINEAR = Array.from(
  { length: 256 },
  (_, byte) => new Color().setRGB(byte / 255, 0, 0, SRGBColorSpace).r,
);

/** Reads the pixels of a picture, scaled down, as linear colors, three numbers each. */
function readPixels(image: CanvasImageSource): Float32Array | null {
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const bytes = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
  const linear = new Float32Array(SAMPLE_SIZE * SAMPLE_SIZE * 3);
  for (let pixel = 0; pixel < SAMPLE_SIZE * SAMPLE_SIZE; pixel++) {
    for (let channel = 0; channel < 3; channel++) {
      linear[pixel * 3 + channel] = LINEAR[bytes[pixel * 4 + channel] ?? 0] ?? 0;
    }
  }
  return linear;
}

/** Returns where the pixel at a place on a repeating picture starts in its array. */
function findPixel(u: number, v: number): number {
  const wrap = (value: number) =>
    Math.min(SAMPLE_SIZE - 1, Math.floor((value - Math.floor(value)) * SAMPLE_SIZE));
  return (wrap(v) * SAMPLE_SIZE + wrap(u)) * 3;
}

/**
 * Returns the mean color of the picture over the triangles of a part, each counted by its size in
 * the room at the place in its middle.
 */
function averageOver(pixels: Float32Array, mesh: Mesh): Color {
  const { geometry } = mesh;
  const uv = geometry.getAttribute("uv");
  const position = geometry.getAttribute("position");
  const sum = new Color(0, 0, 0);
  if (!uv) return sum.setRGB(1, 1, 1);
  const index = geometry.getIndex();
  const corners = index ? index.count : position.count;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let total = 0;
  for (let corner = 0; corner < corners; corner += 3) {
    const [i, j, k] = [0, 1, 2].map((step) =>
      index ? index.getX(corner + step) : corner + step,
    ) as [number, number, number];
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, j);
    c.fromBufferAttribute(position, k);
    const area = b.sub(a).cross(c.sub(a)).length();
    const u = (uv.getX(i) + uv.getX(j) + uv.getX(k)) / 3;
    const v = (uv.getY(i) + uv.getY(j) + uv.getY(k)) / 3;
    const pixel = findPixel(u, v);
    sum.r += (pixels[pixel] ?? 0) * area;
    sum.g += (pixels[pixel + 1] ?? 0) * area;
    sum.b += (pixels[pixel + 2] ?? 0) * area;
    total += area;
  }
  return total > 0 ? sum.multiplyScalar(1 / total) : sum.setRGB(1, 1, 1);
}

/** Returns the mean color of all pixels. */
function averageAll(pixels: Float32Array): Color {
  const sum = new Color(0, 0, 0);
  for (let at = 0; at < pixels.length; at += 3) {
    sum.r += pixels[at] ?? 0;
    sum.g += pixels[at + 1] ?? 0;
    sum.b += pixels[at + 2] ?? 0;
  }
  return sum.multiplyScalar(3 / pixels.length);
}

/**
 * Reads the colors of the decoded pictures for the ink: a repeating picture by its mean color, a
 * picture that covers its parts once by the part of it each one shows. Without a canvas, as in the
 * tests, it reads nothing.
 */
export function samplePictures(
  pictures: ReadonlyMap<RoomPicture, Texture>,
): Map<RoomPicture, PictureSamples> {
  const sampled = new Map<RoomPicture, PictureSamples>();
  if (typeof document === "undefined") return sampled;
  for (const [key, texture] of pictures) {
    const pixels = readPixels(texture.image as CanvasImageSource);
    if (!pixels) continue;
    const isTiling = (TILING_PICTURES as readonly string[]).includes(key);
    const mean = isTiling ? averageAll(pixels) : null;
    sampled.set(key, { average: (mesh) => mean?.clone() ?? averageOver(pixels, mesh) });
  }
  return sampled;
}

/**
 * Decodes the pictures of these keys from the pictures of the room and `more`, such as those of the
 * decorations of December. A key without a picture is missing from the result.
 */
export async function loadRoomPictures(
  keys: Iterable<RoomPicture>,
  more: RoomPictureData = {},
): Promise<Map<RoomPicture, Texture>> {
  const wanted = [...new Set(keys)];
  const pictures = { ...LIVING_ROOM_PICTURE_DATA, ...more };
  const textures = await Promise.all(wanted.map((key) => decodePicture(key, pictures)));
  const found = new Map<RoomPicture, Texture>();
  wanted.forEach((key, index) => {
    const texture = textures[index];
    if (texture) found.set(key, texture);
  });
  return found;
}
