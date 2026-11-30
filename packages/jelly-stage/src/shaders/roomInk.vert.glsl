// Ink outline of the living room, vertex shader: pushes every vertex out along aOutline, which
// livingRoomInkShape.ts made the same for every vertex at one place, so the hull stays closed at
// hard edges and seams. The width is the jelly's, uWidth in jelly units, but at least a CSS pixel
// wide from far away and never wider than aCap.x, a share of the breadth of the part, so a rod
// stays a rod. A vertex at the bottom of a part goes no lower than aCap.z, just above what the part
// rests on, so the line where a foot meets the floor or the desk shows.
//
// For a part flush against a wall only the depth moves toward the camera, by aCap.y but at most two
// widths, as the cosmetics on the stage do (DEPTH_BIAS in cosmetic.ts): its hull would push into the
// wall and leave a gap between the part and its line. aCap.y stays below the part's thickness, so
// the back of a thin board never shows through its front.
//
// With SHEET the outline grows only from the open edges of a sheet, drawn from both sides: only its
// depth moves back, behind the sheet, so it shows around the sheet and over what lies farther back.

attribute vec3 aOutline;
attribute vec3 aInk;
// x: the widest the outline may get, y: how far it comes toward the camera, z: how low it may go.
attribute vec3 aCap;
uniform float uWidth;
// Two over the height of the drawing buffer, and drawing buffer pixels per CSS pixel.
uniform float uPixel;
uniform float uDensity;
varying vec3 vInk;

const float BODY_DEPTH = 2.0;
const float SHEET_DEPTH = 1.5;

void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  // How wide a CSS pixel is at this depth, in jelly units.
  float pixel = max(-view.z, 0.0) * uPixel * uDensity / projectionMatrix[1][1];
  float width = min(max(uWidth, pixel), aCap.x);
  vec3 pushed = position + aOutline * width;
  pushed.y = max(pushed.y, aCap.z);
  vec4 placed = modelViewMatrix * vec4(pushed, 1.0);
  gl_Position = projectionMatrix * placed;
#ifdef SHEET
  vec4 shifted = projectionMatrix * (placed - vec4(0.0, 0.0, SHEET_DEPTH * width, 0.0));
#else
  vec4 shifted = projectionMatrix * (placed + vec4(0.0, 0.0, min(BODY_DEPTH * width, aCap.y), 0.0));
#endif
  gl_Position.z = shifted.z / shifted.w * gl_Position.w;
  vInk = aInk;
}
