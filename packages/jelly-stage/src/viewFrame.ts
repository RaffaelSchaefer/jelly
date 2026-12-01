/**
 * One frame of a stage view: moves the jellies, the marks in the room, the news and the camera on,
 * renders the room and paints it with the texts. What the frame shows, the LAN or the home, comes
 * from `readShown` in `homeView.ts`, so nothing here asks which one it is.
 *
 * @module
 */

import type { CongaFrame } from "./congaLines.ts";
import type { ShownStage } from "./homeView.ts";
import type { JellySpot } from "./jellies.ts";
import type { NewsCameraFrame } from "./newsCameraRig.ts";
import type { NewsGaze } from "./newsShots.ts";
import type { StageMemory } from "./viewMemory.ts";
import type { FloorPoint, ScenePoint } from "./world.ts";

import { findCongaLines, gatherCongas, NO_CONGA } from "./congaLines.ts";
import { updateEffects, type StageEffect } from "./effects.ts";
import { fitCanvas } from "./frameLoop.ts";
import { stepHomeArcade } from "./homeArcade.ts";
import { hoverPlace } from "./homeInput.ts";
import { chooseMark, type MarkScene } from "./homeMark.ts";
import { updateHomeMarker, type HomeMarkerFrame } from "./homeMarker.ts";
import { stepResident } from "./homeResident.ts";
import { stepHome } from "./homeStage.ts";
import { readShown } from "./homeView.ts";
import { NO_INSETS } from "./insets.ts";
import { JELLY_HEIGHT, updateJellies, WINNER_SCALE } from "./jellies.ts";
import { bendToLens } from "./lens.ts";
import { applyLens } from "./lensPass.ts";
import { findPositions, findPresenter, findWinner, isNewsOnAir, listHighlighted } from "./moves.ts";
import { findTextBounds } from "./newsCameraBounds.ts";
import { castNews } from "./newsCameraCast.ts";
import { stepNews } from "./newsDirector.ts";
import { updateNewsSet } from "./newsSet.ts";
import { paintNewsTitle } from "./newsTitle.ts";
import { measureAnchors, paintOverlay } from "./overlay.ts";
import { updateRoomMarks } from "./roomMarks.ts";
import { findViewer, isInFront, projectToScreen } from "./scene.ts";
import { updateVenue } from "./venue.ts";
import { findSnackRunners } from "./walking.ts";

/** What everything in a frame plays from besides the view. */
interface FrameStep {
  shown: ShownStage;
  /** Where the moves put every jelly, by player ID. */
  positions: Map<number, FloorPoint>;
  /** The conga lines of this frame: who dances and where a garland hangs. */
  congas: CongaFrame;
  seconds: number;
  now: number;
}

/** What the jellies need in a frame besides the view. */
interface JellyStep extends FrameStep {
  /** Where they look while the news are filmed, null: into the camera. */
  gaze: NewsGaze | null;
}

/** Moves every jelly one frame on and returns where they stand now. Moves the room with them. */
function moveJellies(memory: StageMemory, step: JellyStep): JellySpot[] {
  const time = performance.now() / 1000;
  const { shown, positions, seconds, now } = step;
  const serverTime = now + memory.clockOffset;
  const { ownId, highlight } = memory.marks;
  memory.highlighted = highlight
    ? listHighlighted(positions, ownId, highlight, shown.room)
    : new Set();
  const spots = updateJellies(memory.cast, {
    positions,
    moves: shown.moves,
    stacks: shown.stacks,
    dancers: step.congas.dancers,
    serverTime,
    viewer: findViewer(memory.stage.camera),
    gaze: step.gaze ?? shown.gaze ?? null,
    camera: memory.stage.camera.position,
    effects: memory.effects,
    visitors: findSnackRunners(shown.moves),
    platforms: shown.platforms,
    winnerId: findWinner(shown.gathering, serverTime),
    presenterId: findPresenter(shown.gathering, serverTime),
    perches: shown.perches,
    seconds,
    time,
    now,
    reducedMotion: memory.reducedMotion,
  });
  const { scene } = memory.home.resident;
  stepHome(memory.home, memory.hall, { time, reducedMotion: memory.reducedMotion, scene });
  if (!memory.reducedMotion && !memory.home.home) {
    updateVenue(time);
  }
  return spots;
}

/** Moves the marks in the room: lights, rings and the pointer at the own goal. */
function moveRoomMarks(memory: StageMemory, spots: JellySpot[], step: FrameStep) {
  const { shown, seconds, now } = step;
  const { ownId, destination = null } = memory.marks;
  updateRoomMarks(memory.roomMarks, {
    spots,
    effects: memory.effects,
    moves: shown.moves,
    stacks: shown.stacks,
    congas: step.congas,
    platforms: shown.platforms,
    room: shown.room,
    lit: memory.highlighted,
    ownId,
    hoveredId: memory.hovered.isOwn ? ownId : memory.hovered.playerId,
    destination,
    seconds,
    now,
    serverTime: now + memory.clockOffset,
    reducedMotion: memory.reducedMotion,
  });
}

/** Puts up the studio of the news on air: the desk in front of the presenter, the screens. */
function dressStudio(memory: StageMemory, spots: JellySpot[], step: FrameStep): void {
  const { shown } = step;
  updateNewsSet(memory.newsSet, {
    live: memory.news.live,
    gathering: shown.gathering,
    players: shown.players,
    moves: shown.moves,
    platforms: shown.platforms,
    room: shown.room,
    spots,
    serverTime: step.now + memory.clockOffset,
    reducedMotion: memory.reducedMotion,
  });
}

/** Moves the news one frame on. Returns the effects of a report that just came on. */
function directNews(memory: StageMemory, shown: ShownStage, now: number): StageEffect[] {
  return stepNews(memory.news, {
    gathering: shown.gathering,
    players: shown.players,
    catalog: memory.catalog,
    serverTime: now + memory.clockOffset,
    now,
  });
}

/** What the news camera films in a frame: the report on air and, only while it films, the cast. */
function readNewsFrame(memory: StageMemory, step: FrameStep): NewsCameraFrame {
  const { news, state } = memory;
  const { shown } = step;
  return {
    live: news.live,
    reducedMotion: memory.reducedMotion,
    readCast: () =>
      castNews({
        players: shown.players,
        moves: shown.moves,
        stacks: shown.stacks,
        areas: state?.areas ?? [],
        platforms: shown.platforms,
        room: shown.room,
        positions: step.positions,
        presenterId: news.live?.show.presenterId ?? null,
        sizes: { jellyHeight: JELLY_HEIGHT, presenterScale: WINNER_SCALE },
      }),
  };
}

/**
 * Returns the conga lines of a frame. None while the news are on air: their camera wants calm heads
 * and free faces, and a follow outlasts a gathering.
 */
function readCongas(
  shown: ShownStage,
  positions: ReadonlyMap<number, FloorPoint>,
  serverTime: number,
): CongaFrame {
  if (isNewsOnAir(shown.gathering, serverTime)) return NO_CONGA;
  return gatherCongas(findCongaLines(shown.players, serverTime), positions);
}

/**
 * Moves the resident at home one frame on: the game of the arcade, its seat, its gesture with its
 * bubble, where it looks and what the room shows. The hall has none.
 */
function stepResidentFrame(memory: StageMemory, seconds: number, now: number): void {
  const { home, camera, reducedMotion } = memory;
  const playerId = home.players[0]?.id;
  if (!home.home || playerId === undefined) return;
  const cue = stepHomeArcade(home, { camera, playerId, seconds, now, reducedMotion });
  const frame = { time: performance.now() / 1000, seconds, reducedMotion, cue };
  stepResident(home.resident, playerId, now, frame);
  memory.effects = home.resident.effects;
}

/** What decides the marker at home and what moves it, reused every frame. */
const MARK_SCENE: MarkScene = { hovered: null, wished: null, place: null, isPlaying: false };
const MARKER_FRAME: HomeMarkerFrame = { place: null, color: "", seconds: 0, reducedMotion: false };

/**
 * Puts the marker at home where the resident will be: the place under the pointer of the last
 * frame, or the target the page sent it to. None while a game of the arcade has the picture.
 */
function markPlace(memory: StageMemory, seconds: number): void {
  const { home, homeMarker, reducedMotion } = memory;
  const { moment, turn } = home.resident;
  const isWish = turn?.key.startsWith("wish:") ?? false;
  MARK_SCENE.hovered = home.hovered;
  MARK_SCENE.wished = isWish ? moment.heading : null;
  MARK_SCENE.place = moment.place;
  MARK_SCENE.isPlaying = home.arcade.isOn || memory.camera.readScreen() !== null;
  MARKER_FRAME.place = home.home ? chooseMark(MARK_SCENE) : null;
  MARKER_FRAME.color = home.players[0]?.color ?? "";
  MARKER_FRAME.seconds = seconds;
  MARKER_FRAME.reducedMotion = reducedMotion;
  updateHomeMarker(homeMarker, MARKER_FRAME);
}

/** Moves everything in the room one frame on and returns where the jellies stand. */
function stepRoom(memory: StageMemory, seconds: number, now: number): JellySpot[] {
  const shown = readShown(memory, now);
  memory.effects = updateEffects(memory.effects, directNews(memory, shown, now), now);
  stepResidentFrame(memory, seconds, now);
  markPlace(memory, seconds);
  const serverTime = now + memory.clockOffset;
  const positions = findPositions(shown.players, shown.moves, serverTime, shown.room);
  const congas = readCongas(shown, positions, serverTime);
  const step = { shown, positions, congas, seconds, now };
  // The news camera goes first, so the jellies sort and turn by the camera of this very frame.
  const gaze = memory.camera.film(readNewsFrame(memory, step));
  const spots = moveJellies(memory, { ...step, gaze });
  moveRoomMarks(memory, spots, step);
  // After the jellies are sorted: the desk draws right after the presenter.
  dressStudio(memory, spots, step);
  const { ownId } = memory.marks;
  memory.camera.update({ seconds, spots, ownId, reducedMotion: memory.reducedMotion });
  return spots;
}

/** Moves everything one frame on, renders the room and paints it with the texts. */
export function paintFrame(
  memory: StageMemory,
  context: CanvasRenderingContext2D,
  seconds: number,
  density: number,
): void {
  const now = Date.now();
  const { stage } = memory;
  const spots = stepRoom(memory, seconds, now);
  const size = fitCanvas(context.canvas, context, density);
  stage.renderer.render(stage.scene, stage.camera);
  applyLens(memory.lens, stage.renderer);
  // Copied in the same task as the render, so the WebGL picture is still there.
  context.drawImage(stage.renderer.domElement, 0, 0, size.width, size.height);
  const toScreen = (point: ScenePoint) =>
    isInFront(stage.camera, point)
      ? bendToLens(projectToScreen(stage.camera, point, size), size, memory.lens.strength)
      : null;
  const isFilming = memory.camera.isFilming();
  // Over the screen of the arcade no name or bubble hangs in front of the game.
  const isOnScreen = memory.camera.readScreen() !== null;
  memory.anchors = isOnScreen ? [] : measureAnchors(spots, toScreen, isFilming ? size : null);
  const insets = memory.options.insets ?? NO_INSETS;
  const textBounds = isFilming ? findTextBounds(size, insets) : null;
  hoverPlace(memory);
  const isOverPlace = memory.home.hovered !== null;
  const frame = { ...memory, size, insets, now, textBounds, isOverPlace };
  Object.assign(memory, paintOverlay(context, frame));
  // Last: the opening title of the news covers the room, its texts and the look.
  paintNewsTitle(memory.newsTitle, context, { ...memory, size, insets, now });
  memory.options.onFrame?.();
}
