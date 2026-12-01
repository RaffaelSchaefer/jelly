/**
 * Die Karte im eigenen Fenster: die Bühne aus `@jelly/stage` über das ganze Fenster, unten eine
 * Leiste mit dem eigenen Jelly, Suche, Hervorheben und Kamera (`dock.ts`, `zoom.ts`). Ein Klick
 * aufs eigene Jelly startet ein Partner-Emote (`partner.ts`) oder einen Stapel (`stacks.ts`), einer
 * auf ein fremdes öffnet dessen Fenster (`actions.ts`), einer auf den Boden einen Ausflug, einer
 * auf einen Hinweis am Rand fliegt hin. Ein Doppelklick zoomt. Beim Öffnen fliegt die Kamera vom
 * eigenen Jelly auf die ganze Halle. Laufen die Jelly-News, filmt die News-Kamera der Bühne nur auf
 * Wunsch (`newsWatch.ts`). Ein Klick ins Bild der Sendung führt dann zurück zur Karte. Läuft keine
 * LAN, zeigt die Karte das Wohnzimmer mit dem eigenen Jelly (`home.ts`), Klicks und Tipps schicken
 * es dort zu seinen Plätzen (`homeVisits.ts`), am Automaten spielt es „Heimweg“ (`homeGame.ts`).
 *
 * Reines TypeScript ohne React: Außer der Canvas gibt es hier nur Knöpfe und eine Statuszeile.
 *
 * @module
 */

import {
  createStageView,
  type HomePlaceKey,
  type ScreenPoint,
  type StageState,
} from "@jelly/stage";

import { desktop, windowAction } from "../backend";
import { knownPetColor, pointerTypeOf, reachOf } from "../pet";
import { createJellyMenu } from "./actions";
import { flyToJelly, follow, goTo, highlight } from "./commands";
import { chooseFollow } from "./conga";
import { createDock } from "./dock";
import { startGlass } from "./glass";
import { enterHome, leaveHome } from "./home";
import { createHomeGame, holdsDoubleClick, listenToHomeGame } from "./homeGame";
import { clickHome, escapeHome, followHome } from "./homeVisits";
import { createNewsWatch } from "./newsWatch";
import { createNotice } from "./notice";
import {
  applyAway,
  applyMarks,
  DOUBLE_CLICK_MS,
  findName,
  readCongaScene,
  type MapPage,
} from "./page";
import {
  cancelFlow,
  handleEscape,
  handleInviteEvent,
  handleStageClick,
  openGestures,
  placeGestures,
  type PartnerFlow,
} from "./partner";
import { blockContextMenu, listenToHover } from "./pointers";
import { createJellySearch } from "./search";
import { createDesktopSource } from "./source";
import { actOnStack, chooseStack, labelOwnStack, toggleOwnStack, watchStackPlan } from "./stacks";
import { listenToZoom } from "./zoom";
import "./map.css";

/**
 * Viele Ereignisse führen zu einem Neuladen. Das sind höchstens 32 der 300 Anfragen pro Minute, die
 * der Server einem Spieler erlaubt.
 */
const RELOAD_DELAY_MS = 2000;
/** Die Karte läuft neben Spielen, also ohne die doppelte Auflösung des Beamers. */
const SUPERSAMPLING = 1;
/** Oben die Fensterknöpfe, unten die Leiste (`#dock` in `map.css`): Die Halle passt dazwischen. */
const INSETS = { top: 44, bottom: 70 };
const DOUBLE_CLICK_ZOOM = 2;
/** Eine laufende LAN ohne Raumkarte und ohne Jellies. Ohne LAN steht das Wohnzimmer da. */
const TEXT_EMPTY_HALL = "Die Halle ist noch leer.";
const TEXT_NO_WEBGL = "Dieses Gerät kann die 3D-Karte nicht zeichnen.";
const OS_REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

/** Legt das Glas unter die Knöpfe. `data-glass` nimmt ihnen in `map.css` den eigenen Hintergrund. */
function startButtonGlass(page: MapPage) {
  try {
    const canvas = document.querySelector<HTMLCanvasElement>("#glass")!;
    page.glass = startGlass(canvas, document.querySelector<HTMLElement>("#frame")!);
  } catch {
    page.glassFailed = true;
    document.documentElement.toggleAttribute("data-glass", false);
  }
}

/** Zeigt Glas oder, im optimierten Modus und ohne WebGL, die festen Knöpfe aus `map.css`. */
function applyButtonLook(page: MapPage, optimized: boolean) {
  if (optimized) {
    page.glass?.stop();
    page.glass = null;
    document.documentElement.toggleAttribute("data-glass", false);
  } else if (!page.glass && !page.glassFailed) {
    document.documentElement.toggleAttribute("data-glass", true);
    startButtonGlass(page);
  }
}

/** Blendet die Karte ein. Beim ersten Stand fliegt die Kamera vom eigenen Jelly auf die Halle. */
function showMap(page: MapPage, hasOwn: boolean) {
  if (page.isShown) return;
  page.isShown = true;
  document.querySelector("#frame")!.toggleAttribute("data-ready", true);
  if (hasOwn) page.view?.playIntro();
}

/**
 * Übernimmt die Einstellungen des Geräts. Sie gelten auch nach einem Lesefehler, etwa ohne laufende
 * LAN.
 */
function applySettings(page: MapPage) {
  const { reducedMotion, optimizedRendering, frameLimit } = page.source.readOwn();
  const reduced = reducedMotion ?? OS_REDUCED_MOTION.matches;
  document.documentElement.toggleAttribute("data-reduced-motion", reduced);
  page.view?.setReducedMotion(reduced);
  page.view?.setFrameLimit(frameLimit);
  applyButtonLook(page, optimizedRendering);
  page.glass?.setFrameLimit(frameLimit);
  page.glass?.setReducedMotion(reduced);
}

/** Übernimmt, was ein neuer Stand für die Seite bedeutet. Mit einer Bühne läuft eine LAN. */
function applyState(page: MapPage, state: StageState) {
  leaveHome(page);
  const { id, trip } = page.source.readOwn();
  const own = state.players.find((player) => player.id === id);
  page.players = state.players;
  page.clockOffset = state.server_time - Date.now();
  applyAway(page, own, trip);
  // Stellt sich ein anderes Jelly dazu, wird am offenen Fenster aus Dazustellen die Polonaise.
  page.menu.refresh();
  applySettings(page);
  if (own) page.glass?.setLook(knownPetColor(own.color));
  page.notice.setNote(
    state.areas.length === 0 && state.players.length === 0 ? TEXT_EMPTY_HALL : "",
  );
  page.notice.setReadProblem("");
  showMap(page, own !== undefined);
}

/** Schließt, was gerade über der Karte offen ist. `true`, wenn etwas offen war. */
function closeWindows(page: MapPage): boolean {
  const wasMenuOpen = page.menu.close();
  const wasSearchOpen = page.search.close();
  return wasMenuOpen || wasSearchOpen;
}

/** Lässt das eigene Jelly aufleuchten. Vor dem ersten Lesen ist es noch nicht bekannt. */
function highlightOwn(page: MapPage) {
  // Ohne LAN leuchtet nichts, auch nicht per Taste H.
  if (page.home) return;
  closeWindows(page);
  const { id } = page.source.readOwn();
  if (id !== null) void highlight(page, id);
}

/** Baut den Ablauf der Partner-Emotes aus den Elementen von `map.html`. */
function createPartnerFlow(page: MapPage): PartnerFlow {
  return {
    context: {
      source: page.source,
      pickAt: (point) => page.view?.pickAt(point, page.reach) ?? null,
      locate: (playerId) => page.view?.locate(playerId) ?? null,
      flyTo: (playerId) => page.view?.flyTo(playerId),
      findName: (playerId) => findName(page, playerId),
      readServerTime: () => Date.now() + page.clockOffset,
      setHighlight: (highlight) => {
        page.highlight = highlight;
        applyMarks(page);
      },
      report: (message) => page.notice.problem(message),
    },
    step: { kind: "idle" },
    entries: null,
    menu: document.querySelector<HTMLElement>("#partner-menu")!,
    bar: document.querySelector<HTMLElement>("#partner-bar")!,
    note: document.querySelector<HTMLElement>("#partner-note")!,
    sending: false,
    clock: undefined,
  };
}

/** Wo ein Zeiger-Ereignis auf der Canvas liegt, in CSS-Pixeln wie die Jellies der Bühne. */
function pointOf(event: MouseEvent): ScreenPoint {
  return { x: event.offsetX, y: event.offsetY };
}

/**
 * Plant einen Ausflug, der kurz wartet: Wird der Klick ein Doppelklick, zoomt die Karte
 * stattdessen.
 */
function planTrip(page: MapPage, point: ScreenPoint) {
  const floor = page.view?.floorAt(point);
  if (!floor) return;
  clearTimeout(page.pendingTrip);
  page.pendingTrip = setTimeout(() => void goTo(page, floor), DOUBLE_CLICK_MS);
}

/**
 * Filmt die News-Kamera, führt ein Klick zurück zur Karte und tut sonst nichts: Ein Ausflug oder
 * ein Fenster am Jelly gehörten zu einem Bild, das gleich schneidet. `true`, wenn er das tat.
 */
function leaveNewsByClick(page: MapPage): boolean {
  page.leftNewsByClick = false;
  if (!page.view?.readNews().watching) return false;
  page.view.watchNews(false);
  page.leftNewsByClick = true;
  return true;
}

/**
 * Ein Klick auf die Bühne. Ein Hinweis am Rand fliegt hin. Dann hat der laufende Partner-Ablauf
 * Vorrang, dann schließt er ein offenes Fenster. Sonst entscheidet, was unter dem Zeiger liegt: das
 * eigene Jelly, ein fremdes oder der Boden. Zu Hause gilt `clickHome`.
 */
function handleClick(page: MapPage, flow: PartnerFlow, point: ScreenPoint) {
  const hinted = page.view?.hintAt(point, page.reach) ?? null;
  if (hinted !== null) {
    flyToJelly(page, hinted);
    return;
  }
  if (handleStageClick(flow, point) || page.menu.close() || page.search.close()) return;
  if (page.view?.isOwnAt(point, page.reach)) {
    labelOwnStack(page);
    void openGestures(flow);
    return;
  }
  const picked = page.view?.pickAt(point, page.reach) ?? null;
  if (picked !== null) page.menu.open(picked, picked === page.targetId);
  else planTrip(page, point);
}

/**
 * Ein Doppelklick zoomt auf den Punkt und lässt die Kamera dort. Ein geplanter Ausflug entfällt.
 * Hat sein erster Klick die Sendung verlassen, bleibt die Karte, wie sie war, ebenso im Spiel am
 * Automaten: Zwei schnelle Hüpfer sind kein Zoom.
 */
function handleDoubleClick(page: MapPage, point: ScreenPoint) {
  if (page.home && holdsDoubleClick(page)) return;
  if (page.leftNewsByClick) {
    page.leftNewsByClick = false;
    return;
  }
  if (!page.view || page.view.hintAt(point, page.reach) !== null) return;
  clearTimeout(page.pendingTrip);
  page.view.zoomInAt(point, DOUBLE_CLICK_ZOOM);
}

/**
 * Escape schließt erst Fenster und Wahl. Ist nichts offen, führt sie von der Sendung zurück, zu
 * Hause holt sie das Jelly zurück auf den Teppich.
 */
function pressEscape(page: MapPage, flow: PartnerFlow) {
  const wasChoosing = flow.step.kind === "gesture" || flow.step.kind === "target";
  handleEscape(flow);
  if (closeWindows(page) || wasChoosing) return;
  if (page.home) escapeHome(page);
  else page.view?.watchNews(false);
}

/**
 * Klicks und Doppelklicks auf der Bühne, mit Maus, Stift und Finger. Einen Doppeltipp meldet
 * Chromium wie einen Doppelklick.
 */
function listenToClicks(page: MapPage, flow: PartnerFlow) {
  page.canvas.addEventListener("click", (event) => {
    page.reach = reachOf(pointerTypeOf(event));
    // Der zweite Klick eines Doppelklicks gehört dem Zoom. Während der Sendung führt der erste zurück.
    if (event.detail > 1 || leaveNewsByClick(page)) return;
    if (page.home) clickHome(page, pointOf(event));
    else handleClick(page, flow, pointOf(event));
  });
  page.canvas.addEventListener("dblclick", (event) => handleDoubleClick(page, pointOf(event)));
}

/** Hover, Klicks und Tasten. Leiste, Suche, Kamera und Sendung verbinden sich selbst. */
function listenToInput(page: MapPage, flow: PartnerFlow) {
  // Vor dem Klick-Hörer unten: Der Zoom schluckt den Klick am Ende eines Ziehens.
  listenToZoom({ canvas: page.canvas, readView: () => page.view });
  listenToHover(page.canvas, () => page.view);
  listenToClicks(page, flow);
  listenToHomeGame(page);
  blockContextMenu(document);
  document.querySelector("#partner-cancel")!.addEventListener("click", () => cancelFlow(flow));
  document.querySelector("#own-stack")!.addEventListener("click", () => {
    handleEscape(flow);
    void toggleOwnStack(page);
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") pressEscape(page, flow);
  });
  page.source.onInviteEvent((event) => handleInviteEvent(flow, event, page.source.readOwn().id));
  // Ponytail: Eine geänderte Einstellung kommt erst beim Lesen an. Wer aus dem Pet-Fenster zurückkommt,
  // liest neu. Ohne Klick auf die Karte erst beim nächsten Ereignis, sonst bräuchte es eigene Meldungen.
  window.addEventListener("focus", () => page.view?.reload());
}

/**
 * Das Zusehen beginnt: Fenster und Wahl am Jelly weichen, im Bild der Sendung hingen sie an einem
 * Jelly, das beim nächsten Schnitt woanders steht. Eine gesendete Aufforderung bleibt oben stehen.
 * Der Fokus bleibt beim Knopf: Die Suche gäbe ihn sonst beim Schließen ihrem eigenen.
 */
function makeRoomForNews(page: MapPage, flow: PartnerFlow) {
  const focused = document.activeElement;
  closeWindows(page);
  handleEscape(flow);
  if (focused instanceof HTMLElement) focused.focus();
}

/**
 * Nach jedem Bild: Der Knopf zeigt die Sendung, Fenster bleiben an ihrem Jelly, die Leiste zeigt
 * die Kamera, ein Stapel wartet.
 */
function followFrame(page: MapPage, flow: PartnerFlow) {
  if (!page.view) return;
  if (page.news.show(page.view.readNews())) makeRoomForNews(page, flow);
  page.dock.showCamera(page.view.readCamera());
  followHome(page);
  page.menu.place();
  placeGestures(flow);
  watchStackPlan(page);
}

/** Die Fensterknöpfe. In der Vorschau tut das Browser-Fenster, was es kann. */
function listenToWindowTools() {
  const drag = document.querySelector<HTMLButtonElement>("#drag")!;
  drag.addEventListener("pointerdown", (event) => {
    if (event.button === 0 && desktop) void windowAction("drag");
  });
  document.querySelector("#minimize")!.addEventListener("click", () => {
    if (desktop) void windowAction("minimize");
  });
  document.querySelector("#close")!.addEventListener("click", () => {
    if (desktop) void windowAction("close");
    else window.close();
  });
}

/** Startet die Bühne. Ohne WebGL bleibt nur der Hinweis. */
function startView(page: MapPage, flow: PartnerFlow) {
  try {
    page.view = createStageView({
      canvas: page.canvas,
      source: page.source,
      supersampling: SUPERSAMPLING,
      reloadDelayMs: RELOAD_DELAY_MS,
      insets: INSETS,
      // Die Karte gehört dem Nutzer: Die News-Kamera filmt nur nach „Sendung ansehen“.
      newsCamera: "manual",
      // Erst ohne LAN: Modell und Bilder des Wohnzimmers liegen in einem eigenen Chunk.
      livingRoom: () => import("@jelly/stage/living-room"),
      onState: (state) => applyState(page, state),
      onNoStage: () => {
        applySettings(page);
        enterHome(page, flow);
        showMap(page, page.home !== null);
      },
      onError: (cause) => {
        // Vor der Meldung: Sie steigt nur auf, wenn „Weniger Bewegung“ aus ist.
        applySettings(page);
        page.notice.setReadProblem(String(cause));
        showMap(page, false);
      },
      onFrame: () => followFrame(page, flow),
    });
  } catch {
    page.notice.setReadProblem(TEXT_NO_WEBGL);
    applyButtonLook(page, false);
  }
}

/** Baut die Seite aus den Elementen von `map.html`. */
function createPage(source: MapPage["source"]): MapPage {
  const page: MapPage = {
    source,
    canvas: document.querySelector<HTMLCanvasElement>("#map")!,
    view: null,
    glass: null,
    glassFailed: false,
    menu: createJellyMenu({
      follow: (playerId) => void follow(page, playerId),
      chooseFollow: (playerId, isTarget) => chooseFollow(readCongaScene(page), playerId, isTarget),
      highlight: (playerId) => void highlight(page, playerId),
      chooseStack: (playerId) =>
        chooseStack(page.view?.readStacks() ?? [], page.source.readOwn().id, playerId),
      stack: (playerId, choice) => void actOnStack(page, playerId, choice),
      locate: (playerId) => page.view?.locate(playerId) ?? null,
    }),
    search: createJellySearch({
      readPlayers: () => page.players,
      readOwnId: () => page.source.readOwn().id,
      onOpen: () => page.menu.close(),
      pick: (playerId) => void highlight(page, playerId),
    }),
    dock: createDock({
      highlightOwn: () => highlightOwn(page),
      leave: () => {
        closeWindows(page);
        void follow(page, null);
      },
    }),
    notice: createNotice(document.querySelector<HTMLElement>("#status")!),
    targetId: null,
    destination: null,
    highlight: null,
    players: [],
    home: null,
    homeWhere: null,
    game: createHomeGame(),
    clockOffset: 0,
    acting: false,
    pendingTrip: undefined,
    isShown: false,
    stackPlan: null,
    news: createNewsWatch({
      readNews: () => page.view?.readNews() ?? null,
      watchNews: (on) => page.view?.watchNews(on),
    }),
    leftNewsByClick: false,
    reach: 0,
  };
  return page;
}

/** Sucht die Elemente aus `map.html` und startet die Karte. */
async function startMap() {
  const source = desktop
    ? await createDesktopSource()
    : (await import("./preview")).createPreviewSource();
  const page = createPage(source);
  const flow = createPartnerFlow(page);
  // Für Aufnahmen per DevTools-Protokoll, wie `window.livingRoomCheck` der Prüfseite. Nur in der Vorschau.
  if (!desktop) {
    const readHome = () => page.view?.readHome() ?? null;
    const locatePlace = (place: HomePlaceKey) => page.view?.locatePlace(place) ?? null;
    Object.assign(window, { jellyMap: { readHome, locatePlace } });
  }
  listenToInput(page, flow);
  listenToWindowTools();
  // Welcher Modus gilt, sagt erst das erste Lesen. Bis dahin steht nur die Schrift da, wie bisher,
  // bevor das Glas gewachsen ist: So blitzen im normalen Modus keine festen Knöpfe auf.
  document.documentElement.toggleAttribute("data-glass", true);
  startView(page, flow);
}

// Scheitert schon der Start, bliebe sonst nur ein leeres Fenster.
startMap().catch((cause) => {
  const status = document.querySelector<HTMLElement>("#status")!;
  status.textContent = String(cause);
  status.hidden = false;
  status.toggleAttribute("data-problem", true);
});
