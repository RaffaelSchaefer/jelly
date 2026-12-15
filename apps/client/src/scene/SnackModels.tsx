/**
 * Das Tablett in der Pet-Canvas. Die vier Modelle teilen sich den Toon-Shader der Cosmetics. Wird
 * mit GLB und Keksbild erst beim ersten Füttern geladen.
 *
 * @module
 */

import type { Jelly } from "@jelly/scene";
import type { MeshBasicMaterial, Camera, InstancedMesh } from "three";

import { createCosmetic, disposeCosmetic, loadModelParts } from "@jelly/scene";
import { useFrame, useThree } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import { Color, Object3D, SRGBColorSpace, TextureLoader, Vector3 } from "three";

import type { ScreenPoint } from "../pet";
import type { Feeding } from "../SnackTray";

import { biteAt, biteMouth, SNACKS, type Snack } from "../pet/feeding";
import crumbs from "./crumb.webp?inline";
import url from "./snacks.glb?url&inline";

/** Die GLB enthält keine Bilder. Texturen lädt nur das Image der App, nie ein Fetch. */
async function loadSnacks() {
  const [parts, picture] = await Promise.all([
    loadModelParts(url),
    new TextureLoader().loadAsync(crumbs).catch(() => null),
  ]);
  if (picture) {
    picture.colorSpace = SRGBColorSpace;
    picture.flipY = false;
    parts.get("cookie")!.userData.picture = picture;
  }
  return parts;
}

const models = loadSnacks();

/** Grundneigung und Kontur je Sorte. */
const LOOK = {
  berry: { tilt: 0.27, roll: -0.22, ink: "#831331" },
  melon: { tilt: -0.16, roll: 0.2, ink: "#562338" },
  donut: { tilt: -0.32, roll: 0.1, ink: "#7b2749" },
  cookie: { tilt: -0.19, roll: -0.24, ink: "#632f1c" },
};

/** Mund und Wangen werden in der Grundpose jedes Bild zurückgesetzt. */
function taste(jelly: Jelly, frame: ReturnType<typeof biteAt>, still: boolean) {
  const { face, head } = jelly;
  const mouth = biteMouth(frame, still);
  // Nach dem Schlucken übernimmt der Mund der Stimme.
  if (!frame.happy || still) {
    face.mouth.geometry = face.mouthShapes[mouth.shape];
    face.mouth.scale.set(mouth.width, mouth.height, 1);
  }
  head.position.y -= mouth.nod * 0.037;
  if (frame.eaten < 1) return;
  for (const eye of face.eyes) {
    eye.geometry = face.eyeShapes[frame.happy ? "happy" : "closed"];
    eye.scale.setScalar(1);
  }
  for (const cheek of face.cheeks) {
    cheek.visible = true;
    (cheek.material as MeshBasicMaterial).opacity = 0.66;
  }
}

/** Bildschirmkoordinaten der Canvas, die weit über das Fenster hinausragt. */
interface View {
  camera: Camera;
  rect: DOMRect;
  mouth: Vector3;
}

/** Ein Punkt in CSS-Pixeln auf einer Ebene drei Einheiten vor der Kamera. */
function place(node: Object3D, at: ScreenPoint, radius: number, view: View) {
  const { camera, rect } = view;
  const unit = 6 / (rect.height * camera.projectionMatrix.elements[5]);
  node.position.set(
    (at.x - rect.left - rect.width / 2) * unit,
    (rect.top + rect.height / 2 - at.y) * unit,
    -3,
  );
  node.position.applyMatrix4(camera.matrixWorld);
  node.scale.setScalar(radius * unit);
}

interface SnackScene {
  session: Feeding;
  view: View;
  frame: ReturnType<typeof biteAt> | null;
  still: boolean;
  now: number;
}

/** Nur der gewählte Snack verlässt das Tablett. */
function snackState(key: Snack["key"], { session, frame }: SnackScene, home: ScreenPoint) {
  const { drag, bite } = session;
  if (drag?.snack.key === key) {
    return { active: true, from: drag.moved ? drag.point : home, progress: 0, eaten: 0 };
  }
  if (bite?.snack.key === key && frame) {
    return { active: true, from: bite.start ?? home, progress: frame.travel, eaten: frame.eaten };
  }
  return { active: false, from: home, progress: 0, eaten: 0 };
}

/** Vom Knopf oder der Hand zum bewegten Mund. Zum Schluss verschwindet der Snack im Bissen. */
function poseSnack(node: Object3D, button: HTMLElement, key: Snack["key"], scene: SnackScene) {
  const { view, still, now } = scene;
  const rect = button.getBoundingClientRect();
  const home = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.36 };
  const { active, from, progress, eaten } = snackState(key, scene, home);
  const arc = Math.sin(progress * Math.PI);
  const x = from.x + (view.mouth.x - from.x) * progress;
  const y = from.y + (view.mouth.y - from.y) * progress - arc * rect.width * 0.4;
  const enlarged = active || (!still && button.matches(":hover, :focus-visible"));
  const radius = (enlarged ? 0.39 : 0.32) * rect.width * (1 - eaten);
  node.visible = radius > 0.1;
  if (!node.visible) return;
  place(node, { x, y }, radius, view);
  const { tilt, roll } = LOOK[key];
  const turn = still ? 0 : active ? 0.55 * arc : 0.13 * Math.sin(now / 840 + home.x);
  node.rotation.set(tilt, 0.23 + turn, roll + arc * 0.45);
}

/** Am geöffneten Mund landet der Snack ein wenig unter den Mundwinkeln. */
function mouthPoint(jelly: Jelly, view: View) {
  const { mouth, rect, camera } = view;
  jelly.face.mouth.localToWorld(mouth.set(0, 0.045, 0)).project(camera);
  mouth.x = rect.left + ((mouth.x + 1) * rect.width) / 2;
  mouth.y = rect.top + ((1 - mouth.y) * rect.height) / 2;
}

/** Saft, Streusel und Krümel fliegen kurz seitlich aus den Mundwinkeln. */
const FLECKS = {
  berry: ["#ff395b", "#ffba97", "#ffec9e"],
  melon: ["#ff7984", "#fc425d", "#ffefea"],
  donut: ["#ff6aa3", "#fff277", "#6debff"],
  cookie: ["#f1a154", "#723532", "#ffce83"],
};
const COUNT = 8;
const fleck = new Object3D();
const tint = new Color();

/** Alle Krümel in einem Aufruf. Der Bogen folgt dem Mund, solange der Kopf beim Kauen nickt. */
function scatter(mesh: InstancedMesh, { session, view, frame }: SnackScene) {
  mesh.visible = false;
  if (!frame || !session.bite) return;
  const key = session.bite.snack.key;
  const t = frame.chew / 470;
  if (t <= 0 || t >= 1) return;
  mesh.visible = true;
  const colors = FLECKS[key];
  for (let i = 0; i < COUNT; i++) {
    const side = i % 2 ? 1 : -1;
    const x = view.mouth.x + side * (7 + (32 + ((i * 13) % 39)) * t);
    const y = view.mouth.y + 102 * t * t - (23 + ((i * 31) % 75)) * t;
    place(fleck, { x, y }, (1 - t) * (2.6 + (i % 3)), view);
    fleck.scale.y *= key === "donut" ? 1.8 : 1.12;
    fleck.rotation.z = side * (i + t * 5);
    fleck.updateMatrix();
    mesh.setMatrixAt(i, fleck.matrix);
    mesh.setColorAt(i, tint.set(colors[i % colors.length]!));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor!.needsUpdate = true;
}

/** Materialien gehören der Sitzung. Die Geometrien und das Bild bleiben für das nächste Öffnen. */
function useSnacks(session: Feeding, still: boolean) {
  const parts = use(models);
  const invalidate = useThree((state) => state.invalidate);
  const snacks = useMemo(
    () =>
      SNACKS.map(({ key }) =>
        createCosmetic(parts.get(key)!, LOOK[key].ink, "sticker", { layer: 4, outline: 0.046 }),
      ),
    [parts],
  );
  useEffect(() => () => snacks.forEach(disposeCosmetic), [snacks]);
  useEffect(() => {
    session.loaded(true);
    session.redraw = still ? invalidate : undefined;
    invalidate();
    return () => {
      session.redraw = undefined;
    };
  }, [session, still, invalidate]);

  return snacks;
}

/** Die Szene liest Gesten direkt aus der Sitzung, das DOM nur für die Knopfpositionen. */
export default function SnackModels({
  jelly,
  session,
  still,
}: {
  jelly: Jelly;
  session: Feeding;
  still: boolean;
}) {
  const snacks = useSnacks(session, still);
  const flecks = useRef<InstancedMesh>(null);
  const mouth = useMemo(() => new Vector3(), []);

  useFrame(({ gl, camera }) => {
    const now = performance.now();
    const frame = session.bite ? biteAt(session.bite, now, still) : null;
    if (frame) taste(jelly, frame, still);
    if (session.drag?.moved) {
      jelly.face.mouth.geometry = jelly.face.mouthShapes.a;
      jelly.face.mouth.scale.set(1.7, 1.6, 1);
    }
    const view = { camera, mouth, rect: gl.domElement.getBoundingClientRect() };
    mouthPoint(jelly, view);
    const scene = { session, view, frame, still, now };
    if (flecks.current) scatter(flecks.current, scene);
    snacks.forEach((node, i) => {
      const button = session.tray?.children[i];
      if (!(button instanceof HTMLElement)) {
        node.visible = false;
        return;
      }
      poseSnack(node, button, SNACKS[i]!.key, scene);
    });
  });
  return (
    <>
      {still ? null : (
        <instancedMesh
          ref={flecks}
          args={[undefined, undefined, COUNT]}
          renderOrder={18}
          frustumCulled={false}
        >
          <icosahedronGeometry args={[1, 0]} />
          <meshBasicMaterial depthTest={false} depthWrite={false} toneMapped={false} />
        </instancedMesh>
      )}
      {snacks.map((node) => (
        <primitive object={node} key={node.uuid} />
      ))}
    </>
  );
}
