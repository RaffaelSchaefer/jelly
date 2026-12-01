/**
 * Der Bestwert des Spiels am Automaten im Wohnzimmer, nur auf diesem Gerät: im `localStorage` des
 * Kartenfensters. Nicht im Spielstand, denn `jelly.json` lehnt unbekannte Felder ab (`Local` und
 * `Settings` in Rust), und nie beim Server: Es gibt dafür weder XP noch Münzen. Der Speicher kann
 * fehlen oder werfen, etwa in einem privaten Fenster oder mit gesperrten Daten. Dann gilt 0 und
 * nichts bleibt, das Spiel läuft trotzdem.
 *
 * @module
 */

/** Unter diesem Schlüssel steht der Bestwert. */
export const BEST_SCORE_KEY = "jelly.arcade.best";

/** Was vom Speicher gebraucht wird, zum Testen ohne Browser. */
export type ScoreStorage = Pick<Storage, "getItem" | "setItem">;

/** Der Speicher des Fensters, `null`, wenn es keinen gibt oder schon der Zugriff wirft. */
function findStorage(): ScoreStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Liest den Bestwert, 0 ohne Speicher oder für einen Wert, der keine Punktzahl ist. */
export function readBestScore(storage: ScoreStorage | null = findStorage()): number {
  try {
    const value = Number(storage?.getItem(BEST_SCORE_KEY) ?? 0);
    return Number.isInteger(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

/** Merkt sich einen Bestwert. Ohne Speicher oder wenn er voll ist, bleibt er nur bis zum Schließen. */
export function saveBestScore(score: number, storage: ScoreStorage | null = findStorage()): void {
  try {
    storage?.setItem(BEST_SCORE_KEY, String(Math.max(0, Math.floor(score))));
  } catch {
    // Ohne Speicher zählt der Bestwert nur in diesem Fenster, das Spiel läuft weiter.
  }
}
