// Self-lit parts of the living room, vertex shader: passes the place in the room, the place on a
// screen and what the merge of the model baked into every vertex on: the color of its material and a
// seed per object. glTF counts v from the top, the screens draw with v up.

attribute vec3 aColor;
attribute float aSeed;
varying vec3 vWorld;
varying vec2 vUv;
varying vec3 vColor;
varying float vSeed;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vUv = vec2(uv.x, 1.0 - uv.y);
  vColor = aColor;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * world;
}
