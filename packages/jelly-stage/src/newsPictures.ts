/**
 * The pictures of the Jelly-News at run time: the signs of the reports, drawn as our own emojis so
 * they look the same on every machine. Decodes a picture when a report first asks for it. Until it
 * is there, and for one that has no file, the report shows the emoji of the system.
 *
 * @module
 */

import type { NewsPicture } from "./newsLines.ts";

import { NEWS_PICTURE_DATA } from "./newsPictureData.ts";
import { decodePicture, type Picture } from "./pictureBytes.ts";

/** The pictures asked for so far, null while one decodes in the background or when it failed. */
const PICTURES = new Map<NewsPicture, Picture | null>();

/** Returns the picture of a key once the browser has decoded it, null before that or without one. */
export function findNewsPicture(key: NewsPicture | null): Picture | null {
  const data = key ? NEWS_PICTURE_DATA[key] : undefined;
  // Outside a browser, as in the tests, there is nothing to decode a picture.
  if (!key || !data || typeof Image === "undefined") return null;
  if (!PICTURES.has(key)) {
    PICTURES.set(key, null);
    decodePicture(data).then(
      (picture) => PICTURES.set(key, picture),
      () => undefined,
    );
  }
  return PICTURES.get(key) ?? null;
}

/**
 * Returns the box a picture takes when it is fitted whole into a square of `size` around a middle,
 * keeping its shape.
 */
export function fitInside(
  picture: { width: number; height: number },
  center: { x: number; y: number },
  size: number,
): { x: number; y: number; width: number; height: number } {
  const scale = size / Math.max(picture.width, picture.height);
  const width = picture.width * scale;
  const height = picture.height * scale;
  return { x: center.x - width / 2, y: center.y - height / 2, width, height };
}

/** Draws a picture whole into a square of `size` around a middle, as a sign on a card. */
export function drawNewsPicture(
  context: CanvasRenderingContext2D,
  picture: Picture,
  center: { x: number; y: number },
  size: number,
): void {
  const box = fitInside(picture, center, size);
  context.drawImage(picture, box.x, box.y, box.width, box.height);
}
