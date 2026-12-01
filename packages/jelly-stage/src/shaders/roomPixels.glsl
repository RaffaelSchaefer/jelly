// Pixel art on the screens of the living room, shared by the TV, the monitors and the arcade: a
// hash, the three glow colors, a little jelly as a sprite and the look of a pixel screen. Screens
// glow by themselves, so no light and no tone mapping touch them.

uniform float uTime;
// 1 lets the screens play, 0 with reduced motion: then each shows a still picture.
uniform float uLively;
uniform vec3 uBase;
uniform vec3 uColors[3];
varying vec2 vUv;
varying float vSeed;

// The rows of a jelly of 8 by 7 pixels from the bottom, each a bit per pixel from the left: a round
// body, a little narrower at the head, and its eyes in the fifth row.
const int JELLY_ROWS[7] = int[7](126, 255, 255, 126, 126, 126, 60);
const int JELLY_EYES = 36;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

// One of the three glow colors, taking turns as the number counts up.
vec3 pickGlow(float index) {
  float pick = mod(floor(index), 3.0);
  return pick < 1.0 ? uColors[0] : pick < 2.0 ? uColors[1] : uColors[2];
}

// 1 on the body of the jelly, 2 on an eye, 0 beside it. `cell` counts pixels from its lower left.
float findJelly(vec2 cell) {
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= 8.0 || cell.y >= 7.0) return 0.0;
  int column = int(cell.x);
  int row = int(cell.y);
  if (((JELLY_ROWS[row] >> column) & 1) == 0) return 0.0;
  return row == 4 && ((JELLY_EYES >> column) & 1) == 1 ? 2.0 : 1.0;
}

// Darkens the border of every pixel a little, and the corners of the glass, like an old screen.
vec3 showPixels(vec3 color, vec2 grid) {
  vec2 inside = abs(fract(grid) - 0.5);
  float border = smoothstep(0.36, 0.5, max(inside.x, inside.y));
  float corner = smoothstep(0.45, 0.75, length(vUv - 0.5));
  return color * (1.0 - 0.22 * border) * (1.0 - 0.3 * corner);
}
