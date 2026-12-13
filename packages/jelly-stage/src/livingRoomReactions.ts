/**
 * How the living room answers its resident, only through uniforms: the floor lamp switches off and
 * on, and then the night carries the room (`uNight` in `roomLight.glsl`), the TV starts a game while
 * the resident sits facing it, the monitors get busy at the desk, the arcade leaves its attract mode,
 * a shooting star crosses the window while the resident looks out, and in winter the bulbs of the
 * tree sparkle faster while it sits in front of it. The game of the arcade, while
 * one runs, goes onto its screen (`livingRoomArcade.ts`). Nothing is built or moved for it, no draw
 * call is added. Every change eases in and out, with reduced motion it switches at once and the
 * screens show still pictures, all but a running game.
 *
 * @module
 */

import { Color } from "three";

import type { LivingRoomScene } from "./livingRoom.ts";
import type { RoomLighting } from "./livingRoomLights.ts";
import type { HomePlaceKey } from "./livingRoomPlaces.ts";

import { createArcadeUniforms, writeArcade, type ArcadeUniforms } from "./livingRoomArcade.ts";

/**
 * What the screens of the room and its lamp shade read, shared by all their materials. Only the
 * arcade's screen reads the game.
 */
export interface RoomUse extends ArcadeUniforms {
  /** 1 while the lamp burns, 0 when it is off, in between while it switches. */
  uLamp: { value: number };
  /** 1 while the TV plays a game, 0 for its idle picture. */
  uPlay: { value: number };
  /** 1 while somebody sits at the desk: the monitors type faster and shine brighter. */
  uBusy: { value: number };
  /** The clock the monitors type by, in seconds: it runs faster while they are busy. */
  uTypeTime: { value: number };
  /** 1 while somebody stands at the arcade: its attract mode gives way to a waiting player. */
  uPlayer: { value: number };
  /** 1 while somebody looks out of the window: now and then a shooting star crosses it. */
  uWatch: { value: number };
  /** 1 while somebody sits at the tree of December: its bulbs sparkle faster. */
  uTree: { value: number };
  /** The clock the bulbs of the tree sparkle by, in seconds: it runs faster while `uTree` is 1. */
  uTreeTime: { value: number };
}

/** Which screen, or the bulbs of the tree, a place wakes. A place missing here wakes none. */
const SCREEN_OF: Partial<Record<HomePlaceKey, keyof RoomUse>> = {
  couch: "uPlay",
  beanbag: "uPlay",
  pouf: "uPlay",
  chair: "uBusy",
  arcade: "uPlayer",
  window: "uWatch",
  tree: "uTree",
};
const SCREENS = ["uPlay", "uBusy", "uPlayer", "uWatch", "uTree"] as const;

/**
 * How fast a screen and the lamp follow, per second, how much faster the busy monitors type, and how
 * much faster the bulbs of the tree sparkle while the resident sits at it.
 */
const SCREEN_RATE = 3;
const LAMP_RATE = 5;
const BUSY_TYPING = 2.5;
const TREE_SPARKLE = 2.5;
/** At night the moon shines brighter through the window. */
const NIGHT_MOON = 1.5;
/** A longer pause than this, like a hidden tab, switches everything at once. */
const LONGEST_STEP = 0.25;

/** What the room keeps of its answers between frames. */
export interface RoomReactions {
  use: RoomUse;
  /** The lamp's own pool and the moonlight as built, to scale every frame. */
  lampColor: Color;
  moonColor: Color;
  /** The time of the last frame, null before the first. */
  lastTime: number | null;
}

/** The scene of a room nobody uses: the lamp on, every screen idle. */
const IDLE_SCENE: LivingRoomScene = { lampOn: true, place: null };

/** Creates the answers of a room in its idle state, remembering the colors of its light as built. */
export function createRoomReactions(lighting: RoomLighting): RoomReactions {
  const { uLightColors, uMoonColor } = lighting.uniforms;
  return {
    use: {
      uLamp: { value: 1 },
      uPlay: { value: 0 },
      uBusy: { value: 0 },
      uTypeTime: { value: 0 },
      uPlayer: { value: 0 },
      uWatch: { value: 0 },
      uTree: { value: 0 },
      uTreeTime: { value: 0 },
      ...createArcadeUniforms(),
    },
    lampColor: (uLightColors.value[0] ?? new Color()).clone(),
    moonColor: uMoonColor.value.clone(),
    lastTime: null,
  };
}

/** Moves a value toward its goal at a rate per second, or there at once with `step` 1. */
function ease(uniform: { value: number }, goal: number, step: number): void {
  uniform.value += (goal - uniform.value) * step;
}

/** Writes the lamp into the light of the room: its pool, the night and the moon. */
function applyLamp(reactions: RoomReactions, lighting: RoomLighting): void {
  const lamp = reactions.use.uLamp.value;
  const { uLightColors, uMoonColor, uNight } = lighting.uniforms;
  uLightColors.value[0]?.copy(reactions.lampColor).multiplyScalar(lamp);
  uNight.value = 1 - lamp;
  uMoonColor.value.copy(reactions.moonColor).multiplyScalar(1 + (NIGHT_MOON - 1) * (1 - lamp));
}

/**
 * Moves the answers of the room one frame on: the lamp, the screens, the typing clock of the
 * monitors and the game on the arcade. `time` is the clock of the venue in seconds.
 */
export function updateRoomReactions(
  reactions: RoomReactions,
  lighting: RoomLighting,
  frame: { time: number; reducedMotion: boolean; scene?: LivingRoomScene },
): void {
  const { use } = reactions;
  const scene = frame.scene ?? IDLE_SCENE;
  const seconds = Math.max(0, frame.time - (reactions.lastTime ?? frame.time));
  reactions.lastTime = frame.time;
  const isAtOnce = frame.reducedMotion || seconds > LONGEST_STEP;
  const used = scene.place ? SCREEN_OF[scene.place] : undefined;
  for (const screen of SCREENS) {
    const step = isAtOnce ? 1 : 1 - Math.exp(-SCREEN_RATE * seconds);
    ease(use[screen], screen === used ? 1 : 0, step);
  }
  ease(use.uLamp, scene.lampOn ? 1 : 0, isAtOnce ? 1 : 1 - Math.exp(-LAMP_RATE * seconds));
  if (!frame.reducedMotion) {
    use.uTypeTime.value += seconds * (1 + BUSY_TYPING * use.uBusy.value);
    use.uTreeTime.value += seconds * (1 + TREE_SPARKLE * use.uTree.value);
  }
  writeArcade(use, scene.arcade ?? null);
  applyLamp(reactions, lighting);
}
