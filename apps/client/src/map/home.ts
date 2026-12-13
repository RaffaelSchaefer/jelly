/**
 * Die Karte, solange keine LAN läuft: Statt der Halle steht das Wohnzimmer der Jellies, darin das
 * eigene Jelly (`setHome` der Bühne). Ob eine LAN läuft, sagt Rust beim Lesen (`get_map_state` ohne
 * Bühne), die Seite sagt es der Bühne. Was eine LAN braucht, ist aus und auch per Taste nicht zu
 * erreichen: Ausflug, Dazustellen, Hervorheben, Stapel, Partner-Emotes, Suche und die Sendung.
 * Zoom, Ziehen und die Einstellungen bleiben. Was man zu Hause mit dem Jelly tun kann, steht in
 * `homeVisits.ts`.
 *
 * @module
 */

import type { PartnerFlow } from "./partner";

import { desktop } from "../backend";
import { knownPetColor } from "../pet";
import { applyMarks, type MapPage } from "./page";
import { dropFlow } from "./partner";
import { previewPlaceOf, previewStartsGame, previewWinter } from "./previewHome";

/** Der Hinweis über der Leiste, wenn das Wohnzimmer erscheint. */
export const TEXT_HOME_NOTE =
  "Gerade läuft keine LAN. Dein Jelly macht es sich zu Hause gemütlich.";
/**
 * Danach, was man im Wohnzimmer tun kann (`homeVisits.ts`): Wo der Zeiger einen Platz trifft,
 * leuchtet ein Ring. Kurz, damit er in einem kleinen Fenster nicht über den Sitzsäcken liegt.
 */
export const TEXT_HOME_TIP = "Klick auf ein Möbelstück, und dein Jelly geht hin.";
/**
 * So lange steht der Hinweis, danach sagt es die Leiste allein („Zu Hause“): Er läge sonst für
 * immer über dem vorderen Rand des Zimmers.
 */
const NOTE_MS = 9000;
/** Was die Canvas für einen Screenreader ist, zu Hause und in der Halle (wie in `map.html`). */
const LABEL_HOME = "Das Wohnzimmer deines Jellys";
const LABEL_HALL = "Karte der LAN-Halle mit allen Jellies";

/**
 * Ob das Wohnzimmer seinen Winter-Look trägt: im Dezember in der Ortszeit des Geräts. Die Vorschau
 * im Browser kann ihn erzwingen ({@link previewWinter}).
 */
export function isWinter(date: Date): boolean {
  return date.getMonth() === 11;
}

/** Der Winter für das Wohnzimmer, in der Browser-Vorschau auch per Hash oder `?winter`. */
function findWinter(): boolean {
  const forced = desktop ? null : previewWinter(location.hash, location.search);
  return forced ?? isWinter(new Date());
}

/**
 * Blendet aus, was eine LAN braucht. Gesperrte Knöpfe lösen auch per `click()` nichts aus, so
 * öffnet etwa F die Suche nicht mehr.
 */
function showLanTools(page: MapPage, isShown: boolean) {
  document.documentElement.toggleAttribute("data-home", !isShown);
  const tools = document.querySelector<HTMLElement>("#lan-tools")!;
  tools.hidden = !isShown;
  for (const button of tools.querySelectorAll("button")) button.disabled = !isShown;
  page.canvas.setAttribute("aria-label", isShown ? LABEL_HALL : LABEL_HOME);
}

/**
 * Vergisst, was zur LAN gehörte: offene Fenster, Wahl und Aufforderung, einen wartenden Ausflug,
 * einen geplanten Stapel, Ziel und Leuchten. Die Sendung gibt die Kamera zurück.
 */
function forgetLan(page: MapPage, flow: PartnerFlow) {
  page.menu.close();
  page.search.close();
  dropFlow(flow);
  clearTimeout(page.pendingTrip);
  Object.assign(page, { stackPlan: null, targetId: null, destination: null, highlight: null });
  page.players = [];
  page.view?.watchNews(false);
}

/**
 * Erklärt eine Weile, warum das Wohnzimmer statt der Halle dasteht, und danach, was man darin tun
 * kann. Auch für Finger, über denen kein Ring leuchtet, bevor sie tippen.
 */
function greetHome(page: MapPage) {
  page.notice.setNote(TEXT_HOME_NOTE);
  // Steht schon der Hinweis des Automaten da, geht er vor.
  const show = (text: string, after: number) =>
    setTimeout(() => {
      if (page.home && !page.game.note) page.notice.setNote(text);
    }, after);
  show(TEXT_HOME_TIP, NOTE_MS);
  show("", 2 * NOTE_MS);
}

/**
 * Zeigt das Wohnzimmer mit dem eigenen Jelly aus dem letzten Lesen. Wieder aufgerufen, übernimmt es
 * Aussehen, optimierten Modus und die Jahreszeit: Beginnt oder endet der Dezember, baut die Bühne
 * das Zimmer neu. Ohne Jelly im letzten Lesen tut es nichts.
 */
export function enterHome(page: MapPage, flow: PartnerFlow) {
  const { home, optimizedRendering } = page.source.readOwn();
  if (!home) return;
  const isEntering = !page.home;
  if (isEntering) {
    forgetLan(page, flow);
    greetHome(page);
  }
  page.home = home;
  // Der Bestwert des Automaten bleibt auf diesem Gerät (`arcadeScore.ts`).
  page.view?.setHome({
    resident: home,
    optimized: optimizedRendering,
    winter: findWinter(),
    arcadeHigh: page.game.best,
  });
  // In der Browser-Vorschau führt `#home-couch` und Co. gleich zu einem Platz (`previewHome.ts`),
  // `#home-spiel` an den Automaten und dort gleich ins Spiel.
  const place = isEntering && !desktop ? previewPlaceOf(location.hash) : null;
  if (place) page.view?.sendResident({ place });
  if (isEntering && !desktop) page.game.startsByItself = previewStartsGame(location.hash);
  applyMarks(page);
  showLanTools(page, false);
  page.glass?.setLook(knownPetColor(home.color));
  // Die Leiste sagt es beim nächsten Bild neu, auch in einer neuen Farbe (`followHome`).
  page.homeWhere = null;
  page.notice.setReadProblem("");
}

/**
 * Die LAN läuft wieder: Die Halle kommt zurück, mit allem, was dazugehört. Ein Spiel am Automaten
 * endet mit dem Wohnzimmer, Kamera und Tasten gehören wieder der Karte.
 */
export function leaveHome(page: MapPage) {
  if (!page.home) return;
  page.home = null;
  page.homeWhere = null;
  if (page.game.note) page.notice.setNote("");
  Object.assign(page.game, { note: "", tookPress: false, startsByItself: false });
  document.documentElement.toggleAttribute("data-arcade", false);
  clearTimeout(page.pendingTrip);
  page.view?.setHome(null);
  showLanTools(page, true);
}
