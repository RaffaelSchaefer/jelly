/**
 * Das Spiel „Heimweg“ am Automaten im Wohnzimmer, wie die Karte es bedient: Tasten, Zeiger,
 * Hinweise und der Bestwert. Das Spiel selbst, die Kamera auf dem Bildschirm und was das Jelly
 * dabei tut, führt die Bühne (`pressArcade`, `leaveArcade` und `readHome().arcade` von
 * `@jelly/stage`). Es spricht nicht mit dem Server: Es gibt dafür weder XP noch Münzen.
 *
 * Was gilt, sagt die Sitzung der Bühne. Bei `off` läuft kein Spiel: Tasten und Klicks tun, was sie
 * immer tun, die Leertaste fliegt zum Jelly. Kommt das Jelly von selbst an den Automaten, bleibt es
 * dabei, ein Spiel startet nur auf Wunsch.
 *
 * Bei `armed` steht das Jelly am Automaten, weil man es hingeschickt hat. Leertaste und Enter
 * starten das Spiel, ebenso ein Klick oder Tipp auf den Automaten. Auf einem Knopf, den man mit der
 * Tastatur erreicht hat, drücken sie weiter den Knopf. Alles andere bleibt, wie es ist.
 *
 * Bei `on` läuft ein Spiel oder zeigt seine Punkte, die Kamera zeigt den Bildschirm. Leertaste,
 * Enter und ein Druck auf den Bildschirm lassen hüpfen, schon beim Drücken. Escape und ein Druck
 * neben den Bildschirm beenden nur das Spiel: Die Kamera kehrt zurück, das Jelly bleibt am
 * Automaten, erst der nächste Wunsch schickt es weg. Ein Doppelklick zoomt nicht. Jede Hand an der
 * Kamera (Ziehen, Mausrad, Spreizen, Pfeile, WASD, Plus und Minus) beendet es ebenso.
 *
 * @module
 */

import type { ArcadeReading, ArcadeSession, HomeReading, ScreenPoint } from "@jelly/stage";

import type { MapPage } from "./page";

import { pointerTypeOf, reachOf } from "../pet";
import { readBestScore, saveBestScore } from "./arcadeScore";

/**
 * Der Hinweis in der Statuszeile, solange der Automat bereit ist: wie man spielt und aufhört.
 * Solange die Kamera das Spiel zeigt, schweigt die Zeile, denn sie läge in einem kleinen Fenster
 * über dem Bild.
 */
export const TEXT_GAME_READY = "Spielen: Leertaste oder Klick auf den Automaten. Aufhören: Esc.";
/** Der Hinweis nach einer Runde, sobald die Kamera zurück ist: die nächste. */
export const TEXT_GAME_AGAIN = "Noch eine Runde? Leertaste oder Klick auf den Automaten.";
/** So lange nach einem Druck auf den Bildschirm zoomt ein Doppelklick nicht. */
const PRESS_SHIELD_MS = 600;
/**
 * So lange nach dem Start fliegt die Kamera noch auf den Bildschirm (`SCREEN_SHOT` der Bühne): Bis
 * dahin hüpft jeder Druck, auch einer, der den wandernden Automaten verfehlt.
 */
const SETTLE_MS = 1200;

/** Was die Karte über das Spiel weiß. */
export interface HomeGame {
  /** Der Hinweis, den das Spiel in die Statuszeile gesetzt hat, leer für keinen. */
  note: string;
  /** Der Bestwert, wie er im Speicher steht. */
  best: number;
  /** Der letzte Druck auf der Canvas gehörte dem Spiel: Der Klick danach zählt nicht. */
  tookPress: boolean;
  /**
   * Wann das Spiel zuletzt einen Druck bekam und wann einer ein Spiel startete, in ms von
   * `performance`.
   */
  pressedAt: number;
  startedAt: number;
  /** In der Browser-Vorschau (`#home-spiel`): starten, sobald der Automat bereit ist. */
  startsByItself: boolean;
  /**
   * Man bewegt sich gerade mit Tab über die Knöpfe: Dann drücken Leertaste und Enter den Knopf mit
   * dem Fokus. Ein Zeiger beendet das, denn ein angeklickter Knopf behält den Fokus.
   */
  isTabbing: boolean;
}

/** Ein Spiel, das noch nicht lief, mit dem Bestwert aus dem Speicher. */
export function createHomeGame(): HomeGame {
  const best = readBestScore();
  const times = { pressedAt: 0, startedAt: 0 };
  return { note: "", best, tookPress: false, ...times, startsByItself: false, isTabbing: false };
}

/** Was die Sitzung am Automaten erlaubt, `off` außer Haus. */
export function readSession(page: MapPage): ArcadeSession {
  if (!page.home) return "off";
  return page.view?.readHome()?.arcade?.session ?? "off";
}

/** Drückt den Knopf des Automaten. Ohne laufendes Spiel startet der Druck eines. */
function press(page: MapPage) {
  const isStart = readSession(page) !== "on";
  if (!page.view?.pressArcade()) return;
  page.game.pressedAt = performance.now();
  if (isStart) page.game.startedAt = page.game.pressedAt;
}

/** Der Hinweis zum Spiel: am bereiten Automaten, nach einer Runde die nächste, sonst keiner. */
export function describeGameNote(arcade: ArcadeReading | null): string {
  if (!arcade || arcade.session !== "armed") return "";
  return arcade.phase === "over" ? TEXT_GAME_AGAIN : TEXT_GAME_READY;
}

/**
 * Ob ein Knopf den Fokus hat, den man mit Tab erreicht hat: Er bekommt seine Tasten.
 * `:focus-visible` hilft hier nicht, Chromium zählt dafür schon die Leertaste selbst als Tastatur.
 */
function isKeyboardButton(page: MapPage, target: EventTarget | null): boolean {
  return target instanceof HTMLButtonElement && page.game.isTabbing;
}

/** Nimmt eine Taste der Karte weg: kein Knopf, kein Scrollen, kein anderer Hörer. */
function take(event: Event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/** Ob eine Taste der Karte gehört: beim Tippen in der Suche und als Kürzel mit Strg, Cmd oder Alt. */
function isForPage(event: KeyboardEvent): boolean {
  const isTyping = event.target instanceof HTMLInputElement;
  return isTyping || event.ctrlKey || event.metaKey || event.altKey;
}

/** Leertaste und Enter: der Knopf des Automaten, außer auf einem Knopf, solange kein Spiel läuft. */
function handleButton(page: MapPage, event: KeyboardEvent, session: ArcadeSession) {
  if (session === "armed" && isKeyboardButton(page, event.target)) return;
  take(event);
  if (!event.repeat && event.type === "keydown") press(page);
}

/** Eine Taste, solange der Automat bereit ist oder ein Spiel läuft. Sonst bleibt sie der Karte. */
function handleKey(page: MapPage, event: KeyboardEvent) {
  const session = isForPage(event) ? "off" : readSession(page);
  if (session === "off") return;
  if (event.key === " " || event.key === "Enter") {
    handleButton(page, event, session);
    return;
  }
  if (session === "on" && event.type === "keydown" && event.key === "Escape") {
    take(event);
    page.view?.leaveArcade();
  }
}

/**
 * Ein Druck auf die Canvas, solange ein Spiel läuft: auf den Bildschirm des Automaten samt Rahmen
 * hüpft, daneben endet das Spiel, außer solange die Kamera noch hinfliegt. Der Klick danach zählt
 * nicht, ein Ziehen nimmt dagegen die Kamera und beendet es ebenso.
 */
function handlePointer(page: MapPage, event: PointerEvent) {
  page.game.tookPress = false;
  if (event.button !== 0 || readSession(page) !== "on" || !page.view) return;
  page.game.tookPress = true;
  const point = { x: event.offsetX, y: event.offsetY };
  const isSettling = performance.now() - page.game.startedAt < SETTLE_MS;
  const isOnScreen = page.view.isOnArcadeScreen(point, reachOf(pointerTypeOf(event)));
  if (isOnScreen || isSettling) press(page);
  else page.view.leaveArcade();
}

/**
 * Hört auf Tasten und Zeiger für das Spiel. Die Tasten vor allen anderen Hörern der Seite (die
 * Leertaste flöge sonst zum Jelly und nähme damit die Kamera), aber nur, solange die Bühne den
 * Automaten bereit oder ein Spiel meldet.
 */
export function listenToHomeGame(page: MapPage): void {
  const onKey = (event: KeyboardEvent) => handleKey(page, event);
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Tab") page.game.isTabbing = true;
    },
    { capture: true },
  );
  window.addEventListener("pointerdown", () => (page.game.isTabbing = false), { capture: true });
  window.addEventListener("keydown", onKey, { capture: true });
  window.addEventListener("keyup", onKey, { capture: true });
  page.canvas.addEventListener("pointerdown", (event) => handlePointer(page, event));
}

/**
 * Ein Klick zu Hause, bevor er das Jelly irgendwohin schickt: Ist der Automat bereit, startet ein
 * Klick auf ihn das Spiel. `true`, wenn der Klick dem Spiel gehörte, auch der nach einem Druck im
 * Spiel.
 */
export function clickGame(page: MapPage, point: ScreenPoint): boolean {
  if (page.game.tookPress) {
    page.game.tookPress = false;
    return true;
  }
  if (readSession(page) !== "armed" || page.view?.placeAt(point, page.reach) !== "arcade") {
    return false;
  }
  press(page);
  return true;
}

/** Ob ein Doppelklick nicht zoomen darf: im Spiel und kurz nach einem Druck auf den Bildschirm. */
export function holdsDoubleClick(page: MapPage): boolean {
  const isFresh = performance.now() - page.game.pressedAt < PRESS_SHIELD_MS;
  return isFresh || readSession(page) === "on";
}

/** Setzt den Hinweis des Spiels, ohne einen anderen zu löschen, den es nicht selbst gesetzt hat. */
function showNote(page: MapPage, note: string) {
  if (note === page.game.note) return;
  page.game.note = note;
  page.notice.setNote(note);
}

/**
 * Nach jedem Bild zu Hause: Hinweis, Bestwert und, in der Vorschau, der Start von selbst. Ein neuer
 * Bestwert bleibt auf diesem Gerät.
 */
export function followGame(page: MapPage, reading: HomeReading) {
  const { game } = page;
  const { arcade } = reading;
  const session = arcade?.session ?? "off";
  showNote(page, describeGameNote(arcade));
  // Solange die Kamera das Spiel zeigt, wartet die Statuszeile (`map.css`): Sie läge über dem Bild.
  document.documentElement.toggleAttribute("data-arcade", session === "on");
  if (arcade && arcade.high > game.best) {
    game.best = arcade.high;
    saveBestScore(arcade.high);
  }
  if (game.startsByItself && session === "armed") {
    game.startsByItself = false;
    press(page);
  }
}
