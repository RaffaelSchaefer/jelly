/**
 * Ein Lichtsaum hinter dem Jelly. Pro Träger eine Fläche, die sich zur Kamera dreht. Die Bühne
 * zeichnet beim Hervorheben ihr eigenes Licht und lässt den Saum kurz weg.
 *
 * @module
 */
import {
  Color,
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
} from "three";

import type { Jelly } from "./jelly.ts";

import fragmentShader from "./shaders/aura.frag.glsl?raw";
import vertexShader from "./shaders/aura.vert.glsl?raw";

const PLANE = new PlaneGeometry(3.6, 3.8);

/** Eine Fläche für beide Auren. Wie beim Körper bleibt die Reihenfolge der Jellies erhalten. */
function createHalo(tint: string) {
  const mesh = new Mesh(
    PLANE,
    new ShaderMaterial({
      uniforms: {
        uTint: { value: new Color(tint) },
        uTime: { value: 0 },
        uBright: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneMinusSrcAlphaFactor,
      depthWrite: false,
    }),
  );
  mesh.renderOrder = -1;
  return mesh;
}

/** Baut die Aura erst beim Anlegen. Beim Ablegen verschwindet auch ihr Zeichenaufruf. */
export function updateAura(jelly: Jelly, key: string | undefined, time: number) {
  if (key !== "glow-aura" && key !== "highlight-aura") {
    if (jelly.aura) jelly.aura.visible = false;
    return;
  }
  if (!jelly.aura) {
    jelly.aura = createHalo(jelly.auraColor);
    jelly.root.add(jelly.aura);
  }
  const { material } = jelly.aura;
  jelly.aura.visible = true;
  material.uniforms.uTime!.value = time;
  material.uniforms.uBright!.value = Number(key === "highlight-aura");
}
