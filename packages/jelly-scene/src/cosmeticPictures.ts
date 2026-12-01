/**
 * Die gemalten Bilder der Cosmetics als Texturen. Ein Bild liegt mit den UVs des Modells über dem
 * ganzen Cosmetic und multipliziert die Farbe jedes Materials: Mittelgrau (linear 0,5) lässt sie,
 * wie sie ist, dunkler und heller malt Struktur hinein. So bleibt eine einfärbbare Fläche
 * einfärbbar, und von fern, wo die Textur verschwimmt, sieht das Cosmetic aus wie ohne Bild.
 *
 * @module
 */

import {
  Float32BufferAttribute,
  SRGBColorSpace,
  Texture,
  type BufferAttribute,
  type BufferGeometry,
  type InterleavedBufferAttribute,
} from "three";

import { COSMETIC_PICTURE_DATA } from "./cosmeticPictureData.ts";

/** Bereits geladene Bilder je Schlüssel. Alle Jellies teilen sie wie die Modelle. */
const LOADED = new Map<string, Promise<Texture | null>>();

/** Ob Cosmetics ihr Bild zeigen. Nur die Prüfseite schaltet es ab, für den Vergleich. */
let shown = true;

/** Schaltet die Bilder aller Cosmetics ab oder an, die danach entstehen. */
export function showCosmeticPictures(show: boolean) {
  shown = show;
}

/**
 * Dekodiert eine Data-URL über ein `Image`: Die CSP der App erlaubt Bildern `data:`, aber weder
 * `fetch` noch die blob-URLs, über die der GLTFLoader eingebettete Bilder lädt.
 */
function decode(url: string) {
  return new Promise<Texture | null>((resolve) => {
    const image = new Image();
    image.addEventListener("load", () => {
      const texture = new Texture(image);
      texture.colorSpace = SRGBColorSpace;
      // Die UVs kommen aus glTF, dort liegt der Ursprung oben links.
      texture.flipY = false;
      texture.needsUpdate = true;
      resolve(texture);
    });
    // Ohne Bild bleibt das Cosmetic einfarbig, wie vor den Bildern.
    image.addEventListener("error", () => resolve(null));
    image.src = url;
  });
}

/**
 * Das Bild des Cosmetics `key` als Textur, `null` ohne Bild und außerhalb des Browsers (Tests). Für
 * denselben Schlüssel kommt immer dasselbe Promise.
 */
export function loadCosmeticPicture(key: string): Promise<Texture | null> {
  const known = LOADED.get(key);
  if (known) return known;
  const url = Object.hasOwn(COSMETIC_PICTURE_DATA, key) ? COSMETIC_PICTURE_DATA[key] : undefined;
  const loading = url && typeof Image !== "undefined" ? decode(url) : Promise.resolve(null);
  LOADED.set(key, loading);
  return loading;
}

/**
 * Bild und Define für die Füllung von `model`: Nur mit Bild liest der Shader die Textur. Das Bild
 * hängt `loadCosmetic` ans Modell.
 */
export function pictureOf(model: BufferGeometry): {
  uniforms: Record<string, { value: Texture }>;
  defines: Record<string, string>;
} {
  const picture = model.userData.picture as Texture | undefined;
  if (!picture || !shown) return { uniforms: {}, defines: {} };
  return { uniforms: { uPicture: { value: picture } }, defines: { PICTURE: "" } };
}

/**
 * Ein Attribut als schlichte Gleitkommazahlen. Modelle mit Bild tragen Normalen als Bytes und UVs
 * als Shorts (`slim` in `apps/client/blender/unwrap.py`), die Normalen dabei verschränkt, was das
 * Zusammenfassen nicht kann.
 */
export function plain(attribute: BufferAttribute | InterleavedBufferAttribute) {
  const size = attribute.itemSize;
  const values = new Float32Array(attribute.count * size);
  for (let index = 0; index < values.length; index++) {
    values[index] = attribute.getComponent(Math.floor(index / size), index % size);
  }
  return new Float32BufferAttribute(values, size);
}
