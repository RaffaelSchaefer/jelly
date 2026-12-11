/**
 * The home on the stage: the living room in place of the hall while no LAN runs. The room loads on
 * the first visit through the loader the page hands to the view, so neither its model nor its
 * pictures reach a page before it shows the home, and it is freed when the LAN comes back.
 * `homeView.ts` switches the view, `homeFit.ts` fits the camera, `home.ts` holds the numbers. Nothing
 * here touches three.js itself, so `homeStage.test.ts` runs it with a stand-in for the room.
 *
 * @module
 */

import type { Object3D, Scene } from "three";

import type { ArcadeInput, ArcadeMachine } from "./arcadeGame.ts";
import type { CameraRoom } from "./cameraControls.ts";
import type { Hall } from "./hall.ts";
import type { LivingRoom, LivingRoomFrame, LivingRoomOptions } from "./livingRoom.ts";
import type { StagePlayer } from "./types.ts";

import type { HomePlaceKey } from "./livingRoomPlaces.ts";

import { findHomeBounds, HOME_CLOSEST, HOME_ROOM, type StageHome } from "./home.ts";
import { createHomeArcade, type HomeArcade } from "./homeArcade.ts";
import { createResident, type Resident } from "./homeResident.ts";

/**
 * The parts of `@jelly/stage/living-room` the view uses: the room and the game of its arcade
 * cabinet (`arcadeGame.ts`). The page loads the module, see `StageViewOptions.livingRoom`, and the
 * view never imports it, so a bundle without that loader holds nothing of the room or the game.
 */
export interface LivingRoomModule {
  loadLivingRoom: (options?: LivingRoomOptions) => Promise<LivingRoom>;
  updateLivingRoom: (room: LivingRoom, frame: LivingRoomFrame) => void;
  disposeLivingRoom: (room: LivingRoom) => void;
  createArcade: (high?: number, seed?: number) => ArcadeMachine;
  stepArcade: (machine: ArcadeMachine, input: ArcadeInput, seconds: number) => ArcadeMachine;
  leaveArcade: (machine: ArcadeMachine) => void;
  raiseArcadeHigh: (machine: ArcadeMachine, high: number) => void;
}

/** What the view keeps of the home. */
export interface HomeStage {
  /** What the page set, null while the view shows the LAN. */
  home: StageHome | null;
  /** The resident as a player of the stage, empty for an empty room. */
  players: StagePlayer[];
  /** The room once it is built, null before and while the LAN shows. */
  room: LivingRoom | null;
  /** Whether the room is built or being built in its cheaper look. */
  optimized: boolean;
  /** Whether the room is built or being built in its winter look. */
  winter: boolean;
  /** The module that builds the room, once the loader of the page brought it. */
  module: LivingRoomModule | null;
  /** Counts every build and every goodbye, so a room that arrives too late is freed at once. */
  visit: number;
  /** What the resident does, wished by the page or by itself. */
  resident: Resident;
  /** The place under the pointer in the last frame, null for none. */
  hovered: HomePlaceKey | null;
  /** The game of the arcade cabinet. */
  arcade: HomeArcade;
}

/** What the home changes in the scene besides the room. */
export interface HomeScene {
  scene: Scene;
  /** The endless floor of the hall. The room brings its own, both would flicker into each other. */
  floor: Object3D;
}

/** An empty home, while the view shows the LAN. */
export function createHomeStage(): HomeStage {
  return {
    home: null,
    players: [],
    room: null,
    optimized: false,
    winter: false,
    module: null,
    visit: 0,
    resident: createResident(),
    hovered: null,
    arcade: createHomeArcade(),
  };
}

/** Returns the room the camera shows: the living room at home, otherwise the hall. */
export function readCameraRoom(home: HomeStage, hall: Pick<Hall, "size">): CameraRoom {
  if (!home.home) return { room: hall.size };
  return { room: HOME_ROOM, rect: findHomeBounds(), closest: HOME_CLOSEST };
}

/** Takes the room out of the scene and frees it. A build still running is dropped when it ends. */
export function freeHomeRoom(home: HomeStage, parts: HomeScene): void {
  home.visit += 1;
  const { room, module } = home;
  home.room = null;
  parts.floor.visible = true;
  if (!room || !module) return;
  parts.scene.remove(room.root);
  module.disposeLivingRoom(room);
}

/**
 * Builds the room for the home on show and puts it into the scene, the module first if it is not
 * there yet. Frees a room that arrives after the page left the home or built another one.
 *
 * @throws When the module or the room cannot be loaded.
 */
export async function buildHomeRoom(
  home: HomeStage,
  parts: HomeScene,
  load: () => Promise<LivingRoomModule>,
): Promise<void> {
  freeHomeRoom(home, parts);
  const visit = home.visit;
  home.optimized = home.home?.optimized ?? false;
  home.winter = home.home?.winter ?? false;
  const module = home.module ?? (await load());
  home.module = module;
  const room = await module.loadLivingRoom({ optimized: home.optimized, winter: home.winter });
  if (visit !== home.visit || !home.home) {
    module.disposeLivingRoom(room);
    return;
  }
  home.room = room;
  parts.scene.add(room.root);
  parts.floor.visible = false;
}

/**
 * Reports whether the room has to be built: on entering the home, or when the page asks for another
 * look than the room has or is being built in, cheaper or wintry.
 */
export function needsHomeRoom(home: HomeStage, wasHome: boolean): boolean {
  if (!home.home) return false;
  const { optimized = false, winter = false } = home.home;
  return !wasHome || optimized !== home.optimized || winter !== home.winter;
}

/**
 * Moves the home one frame on: the hall stays hidden, also after it was built anew, and the room
 * plays its screens and lights on the clock of the venue.
 */
export function stepHome(
  home: HomeStage,
  hall: Pick<Hall, "furniture" | "venue">,
  frame: LivingRoomFrame,
): void {
  const isHome = home.home !== null;
  hall.furniture.visible = !isHome;
  hall.venue.visible = !isHome;
  if (home.room && home.module) home.module.updateLivingRoom(home.room, frame);
}
