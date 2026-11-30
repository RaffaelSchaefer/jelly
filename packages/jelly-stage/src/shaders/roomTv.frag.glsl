// TV of the living room, fragment shader, after roomPixels.glsl: a little jump-and-run in pixels. A
// jelly hops over blocks that scroll past on a meadow, picks up the coins above them and counts
// them at the top, under a night sky with stars and hills that drift slower. With reduced motion the
// picture stops in the middle of a jump.

const vec2 GRID = vec2(64.0, 36.0);
// Rows of meadow, pixels from block to block, and pixels the world scrolls per second.
const float GROUND = 7.0;
const float SPACING = 26.0;
const float SPEED = 9.0;
// The left edge of the jelly, the share of a spacing it spends in the air, and how high it hops.
const float PLAYER = 12.0;
const float JUMP_SHARE = 0.42;
const float JUMP_HEIGHT = 9.0;
const float BLOCK = 3.0;
const float BLOCK_HEIGHT = 4.0;
const float COIN_HEIGHT = 13.0;

// How far the world has scrolled. Standing still it waits with a block right under the jelly.
float findScroll() {
  return mix(3.0 * SPACING - PLAYER - 2.5, uTime * SPEED, uLively);
}

// How high the jelly is: it jumps when a block reaches it, highest right over the block.
float findLift(float scroll) {
  float phase = fract((scroll + PLAYER + 2.5) / SPACING + JUMP_SHARE * 0.5);
  float air = phase / JUMP_SHARE;
  return air < 1.0 ? floor(4.0 * JUMP_HEIGHT * air * (1.0 - air)) : 0.0;
}

vec3 paintSky(vec2 cell, float scroll) {
  vec3 color = mix(mix(uBase, uColors[1], 0.3), uBase * 0.45, cell.y / GRID.y);
  float star = step(0.985, hash(vec2(cell.x + floor(scroll * 0.1), cell.y)));
  color = mix(color, vec3(0.9), star * step(GRID.y * 0.55, cell.y));
  float x = cell.x + floor(scroll * 0.4);
  float hill = GROUND + 4.0 + floor(3.0 * sin(x * 0.15) + 2.0 * sin(x * 0.07 + 1.3));
  return cell.y < hill ? mix(uBase, uColors[1], 0.35) * 0.7 : color;
}

vec3 paintMeadow(vec2 cell, float scroll) {
  if (cell.y >= GROUND - 1.0) return mix(uColors[0], vec3(1.0), 0.25);
  float checker = mod(floor((cell.x + scroll) / 2.0) + cell.y, 2.0);
  return uColors[0] * (0.45 + 0.12 * checker);
}

// A block, or a coin above it that waits until the jelly has passed it.
vec3 paintBlocks(vec3 color, vec2 cell, float scroll) {
  float place = cell.x + scroll;
  float inBlock = mod(place, SPACING);
  float top = GROUND + BLOCK_HEIGHT;
  if (inBlock < BLOCK && cell.y >= GROUND && cell.y < top) {
    return cell.y == top - 1.0 ? mix(uColors[2], vec3(1.0), 0.4) : uColors[2] * 0.8;
  }
  bool isCoin = inBlock >= 1.0 && inBlock < 2.0 && abs(cell.y - GROUND - COIN_HEIGHT) < 1.0;
  float passed = step(cell.x, PLAYER + 4.0);
  return isCoin && passed < 0.5 ? mix(uColors[2], vec3(1.0), 0.6) : color;
}

// The coins picked up so far, as a row at the top right that starts again after sixteen.
vec3 paintScore(vec3 color, vec2 cell, float scroll) {
  float coins = mod(floor((scroll + PLAYER + 3.0) / SPACING), 16.0);
  float slot = GRID.x - 3.0 - cell.x;
  bool isSlot = cell.y == GRID.y - 3.0 && slot >= 0.0 && mod(slot, 2.0) < 1.0;
  return isSlot && slot / 2.0 < coins ? mix(uColors[2], vec3(1.0), 0.5) : color;
}

void main() {
  vec2 grid = vUv * GRID;
  vec2 cell = floor(grid);
  float scroll = findScroll();
  vec3 color = cell.y < GROUND ? paintMeadow(cell, scroll) : paintSky(cell, scroll);
  color = paintBlocks(color, cell, scroll);
  color = paintScore(color, cell, scroll);
  float jelly = findJelly(cell - vec2(PLAYER, GROUND + findLift(scroll)));
  if (jelly > 0.0) color = jelly > 1.5 ? uBase * 0.3 : mix(uColors[1], vec3(1.0), 0.3);
  gl_FragColor = vec4(showPixels(color, grid), 1.0);
  #include <colorspace_fragment>
}
