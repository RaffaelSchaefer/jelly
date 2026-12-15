/**
 * Prüft die gemalten Bilder der Cosmetics: Jedes gehört zu einem Modell mit UVs und bleibt im
 * Budget. Im Betrieb bliebe ein Bild ohne UVs still einfarbig, ein zu großes lüde jeder mit.
 *
 * @module
 */

import { describe, expect, it } from "vitest";

import limits from "../art/cosmeticSizes.json";
import { loadCosmetic } from "./cosmetic.ts";
import { COSMETIC_PICTURE_DATA } from "./cosmeticPictureData.ts";
import { decodeDataUrl, loadCosmeticPicture } from "./cosmeticPictures.ts";

const PREFIX = "data:image/webp;base64,";

describe("Bilder der Cosmetics", () => {
  it.each(Object.keys(COSMETIC_PICTURE_DATA))("%s hat ein Modell mit UVs", async (key) => {
    const model = await loadCosmetic(key);
    const uv = model!.getAttribute("uv");
    expect((uv.array as Float32Array).some((value) => value > 0)).toBe(true);
    for (let index = 0; index < uv.count; index++) {
      expect(uv.getX(index)).toBeGreaterThanOrEqual(0);
      expect(uv.getX(index)).toBeLessThanOrEqual(1);
    }
  });

  it.each(Object.entries(COSMETIC_PICTURE_DATA))("%s bleibt im Budget", (key, url) => {
    expect(url.startsWith(PREFIX)).toBe(true);
    const large = limits.large.includes(key);
    const bytes = decodeDataUrl(url);
    expect(bytes.byteLength).toBeLessThanOrEqual(large ? limits.largeBytes : limits.defaultBytes);
    // Die WebPs mit verlustbehafteter Kompression tragen Breite und Höhe im VP8-Bildkopf.
    const header = new DataView(bytes);
    expect(String.fromCharCode(...new Uint8Array(bytes, 12, 4))).toBe("VP8 ");
    for (const offset of [26, 28]) {
      expect(header.getUint16(offset, true) & 0x3fff).toBe(large ? 1024 : 512);
    }
  });

  it("lädt außerhalb des Browsers kein Bild", async () => {
    await expect(loadCosmeticPicture("mini-backpack")).resolves.toBeNull();
    await expect(loadCosmeticPicture("unbekannt")).resolves.toBeNull();
  });
});
