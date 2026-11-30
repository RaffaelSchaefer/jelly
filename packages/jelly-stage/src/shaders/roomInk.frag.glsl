// Ink outline of the living room, fragment shader: one color per part, a darker, more saturated
// shade of its own, from livingRoomInk.ts. Untouched by light and tone mapping, like the room.

varying vec3 vInk;

void main() {
  gl_FragColor = vec4(vInk, 1.0);
  #include <colorspace_fragment>
}
