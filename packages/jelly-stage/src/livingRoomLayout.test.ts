import assert from "node:assert/strict";
import { test } from "node:test";

import {
  findFinish,
  findGlowMotion,
  findPicture,
  findRoomLook,
  isFlatKey,
  isInkedGlow,
  isObjectNamed,
  MATTE_FINISH,
  pickWinterBulb,
  readMaterialKey,
  WINTER_BULB_COLORS,
} from "./livingRoomLayout.ts";

test("materials are drawn by their names, and an unknown one stays a matte surface", () => {
  assert.equal(readMaterialKey("room_neon_mint"), "neon_mint");
  const mattes: [string, string | null, boolean][] = [
    ["room_floor", "floor", true],
    ["room_fabric_rose", "fabric", false],
    ["room_rug_rim", null, true],
    ["room_poster_b", "poster_b", false],
    ["room_sofa_velvet", null, false],
  ];
  for (const [name, picture, flat] of mattes) {
    assert.deepEqual(findRoomLook(name, false), { kind: "matte", picture, flat }, name);
  }
  assert.deepEqual(findRoomLook("room_neon_teal", false), { kind: "glow", motion: null });
  assert.deepEqual(findRoomLook("room_lantern", true), { kind: "glow", motion: null });
  assert.deepEqual(findRoomLook("room_led", true), { kind: "glow", motion: "flow" });
  assert.deepEqual(findRoomLook("room_screen_tv", true), { kind: "screen", screen: "tv" });
  assert.deepEqual(findRoomLook("room_screen_arcade", true), { kind: "screen", screen: "arcade" });
  // A screen nobody plays anything on glows in its color.
  assert.deepEqual(findRoomLook("room_screen", true), { kind: "glow", motion: null });
  assert.equal(findPicture("wood_dark"), null);
  assert.equal(isFlatKey("rugged"), false);
});

test("moving lights are known by their objects, copies included", () => {
  assert.equal(findGlowMotion("garland_bulb"), "twinkle");
  assert.equal(findGlowMotion("garland_bulb012"), "twinkle");
  assert.equal(findGlowMotion("lamp_shade"), "breathe");
  assert.equal(findGlowMotion("pc_fan.002"), "flow");
  assert.equal(findGlowMotion("arcade_button"), null);
});

test("parts finish by the names of their objects: fabric is plush, plastic glossy, the rest matte", () => {
  assert.deepEqual(findFinish("beanbag.001"), { gloss: 0, fluff: 1 });
  assert.deepEqual(findFinish("couch_cushion.002"), { gloss: 0, fluff: 1 });
  assert.deepEqual(findFinish("couch_foot_2"), { gloss: 1, fluff: 0 });
  assert.deepEqual(findFinish("curtain_rod_end_l"), { gloss: 1, fluff: 0 });
  assert.deepEqual(findFinish("curtain_r"), { gloss: 0, fluff: 1 });
  assert.deepEqual(findFinish("tv"), { gloss: 1, fluff: 0 });
  assert.deepEqual(findFinish("book_3"), MATTE_FINISH);
});

test("objects are named exactly or as copies, and solid glows keep their ink", () => {
  assert.ok(isObjectNamed("curtain_l", "curtain_l"));
  assert.ok(isObjectNamed("curtain_l.001", "curtain_l"));
  assert.ok(!isObjectNamed("curtain_rod", "curtain_r"));
  assert.ok(isInkedGlow("corner_can_mint_body"));
  assert.ok(isInkedGlow("lamp_shade"));
  assert.ok(!isInkedGlow("garland_bulb.003"));
});

test("in winter the bulbs take turns in the colors of Christmas, no two neighbours alike", () => {
  const colors = Array.from({ length: 16 }, (_, index) => pickWinterBulb(index));
  assert.deepEqual(new Set(colors), new Set(WINTER_BULB_COLORS));
  for (let index = 1; index < colors.length; index++) {
    assert.notEqual(colors[index], colors[index - 1]);
  }
});
