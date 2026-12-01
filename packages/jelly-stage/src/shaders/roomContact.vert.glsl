// Contact shadows of the living room, vertex shader: passes on where in its patch a corner lies and
// the shape of the patch, half its sides, the softness of its border and how dark it is. All patches
// of the room are one mesh, so each carries its shape in its corners.

attribute vec2 aLocal;
attribute vec4 aShape;
varying vec2 vLocal;
varying vec4 vShape;

void main() {
  vLocal = aLocal;
  vShape = aShape;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
