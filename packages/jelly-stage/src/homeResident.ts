/**
 * The resident on the stage at home, frame by frame: keeps the last wish of the page, the leg of its
 * life it plays (`homeLife.ts`, built again only when the leg changes) and its seat (`homeSeat.ts`),
 * and hands on what the jellies, the overlay and the room need: its walk, how it sits, where it
 * looks, the gesture it plays with its bubble, and what the room shows. Nothing here touches three.js.
 *
 * @module
 */

import { EMOTE_GLYPHS } from "@jelly/scene/emotes";

import type { StageEffect } from "./effects.ts";
import type { HomeGoal, HomeTurn, HomeWish, LifeClock, LifeMode } from "./homeLife.ts";
import type { LivingRoomScene } from "./livingRoom.ts";
import type { NewsGaze } from "./newsShots.ts";
import type { PerchPose } from "./stacking.ts";
import type { StageMove } from "./types.ts";

import { LIFE, makeWish, planTurn } from "./homeLife.ts";
import { createMoment, readMoment, type HomeBeat, type HomeMoment } from "./homeMoment.ts";
import { JELLY_TALL } from "./homePaths.ts";
import { createHomeSeat, stepHomeSeat, type HomeSeat, type SeatClock } from "./homeSeat.ts";
import { isPlaceOpen } from "./livingRoomPlaces.ts";

/**
 * What a leg was planned for. A leg changes only at a new stretch of the resident's life, with a new
 * wish, when a wish sets off after a hop, when motion is reduced or no longer, or with the season.
 */
interface Planned {
  playerId: number;
  stretch: number;
  wish: HomeWish | null;
  isSetOff: boolean;
  reducedMotion: boolean;
  winter: boolean;
}

/** What the stage keeps of the resident between frames. */
export interface Resident {
  /** The last wish of the page, null before the first. */
  wish: HomeWish | null;
  /** The leg it plays, null before the first frame. */
  turn: HomeTurn | null;
  /** What the leg was planned for: the leg stays as long as these do, so a frame plans nothing. */
  planned: Planned;
  /** Its walk, as the stage plays moves. */
  moves: Map<number, StageMove>;
  moment: ReturnType<typeof createMoment>;
  beat: HomeBeat;
  seat: HomeSeat;
  /** How it sits, for `JellyFrame.perches`. */
  perches: Map<number, PerchPose>;
  /** Where it looks at its place: the camera elsewhere. */
  gaze: NewsGaze;
  /** The gesture it plays at its place with its bubble, as effects of the stage. */
  effects: StageEffect[];
  /** What the room shows of it. */
  scene: LivingRoomScene;
}

/**
 * What a game at the arcade asks of the resident beyond its moment (`homeArcade.ts`): its own
 * gestures pause for the one of the game, and it hops whenever the game says.
 */
export interface ResidentCue {
  /** The gesture it plays now, null for none. */
  beat: HomeBeat | null;
  /** When it last kicked off, in milliseconds, and how fast, in jelly heights per second. */
  kickAt: number;
  kickSpeed: number;
}

/** Creates a resident that has not been placed yet: its own life, the lamp on. */
export function createResident(): Resident {
  return {
    wish: null,
    turn: null,
    planned: {
      playerId: -1,
      stretch: -1,
      wish: null,
      isSetOff: false,
      reducedMotion: false,
      winter: false,
    },
    moves: new Map(),
    moment: createMoment(),
    beat: { key: "wave", startedAt: 0, seconds: 0 },
    seat: createHomeSeat(),
    perches: new Map(),
    gaze: { lookers: new Map(), crowd: null },
    effects: [],
    scene: { lampOn: true, place: null },
  };
}

/** Forgets the wish and the seat, so the resident starts its own life anew on the next visit. */
export function forgetResident(resident: Resident): void {
  Object.assign(resident, createResident());
}

/**
 * Forgets the resident when it heads for or stays at a place the season has closed, like the tree
 * after December, wished for or on its own. Everything else outlives the season, a game included.
 */
export function forgetClosedPlace(resident: Resident, winter: boolean): void {
  const stay = resident.turn?.leg.to;
  if (stay && "place" in stay && !isPlaceOpen(stay.place, winter)) forgetResident(resident);
}

/**
 * Returns the walk of the resident at a time in milliseconds. Builds it again only when its leg
 * changes, so a frame allocates nothing for it.
 */
export function planResident(
  resident: Resident,
  playerId: number,
  time: number,
  mode: LifeMode,
): ReadonlyMap<number, StageMove> {
  const { wish, planned } = resident;
  const { reducedMotion } = mode;
  const winter = mode.winter === true;
  const stretch = Math.floor(time / LIFE.stretchMs);
  const isSetOff = !wish || time >= wish.at;
  const isSame =
    planned.playerId === playerId &&
    planned.stretch === stretch &&
    planned.wish === wish &&
    planned.isSetOff === isSetOff &&
    planned.reducedMotion === reducedMotion &&
    planned.winter === winter;
  if (isSame) return resident.moves;
  Object.assign(planned, { playerId, stretch, wish, isSetOff, reducedMotion, winter });
  const turn = planTurn(playerId, wish, time, mode);
  if (turn.key !== resident.turn?.key || turn.leg.move.player_id !== playerId) {
    resident.turn = turn;
    resident.moves.clear();
    resident.moves.set(playerId, turn.leg.move);
  }
  return resident.moves;
}

/** Sends the resident somewhere at a time: it sets off from where it is now. */
export function sendResident(
  resident: Resident,
  playerId: number,
  goal: HomeGoal,
  clock: LifeClock,
): void {
  resident.wish = makeWish(playerId, resident.wish, goal, clock);
}

/**
 * Hands on the gesture the resident plays now, with its bubble, as effects of the stage that last
 * as long as the gesture. Built again only for a new gesture.
 */
function playBeat(resident: Resident, playerId: number): void {
  const { beat } = resident.moment;
  const shown = resident.effects[0];
  if (!beat) {
    if (shown) resident.effects = [];
    return;
  }
  if (shown?.startedAt === beat.startedAt && shown.playerId === playerId) return;
  const { key, startedAt } = beat;
  const timing = { playerId, startedAt, endsAt: startedAt + beat.seconds * 1000 };
  resident.effects = [
    { ...timing, kind: "bubble", glyph: EMOTE_GLYPHS[key] },
    { ...timing, kind: "emote", key },
  ];
}

/** Lets a cue of a game take over the gesture and add its hops. */
function followCue(moment: HomeMoment, cue: ResidentCue): void {
  moment.beat = cue.beat;
  if (cue.kickAt <= moment.kickAt) return;
  moment.kickAt = cue.kickAt;
  moment.kickSpeed = cue.kickSpeed;
}

/** What a frame tells the resident: the clock of its seat, and the cue of a game that is on. */
export interface ResidentFrame extends SeatClock {
  cue?: ResidentCue | null;
}

/**
 * Moves the resident one frame on, after {@link planResident} for the same time `now` in
 * milliseconds: its seat, its gesture, where it looks and what the room shows. The cue of a game
 * that is on takes over its gestures and adds hops.
 */
export function stepResident(
  resident: Resident,
  playerId: number,
  now: number,
  frame: ResidentFrame,
): void {
  const { turn, moment } = resident;
  if (!turn) return;
  readMoment(turn, now, moment, resident.beat);
  if (frame.cue) followCue(moment, frame.cue);
  resident.perches.clear();
  resident.perches.set(playerId, stepHomeSeat(resident.seat, moment, frame, JELLY_TALL));
  playBeat(resident, playerId);
  resident.gaze.lookers.clear();
  if (moment.look) resident.gaze.lookers.set(playerId, moment.look);
  resident.scene.lampOn = moment.lampOn;
  resident.scene.place = moment.place;
}
