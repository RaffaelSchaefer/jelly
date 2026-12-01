import { expect, it } from "vitest";

import { BEST_SCORE_KEY, readBestScore, saveBestScore, type ScoreStorage } from "./arcadeScore";

/** Ein Speicher im Speicher. */
function createStorage(): ScoreStorage & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

/** Ein Speicher, der bei jedem Zugriff wirft, wie mit gesperrten Daten. */
const BROKEN: ScoreStorage = {
  getItem: () => {
    throw new Error("gesperrt");
  },
  setItem: () => {
    throw new Error("voll");
  },
};

it("merkt sich den Bestwert und liest ihn wieder", () => {
  const storage = createStorage();
  expect(readBestScore(storage)).toBe(0);
  saveBestScore(720.6, storage);
  expect(storage.items.get(BEST_SCORE_KEY)).toBe("720");
  expect(readBestScore(storage)).toBe(720);
});

it("liest Unsinn als 0", () => {
  const storage = createStorage();
  for (const value of ["", "abc", "-5", "1.5", "NaN"]) {
    storage.items.set(BEST_SCORE_KEY, value);
    expect(readBestScore(storage)).toBe(0);
  }
});

it("kommt ohne Speicher und mit einem, der wirft, ohne Fehler aus", () => {
  expect(readBestScore(null)).toBe(0);
  expect(() => saveBestScore(10, null)).not.toThrow();
  expect(readBestScore(BROKEN)).toBe(0);
  expect(() => saveBestScore(10, BROKEN)).not.toThrow();
});
