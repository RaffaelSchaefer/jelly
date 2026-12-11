// A fireplace on the TV in winter (WINTER), after roomPixels.glsl and before roomTv.frag.glsl: a
// brick fireplace on a stone hearth, two logs with glowing cracks on a bed of embers. While the
// resident watches (uPlay) flames flicker up from the logs and sparks rise. Otherwise only the embers
// glow in the dark, like a still picture of the fire. With reduced motion the flames stand still.

#ifdef WINTER
// The opening of the fireplace: its sides, the top of its arch, where the arch begins and how far
// up the stone hearth reaches, in pixels of the TV's grid.
const float OPENING_LEFT = 12.0;
const float OPENING_RIGHT = 52.0;
const float OPENING_TOP = 30.0;
const float ARCH = 7.0;
const float HEARTH = 3.0;
// The middle of the fire, where its flames begin, how tall and how wide they grow.
const float FIRE_MIDDLE = 32.0;
const float FIRE_BASE = 6.0;
const float FIRE_TALL = 22.0;
const float FIRE_HALF = 13.0;
const vec3 BRICK = vec3(0.4, 0.11, 0.09);
const vec3 MORTAR = vec3(0.16, 0.06, 0.07);
const vec3 SOOT = vec3(0.03, 0.015, 0.025);
const vec3 STONE = vec3(0.2, 0.18, 0.25);
const vec3 BARK = vec3(0.13, 0.05, 0.02);
const vec3 CUT_WOOD = vec3(0.75, 0.52, 0.28);
const vec3 EMBER = vec3(1.0, 0.3, 0.05);
const vec3 SPARK = vec3(1.0, 0.8, 0.4);
// The clock of the fire stands here with reduced motion.
const float STILL_FIRE = 2.3;

// Smooth noise from 0 to 1, for flames that lick rather than flicker pixel by pixel.
float smoothNoise(vec2 point) {
  vec2 corner = floor(point);
  vec2 share = fract(point);
  share = share * share * (3.0 - 2.0 * share);
  float low = mix(hash(corner), hash(corner + vec2(1.0, 0.0)), share.x);
  float high = mix(hash(corner + vec2(0.0, 1.0)), hash(corner + vec2(1.0, 1.0)), share.x);
  return mix(low, high, share.y);
}

// Whether a cell lies in the opening: a box with a round arch on top, above the hearth.
bool isOpening(vec2 cell) {
  vec2 middle = cell + 0.5;
  if (middle.x < OPENING_LEFT || middle.x > OPENING_RIGHT || middle.y < HEARTH) return false;
  float shoulder = OPENING_TOP - ARCH;
  if (middle.y < shoulder) return true;
  float halfWidth = (OPENING_RIGHT - OPENING_LEFT) / 2.0;
  vec2 arch = vec2((middle.x - FIRE_MIDDLE) / halfWidth, (middle.y - shoulder) / ARCH);
  return dot(arch, arch) < 1.0;
}

// How hot the fire is at a cell: hottest low in the middle, licking up in tongues. Above 0.2 it shows.
float findHeat(vec2 cell, float time) {
  float up = (cell.y + 0.5 - FIRE_BASE) / FIRE_TALL;
  if (up > 1.0) return 0.0;
  float across = (cell.x + 0.5 - FIRE_MIDDLE) / FIRE_HALF;
  float body = (1.0 - max(up, 0.0)) * (1.0 - across * across * (1.0 + 1.5 * max(up, 0.0)));
  float lick = 0.65 * smoothNoise(vec2(cell.x * 0.3, cell.y * 0.18 - time * 2.6));
  lick += 0.35 * smoothNoise(vec2(cell.x * 0.7, cell.y * 0.4 - time * 4.3));
  return body * 1.55 - lick * (0.3 + 0.75 * max(up, 0.0));
}

// The flame at a heat, in four steps from a dark red edge to a pale core.
vec3 paintFlame(vec3 color, float heat) {
  if (heat > 1.05) return vec3(1.0, 0.94, 0.7);
  if (heat > 0.72) return vec3(1.0, 0.74, 0.16);
  if (heat > 0.44) return vec3(1.0, 0.4, 0.06);
  if (heat > 0.2) return vec3(0.7, 0.1, 0.04);
  return color;
}

// The logs: a thick one across and a thinner one on top. 1 on bark, 2 on a cut end, 0 beside them.
float findLog(vec2 cell) {
  if (cell.y >= 3.0 && cell.y < 6.0 && cell.x >= 18.0 && cell.x < 46.0) {
    return cell.x == 18.0 || cell.x == 45.0 ? 2.0 : 1.0;
  }
  if (cell.y >= 6.0 && cell.y < 8.0 && cell.x >= 23.0 && cell.x < 41.0) {
    return cell.x == 23.0 || cell.x == 40.0 ? 2.0 : 1.0;
  }
  return 0.0;
}

// How bright the embers glow at a cell right now: each crack and coal breathes at its own pace.
float findGlow(vec2 cell, float time) {
  return 0.55 + 0.45 * smoothNoise(vec2(cell.x * 0.5 + hash(cell) * 3.0, time * 1.4));
}

// Bark with glowing cracks, or the light wood of a cut end with its rings.
vec3 paintLog(vec2 cell, float wood, float time) {
  if (wood > 1.5) return mod(cell.y, 2.0) < 1.0 ? CUT_WOOD : CUT_WOOD * 0.7;
  vec3 bark = BARK * (0.8 + 0.4 * hash(vec2(floor(cell.x / 3.0), cell.y)));
  return hash(cell + 4.2) > 0.7 ? EMBER * findGlow(cell, time) : bark;
}

// Sparks that rise from the fire and fade, a pixel each: how bright one is at a cell, 0 for none.
float findSparks(vec2 cell, float time) {
  for (int index = 0; index < 6; index++) {
    float seed = float(index);
    float rise = fract(time * (0.22 + 0.12 * hash(vec2(seed, 1.0))) + hash(vec2(seed, 2.0)));
    float side = (hash(vec2(seed, 3.0)) - 0.5) * 18.0 + 2.0 * sin(time * 1.7 + seed * 2.1);
    vec2 at = floor(vec2(FIRE_MIDDLE + side, FIRE_BASE + 5.0 + rise * 17.0));
    if (at == cell) return 1.0 - rise;
  }
  return 0.0;
}

// The fireplace around the opening: bricks in rows that shift by half a brick, lit by the fire.
vec3 paintBricks(vec2 cell, float light) {
  if (cell.y < HEARTH) return cell.y == HEARTH - 1.0 ? STONE * 1.3 : STONE * (0.8 + 0.2 * light);
  float row = floor(cell.y / 3.0);
  float shift = mod(row, 2.0) * 3.0;
  bool isMortar = mod(cell.y, 3.0) < 1.0 || mod(cell.x + shift, 6.0) < 1.0;
  vec3 brick = BRICK * (0.8 + 0.35 * hash(vec2(floor((cell.x + shift) / 6.0), row)));
  return (isMortar ? MORTAR : brick) * (0.75 + 0.5 * light);
}

// The whole picture: the fireplace, the glow of the fire in its opening, flames, logs and sparks.
// `play` lets the flames burn, at 0 only the embers glow and breathe.
vec3 paintFire(vec2 cell, float play) {
  float time = mix(STILL_FIRE, uTime, uLively);
  float flames = mix(STILL_FIRE, uTime, uLively * step(0.5, play));
  float flicker = 0.85 + 0.15 * smoothNoise(vec2(flames * 3.0, 0.5));
  float near = length((cell + 0.5 - vec2(FIRE_MIDDLE, FIRE_BASE)) / vec2(30.0, 24.0));
  float light = max(0.0, 1.0 - near) * (0.35 + 0.65 * play) * flicker;
  if (!isOpening(cell)) return paintBricks(cell, light);
  vec3 color = SOOT + EMBER * 0.22 * light;
  if (cell.y < HEARTH + 1.0) color = hash(cell + 1.7) > 0.45 ? EMBER * findGlow(cell, time) : BARK;
  color = paintFlame(color, findHeat(cell, flames) * play);
  float wood = findLog(cell);
  if (wood > 0.0) color = paintLog(cell, wood, time);
  float spark = findSparks(cell, flames) * play;
  return spark > 0.0 ? SPARK * (0.5 + 0.5 * spark) : color;
}
#endif
