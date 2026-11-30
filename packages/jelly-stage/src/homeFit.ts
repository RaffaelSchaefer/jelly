/**
 * Fits the camera of a view to the room on show: the hall as the server measures it, or at home the
 * living room up to the top of its back wall (`listHomeFramePoints`).
 *
 * @module
 */

import type { Hall } from "./hall.ts";
import type { HomeStage } from "./homeStage.ts";
import type { StageScene, StageScreen } from "./scene.ts";

import { HOME_ROOM, listHomeFramePoints } from "./home.ts";
import { resizeStageScene } from "./scene.ts";

/** Fits the scene to the screen for the room on show. Before the first frame there is no screen. */
export function fitShownRoom(
  stage: StageScene,
  screen: StageScreen | null,
  shown: { home: HomeStage; hall: Pick<Hall, "size"> },
): void {
  if (!screen) return;
  if (shown.home.home) resizeStageScene(stage, screen, HOME_ROOM, listHomeFramePoints());
  else resizeStageScene(stage, screen, shown.hall.size);
}
