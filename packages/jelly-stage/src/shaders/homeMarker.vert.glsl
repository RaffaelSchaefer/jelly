// The marker of a place at home, vertex shader: a square lying flat over the spot of the place. For
// the depth test only it comes DEPTH_PULL jelly units toward the camera, so the cushion it lies on
// and the rim of a beanbag do not cut into it, while anything standing clearly in front still hides
// it, as the outlines of the room do (roomInk.vert.glsl). DEPTH_PULL comes from homeMarker.ts.

varying vec2 vLocal;

void main() {
  vLocal = position.xz;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * view;
  vec4 pulled = projectionMatrix * (view + vec4(0.0, 0.0, DEPTH_PULL, 0.0));
  gl_Position.z = pulled.z / pulled.w * gl_Position.w;
}
