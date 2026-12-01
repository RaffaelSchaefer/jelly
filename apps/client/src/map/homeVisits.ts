/**
 * Das Jelly im Wohnzimmer besuchen lassen: Ein Klick oder Tipp auf ein Möbelstück schickt es
 * dorthin, etwa auf die Couch oder in den Sitzsack, einer auf den Teppich oder Escape holt es
 * zurück. Wohin es ginge, zeigt die Bühne mit einem leuchtenden Ring unter dem Zeiger, nach dem
 * Klick oder Tipp bleibt er als Ziel liegen, bis das Jelly dort ist (`homeMarker.ts` von
 * `@jelly/stage`). Einen Weg über die Tastatur zu den Plätzen gibt es nicht, nur Escape. Ein Klick
 * aufs Jelly lässt es weiter hüpfen. Was es dort tut und wann es von selbst umherzieht, entscheidet
 * die Bühne (`sendResident`). Der Server erfährt davon nichts: Es gibt dafür weder XP noch Münzen.
 *
 * @module
 */

import type { ResidentGoal, ScreenPoint } from "@jelly/stage";

import { flyToJelly } from "./commands";
import { clickGame, followGame } from "./homeGame";
import { confirmGoing, describeHome, TEXT_PLAYING } from "./homePlaces";
import { DOUBLE_CLICK_MS, type MapPage } from "./page";

/** Schickt das Jelly los und sagt kurz, wohin. Ein zweiter Klick aufs selbe Ziel sagt nichts mehr. */
function sendHome(page: MapPage, goal: ResidentGoal) {
  const { view, home } = page;
  if (!view || !home) return;
  const reading = view.readHome();
  const place = "place" in goal ? goal.place : null;
  // Die Lampe schaltet bei jedem Besuch, sonst sagt ein zweiter Klick aufs selbe Ziel nichts mehr.
  const isNew = place !== (reading?.heading ?? null) || place === "lamp";
  view.sendResident(goal);
  // Auf dem Teppich hin und her braucht keine Worte, nur der Weg zurück vom Platz.
  if (isNew) page.notice.confirm(confirmGoing(place, home.name, reading?.lampOn ?? true));
}

/**
 * Wartet kurz, ob der Klick ein Doppelklick wird: Der zoomt dann nur und schickt das Jelly nicht
 * los (`handleDoubleClick` in `main.ts` bricht ab).
 */
function planHome(page: MapPage, goal: ResidentGoal) {
  clearTimeout(page.pendingTrip);
  page.pendingTrip = setTimeout(() => sendHome(page, goal), DOUBLE_CLICK_MS);
}

/**
 * Ein Klick zu Hause: Der Hinweis am Rand fliegt zum Jelly, ein Klick aufs Jelly lässt es hüpfen,
 * einer auf ein Möbelstück schickt es dorthin, einer auf den Teppich oder den Boden dorthin zurück.
 * Am bereiten Automaten startet er das Spiel, im Spiel gehört er ihm (`homeGame.ts`).
 */
export function clickHome(page: MapPage, point: ScreenPoint) {
  const { view, reach } = page;
  const { id } = page.source.readOwn();
  if (clickGame(page, point)) return;
  const hinted = view?.hintAt(point, reach) ?? null;
  if (!view || hinted !== null) {
    if (hinted !== null) flyToJelly(page, hinted);
    return;
  }
  if (id !== null && view.isOwnAt(point, reach)) {
    view.bounce(id);
    return;
  }
  const place = view.placeAt(point, reach);
  if (place) planHome(page, { place });
  else {
    const floor = view.floorAt(point);
    if (floor) planHome(page, { rug: floor });
  }
}

/** Escape zu Hause: Sitzt das Jelly irgendwo oder ist unterwegs, kommt es zurück auf den Teppich. */
export function escapeHome(page: MapPage): boolean {
  const reading = page.view?.readHome();
  if (!reading?.heading) return false;
  sendHome(page, { rug: null });
  return true;
}

/**
 * Nach jedem Bild zu Hause: Die Leiste sagt, wo das Jelly ist, sobald es dort angekommen ist, und
 * das Spiel am Automaten folgt (`homeGame.ts`).
 */
export function followHome(page: MapPage) {
  const reading = page.home ? page.view?.readHome() : null;
  if (!reading) return;
  followGame(page, reading);
  const isPlaying = reading.arcade?.session === "on";
  const where = isPlaying ? TEXT_PLAYING : describeHome(reading.place);
  if (where === page.homeWhere) return;
  page.homeWhere = where;
  page.dock.showOwn({
    color: page.home!.color,
    targetName: null,
    isConga: false,
    isOnTrip: false,
    home: where,
  });
}
