// Lit surfaces of the living room, vertex shader, after roomLight.glsl: computes the light that
// changes slowly over a surface once per vertex, the sky light with the creases of walls and floor
// and the pools of the lights, and passes on what the fragment shader still needs per pixel: the
// place and normal in the room, the same in the world for the view, the place on the picture and
// the finish of the part (gloss, fluff). The merged geometry lies in room space, every face drawn
// is a front face. With ROOM_OPTIMIZED the toon bands of the key light come per vertex too.

attribute vec2 aFinish;
varying vec3 vRoom;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vWorldNormal;
varying vec2 vFinish;
varying vec3 vSky;
varying vec3 vShine;
#ifdef USE_PICTURE
varying vec2 vUv;
#endif

void main() {
  vRoom = position;
  vNormal = normal;
  vSky = findSky(position, normal);
#ifndef SURFACE_THING
  vSky *= findCrease(position, normal);
#endif
#ifdef ROOM_OPTIMIZED
  vSky *= findRamp(dot(normal, KEY));
#endif
  vShine = shineLights(position, normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  // The room is only moved and scaled evenly, so the normal turns like the model.
  vWorldNormal = mat3(modelMatrix) * normal;
  vFinish = aFinish;
#ifdef USE_PICTURE
  vUv = uv;
#endif
  gl_Position = projectionMatrix * viewMatrix * world;
}
