/**
 * Decodes a picture that lies in the bundle as a data URL from its bytes, without the browser
 * loading a picture address. So no `img-src` rule applies: the server's stage page allows pictures
 * only from `'self'`, which blocks `data:` as well. The app allows `data:`, so an `Image` stays the
 * second way for a browser that cannot decode like this.
 *
 * @module
 */

/** A decoded picture. Both kinds draw into a canvas and upload as a texture, with `width` and `height`. */
export type Picture = ImageBitmap | HTMLImageElement;

/** Decodes through an `Image` with the data URL. */
async function decodeImage(dataUrl: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  return image;
}

/**
 * Decodes the picture of a data URL. With `flip` a bitmap comes out upside down, as a texture
 * wants it: `Texture.flipY` has no effect on a bitmap. An `Image` is never flipped.
 */
export async function decodePicture(dataUrl: string, flip = false): Promise<Picture> {
  try {
    const head = dataUrl.slice(0, dataUrl.indexOf(","));
    const bytes = Uint8Array.from(atob(dataUrl.slice(head.length + 1)), (char) =>
      char.charCodeAt(0),
    );
    const blob = new Blob([bytes], { type: head.slice(5, head.indexOf(";")) });
    return await createImageBitmap(blob, flip ? { imageOrientation: "flipY" } : undefined);
  } catch {
    return decodeImage(dataUrl);
  }
}
