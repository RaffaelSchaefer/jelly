import assert from "node:assert/strict";
import { test } from "node:test";

import { Color, Vector3 } from "three";

import type { LivingRoomScene } from "./livingRoom.ts";
import type { RoomLighting } from "./livingRoomLights.ts";

import { createRoomReactions, updateRoomReactions } from "./livingRoomReactions.ts";

/** Just the light the answers of the room change: the lamp's pool, the night and the moon. */
function createLighting(): RoomLighting {
  const uniforms = {
    uLightColors: { value: [new Color(1, 1, 1)] },
    uMoonColor: { value: new Color(0.5, 0.5, 1) },
    uNight: { value: 0 },
    uWindowCenter: { value: new Vector3() },
  };
  return { uniforms, defines: { bulbs: 0, hasLeds: false } } as unknown as RoomLighting;
}

/** Plays ten seconds of frames at 60 per second and returns how far the clock of the tree ran. */
function runTree(scene: LivingRoomScene, reducedMotion: boolean): number {
  const lighting = createLighting();
  const reactions = createRoomReactions(lighting);
  for (let frame = 0; frame <= 600; frame++) {
    updateRoomReactions(reactions, lighting, { time: frame / 60, reducedMotion, scene });
  }
  return reactions.use.uTreeTime.value;
}

test("the bulbs of the tree sparkle faster while the resident sits at it, and stand still", () => {
  const away = runTree({ lampOn: true, place: "couch" }, false);
  const there = runTree({ lampOn: true, place: "tree" }, false);
  assert.ok(Math.abs(away - 10) < 1e-6, `away the clock ran ${away} seconds`);
  assert.ok(there > 3 * away, `at the tree the clock ran ${there} seconds`);
  assert.equal(runTree({ lampOn: true, place: "tree" }, true), 0);
});
