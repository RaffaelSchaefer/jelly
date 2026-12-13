/**
 * The materials of the living room: lit parts show the evening light of the room
 * (`livingRoomLights.ts`, `roomSurface.frag.glsl`) with their picture where they have one,
 * self-lit parts glow untouched by the lights and the tone mapping, and the screens play pixel art.
 * Like the props of the hall nothing of the room is tone mapped, so its colors stay as painted.
 * Everything that moves runs on the one clock of the venue, {@link VENUE_TIME}, and stands still
 * while `lively` is 0.
 *
 * @module
 */

import {
  Color,
  MeshBasicMaterial,
  ShaderMaterial,
  Vector3,
  type MeshStandardMaterial,
  type Texture,
} from "three";

import type { GlowMotion, RoomScreen } from "./livingRoomLayout.ts";
import type { RoomLighting } from "./livingRoomLights.ts";
import type { RoomUse } from "./livingRoomReactions.ts";

import { ARCADE_DEFINES } from "./livingRoomArcade.ts";
import { LIVING_ROOM } from "./livingRoomLayout.ts";
import { GLOW_COLORS, VENUE_TIME } from "./props.ts";
import arcadeFragmentShader from "./shaders/roomArcade.frag.glsl?raw";
import arcadeGameShader from "./shaders/roomArcadeGame.glsl?raw";
import glowFragmentShader from "./shaders/roomGlow.frag.glsl?raw";
import monitorFragmentShader from "./shaders/roomMonitor.frag.glsl?raw";
import skyFragmentShader from "./shaders/roomSky.frag.glsl?raw";
import pixelsShader from "./shaders/roomPixels.glsl?raw";
import lightShader from "./shaders/roomLight.glsl?raw";
import surfaceFragmentShader from "./shaders/roomSurface.frag.glsl?raw";
import surfaceVertexShader from "./shaders/roomSurface.vert.glsl?raw";
import tvFragmentShader from "./shaders/roomTv.frag.glsl?raw";
import tvFireShader from "./shaders/roomTvFire.glsl?raw";
import vertexShader from "./shaders/room.vert.glsl?raw";

/** 1 while the room moves, 0 with reduced motion. Every moving material of a room reads it. */
export interface Lively {
  value: number;
}

const SCREEN_SHADERS: Record<RoomScreen, string> = {
  // The fireplace of winter comes first: the TV shows it instead of its game then.
  tv: `${tvFireShader}\n${tvFragmentShader}`,
  monitor: monitorFragmentShader,
  // The game comes first: the screen of the cabinet shows it while one runs.
  arcade: `${arcadeGameShader}\n${arcadeFragmentShader}`,
  sky: skyFragmentShader,
};

const MOTION_DEFINES: Record<GlowMotion, string> = {
  twinkle: "TWINKLE",
  sparkle: "SPARKLE",
  breathe: "BREATHE",
  flow: "FLOW",
};

/** Returns the glow colors of the venue as new colors, one set per material. */
function listGlowColors(): Color[] {
  return GLOW_COLORS.map((color) => new Color(color));
}

/** What a lit surface is: the walls and the floor get the light of their creases, things a finish. */
export type SurfaceKind = "wall" | "floor" | "thing";

/** A round rug and the ink of its edge, in room space. */
export interface InkRing {
  x: number;
  z: number;
  radius: number;
  ink: Color;
}

/** What {@link createRoomSurface} needs. */
export interface RoomSurface {
  source: MeshStandardMaterial;
  picture: Texture | null;
  kind: SurfaceKind;
  /** A flat part above the floor writes no depth, so the shadows of the jellies show on it. */
  writesDepth: boolean;
  lighting: RoomLighting;
  lively: Lively;
  /** The lighter light of the optimized mode. */
  optimized: boolean;
  ring?: InkRing;
}

/** Half the width of a bar of the window's cross, in jelly units. */
const WINDOW_BAR = 0.07;

/** Returns the defines of a lit surface: what its shader computes. */
function listSurfaceDefines(surface: RoomSurface): Record<string, string> {
  const { kind, optimized, lighting } = surface;
  const defines: Record<string, string> = {
    LIGHT_COUNT: String(lighting.uniforms.uLights.value.length),
    HALF_WIDTH: (LIVING_ROOM.width / 2).toFixed(3),
    HALF_DEPTH: (LIVING_ROOM.depth / 2).toFixed(3),
    WINDOW_BAR: WINDOW_BAR.toFixed(3),
  };
  if (kind === "wall") defines.SURFACE_WALL = "";
  if (kind === "floor") defines.SURFACE_FLOOR = "";
  if (surface.picture) defines.USE_PICTURE = "";
  if (surface.ring) defines.INK_RING = "";
  if (optimized) {
    defines.ROOM_OPTIMIZED = "";
    return defines;
  }
  defines.MOON = "";
  if (kind === "wall" && lighting.defines.bulbs > 0) {
    defines.WALL_BULBS = String(lighting.defines.bulbs);
  }
  if (kind === "wall" && lighting.defines.hasLeds) defines.WALL_LEDS = "";
  return defines;
}

/**
 * Creates a lit surface of the room in the color of its material from the model and with its
 * picture, if it has one. Its light and every uniform of it are shared with the other surfaces.
 */
export function createRoomSurface(surface: RoomSurface): ShaderMaterial {
  const { ring } = surface;
  return new ShaderMaterial({
    defines: listSurfaceDefines(surface),
    uniforms: {
      ...surface.lighting.uniforms,
      uTime: VENUE_TIME,
      uLively: surface.lively,
      uColor: { value: surface.source.color.clone() },
      uPicture: { value: surface.picture },
      uRing: { value: new Vector3(ring?.x, ring?.z, ring?.radius) },
      uRingInk: { value: ring?.ink ?? new Color() },
    },
    vertexShader: `${lightShader}\n${surfaceVertexShader}`,
    fragmentShader: `${lightShader}\n${surfaceFragmentShader}`,
    depthWrite: surface.writesDepth,
    toneMapped: false,
  });
}

/** Creates a surface that glows steadily in the color of its material. */
export function createRoomGlow(source: MeshStandardMaterial): MeshBasicMaterial {
  return new MeshBasicMaterial({ color: source.color.clone(), toneMapped: false });
}

/** What the screens and the moving glows of a room share. */
export interface ScreenRoom {
  lively: Lively;
  use: RoomUse;
  /** Snow behind the window, a fire on the TV and snow in the game of the arcade. */
  winter: boolean;
}

/** The screens that look different in winter. The monitors stay as they are. */
const WINTRY_SCREENS: readonly RoomScreen[] = ["sky", "tv", "arcade"];

/** Returns the defines of a screen: the slots of the game on the arcade, and `WINTER` in winter. */
function listScreenDefines(screen: RoomScreen, winter: boolean): Record<string, string> {
  const defines: Record<string, string> = screen === "arcade" ? { ...ARCADE_DEFINES } : {};
  if (winter && WINTRY_SCREENS.includes(screen)) defines.WINTER = "";
  return defines;
}

/**
 * Creates the material of self-lit parts that move: they twinkle, breathe or let colors flow. The
 * shade of the lamp breathes only while the lamp burns (`use.uLamp`), the bulbs of the tree sparkle
 * on their own clock (`use.uTreeTime`). In winter the twinkling bulbs shine in their own colors
 * rather than whitish.
 */
export function createRoomMotion(motion: GlowMotion, room: ScreenRoom): ShaderMaterial {
  const defines: Record<string, string> = { [MOTION_DEFINES[motion]]: "" };
  if (room.winter && (motion === "twinkle" || motion === "sparkle")) defines.WINTER = "";
  return new ShaderMaterial({
    defines,
    uniforms: {
      uTime: VENUE_TIME,
      uTreeTime: room.use.uTreeTime,
      uLively: room.lively,
      uLamp: room.use.uLamp,
      uColors: { value: listGlowColors() },
    },
    vertexShader,
    fragmentShader: glowFragmentShader,
    toneMapped: false,
  });
}

/**
 * Creates the material of a screen that plays its own pixel art over the color of its material. It
 * answers the resident through `use` (`livingRoomReactions.ts`), the arcade with its game.
 */
export function createRoomScreen(
  screen: RoomScreen,
  source: MeshStandardMaterial,
  room: ScreenRoom,
): ShaderMaterial {
  return new ShaderMaterial({
    defines: listScreenDefines(screen, room.winter),
    uniforms: {
      ...room.use,
      uTime: VENUE_TIME,
      uLively: room.lively,
      uBase: { value: source.color.clone() },
      uColors: { value: listGlowColors() },
    },
    vertexShader,
    fragmentShader: `${pixelsShader}\n${SCREEN_SHADERS[screen]}`,
    toneMapped: false,
  });
}

/** Sets whether the room moves. Reduced motion stops it, evenly lit. */
export function setLively(lively: Lively, reducedMotion: boolean): void {
  lively.value = reducedMotion ? 0 : 1;
}
