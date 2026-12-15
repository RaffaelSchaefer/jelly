/**
 * Gesten und Zeitpunkte beim Füttern, ohne Szene und ohne Server.
 *
 * @module
 */

import { describe, expect, it } from "vitest";

import {
  acceptsSnack,
  biteAt,
  biteMouth,
  moveSnack,
  NEXT_SNACK_MS,
  SNACKS,
  STILL_BITE_MS,
  SWALLOW_MS,
  type Drag,
} from "./feeding";

const head = { center: { x: 100, y: 80 }, radius: 40, nose: { x: 100, y: 85 } };
const snack = SNACKS[0];

function press(pointer: string): Drag {
  const start = { x: 80, y: 330 };
  return { snack, id: 1, start, point: start, moved: false, pointer };
}

describe("Füttern", () => {
  it.each([
    ["mouse", 3],
    ["pen", 5],
    ["touch", 9],
  ] as const)("erkennt einen Tipp mit %s trotz Zittern", (pointer, dx) => {
    const drag = press(pointer);
    moveSnack(drag, { ...drag.start, x: drag.start.x + dx });
    expect(acceptsSnack(drag)).toBe(true);
  });

  it("prüft den letzten Punkt und nimmt einen zurückgezogenen Snack nicht als Klick", () => {
    const drag = press("mouse");
    moveSnack(drag, head.nose);
    expect(acceptsSnack(drag, head)).toBe(true);
    expect(acceptsSnack(drag)).toBe(false);
    moveSnack(drag, drag.start);
    expect(acceptsSnack(drag, head)).toBe(false);
  });

  it("lässt einen Finger etwas weiter als die Maus reichen", () => {
    const point = { x: 148, y: 85 };
    const mouse = press("mouse");
    const finger = press("touch");
    moveSnack(mouse, point);
    moveSnack(finger, point);
    expect(acceptsSnack(mouse, head)).toBe(false);
    expect(acceptsSnack(finger, head)).toBe(true);
  });

  it("nimmt vom Gesicht schneller als vom Tablett und kaut erst nach dem Bissen", () => {
    const click = { snack, at: 100 };
    const drop = { ...click, start: head.nose };
    expect(biteAt(click, 100, false).travel).toBe(0);
    expect(biteAt(click, 400, false).travel).toBeLessThan(1);
    expect(biteAt(drop, 400, false).travel).toBe(1);
    for (const bite of [click, drop]) {
      const pose = (ms: number) => biteMouth(biteAt(bite, bite.at + ms, false), false);
      expect(pose(100).shape).toBe("a");
      expect(pose(880).shape).toMatch(/^[mu]$/);
      expect(pose(880).nod).not.toEqual(pose(960).nod);
      expect(pose(SWALLOW_MS).shape).toBe("grin");
      expect(biteAt(bite, bite.at + NEXT_SNACK_MS, false).eaten).toBe(1);
    }
  });

  it("zeigt bei weniger Bewegung ruhige Posen ohne Flug oder Nicken", () => {
    const bite = { snack, at: 0 };
    const before = biteAt(bite, 0, true);
    expect(before).toMatchObject({ travel: 1, eaten: 0 });
    const after = biteAt(bite, STILL_BITE_MS, true);
    expect(after.eaten).toBe(1);
    expect(biteMouth(after, true).nod).toBe(0);
    expect(biteMouth(biteAt(bite, SWALLOW_MS, true), true).shape).toBe("grin");
  });
});
