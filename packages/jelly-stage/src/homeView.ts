/**
 * Switches a running view between the LAN and the home, and tells every frame what it shows. The
 * page decides which one: `setHome` with a home shows the living room with its resident, with null
 * the hall again. The view never guesses from its data, an empty LAN stays an empty hall.
 *
 * @module
 */

import type { Color } from "three";

import type { StageGathering, StageMove, StagePlayer, StageStack } from "./types.ts";
import type { StageMemory } from "./viewMemory.ts";
import type { RoomSize } from "./world.ts";
import type { Placement } from "./zones.ts";

import { BACKGROUND_COLOR } from "./floor.ts";
import { HOME_BACKGROUND, HOME_ROOM, listHomeWalks, toHomePlayer, type StageHome } from "./home.ts";
import { fitShownRoom } from "./homeFit.ts";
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
}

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
  const walks = listHomeWalks(home.home, now, memory.reducedMotion);
  return {
    players: home.players,
    moves: new Map(walks.map((walk) => [walk.player_id, walk])),
    stacks: [],
    gathering: null,
    platforms: [],
    room: HOME_ROOM,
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

/** Shows the home, or with null the LAN again. Again with the same home it only updates the resident. */
export function setHome(memory: StageMemory, home: StageHome | null): void {
  const wasHome = memory.home.home !== null;
  memory.home.home = home;
  memory.home.players = home?.resident ? [toHomePlayer(home.resident)] : [];
  if (!home) {
    if (!wasHome) return;
    freeHomeRoom(memory.home, { scene: memory.stage.scene, floor: memory.stage.floor });
    changeRoom(memory);
    return;
  }
  if (!wasHome) {
    forgetLan(memory);
    changeRoom(memory);
  } else {
    // A new color builds the jelly anew, new clothes only dress it.
    castHome(memory);
  }
  if (needsHomeRoom(memory.home, wasHome)) buildRoom(memory);
}
