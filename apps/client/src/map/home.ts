/**
 * Die Karte, solange keine LAN läuft: Statt der Halle steht das Wohnzimmer der Jellies, darin das
 * eigene Jelly (`setHome` der Bühne). Ob eine LAN läuft, sagt Rust beim Lesen (`get_map_state` ohne
 * Bühne), die Seite sagt es der Bühne. Was eine LAN braucht, ist aus und auch per Taste nicht zu
 * erreichen: Ausflug, Dazustellen, Hervorheben, Stapel, Partner-Emotes, Suche und die Sendung.
 * Zoom, Ziehen und die Einstellungen bleiben, ein Klick aufs Jelly lässt es hüpfen.
 *
 * @module
 */

import type { ScreenPoint } from "@jelly/stage";

import type { PartnerFlow } from "./partner";

import { knownPetColor } from "../pet";
import { flyToJelly } from "./commands";
import { applyMarks, type MapPage } from "./page";
import { dropFlow } from "./partner";

/** Der Hinweis über der Leiste, wenn das Wohnzimmer erscheint. */
export const TEXT_HOME_NOTE =
  "Gerade läuft keine LAN. Dein Jelly macht es sich zu Hause gemütlich.";
/**
 * So lange steht der Hinweis, danach sagt es die Leiste allein („Zu Hause“): Er läge sonst für
 * immer über dem vorderen Rand des Zimmers.
 */
const NOTE_MS = 9000;
/** Was die Canvas für einen Screenreader ist, zu Hause und in der Halle (wie in `map.html`). */
const LABEL_HOME = "Das Wohnzimmer deines Jellys";
const LABEL_HALL = "Karte der LAN-Halle mit allen Jellies";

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

/** Erklärt eine Weile, warum das Wohnzimmer statt der Halle dasteht. */
function greetHome(page: MapPage) {
  page.notice.setNote(TEXT_HOME_NOTE);
  setTimeout(() => {
    if (page.home) page.notice.setNote("");
  }, NOTE_MS);
}

/**
 * Zeigt das Wohnzimmer mit dem eigenen Jelly aus dem letzten Lesen. Wieder aufgerufen, übernimmt es
 * Aussehen und optimierten Modus. Ohne Jelly im letzten Lesen tut es nichts.
 */
export function enterHome(page: MapPage, flow: PartnerFlow) {
  const { home, optimizedRendering } = page.source.readOwn();
  if (!home) return;
  if (!page.home) {
    forgetLan(page, flow);
    greetHome(page);
  }
  page.home = home;
  page.view?.setHome({ resident: home, optimized: optimizedRendering });
  applyMarks(page);
  showLanTools(page, false);
  page.glass?.setLook(knownPetColor(home.color));
  page.dock.showOwn({
    color: home.color,
    targetName: null,
    isConga: false,
    isOnTrip: false,
    isHome: true,
  });
  page.notice.setReadProblem("");
}

/** Die LAN läuft wieder: Die Halle kommt zurück, mit allem, was dazugehört. */
export function leaveHome(page: MapPage) {
  if (!page.home) return;
  page.home = null;
  page.view?.setHome(null);
  showLanTools(page, true);
}

/**
 * Ein Klick zu Hause: Der Hinweis am Rand fliegt zum Jelly, ein Klick aufs Jelly lässt es hüpfen.
 * Sonst geschieht nichts, kein Ausflug und kein Fenster.
 */
export function clickHome(page: MapPage, point: ScreenPoint) {
  const { id } = page.source.readOwn();
  const hinted = page.view?.hintAt(point, page.reach) ?? null;
  if (hinted !== null) flyToJelly(page, hinted);
  else if (id !== null && page.view?.isOwnAt(point, page.reach)) page.view.bounce(id);
}
