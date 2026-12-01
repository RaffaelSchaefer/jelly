import type { ArcadeReading } from "@jelly/stage";

import { expect, it } from "vitest";

import { describeGameNote, TEXT_GAME_AGAIN, TEXT_GAME_READY } from "./homeGame";

/** Ein Stand des Automaten. */
function reading(session: ArcadeReading["session"], phase: ArcadeReading["phase"]): ArcadeReading {
  return { session, phase, score: 0, high: 0, isNewHigh: false, won: false, distance: 0, seed: 1 };
}

it("sagt am bereiten Automaten, wie man spielt und aufhört, und schweigt ohne ihn", () => {
  expect(describeGameNote(null)).toBe("");
  expect(describeGameNote(reading("off", "ready"))).toBe("");
  expect(describeGameNote(reading("off", "over"))).toBe("");
  expect(describeGameNote(reading("armed", "ready"))).toBe(TEXT_GAME_READY);
  expect(TEXT_GAME_READY).toMatch(/Leertaste/);
  expect(TEXT_GAME_READY).toMatch(/Esc/);
});

it("schweigt, solange die Kamera das Spiel zeigt, und bietet danach die nächste Runde an", () => {
  expect(describeGameNote(reading("on", "play"))).toBe("");
  expect(describeGameNote(reading("on", "over"))).toBe("");
  expect(describeGameNote(reading("armed", "over"))).toBe(TEXT_GAME_AGAIN);
});
