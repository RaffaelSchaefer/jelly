/**
 * Which place of the living room the marker shows (`homeMarker.ts`), as a rule without three.js: the
 * place under the pointer, as an offer, or else the place the page sent the resident to, as its
 * target until it got there, the way the pointer marks the goal of a trip on the map of the LAN.
 * One marker at a time, none over the place the resident already sits at, and none while a game of
 * the arcade or the camera at its screen has the picture.
 *
 * @module
 */

import type { HomePlaceKey } from "./livingRoomPlaces.ts";

/** What decides the marker in a frame. */
export interface MarkScene {
  /** The place under the pointer, null for none. */
  hovered: HomePlaceKey | null;
  /** The place a wish of the page sends the resident to, null for none or the rug. */
  wished: HomePlaceKey | null;
  /** The place the resident is at, once it got there. */
  place: HomePlaceKey | null;
  /** A game runs, or the camera looks at the screen of the arcade. */
  isPlaying: boolean;
}

/** Returns the place the marker shows, null for none. */
export function chooseMark(scene: MarkScene): HomePlaceKey | null {
  const { hovered, wished, place } = scene;
  if (scene.isPlaying) return null;
  if (hovered && hovered !== place) return hovered;
  return wished && wished !== place ? wished : null;
}
