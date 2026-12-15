/** Prüft das Anlegen, Umschalten und Ablegen der beiden Lichtfarben. @module */
import { expect, it, vi } from "vitest";

import { createJelly, animateJelly, createMotion, disposeJelly, JELLY_COLORS } from "./index.ts";

function setup() {
  const jelly = createJelly(JELLY_COLORS.mint);
  const motion = createMotion(0);
  const frame = (aura?: string, reducedMotion = false) =>
    animateJelly(jelly, motion, {
      time: 3,
      rawDelta: 0.02,
      pulse: 0,
      holding: false,
      reducedMotion,
      aura,
    });
  return { jelly, frame };
}

it("teilt sich einen Lichtsaum und gibt ihn mit dem Jelly frei", () => {
  const { jelly, frame } = setup();
  frame("unbekannt");
  expect(jelly.aura).toBeUndefined();
  frame("glow-aura");
  const halo = jelly.aura!;
  const uniforms = halo.material.uniforms;
  expect(halo.parent).toBe(jelly.root);
  expect(halo.material.depthWrite).toBe(false);
  expect(uniforms.uTime!.value).toBe(3);
  expect(uniforms.uBright!.value).toBe(0);
  frame();
  expect(halo.visible).toBe(false);
  frame("highlight-aura", true);
  expect(jelly.aura).toBe(halo);
  expect(halo.visible).toBe(true);
  expect(uniforms.uBright!.value).toBe(1);
  expect(uniforms.uTime!.value).toBe(0);
  const release = vi.spyOn(halo.material, "dispose");
  disposeJelly(jelly);
  expect(release).toHaveBeenCalledOnce();
});
