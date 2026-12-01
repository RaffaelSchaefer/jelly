/**
 * The stage as a view on a canvas: keeps the state from a source and shows it as a 3D room every
 * frame. three.js renders into its own canvas, which is copied into the visible canvas together with
 * the texts, so a recording of the canvas shows everything. `viewData.ts` reads the state,
 * `viewFrame.ts` paints a frame, `viewMemory.ts` holds what the view keeps. While no LAN runs the
 * page can show the living room instead of the hall (`setHome`, `homeView.ts`).
 *
 * @module
 */

import type { CameraControls } from "./cameraControls.ts";
import type { StageHome } from "./home.ts";
import type { HomePlaceKey } from "./livingRoomPlaces.ts";
import type { FrameLimit } from "./framePacing.ts";
import type { ScreenPoint } from "./lens.ts";
import type { StageMove, StagePoint, StageStack } from "./types.ts";

import { pickEdgeHint } from "./edgeHints.ts";
import { pickFloor, readPickView } from "./floorPicking.ts";
import { startFrameLoop } from "./frameLoop.ts";
import { fitShownRoom } from "./homeFit.ts";
import {
  isOnArcadeScreen,
  locatePlace,
  placeAt,
  readHome,
  sendHome,
  type HomeReading,
  type ResidentGoal,
} from "./homeInput.ts";
import { readCameraRoom } from "./homeStage.ts";
import { leaveHomeArcade, pressArcade } from "./homeArcade.ts";
import { setHome } from "./homeView.ts";
import { NO_INSETS } from "./insets.ts";
import { pulseJelly } from "./jellies.ts";
import {
  isOwnAt,
  locateJelly,
  pickAvailable,
  type JellyOnScreen,
  type StageMarks,
} from "./overlay.ts";
import { readMoves, reload } from "./viewData.ts";
import { paintFrame } from "./viewFrame.ts";
import { createMemory, type StageViewOptions } from "./viewMemory.ts";

export type { StageViewOptions } from "./viewMemory.ts";

/** Jellies leave without an event when they stop being active, so the state is reread regularly. */
const RELOAD_INTERVAL_MS = 30_000;

/** What the page can do with a running view. */
export interface StageView extends CameraControls {
  /** Reads the state now instead of waiting for the next event. */
  reload: () => void;
  setMarks: (marks: StageMarks) => void;
  /** Tells where the pointer is. The jelly under it shows its name in any crowd. */
  setPointer: (point: ScreenPoint | null) => void;
  /**
   * Returns the player of the nearest jelly at a point in CSS pixels. The own jelly never counts.
   * `reach` counts a point that many pixels beside a jelly as on it, for a finger. Default 0.
   */
  pickAt: (point: ScreenPoint, reach?: number) => number | null;
  /** Reports whether the own jelly is the frontmost one at a point in CSS pixels, within `reach`. */
  isOwnAt: (point: ScreenPoint, reach?: number) => boolean;
  /** Returns the stage position on the floor at a point in CSS pixels, null off the stage. */
  floorAt: (point: ScreenPoint) => StagePoint | null;
  setReducedMotion: (reduced: boolean) => void;
  /** Changes the frames per second, null for every screen refresh. */
  setFrameLimit: (limit: FrameLimit) => void;
  /** Returns where a jelly is on screen in CSS pixels, null when it is not in the room. */
  locate: (playerId: number) => JellyOnScreen | null;
  /** Returns the player of the edge hint at a point in CSS pixels, null for none, within `reach`. */
  hintAt: (point: ScreenPoint, reach?: number) => number | null;
  /** Returns the newest walk of a jelly, null when it has none yet. */
  readMove: (playerId: number) => StageMove | null;
  /** Returns the running stacks, kept up to date by `stack.changed` between two reads. */
  readStacks: () => StageStack[];
  /**
   * Shows the living room with its resident in place of the hall, or with null the hall again. The
   * page decides, the view never guesses: a read without a stage only reports `onNoStage`. Again
   * with a home it only updates the resident and the look of the room.
   */
  setHome: (home: StageHome | null) => void;
  /** Lets a jelly bounce and beam, as after a poke in the app. Only this screen sees it. */
  bounce: (playerId: number) => void;
  /**
   * Sends the resident at home to a place of its living room or onto its rug, as the page asks. It
   * sets off from where it is, stays a while, then lives its own life again. Outside the home it
   * does nothing.
   */
  sendResident: (goal: ResidentGoal) => void;
  /** Returns what the resident does at home and the place under the pointer, null outside the home. */
  readHome: () => HomeReading | null;
  /**
   * Returns the place of the home at a point in CSS pixels, null for none. `reach` counts a point that
   * many pixels beside a place as on it, for a finger.
   */
  placeAt: (point: ScreenPoint, reach?: number) => HomePlaceKey | null;
  /** Returns where a place of the home shows on screen in CSS pixels, null when it is not in view. */
  locatePlace: (place: HomePlaceKey) => ScreenPoint | null;
  /**
   * Presses the one button of the arcade cabinet at home: it starts a game while the resident waits
   * there because the page sent it, and hops while a game is on. Returns whether the cabinet took
   * the press, false while `readHome().arcade.session` is `off`.
   */
  pressArcade: () => boolean;
  /** Leaves a game that is on: the camera flies back to the map, the resident stays at the cabinet. */
  leaveArcade: () => void;
  /**
   * Reports whether a point in CSS pixels lies on the screen of the arcade cabinet, its bezel
   * included. `reach` counts a point that many pixels beside it as on it, for a finger.
   */
  isOnArcadeScreen: (point: ScreenPoint, reach?: number) => boolean;
}

/**
 * Starts a stage on a canvas and keeps it up to date for the life of the page.
 *
 * @throws When the browser cannot draw it, because WebGL or the 2D canvas is missing.
 */
export function createStageView(options: StageViewOptions): StageView {
  const context = options.canvas.getContext("2d");
  if (!context) {
    throw new Error("the canvas has no 2d context");
  }
  const memory = createMemory(options);
  const { renderScale = 1, supersampling, frameLimit } = options;
  const setFrameLimit = startFrameLoop(options.canvas, {
    supersampling,
    frameLimit,
    onResize: (size, density) => {
      memory.screen = {
        size,
        pixelRatio: density * renderScale,
        lensStrength: memory.lens.strength,
        insets: options.insets ?? NO_INSETS,
      };
      fitShownRoom(memory.stage, memory.screen, memory);
    },
    onFrame: (seconds, density) => paintFrame(memory, context, seconds, density),
  });
  void reload(memory);
  setInterval(() => void reload(memory), RELOAD_INTERVAL_MS);
  return {
    reload: () => void reload(memory),
    setMarks: (marks) => {
      memory.marks = marks;
    },
    setPointer: (point) => {
      memory.pointer = point;
    },
    pickAt: (point, reach) => pickAvailable(memory, point, reach),
    isOwnAt: (point, reach) => isOwnAt(memory, point, reach),
    floorAt: (point) => {
      const view = readPickView(options.canvas, memory.lens);
      const { room } = readCameraRoom(memory.home, memory.hall);
      return pickFloor(memory.stage.camera, point, view, room);
    },
    setReducedMotion: (reduced) => {
      memory.reducedMotion = reduced;
    },
    setFrameLimit,
    locate: (playerId) => locateJelly(memory.anchors, playerId),
    hintAt: (point, reach) => pickEdgeHint(memory.hints, point, reach),
    readMove: (playerId) => readMoves(memory, Date.now()).get(playerId) ?? null,
    readStacks: () => memory.state?.stacks ?? [],
    setHome: (home) => setHome(memory, home),
    bounce: (playerId) => pulseJelly(memory.cast, playerId),
    sendResident: (goal) => sendHome(memory, goal),
    readHome: () => readHome(memory),
    placeAt: (point, reach) => placeAt(memory, point, reach),
    locatePlace: (place) => locatePlace(memory, place),
    pressArcade: () => pressArcade(memory.home),
    leaveArcade: () => leaveHomeArcade(memory.home),
    isOnArcadeScreen: (point, reach) => isOnArcadeScreen(memory, point, reach),
    ...memory.camera.controls,
  };
}
