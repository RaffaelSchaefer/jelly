/**
 * The game of the arcade cabinet at home, as the view runs it frame by frame. The game itself
 * (`arcadeGame.ts`) loads with the room through `LivingRoomModule`, so this module only holds it and
 * imports nothing of it but its types: the map carries none of the game before it shows the home.
 *
 * Only the page starts a game, and only while the resident stands at the cabinet because the page
 * sent it there: then the cabinet is `armed`, and a press of the page starts a run. From then on the
 * session is `on`: the camera shows the screen (`arcadeShot.ts`), presses hop, and the resident
 * stays and plays along, hopping with every hop. After a run its score shows on the screen for
 * {@link VERDICT_SHOWN} seconds, where a press starts the next run at once; then the session ends,
 * the camera flies back to the map, and the resident cheers or droops there. The session also ends
 * when the page leaves it, when a hand takes the camera, or when the resident walks off. A resident
 * that comes to the cabinet by itself only stands there while the cabinet waits.
 *
 * @module
 */

import type { ArcadeMachine, ArcadePhase } from "./arcadeGame.ts";
import type { ViewCamera } from "./cameraControls.ts";
import type { HomeBeat } from "./homeMoment.ts";
import type { HomeStage } from "./homeStage.ts";

import { sendResident, type Resident, type ResidentCue } from "./homeResident.ts";

/** What the page may do with the cabinet: nothing, start a game, or play the one that runs. */
export type ArcadeSession = "off" | "armed" | "on";

/** What the page reads about the game after every frame. */
export interface ArcadeReading {
  session: ArcadeSession;
  phase: ArcadePhase;
  /** Points of the run that plays or played last. */
  score: number;
  /** The best score on this cabinet, to keep for the next visit. */
  high: number;
  isNewHigh: boolean;
  /** The last run reached the house. */
  won: boolean;
  /** How far the runner got in the run that plays or played last, and the seed of its course. */
  distance: number;
  seed: number;
}

/** What the view keeps of the game at home. */
export interface HomeArcade {
  /** The cabinet, once the room module is there. */
  machine: ArcadeMachine | null;
  /** The best score the page brought, for a cabinet still to be made. */
  high: number;
  /** A press of the page and a wish to leave, for the next frame. */
  pressed: boolean;
  leaving: boolean;
  /** The camera shows the game: from the press that started a run until the session ends. */
  isOn: boolean;
  /** The hops of the runner the resident hopped along with, and what the resident does. */
  jumps: number;
  cue: ResidentCue;
  /** The gesture at the end of the last run, kept in place: it starts as the camera leaves. */
  verdict: HomeBeat;
}

/** The resident hops along this fast, in jelly heights per second: a little hop, under the screen. */
const HOP_ALONG = 1.5;
/**
 * After a run its score shows this long on the screen, in seconds, then the camera flies back and
 * the resident cheers or droops for this long.
 */
export const VERDICT_SHOWN = 2.5;
const VERDICT_SECONDS = 3;

/** Creates the game of a home nobody has played yet. */
export function createHomeArcade(): HomeArcade {
  return {
    machine: null,
    high: 0,
    pressed: false,
    leaving: false,
    isOn: false,
    jumps: 0,
    cue: { beat: null, kickAt: Number.NEGATIVE_INFINITY, kickSpeed: HOP_ALONG },
    verdict: { key: "cheer", startedAt: Number.POSITIVE_INFINITY, seconds: VERDICT_SECONDS },
  };
}

/** Reports whether the resident stands at the cabinet because the page sent it there. */
function isSent(resident: Resident): boolean {
  const isWish = resident.turn?.key.startsWith("wish:") ?? false;
  return isWish && resident.moment.place === "arcade";
}

/** Returns what the page may do with the cabinet now. */
function readSession(home: HomeStage): ArcadeSession {
  const { arcade } = home;
  if (!arcade.machine || !home.home) return "off";
  if (arcade.isOn) return "on";
  return isSent(home.resident) ? "armed" : "off";
}

/** Returns what the page reads about the game, null before the room module is there. */
export function readArcade(home: HomeStage): ArcadeReading | null {
  const { machine } = home.arcade;
  if (!machine || !home.home) return null;
  const { phase, score, high, isNewHigh, won, seed } = machine;
  const session = readSession(home);
  return { session, phase, score, high, isNewHigh, won, distance: machine.run.distance, seed };
}

/** A press of the page: taken while the cabinet is armed or a game is on, else not. */
export function pressArcade(home: HomeStage): boolean {
  if (readSession(home) === "off") return false;
  home.arcade.pressed = true;
  return true;
}

/** The page leaves the game: the camera flies back, the resident stays at the cabinet. */
export function leaveHomeArcade(home: HomeStage): void {
  if (home.arcade.isOn) home.arcade.leaving = true;
}

/** Takes the best score the page kept, for the cabinet as it is or still to be made. */
export function setArcadeHigh(home: HomeStage, high: number): void {
  const { arcade, module } = home;
  arcade.high = Math.max(arcade.high, high);
  if (arcade.machine && module) module.raiseArcadeHigh(arcade.machine, arcade.high);
}

/** Forgets the game when the home closes. The best score lives on in the page. */
export function forgetArcade(home: HomeStage): void {
  const high = home.arcade.machine?.high ?? home.arcade.high;
  Object.assign(home.arcade, createHomeArcade(), { high });
}

/** What a frame of the game needs from the view. */
export interface ArcadeFrame {
  camera: Pick<ViewCamera, "showScreen" | "readScreen">;
  playerId: number;
  /** Seconds since the last frame, and the clock in milliseconds. */
  seconds: number;
  now: number;
  reducedMotion: boolean;
}

/**
 * Ends the session: the camera flies back to the map. A run that still plays is dropped. After a
 * run, its score stays on the cabinet, and the resident cheers or droops as the camera leaves, so
 * the map shows it.
 */
function endSession(home: HomeStage, frame: ArcadeFrame): void {
  const { arcade, module } = home;
  const { machine } = arcade;
  if (machine?.phase === "play" && module) module.leaveArcade(machine);
  if (machine?.phase === "over") arcade.verdict.startedAt = frame.now;
  arcade.isOn = false;
  frame.camera.showScreen(false);
}

/**
 * Reports whether the session ends before this frame: asked, walked off or camera taken, or the
 * score of the last run has shown long enough.
 */
function mustEnd(home: HomeStage, frame: ArcadeFrame): boolean {
  const { arcade, resident } = home;
  if (!arcade.isOn) return false;
  const isAway = resident.moment.heading !== "arcade";
  const isTaken = frame.camera.readScreen() !== "screen";
  const { machine } = arcade;
  const isShown = machine?.phase === "over" && machine.phaseTime >= VERDICT_SHOWN;
  return arcade.leaving || isAway || isTaken || isShown || machine?.phase === "ready";
}

/**
 * A run began: the camera flies onto the screen, unless it is there already, and the resident is
 * sent to the cabinet once more, so its own life waits until the session is long over.
 */
function beginSession(home: HomeStage, frame: ArcadeFrame): void {
  home.arcade.isOn = true;
  // A hop of an earlier session is over: it must not come again on the first frame.
  home.arcade.cue.kickAt = Number.NEGATIVE_INFINITY;
  frame.camera.showScreen(true);
  const clock = {
    time: frame.now,
    reducedMotion: frame.reducedMotion,
    winter: home.home?.winter === true,
  };
  sendResident(home.resident, frame.playerId, { place: "arcade" }, clock);
}

/**
 * Sets what the resident does: hop with every hop of the runner, and cheer or droop after a run
 * once the camera leaves the screen. Returns null when nothing of the game is to do.
 */
function cueResident(home: HomeStage, machine: ArcadeMachine, now: number): ResidentCue | null {
  const { arcade } = home;
  const { cue, verdict } = arcade;
  if (machine.phase === "play" && machine.run.jumps > arcade.jumps) cue.kickAt = now;
  // Only a run makes it hop: a hop of the last one must not come again later.
  if (!arcade.isOn) cue.kickAt = Number.NEGATIVE_INFINITY;
  arcade.jumps = machine.run.jumps;
  const age = now - verdict.startedAt;
  const isVerdict = machine.phase === "over" && !arcade.isOn && age < VERDICT_SECONDS * 1000;
  cue.beat = isVerdict ? verdict : null;
  // While the cabinet waits for the page or shows a score, the resident's own cheer there pauses:
  // it would follow a droop within seconds.
  const isThere = home.resident.moment.heading === "arcade";
  const isWaiting = readSession(home) !== "off" || (machine.phase === "over" && isThere);
  return isWaiting || isVerdict ? cue : null;
}

/** A run ended: whether the resident will cheer or droop. */
function judgeRun(home: HomeStage, machine: ArcadeMachine): void {
  home.arcade.verdict.key = machine.won || machine.isNewHigh ? "cheer" : "sad";
  home.arcade.verdict.startedAt = Number.POSITIVE_INFINITY;
}

/**
 * Moves the game one frame on, before the resident: the press of the page, the session, the run,
 * and what the resident does. Returns what the resident is to do, null while the game asks nothing
 * of it. The room shows the cabinet through the resident's scene.
 */
export function stepHomeArcade(home: HomeStage, frame: ArcadeFrame): ResidentCue | null {
  const { arcade, module, resident } = home;
  if (!module) return null;
  arcade.machine ??= module.createArcade(arcade.high, frame.now | 0);
  const { machine } = arcade;
  const press = arcade.pressed && readSession(home) !== "off";
  arcade.pressed = false;
  if (mustEnd(home, frame)) endSession(home, frame);
  arcade.leaving = false;
  const phase = machine.phase;
  module.stepArcade(machine, { press }, frame.seconds);
  if (machine.phase === "play" && phase !== "play") beginSession(home, frame);
  if (machine.phase === "over" && phase === "play") judgeRun(home, machine);
  resident.scene.arcade = machine;
  return cueResident(home, machine, frame.now);
}
