import { describe, expect, it } from "vitest";

import {
  COSMETICS,
  nameToSave,
  paintItems,
  PET_COLORS,
  PREVIEW_CATALOG,
  PREVIEW_ME,
  projectToStage,
  REGIONS,
  regionItems,
  shapeGrowth,
  shapeOnCanvas,
  stepPresence,
  wornRegions,
} from ".";

/** Die Region mit dieser ID. */
const region = (id: string) => REGIONS.find((item) => item.id === id)!;

/** Die Einträge einer Region für `me`. */
const items = (id: string, me = PREVIEW_ME) => regionItems(region(id), me, PREVIEW_CATALOG);

/** `PREVIEW_ME` mit allen Cosmetics. */
const RICH = { ...PREVIEW_ME, cosmetics: COSMETICS.map((item) => item.id) };

describe("studio regions", () => {
  it("offers every owned cosmetic in exactly one region", () => {
    const offered = ["kopf", "gesicht", "haende", "koerper", "aura"].flatMap((id) =>
      items(id, RICH).flatMap((item) => (item.id ? [item.id] : [])),
    );
    expect(offered.sort()).toEqual(COSMETICS.map((item) => item.id).sort());
  });
  it("hides what is not owned yet", () => {
    expect(items("kopf").map((item) => item.id)).toEqual([
      null,
      "headset",
      "headset-neutral",
      "beanie",
      "santa-hat",
    ]);
    expect(items("kopf")[0]).toMatchObject({ name: "Nichts", state: "equipped" });
    expect(items("gesicht")).toEqual([
      { id: null, name: "Noch nichts da", icon: "close", state: "equipped" },
    ]);
  });
  it("wearing something only changes its own region", () => {
    const me = { ...PREVIEW_ME, equipped: { head: { key: "beanie", color: null } } };
    expect(items("kopf", me).find((item) => item.id === "beanie")?.state).toBe("equipped");
    expect(items("kopf", me)[0].state).toBe("unlocked");
    expect(items("gesicht", me)[0].state).toBe("equipped");
    expect(wornRegions(me)).toEqual(["kopf"]);
    expect(wornRegions(PREVIEW_ME)).toEqual([]);
    const unknown = { head: { key: "unknown", color: null } };
    expect(wornRegions({ ...PREVIEW_ME, equipped: unknown })).toEqual([]);
  });
  it("wears one cosmetic per slot at the same time", () => {
    const equipped = {
      head: { key: "beanie", color: null },
      face: { key: "pixel-glasses", color: null },
      hands: { key: "golden-cup", color: null },
    };
    const me = { ...RICH, equipped };
    expect(wornRegions(me)).toEqual(["kopf", "gesicht", "haende"]);
    expect(items("gesicht", me).find((item) => item.id === "pixel-glasses")?.state).toBe(
      "equipped",
    );
  });
  it("offers the body colours", () => {
    const colors = items("farbe");
    expect(colors).toHaveLength(Object.keys(PET_COLORS).length);
    expect(colors[0]).toMatchObject({
      id: "mint",
      state: "equipped",
      swatch: PET_COLORS.mint,
      paint: PET_COLORS.mint.hex,
    });
  });
});

describe("studio paints", () => {
  /** `PREVIEW_ME` mit allen Cosmetics und `key` auf dem Kopf. */
  const wearing = (key: string, color: string | null = null) => ({
    ...RICH,
    equipped: { head: { key, color } },
  });
  /** Das Farbrad für den Kopf. */
  const wheel = (me = PREVIEW_ME) => paintItems("head", me, PREVIEW_CATALOG);

  it("lets only the worn colorable cosmetic open the wheel", () => {
    const paintable = (me: typeof RICH) =>
      items("kopf", me).flatMap((item) => (item.paintable ? [item.id] : []));
    expect(paintable(wearing("beanie"))).toEqual(["beanie"]);
    expect(paintable(wearing("sprout"))).toEqual([]);
    expect(items("kopf").some((item) => item.paintable)).toBe(false);
  });
  it("offers Original and the server colors", () => {
    const offered = wheel(wearing("beanie"));
    expect(offered.map((item) => item.paint)).toEqual([null, ...PREVIEW_CATALOG.cosmetic_colors]);
    expect(offered[0]).toMatchObject({ name: "Original", icon: "beanie", state: "equipped" });
    expect(offered[1]).toMatchObject({ name: "Weiß", icon: null, state: "unlocked" });
  });
  it("marks the chosen color", () => {
    const chosen = wheel(wearing("beanie", "#ffd45c")).filter((item) => item.state === "equipped");
    expect(chosen.map((item) => item.paint)).toEqual(["#ffd45c"]);
  });
  it("has no wheel for fixed cosmetics or empty slots", () => {
    expect(wheel(wearing("sprout"))).toEqual([]);
    expect(wheel()).toEqual([]);
  });
});

describe("studio slots", () => {
  it("shows every slot of the server, also those without a cosmetic", () => {
    const slots = REGIONS.flatMap((item) => item.slot ?? []);
    expect(slots.sort()).toEqual(PREVIEW_CATALOG.cosmetic_slots.map((slot) => slot.key).sort());
    expect(items("aura")).toEqual([
      { id: null, name: "Noch nichts da", icon: "close", state: "equipped" },
    ]);
  });
  it("offers the cup in the hands once the orga hands it out", () => {
    expect(items("haende").find((item) => item.id === "golden-cup")).toBeUndefined();
    const me = { ...PREVIEW_ME, cosmetics: ["golden-cup"] };
    expect(items("haende", me).find((item) => item.id === "golden-cup")?.state).toBe("unlocked");
  });
});

describe("projectToStage", () => {
  const size = { width: 396, height: 315 };
  it("maps camera coordinates to canvas pixels", () => {
    expect(projectToStage({ x: 0, y: 0 }, size)).toEqual({ x: 198, y: 157.5 });
  });
  it("keeps points away from the edge", () => {
    expect(projectToStage({ x: 1, y: 1 }, size)).toEqual({ x: 378, y: 18 });
    expect(projectToStage({ x: -1, y: -1 }, size)).toEqual({ x: 18, y: 297 });
    expect(projectToStage({ x: 9, y: -9 }, size)).toEqual({ x: 378, y: 297 });
  });
});

describe("nameToSave", () => {
  it("only saves real changes", () => {
    expect(nameToSave("  Glibber ", "Pixel")).toBe("Glibber");
    expect(nameToSave("   ", "Pixel")).toBeNull();
    expect(nameToSave(" Pixel ", "Pixel")).toBeNull();
    expect(nameToSave("x".repeat(25), "Pixel")).toBeNull();
  });
});

describe("studio shapes", () => {
  it("lets the glass appear slowly, vanish quickly and stay within its range", () => {
    expect(stepPresence(0, true, 0.35, false)).toBeCloseTo(0.5);
    expect(stepPresence(1, false, 0.15, false)).toBeCloseTo(0.5);
    expect(stepPresence(0.9, true, 1, false)).toBe(1);
    expect(stepPresence(0.1, false, 1, false)).toBe(0);
  });
  it("skips the transition with reduced motion", () => {
    expect(stepPresence(0, true, 0, true)).toBe(1);
    expect(stepPresence(1, false, 0, true)).toBe(0);
  });
  it("reads an element as center and half size on the canvas", () => {
    const canvas = { left: 100, top: 50, width: 594, height: 472 };
    const rect = { left: 200, top: 100, width: 40, height: 20 };
    expect(shapeOnCanvas(rect, canvas, 594)).toEqual({
      x: 120,
      y: 60,
      halfWidth: 20,
      halfHeight: 10,
    });
    expect(shapeOnCanvas(rect, canvas, 297)).toEqual({
      x: 60,
      y: 30,
      halfWidth: 10,
      halfHeight: 5,
    });
  });
  it("grows one shape after the other", () => {
    expect(shapeGrowth(0, 0)).toBeCloseTo(0);
    expect(shapeGrowth(1, 0)).toBeCloseTo(1);
    expect(shapeGrowth(1, 6)).toBeCloseTo(1);
    expect(shapeGrowth(0.2, 6)).toBeCloseTo(0);
    expect(shapeGrowth(0.2, 0)).toBeGreaterThan(0);
  });
});
