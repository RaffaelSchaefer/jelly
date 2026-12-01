// Screen of the arcade cabinet, fragment shader, after roomPixels.glsl and roomArcadeGame.glsl. While
// nobody plays it shows its attract mode: stars fall behind the title JELLY in the glow colors, three
// jellies cross the screen as a conga line, PRESS START blinks at the bottom and the best score
// stands at the top. While the resident stands at the controls (uPlayer, livingRoomReactions.ts) a
// player waits instead: one jelly hops in the middle above a blinking START. Once a game runs
// (uGame), the screen belongs to it. With reduced motion the attract mode stands still.

uniform float uPlayer;

// The letters of the title, 3 by 5 pixels each, a row from the top per number, a bit per pixel
// with the leftmost highest: J, E, L, L, Y.
const int TITLE[25] = int[25](1, 1, 1, 5, 2, 7, 4, 6, 4, 7, 4, 4, 4, 4, 7, 4, 4, 4, 4, 7, 5, 5, 2, 2, 2);
const float TITLE_LEFT = 11.0;
const float TITLE_BOTTOM = 19.0;
const float LANE = 10.0;
// Pixels per second the jelly runs, and the pixels it takes from one edge back to the same edge.
const float RUN_SPEED = 7.0;
const float RUN_LOOP = 64.0;

// 1 on a letter of the title. Its color says which letter.
float findTitle(vec2 cell, out float letter) {
  vec2 local = cell - vec2(TITLE_LEFT, TITLE_BOTTOM);
  letter = floor(local.x / 4.0);
  float column = local.x - letter * 4.0;
  if (local.y < 0.0 || local.y >= 5.0 || letter < 0.0 || letter >= 5.0 || column >= 3.0) return 0.0;
  int row = int(letter) * 5 + 4 - int(local.y);
  return float((TITLE[row] >> (2 - int(column))) & 1);
}

// The conga line along the lane: three jellies in the glow colors, one behind the other.
vec3 paintConga(vec3 color, vec2 cell, float time) {
  float leader = mod(time * RUN_SPEED, RUN_LOOP) - 12.0;
  for (int index = 0; index < 3; index++) {
    float jelly = findJelly(cell - vec2(floor(leader) - 9.0 * float(index), LANE));
    if (jelly > 0.0) return jelly > 1.5 ? uBase * 0.3 : mix(uColors[index], vec3(1.0), 0.25);
  }
  return color;
}

// PRESS START as two words of blocks, blinking.
vec3 paintStart(vec3 color, vec2 cell, float time) {
  float column = cell.x - 12.0;
  bool isWord = column >= 0.0 && column < 17.0 && column != 5.0 && mod(column, 2.0) < 1.0;
  float blink = mix(1.0, step(0.45, fract(time * 0.8)), uLively);
  return isWord && cell.y == 4.0 ? mix(color, vec3(0.95), blink) : color;
}

// The jelly of the waiting player, hopping on the spot in the middle of the lane.
vec3 paintPlayer(vec3 color, vec2 cell, float time) {
  float hop = floor(abs(sin(time * 4.0)) * 3.0 * uLively);
  float jelly = findJelly(cell - vec2(16.0, LANE + hop));
  return jelly > 0.0 ? (jelly > 1.5 ? uBase * 0.3 : mix(uColors[1], vec3(1.0), 0.25)) : color;
}

// The cabinet while no game runs: its attract mode, or a player waiting at its controls.
vec3 paintWaiting(vec2 cell, float time) {
  float fall = floor(time * 5.0);
  float star = step(0.975, hash(vec2(cell.x, cell.y + fall)));
  vec3 color = mix(uBase * 0.3, vec3(0.75), star);
  float letter;
  if (findTitle(cell, letter) > 0.0) color = pickGlow(letter + floor(time * 1.5));
  if (uPlayer > 0.5) color = paintStartWord(paintPlayer(color, cell, time), cell, time);
  else color = paintStart(paintConga(color, cell, time), cell, time);
  return paintBest(color, cell);
}

void main() {
  vec2 grid = vUv * GRID;
  vec2 cell = floor(grid);
  float time = mix(5.4, uTime, uLively);
  vec3 color = uGame.x > 0.5 ? paintGame(cell) : paintWaiting(cell, time);
  gl_FragColor = vec4(showPixels(color, grid), 1.0);
  #include <colorspace_fragment>
}
