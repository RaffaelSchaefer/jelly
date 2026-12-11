/**
 * Switches a running view between the LAN and the home, and tells every frame what it shows. The
 * page decides which one: `setHome` with a home shows the living room with its resident, with null
 * the hall again. The view never guesses from its data, an empty LAN stays an empty hall.
 *
 * @module
 */

import type { Color } from "three";

import type { LifeMode } from "./homeLife.ts";
import type { NewsGaze } from "./newsShots.ts";
import type { PerchPose } from "./stacking.ts";
import type { StageGathering, StageMove, StagePlayer, StageStack } from "./types.ts";
import type { StageMemory } from "./viewMemory.ts";
import type { RoomSize } from "./world.ts";
import type { Placement } from "./zones.ts";

import { BACKGROUND_COLOR } from "./floor.ts";
import { HOME_BACKGROUND, HOME_ROOM, toHomePlayer, type StageHome } from "./home.ts";
import { forgetArcade, setArcadeHigh } from "./homeArcade.ts";
import { fitShownRoom } from "./homeFit.ts";
import { forgetClosedPlace, forgetResident, planResident } from "./homeResident.ts";
import { buildHomeRoom, freeHomeRoom, needsHomeRoom } from "./homeStage.ts";
import { syncJellies } from "./jellies.ts";
import { findPositions } from "./moves.ts";
import { createNewsDirector } from "./newsDirector.ts";
import { NOTHING_HOVERED } from "./overlay.ts";
import { castLan, readMoves } from "./viewData.ts";

/** What a frame shows: the LAN as last read, or the home. */
export interface ShownStage {
  players: StagePlayer[];
  /** The moves as the stage plays them in this frame. */
  moves: ReadonlyMap<number, StageMove>;
  stacks: StageStack[];
  gathering: StageGathering | null;
  /** The stage platforms, where the floor is raised. */
  platforms: Placement[];
  /** The floor the stage percentages stretch over. */
  room: RoomSize;
  /** At home: how the resident sits and where it looks, see `homeResident.ts`. */
  perches?: ReadonlyMap<number, PerchPose>;
  gaze?: NewsGaze;
}

/** No walks, for a home without a resident. */
const NO_MOVES: ReadonlyMap<number, StageMove> = new Map();
/** How the resident lives in the frame being read, reused so a frame allocates nothing for it. */
const SHOWN_MODE: LifeMode = { reducedMotion: false, winter: false };

/** Returns what a frame at local time `now` shows. At home the clock of the screen counts. */
export function readShown(memory: StageMemory, now: number): ShownStage {
  const { home, state, hall } = memory;
  if (!home.home) {
    return {
      players: state?.players ?? [],
      moves: readMoves(memory, now),
      stacks: state?.stacks ?? [],
      gathering: state?.gathering ?? null,
      platforms: hall.platforms,
      room: hall.size,
    };
  }
  const { resident } = home;
  const playerId = home.players[0]?.id;
  SHOWN_MODE.reducedMotion = memory.reducedMotion;
  SHOWN_MODE.winter = home.home.winter === true;
  return {
    players: home.players,
    moves: playerId === undefined ? NO_MOVES : planResident(resident, playerId, now, SHOWN_MODE),
    stacks: [],
    gathering: null,
    platforms: [],
    room: HOME_ROOM,
    perches: resident.perches,
    gaze: resident.gaze,
  };
}

/** Puts the resident into the room, where its walk puts it now. */
function castHome(memory: StageMemory): void {
  const now = Date.now();
  const shown = readShown(memory, now);
  const positions = findPositions(shown.players, shown.moves, now, shown.room);
  syncJellies(memory.cast, shown.players, positions);
}

/**
 * Forgets what belongs to the LAN, so nothing of it lingers at home: the state, the walks, the
 * effects and the news. The next read brings it back.
 */
function forgetLan(memory: StageMemory): void {
  memory.state = null;
  memory.moves.clear();
  memory.effects = [];
  memory.news = createNewsDirector();
  memory.highlighted = new Set();
  memory.hovered = NOTHING_HOVERED;
  // At home the walks run on the clock of this screen.
  memory.clockOffset = 0;
}

/**
 * Builds every jelly anew for the other room, so none keeps a perch on a tower or walks over from
 * where it stood in the hall. Then the camera shows the whole new room.
 */
function changeRoom(memory: StageMemory): void {
  syncJellies(memory.cast, [], new Map());
  if (memory.home.home) castHome(memory);
  else castLan(memory);
  const background = memory.stage.scene.background as Color;
  background.set(memory.home.home ? HOME_BACKGROUND : BACKGROUND_COLOR);
  fitShownRoom(memory.stage, memory.screen, memory);
  memory.camera.reset();
}

/** Builds the room of the home, if the page brought a loader. A failure reaches `onError`. */
function buildRoom(memory: StageMemory): void {
  const load = memory.options.livingRoom;
  if (!load) return;
  const parts = { scene: memory.stage.scene, floor: memory.stage.floor };
  buildHomeRoom(memory.home, parts, load).catch((error: unknown) => {
    memory.options.onError?.(error);
  });
}

/**
 * Shows the home, or with null the LAN again: a game at the arcade ends with it. Again with the same
 * home it only updates the resident and the best score of the arcade.
 */
export function setHome(memory: StageMemory, home: StageHome | null): void {
  const wasHome = memory.home.home !== null;
  memory.home.home = home;
  memory.home.players = home?.resident ? [toHomePlayer(home.resident)] : [];
  if (!home) {
    if (!wasHome) return;
    forgetResident(memory.home.resident);
    forgetArcade(memory.home);
    memory.home.hovered = null;
    memory.effects = [];
    freeHomeRoom(memory.home, { scene: memory.stage.scene, floor: memory.stage.floor });
    changeRoom(memory);
    return;
  }
  if (!wasHome) {
    forgetLan(memory);
    forgetResident(memory.home.resident);
    changeRoom(memory);
  } else {
    // When December ends, so does a stay at its tree.
    forgetClosedPlace(memory.home.resident, home.winter === true);
    // A new color builds the jelly anew, new clothes only dress it.
    castHome(memory);
  }
  setArcadeHigh(memory.home, home.arcadeHigh ?? 0);
  if (needsHomeRoom(memory.home, wasHome)) buildRoom(memory);
}
