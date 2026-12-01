/**
 * Renderer, camera and light of the 3D stage. The camera looks at the room from the front and
 * above and moves back until the whole room fits the screen (`cameraFit.ts`).
 *
 * @module
 */

import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Mesh,
} from "three";

import type { StageInsets } from "./insets.ts";
import type { ScreenSize } from "./lens.ts";
import type { FloorPoint, RoomSize, ScenePoint } from "./world.ts";

import { FAR_PLANE, FIELD_OF_VIEW_DEGREES, fitCamera, listHallPoints } from "./cameraFit.ts";
import { BACKGROUND_COLOR, createFloor, fitFloor } from "./floor.ts";

export { projectToScreen } from "./cameraFit.ts";

const NEAR_PLANE = 1;
const SKY_LIGHT = { sky: "#ffffff", ground: "#c7d3e0", intensity: 2.1 };
/** Same direction as the softbox the jelly shader reflects, so desks and jellies agree. */
const SUN = { color: "#ffffff", intensity: 1.3, direction: [-0.45, 0.8, 0.45] as const };

/**
 * How the camera was fitted last. The news camera turns and widens the camera, and with this it
 * puts it back exactly, also after the window changed its size meanwhile.
 */
export interface FittedView {
  fov: number;
  quaternion: Quaternion;
  /** A copy of the view offset that centers the room. */
  view: PerspectiveCamera["view"];
  /** The point the fitted camera looks at. */
  target: ScenePoint;
}

/** Everything that draws the stage. */
export interface StageScene {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  /** Where the camera stands when it shows the whole room. `zoom.ts` moves it from there. */
  home: Vector3;
  fitted: FittedView;
  floor: Mesh;
}

/** Where the stage is shown: its size in CSS pixels and how it is drawn there. */
export interface StageScreen {
  size: ScreenSize;
  /** The room fits between these bands. */
  insets: StageInsets;
  /** Drawing buffer pixels per CSS pixel. */
  pixelRatio: number;
  /** The fisheye the picture is shown through. */
  lensStrength: number;
}

/** Creates renderer, scene, camera, light and floor. The renderer draws into its own canvas. */
export function createStageScene(): StageScene {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  // Fiber does this for the app, plain three.js needs it set: the jelly shader expects both.
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  scene.background = new Color(BACKGROUND_COLOR);
  const sky = new HemisphereLight(SKY_LIGHT.sky, SKY_LIGHT.ground, SKY_LIGHT.intensity);
  const sun = new DirectionalLight(SUN.color, SUN.intensity);
  sun.position.set(...SUN.direction);
  const floor = createFloor();
  scene.add(sky, sun, floor);
  const camera = new PerspectiveCamera(FIELD_OF_VIEW_DEGREES, 1, NEAR_PLANE, FAR_PLANE);
  const fitted: FittedView = {
    fov: FIELD_OF_VIEW_DEGREES,
    quaternion: new Quaternion(),
    view: null,
    target: { x: 0, y: 0, z: 0 },
  };
  return { renderer, scene, camera, home: new Vector3(), fitted, floor };
}

/**
 * Fits renderer, floor and camera to a screen and a room. The camera keeps `points` on screen, by
 * default those of a hall of that size.
 */
export function resizeStageScene(
  stage: StageScene,
  screen: StageScreen,
  room: RoomSize,
  points: ScenePoint[] = listHallPoints(room),
): void {
  const { renderer, camera } = stage;
  const { size, pixelRatio } = screen;
  // The lens copies the picture into a texture, so it may not outgrow the largest one of the GPU.
  const largest = renderer.capabilities.maxTextureSize / Math.max(1, size.width, size.height);
  renderer.setPixelRatio(Math.min(pixelRatio, largest));
  renderer.setSize(size.width, size.height, false);
  fitFloor(stage.floor, room);
  // The fit measures the whole room, the next frame zooms in again.
  fitCamera(camera, screen, points);
  stage.home.copy(camera.position);
  stage.fitted = {
    fov: camera.fov,
    quaternion: camera.quaternion.clone(),
    view: camera.view && { ...camera.view },
    target: { x: 0, y: 0, z: 0 },
  };
}

/** Returns where the camera stands, seen from above. Idle jellies look there. */
export function findViewer(camera: PerspectiveCamera): FloorPoint {
  return { x: camera.position.x, z: camera.position.z };
}

/**
 * Reports whether a point lies in front of the camera. A point behind it projects to a wrong place
 * on the screen. The fitted camera has nothing of the room behind it, the news camera has.
 */
export function isInFront(camera: PerspectiveCamera, point: ScenePoint): boolean {
  const local = new Vector3(point.x, point.y, point.z).applyMatrix4(camera.matrixWorldInverse);
  return local.z < -camera.near;
}
