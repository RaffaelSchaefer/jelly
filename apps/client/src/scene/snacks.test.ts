/**
 * Die Snacks müssen im Bundle auch unter der CSP der Desktop-App ohne Abruf laden.
 *
 * @module
 */

import { loadModelParts } from "@jelly/scene";
import { expect, it } from "vitest";

import { SNACKS } from "../pet/feeding";
import crumbs from "./crumb.webp?inline";
import url from "./snacks.glb?url&inline";

it("lädt für jeden Knopf genau einen Snack mit gemeinsamer Größe und eigener Mitte", async () => {
  expect(url).toMatch(/^data:.*;base64,/);
  expect(crumbs).toMatch(/^data:image\/webp;base64,/);
  const parts = await loadModelParts(url);
  expect([...parts.keys()].sort()).toEqual(SNACKS.map(({ key }) => key).sort());
  for (const [key, geometry] of parts) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    for (const axis of ["x", "y"] as const) {
      expect(max[axis], key).toBeGreaterThan(0.65);
      expect(min[axis], key).toBeLessThan(-0.65);
      expect(Math.abs(min[axis] + max[axis]), key).toBeLessThan(0.15);
    }
    expect(max.z - min.z, key).toBeGreaterThan(0.3);
  }
  const uv = parts.get("cookie")!.getAttribute("uv");
  expect(Math.max(...uv.array) - Math.min(...uv.array)).toBeGreaterThan(0.8);
});
