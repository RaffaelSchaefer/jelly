/**
 * The living room on its own, for the check page `apps/client/scripts/living-room-check.html`:
 * renderer, light and lens of the stage, the room in place of the hall, and real jellies of the stage
 * standing in its free circle with their shadows. The view of the stage does not show the room yet,
 * so the page cannot go through `createStageView`, and this builds the scene from its parts instead.
 *
 * @module
 */

import { MathUtils, type PerspectiveCamera } from "three";

import type { ArcadeMachine } from "./arcadeGame.ts";
import type { NewsGaze } from "./newsShots.ts";
import type { PerchPose } from "./stacking.ts";
import type { StagePlayer } from "./types.ts";
import type { FloorPoint, ScenePoint } from "./world.ts";

import { planScreenShot } from "./arcadeShot.ts";
import { startFrameLoop } from "./frameLoop.ts";
import { NO_INSETS } from "./insets.ts";
import { createJellyCast, syncJellies, updateJellies, type JellyCast } from "./jellies.ts";
import { LENS_RANGE } from "./lens.ts";
import { applyLens, createLensPass, type LensPass } from "./lensPass.ts";
import { LIVING_ROOM, loadLivingRoom, updateLivingRoom, type LivingRoom } from "./livingRoom.ts";
import { isInk } from "./livingRoomInk.ts";
import { ROOM_PLACES, type HomePlaceKey } from "./livingRoomPlaces.ts";
import {
  createPreviewArcade,
  stepPreviewArcade,
  type PreviewArcade,
} from "./livingRoomPreviewArcade.ts";
import { applyNewsPose } from "./newsCameraRig.ts";
import { createStageScene, findViewer, resizeStageScene, type StageScene } from "./scene.ts";
import { STANDING } from "./stacking.ts";
import { calculateCameraDistance, FULL_CIRCLE } from "./world.ts";

/**
 * Where the camera of the page stands: `top` is the camera of the map with its lens, fitted to the
 * room as the view fits the hall, `whole` looks as steeply with the same field of view, without the
 * lens and far enough back that the back wall shows up to its top. `screen` is the shot of the map
 * onto the screen of the arcade while a game plays (`arcadeShot.ts`). The others are close ups.
 */
export type PreviewView =
  | "top"
  | "whole"
  | "low"
  | "tv"
  | "desk"
  | "couch"
  | "corner"
  | "window"
  | "arcade"
  | "shelf"
  | "beanbags"
  | "tree"
  | "place"
  | "screen";

/** What the page asks for. */
export interface LivingRoomPreviewOptions {
  /** The element the picture fills. */
  host: HTMLElement;
  view: PreviewView;
  /** Jellies in the free circle, at most {@link MOST_JELLIES}. */
  jellies: number;
  reducedMotion: boolean;
  /** The optimized rendering mode of the app. */
  optimized?: boolean;
  /** The winter look of December. */
  winter?: boolean;
  /** False hides the ink outlines, to compare. */
  outlines?: boolean;
  /** Measures once how long a frame takes the GPU, see {@link PreviewStats.frameMs}. */
  bench?: boolean;
  /** Puts the first jelly at this place of the home, sitting or standing as it does there. */
  place?: HomePlaceKey;
  /** False switches the floor lamp off. */
  lampOn?: boolean;
  /** Shows the game of the arcade cabinet in this state, see `livingRoomPreviewArcade.ts`. */
  arcade?: PreviewArcade;
  /** After every frame, with what it cost. */
  onFrame?: (stats: PreviewStats) => void;
}

/** What a frame cost the renderer. */
export interface PreviewStats {
  calls: number;
  triangles: number;
  /** Meshes of the room alone. */
  roomMeshes: number;
  /** Milliseconds per frame, rendered back to back and waited for, once measured. */
  frameMs?: number;
  /** Milliseconds the room took to build. */
  loadMs: number;
}

/** A camera close up: where it stands, where it looks and how wide. */
interface CloseView {
  at: ScenePoint;
  look: ScenePoint;
  fov: number;
}

/** The views with the camera of the map. */
type MapView = "top" | "whole";

/** `whole` looks at this point, a little above the floor, so the room sits in the middle. */
const WHOLE_TARGET = { x: 0, y: 1.6, z: -0.4 };
/** `whole` leaves as much air around the room as the map. */
const WHOLE_MARGIN = 1.04;

const CLOSE_VIEWS: Record<Exclude<PreviewView, MapView | "place" | "screen">, CloseView> = {
  low: { at: { x: 0, y: 2.2, z: 15 }, look: { x: 0, y: 2.4, z: -3 }, fov: 50 },
  tv: { at: { x: 0, y: 3.7, z: -2.6 }, look: { x: 0, y: 3.8, z: -7.6 }, fov: 55 },
  desk: { at: { x: -5.2, y: 4, z: -5 }, look: { x: -9.6, y: 2.8, z: -1.2 }, fov: 55 },
  couch: { at: { x: 2.6, y: 4, z: 3.6 }, look: { x: 8.8, y: 2.2, z: -2.4 }, fov: 55 },
  corner: { at: { x: 3.2, y: 3.6, z: 11.5 }, look: { x: 6.4, y: 0.9, z: 5.6 }, fov: 50 },
  window: { at: { x: 1.5, y: 4.5, z: 2.5 }, look: { x: 9.2, y: 2.2, z: -2.2 }, fov: 60 },
  arcade: { at: { x: 3.4, y: 3.4, z: -1.2 }, look: { x: 8.4, y: 2.2, z: -6 }, fov: 55 },
  shelf: { at: { x: -4.6, y: 4.6, z: -3.2 }, look: { x: -8, y: 3.6, z: -7.4 }, fov: 55 },
  beanbags: { at: { x: -1.2, y: 3.6, z: 11.5 }, look: { x: -5.6, y: 0.9, z: 5.2 }, fov: 50 },
  // The tree of December with its gifts, between the TV wall and the arcade.
  tree: { at: { x: 1.8, y: 3.2, z: -0.6 }, look: { x: 6.3, y: 1.8, z: -6.4 }, fov: 55 },
};
/** `place` looks at the seated jelly from this far in front of it and this high, at its middle. */
const PLACE_VIEW = { distance: 5.5, height: 2.4, middle: 1.1, fov: 50 };

/**
 * Returns the camera of `place`: in front of the jelly at its place, on the side it came from, or
 * at a place on the floor from the middle of the room.
 */
function findPlaceView(place: HomePlaceKey | undefined): CloseView {
  const { spot, approach } = ROOM_PLACES[place ?? "couch"];
  const isSeat = Math.hypot(approach.x - spot.x, approach.z - spot.z) > 0.1;
  const from = isSeat ? approach : LIVING_ROOM.free;
  const dx = from.x - spot.x;
  const dz = from.z - spot.z;
  const length = Math.hypot(dx, dz) || 1;
  const { distance, height, middle, fov } = PLACE_VIEW;
  const at = {
    x: spot.x + (dx / length) * distance,
    y: spot.y + height,
    z: spot.z + (dz / length) * distance,
  };
  return { at, look: { x: spot.x, y: spot.y + middle, z: spot.z }, fov };
}

/** One jelly stands in the middle of the free circle, the others on a ring around it. */
export const MOST_JELLIES = 9;
const RING_RADIUS = 2.4;
const COLORS = ["mint", "violet", "peach", "rose", "sky", "lemon", "lime", "cherry", "lilac"];
/** The measurement waits this many frames, until shaders and pictures are ready. */
const BENCH_AFTER = 30;
/** Frames rendered back to back for one measurement, and measurements, every few frames. */
const BENCH_FRAMES = 60;
const BENCH_RUNS = 7;
const BENCH_GAP = 5;

/** Where the jelly with this number stands in the free circle. */
function placeJelly(index: number, count: number): FloorPoint {
  const { x, z } = LIVING_ROOM.free;
  if (index === 0) return { x, z };
  // The first one on the ring stands in front, toward the camera of the map.
  const angle = FULL_CIRCLE * ((index - 1) / (count - 1)) + Math.PI / 2;
  return { x: x + RING_RADIUS * Math.cos(angle), z: z + RING_RADIUS * Math.sin(angle) };
}

/** The jellies of the page as players of the stage. */
function listPlayers(count: number): StagePlayer[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Jelly ${index + 1}`,
    color: COLORS[index % COLORS.length] ?? "mint",
    equipped: {},
    level: 1,
    sign: null,
    follow: null,
    area_id: null,
    is_visitor: false,
    home_x: 50,
    home_y: 50,
  }));
}

/** Puts the camera close up, after the stage fitted it to the screen. */
function aimClose(camera: PerspectiveCamera, view: CloseView): void {
  camera.clearViewOffset();
  camera.fov = view.fov;
  camera.zoom = 1;
  camera.position.set(view.at.x, view.at.y, view.at.z);
  camera.lookAt(view.look.x, view.look.y, view.look.z);
  camera.updateProjectionMatrix();
}

/** Lists the corners of the room that `whole` keeps on screen: floor and the top of the back wall. */
function listRoomCorners(): ScenePoint[] {
  const { width, depth, wallHeight, wallThickness } = LIVING_ROOM;
  const side = width / 2 + wallThickness;
  const back = -depth / 2 - wallThickness;
  return [-side, side].flatMap((x) => [
    { x, y: 0, z: depth / 2 },
    { x, y: 0, z: back },
    { x, y: wallHeight, z: back },
  ]);
}

/**
 * Moves the camera, just fitted by the stage without a lens, back until it sees the whole room, as
 * steeply and as wide as before. The fitted camera looks at the origin.
 */
function aimWhole(camera: PerspectiveCamera): void {
  const pitch = Math.atan2(camera.position.y, camera.position.z);
  const fov = MathUtils.degToRad(camera.fov);
  const view = { fov, pitch, aspect: camera.aspect, margin: WHOLE_MARGIN };
  const distance = calculateCameraDistance(listRoomCorners(), WHOLE_TARGET, view);
  const { x, y, z } = WHOLE_TARGET;
  const at = { x, y: y + Math.sin(pitch) * distance, z: z + Math.cos(pitch) * distance };
  aimClose(camera, { at, look: WHOLE_TARGET, fov: camera.fov });
}

/** The first jelly at its place: how it sits there and where it looks. */
interface Seated {
  perches: Map<number, PerchPose>;
  gaze: NewsGaze | null;
}

/** Seats the first jelly at a place, as the resident sits there at home, or nobody without one. */
function seatJelly(positions: Map<number, FloorPoint>, place: HomePlaceKey | undefined): Seated {
  if (!place || !positions.has(1)) return { perches: new Map(), gaze: null };
  const { spot, squash, lean, look } = ROOM_PLACES[place];
  positions.set(1, { x: spot.x, z: spot.z });
  const pose = { ...STANDING, rise: spot.y, stretch: 1 - squash, flip: -lean, shadow: 0 };
  return { perches: new Map([[1, pose]]), gaze: { lookers: new Map([[1, look]]), crowd: null } };
}

/** What a frame draws. */
interface PreviewParts {
  stage: StageScene;
  cast: JellyCast;
  room: LivingRoom;
  positions: Map<number, FloorPoint>;
  seated: Seated;
  /** The cabinet with its game, null without one. */
  arcade: ArcadeMachine | null;
  lens: LensPass;
  /** Milliseconds the room took to build. */
  loadMs: number;
}

/** Moves jellies and room one frame on and renders them through the lens. */
function paintFrame(parts: PreviewParts, options: LivingRoomPreviewOptions, seconds: number): void {
  const { stage } = parts;
  const time = performance.now() / 1000;
  const now = Date.now();
  const { reducedMotion } = options;
  updateJellies(parts.cast, {
    positions: parts.positions,
    viewer: findViewer(stage.camera),
    gaze: parts.seated.gaze,
    perches: parts.seated.perches,
    camera: stage.camera.position,
    effects: [],
    visitors: new Set(),
    platforms: [],
    winnerId: null,
    presenterId: null,
    moves: new Map(),
    stacks: [],
    dancers: new Map(),
    serverTime: now,
    seconds,
    time,
    now,
    reducedMotion,
  });
  const { arcade } = parts;
  if (arcade && options.arcade) stepPreviewArcade(arcade, options.arcade, seconds);
  const scene = { lampOn: options.lampOn !== false, place: options.place ?? null, arcade };
  updateLivingRoom(parts.room, { time, reducedMotion, scene });
  stage.renderer.info.reset();
  stage.renderer.render(stage.scene, stage.camera);
  applyLens(parts.lens, stage.renderer);
}

/**
 * Renders frames back to back and waits for the GPU to finish them, by reading one pixel back.
 * Returns the milliseconds per frame.
 */
function measureFrames(parts: PreviewParts, options: LivingRoomPreviewOptions): number {
  const { renderer } = parts.stage;
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  const start = performance.now();
  for (let frame = 0; frame < BENCH_FRAMES; frame++) paintFrame(parts, options, 1 / 60);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  return (performance.now() - start) / BENCH_FRAMES;
}

/** Builds the stage with the room and its jellies. */
async function buildParts(options: LivingRoomPreviewOptions): Promise<PreviewParts> {
  const stage = createStageScene();
  // The room brings its own floor, the endless one of the hall would flicker through it.
  stage.scene.remove(stage.floor);
  stage.renderer.info.autoReset = false;
  const started = performance.now();
  const room = await loadLivingRoom({ optimized: options.optimized, winter: options.winter });
  const loadMs = performance.now() - started;
  if (options.outlines === false) {
    room.root.traverse((object) => {
      if (isInk(object)) object.visible = false;
    });
  }
  const cast = createJellyCast();
  const count = Math.max(0, Math.min(MOST_JELLIES, Math.round(options.jellies)));
  const players = listPlayers(count);
  const positions = new Map(players.map((player, index) => [player.id, placeJelly(index, count)]));
  const seated = seatJelly(positions, options.place);
  syncJellies(cast, players, positions);
  stage.scene.add(room.root, cast.root);
  // The camera of the map looks through its lens, the close ups do not.
  const lens = createLensPass(options.view === "top" ? LENS_RANGE.usual : 0);
  const arcade = options.arcade ? createPreviewArcade(options.arcade) : null;
  return { stage, cast, room, positions, seated, arcade, lens, loadMs };
}

/**
 * Builds the room with its jellies into the host and draws it for the life of the page.
 *
 * @throws When the room cannot be built.
 */
export async function startLivingRoomPreview(options: LivingRoomPreviewOptions): Promise<void> {
  const parts = await buildParts(options);
  const { stage, room, lens } = parts;
  const canvas = stage.renderer.domElement;
  canvas.style.cssText = "display: block; width: 100%; height: 100%";
  options.host.append(canvas);
  const size = { width: LIVING_ROOM.width, depth: LIVING_ROOM.depth };
  let frames = 0;
  const runs: number[] = [];
  let frameMs: number | undefined;
  startFrameLoop(canvas, {
    supersampling: undefined,
    frameLimit: null,
    onResize: (screen, density) => {
      const fit = {
        size: screen,
        insets: NO_INSETS,
        pixelRatio: density,
        lensStrength: lens.strength,
      };
      resizeStageScene(stage, fit, size);
      if (options.view === "whole") aimWhole(stage.camera);
      else if (options.view === "screen") {
        const view = { aspect: stage.camera.aspect, top: 0, bottom: 1 };
        applyNewsPose(stage.camera, planScreenShot(view));
      } else if (options.view === "place") aimClose(stage.camera, findPlaceView(options.place));
      else if (options.view !== "top") aimClose(stage.camera, CLOSE_VIEWS[options.view]);
    },
    onFrame: (seconds) => {
      frames += 1;
      const run = (frames - BENCH_AFTER) / BENCH_GAP;
      if (options.bench && Number.isInteger(run) && run >= 0 && run < BENCH_RUNS) {
        runs.push(measureFrames(parts, options));
        // The median of the runs, so a hiccup of the browser does not count.
        if (runs.length === BENCH_RUNS) frameMs = [...runs].sort((a, b) => a - b)[BENCH_RUNS >> 1];
      }
      paintFrame(parts, options, seconds);
      const { calls, triangles } = stage.renderer.info.render;
      const roomMeshes = room.root.children.length;
      options.onFrame?.({ calls, triangles, roomMeshes, frameMs, loadMs: parts.loadMs });
    },
  });
}
