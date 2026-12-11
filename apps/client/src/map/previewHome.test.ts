import { expect, it } from "vitest";

import {
  isLanRunningAt,
  LAN_ENDS,
  previewPlaceOf,
  previewStartsGame,
  previewWinter,
} from "./previewHome";

it("zeigt mit #home nie eine LAN, ohne Hash immer", () => {
  for (const elapsed of [0, 5_000, 60_000]) {
    expect(isLanRunningAt("#home", elapsed)).toBe(false);
    expect(isLanRunningAt("", elapsed)).toBe(true);
    expect(isLanRunningAt("#news", elapsed)).toBe(true);
  }
});

it("lässt mit #lan-ende die LAN enden und wieder beginnen, immer im Wechsel", () => {
  const period = LAN_ENDS.runsMs + LAN_ENDS.pauseMs;
  expect(isLanRunningAt("#lan-ende", 0)).toBe(true);
  expect(isLanRunningAt("#lan-ende", LAN_ENDS.runsMs - 1)).toBe(true);
  expect(isLanRunningAt("#lan-ende", LAN_ENDS.runsMs)).toBe(false);
  expect(isLanRunningAt("#lan-ende", period - 1)).toBe(false);
  expect(isLanRunningAt("#lan-ende", period)).toBe(true);
});

it("zeigt mit einem Platz hinter #home das Wohnzimmer und schickt das Jelly dorthin", () => {
  expect(isLanRunningAt("#home-couch", 0)).toBe(false);
  expect(isLanRunningAt("#home-nirgends", 0)).toBe(false);
  expect(previewPlaceOf("#home-couch")).toBe("couch");
  expect(previewPlaceOf("#home-sitzsack")).toBe("beanbag");
  expect(previewPlaceOf("#home-nirgends")).toBeNull();
  expect(previewPlaceOf("#home")).toBeNull();
  expect(previewPlaceOf("#couch")).toBeNull();
});

it("schickt mit #home-spiel das Jelly an den Automaten und startet dort ein Spiel", () => {
  expect(isLanRunningAt("#home-spiel", 0)).toBe(false);
  expect(previewPlaceOf("#home-spiel")).toBe("arcade");
  expect(previewStartsGame("#home-spiel")).toBe(true);
  expect(previewStartsGame("#home-automat")).toBe(false);
  expect(previewStartsGame("#home")).toBe(false);
});

it("erzwingt den Winter mit #home-winter und ?winter=1, ?winter=0 schaltet ihn ab", () => {
  expect(isLanRunningAt("#home-winter", 0)).toBe(false);
  expect(previewPlaceOf("#home-winter")).toBeNull();
  expect(previewWinter("#home-winter", "")).toBe(true);
  expect(previewWinter("#home-couch", "?winter=1")).toBe(true);
  expect(previewWinter("#home-winter", "?winter=0")).toBe(false);
  expect(previewWinter("#home-baum", "")).toBe(true);
  expect(previewPlaceOf("#home-baum")).toBe("tree");
  expect(previewWinter("#home", "")).toBeNull();
  expect(previewWinter("#home", "?winter=ja")).toBeNull();
});
