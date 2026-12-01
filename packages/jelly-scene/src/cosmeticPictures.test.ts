/**
 * Prüft die gemalten Bilder der Cosmetics: Jedes gehört zu einem Modell mit UVs und bleibt im
 * Budget. Im Betrieb bliebe ein Bild ohne UVs still einfarbig, ein zu großes lüde jeder mit.
 *
 * @module
 */

import { describe, expect, it } from "vitest";

import { loadCosmetic } from "./cosmetic.ts";
import { COSMETIC_PICTURE_DATA } from "./cosmeticPictureData.ts";
import { loadCosmeticPicture } from "./cosmeticPictures.ts";

/** Höchstens so viele Bytes je Bild, wie `PICTURE_BUDGET` in `scripts/pictures.mjs`. */
const BUDGET = 40_000;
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

  it.each(Object.entries(COSMETIC_PICTURE_DATA))("%s bleibt im Budget", (_key, url) => {
    expect(url.startsWith(PREFIX)).toBe(true);
    expect(((url.length - PREFIX.length) * 3) / 4).toBeLessThanOrEqual(BUDGET);
  });

  it("lädt außerhalb des Browsers kein Bild", async () => {
    await expect(loadCosmeticPicture("mini-backpack")).resolves.toBeNull();
    await expect(loadCosmeticPicture("unbekannt")).resolves.toBeNull();
  });
});
