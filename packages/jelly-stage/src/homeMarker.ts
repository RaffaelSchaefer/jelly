/**
 * The marker of a place at home: a glowing ring lying exactly where the resident will be, on the
 * cushion it sinks into or on the floor where it stands (`mark` of `livingRoomPlaces.ts`). It
 * offers the place under the pointer and, after a click or a tap, stays on the target until the
 * resident got there (`homeMark.ts` decides which). It looks like the other marks of the stage, the
 * ring under a jelly under the pointer (`hoverRing.ts`) and the pointer at the goal of a trip
 * (`pointer.ts`): in the glow color of the resident, with a ring of its ink, breathing and sending a
 * ripple, still with reduced motion. One mesh, one draw call while it shows, and the optimized mode
 * keeps it: it is feedback, not decoration.
 *
 * @module
 */

import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from "three";

import type { HomePlaceKey } from "./livingRoomPlaces.ts";

import { ROOM_PLACES } from "./livingRoomPlaces.ts";
import { findPalette } from "./palette.ts";
import { VENUE_TIME } from "./props.ts";
import fragmentShader from "./shaders/homeMarker.frag.glsl?raw";
import vertexShader from "./shaders/homeMarker.vert.glsl?raw";

/**
 * In jelly units: the ring lies a little inside the width of a jelly, the square around it holds its
 * glow. Toward the camera it pulls this far for the depth test.
 */
const RING = { radius: 0.62, half: 1.05, depthPull: 0.55 };
/** How fast the marker grows in and fades away, per second. */
const GROW_RATE = 12;
/** Below this the marker is not drawn anymore. */
const GONE = 0.01;
/** After the room and the jellies, so it lies over the cushion and blends over a jelly in front. */
const MARKER_ORDER = 10;

/** The uniforms of the marker. */
interface MarkerUniforms {
  uTime: { value: number };
  uLively: { value: number };
  uPresence: { value: number };
  uGlow: { value: Color };
  uInk: { value: Color };
}

/** The marker and the place it shows. */
export interface HomeMarker {
  mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  uniforms: MarkerUniforms;
  /** The place it shows or fades away from, null for none. */
  place: HomePlaceKey | null;
  /** 0 is gone, 1 is fully there. */
  presence: number;
  /** The jelly color it is painted in. */
  color: string;
}

/** What {@link updateHomeMarker} needs for a frame. */
export interface HomeMarkerFrame {
  /** The place to mark, null for none (`chooseMark` of `homeMark.ts`). */
  place: HomePlaceKey | null;
  /** The color of the resident. */
  color: string;
  seconds: number;
  reducedMotion: boolean;
}

/** Creates the marker, invisible at first. Its mesh belongs into the scene. */
export function createHomeMarker(): HomeMarker {
  const geometry = new PlaneGeometry(2 * RING.half, 2 * RING.half).rotateX(-Math.PI / 2);
  const uniforms: MarkerUniforms = {
    uTime: VENUE_TIME,
    uLively: { value: 1 },
    uPresence: { value: 0 },
    uGlow: { value: new Color() },
    uInk: { value: new Color() },
  };
  const material = new ShaderMaterial({
    defines: { RADIUS: RING.radius.toFixed(3), DEPTH_PULL: RING.depthPull.toFixed(3) },
    uniforms: { ...uniforms },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "home-marker";
  mesh.renderOrder = MARKER_ORDER;
  mesh.visible = false;
  return { mesh, uniforms, place: null, presence: 0, color: "" };
}

/** Paints the marker like the resident. */
function paintMarker(marker: HomeMarker, color: string): void {
  if (marker.color === color) return;
  const palette = findPalette(color);
  marker.color = color;
  marker.uniforms.uGlow.value.set(palette.glow);
  marker.uniforms.uInk.value.set(palette.outline);
}

/** Moves the marker to its place, or lets it grow in there, or fade away where it was. */
export function updateHomeMarker(marker: HomeMarker, frame: HomeMarkerFrame): void {
  const { place } = frame;
  if (place && place !== marker.place) {
    marker.place = place;
    // A new place gets a marker that grows again, so the change shows.
    marker.presence = 0;
    const { x, y, z } = ROOM_PLACES[place].mark;
    marker.mesh.position.set(x, y, z);
  }
  const step = frame.reducedMotion ? 1 : 1 - Math.exp(-GROW_RATE * frame.seconds);
  marker.presence += ((place ? 1 : 0) - marker.presence) * step;
  if (!place && marker.presence < GONE) marker.place = null;
  marker.mesh.visible = marker.presence > GONE;
  if (!marker.mesh.visible) return;
  paintMarker(marker, frame.color);
  marker.uniforms.uPresence.value = marker.presence;
  marker.uniforms.uLively.value = frame.reducedMotion ? 0 : 1;
}
