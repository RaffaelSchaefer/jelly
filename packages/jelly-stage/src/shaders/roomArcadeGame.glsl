// The game of the arcade cabinet, „Heimweg“, after roomPixels.glsl and before roomArcade.frag.glsl:
// the pixel jelly, seen from behind, hops home along a night road toward the house on the horizon,
// over the leftovers of the LAN, past street lamps, through stars. Everything comes from the state of
// the game (arcadeGame.ts, written by livingRoomArcade.ts), nothing from the clock, so the game moves
// also with reduced motion. Only blinking text and twinkling stars follow uLively. What the game
// shares with arcadeCourse.ts comes in as defines: THING_SLOTS, STAR_SLOTS and THING_HEIGHTS, so a
// leftover is drawn exactly as tall as it blocks. In winter (WINTER) snow lies beside the road and
// flakes fall over the night, only for the look: they stand still with reduced motion and never touch
// the game.

// Phase (0 nobody plays, 1 a run, 2 a run ended), seconds in it, points, best points.
uniform vec4 uGame;
// Height of the runner's feet, its way so far, how far the house is ahead, 1 when the run got home
// plus 2 when it beat the best.
uniform vec4 uRun;
// Leftovers: how far ahead of the runner, and their kind (THING_KINDS), -1 for none.
uniform vec2 uThings[THING_SLOTS];
// Stars: how far ahead, how high above the road, 1 while they hover.
uniform vec3 uStars[STAR_SLOTS];

const vec2 GRID = vec2(40.0, 30.0);
const float SCREEN_MIDDLE = 20.0;
// The row of the horizon, the row the runner's feet stand on, its left edge, and how far behind it
// the eye is, in pixels of the way: the road shrinks to half at that distance ahead.
const float HORIZON = 17.0;
const float RUNNER_ROW = 3.0;
const float RUNNER_LEFT = 16.0;
const float ROAD_NEAR = 12.0;
// Rows from the runner's feet up to the horizon, and half the road at the runner.
const float ROAD_ROWS = HORIZON - RUNNER_ROW;
const float ROAD_HALF = 10.0;
// Street lamps beside the road: every so many pixels of the way, this far out, this tall.
const float LAMP_EVERY = 30.0;
const float LAMP_SIDE = 14.0;
const float LAMP_TALL = 11.0;
// The house at the end of the road, as wide and tall as it is at the depth of the runner.
const vec2 HOUSE = vec2(36.0, 30.0);
// It never comes closer than this, so it still fits when the run gets home. Smaller than this many
// pixels, only its light shows.
const float HOUSE_NEAREST = 18.0;
const float HOUSE_LEAST = 4.0;
// How the leftovers look, wide and tall at the runner: cable, pizza, can, tower of cans.
const vec4 THING_WIDTHS = vec4(9.0, 8.0, 3.0, 3.0);
const vec4 THING_HEIGHT = THING_HEIGHTS;
const vec3 CARDBOARD = vec3(0.78, 0.53, 0.28);
const vec3 CABLE = vec3(0.16, 0.17, 0.26);
const vec3 TIN = vec3(0.82, 0.86, 0.92);
const vec3 WARM = vec3(1.0, 0.82, 0.42);
// The glyphs of the text, 3 by 5 pixels, a row of three bits per line from the top: 0 to 9, then
// A C D E H I K M R T U. O is the 0 and S the 5.
const int GLYPHS[21] = int[21](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29257, 31727,
  31695, 31725, 31015, 27502, 31207, 23533, 29847, 23469, 24429, 27565, 29842, 23407);
// The words, six glyphs each: AUTSCH, REKORD, DAHEIM, START.
const int WORDS[24] = int[24](10, 20, 19, 5, 11, 14, 18, 13, 16, 0, 18, 12, 12, 10, 14, 13, 15, 17,
  5, 19, 10, 18, 19, -1);
const int WORD_OUCH = 0;
const int WORD_RECORD = 1;
const int WORD_HOME = 2;
const int WORD_START = 3;

// How much something `ahead` pixels ahead of the runner shrinks: 1 at the runner, toward 0 far away.
float scaleAt(float ahead) {
  return ROAD_NEAR / max(ROAD_NEAR + ahead, 0.5);
}

// The row of the road at that depth.
float rowAt(float ahead) {
  return HORIZON - ROAD_ROWS * scaleAt(ahead);
}

// Where a cell lies in a box standing on the road `ahead`, `side` pixels beside its middle, `size`
// wide and tall at the runner: shares from its lower left corner, or -1 outside. Its corners snap
// to whole pixels, and it never shrinks below one.
vec2 findBox(vec2 cell, float ahead, float side, vec2 size) {
  float scale = scaleAt(ahead);
  vec2 extent = max(vec2(1.0), floor(size * scale + 0.5));
  float left = floor(SCREEN_MIDDLE + side * scale - extent.x / 2.0 + 0.5);
  float bottom = floor(rowAt(ahead) + 0.5);
  vec2 local = (cell - vec2(left, bottom)) / extent;
  bool isInside = local.x >= 0.0 && local.y >= 0.0 && local.x < 1.0 && local.y < 1.0;
  return isInside ? local : vec2(-1.0);
}

// 1 on a pixel of a glyph whose lower left corner is at `at`.
float findGlyph(vec2 cell, vec2 at, int glyph) {
  vec2 local = cell - at;
  if (glyph < 0 || local.x < 0.0 || local.y < 0.0 || local.x >= 3.0 || local.y >= 5.0) return 0.0;
  int bit = int(local.y) * 3 + 2 - int(local.x);
  return float((GLYPHS[glyph] >> bit) & 1);
}

// 1 on a pixel of a word of six glyphs, four pixels apart.
float findWord(vec2 cell, vec2 at, int word) {
  float index = floor((cell.x - at.x) / 4.0);
  if (index < 0.0 || index > 5.0) return 0.0;
  return findGlyph(cell, at + vec2(index * 4.0, 0.0), WORDS[word * 6 + int(index)]);
}

// 1 on a pixel of a number of `digits` digits, with its zeros in front, as cabinets count.
float findDigits(vec2 cell, vec2 at, float value, float digits) {
  float index = floor((cell.x - at.x) / 4.0);
  if (index < 0.0 || index > digits - 1.0) return 0.0;
  float largest = pow(10.0, digits) - 1.0;
  float digit = mod(floor(min(value, largest) / pow(10.0, digits - 1.0 - index) + 0.001), 10.0);
  return findGlyph(cell, at + vec2(index * 4.0, 0.0), int(digit));
}

// 1 on a pixel of a number of four digits.
float findNumber(vec2 cell, vec2 at, float value) {
  return findDigits(cell, at, value, 4.0);
}

// The night above the road: darker upward, a few stars, and the glow of the town on the horizon.
vec3 paintNight(vec2 cell) {
  float up = (cell.y - HORIZON) / (30.0 - HORIZON);
  vec3 color = mix(mix(uBase, uColors[1], 0.35) * 0.8, uBase * 0.3, up);
  float twinkle = mix(1.0, step(0.3, fract(uTime * 0.7 + hash(cell))), uLively);
  float star = step(0.965, hash(cell + 7.0)) * twinkle;
  return mix(color, vec3(0.85), star * step(1.0, cell.y - HORIZON));
}

// The road and the ground beside it. Its middle line and its edges run toward the runner.
vec3 paintRoad(vec2 cell, float way) {
  float scale = (HORIZON - cell.y - 0.5) / ROAD_ROWS;
  float ahead = ROAD_NEAR / max(scale, 0.01) - ROAD_NEAR;
  float side = abs(cell.x + 0.5 - SCREEN_MIDDLE) / scale;
  float stripe = step(0.5, fract((ahead + way) / 12.0));
  vec3 ground = mix(uBase * 0.45, uColors[0] * 0.22, 0.35 + 0.12 * stripe);
  #ifdef WINTER
  ground = mix(vec3(0.42, 0.46, 0.78), vec3(0.52, 0.56, 0.86), stripe);
  #endif
  if (side > ROAD_HALF + 1.0) return ground;
  if (side > ROAD_HALF - 1.0) return mix(uColors[0], vec3(1.0), 0.2) * 0.8;
  vec3 road = mix(uBase * 0.4, vec3(0.12, 0.1, 0.22), 0.5);
  bool isLine = side < 0.9 && stripe > 0.5;
  return isLine ? mix(road, vec3(0.9), 0.55) : road;
}

// The shadow of the runner on the road while it hops: narrower the higher it is.
vec3 paintShadow(vec3 color, vec2 cell) {
  float height = uRun.x;
  float reach = 3.0 - min(2.0, floor(height / 5.0));
  bool isShadow = height > 0.5 && cell.y == RUNNER_ROW && abs(cell.x + 0.5 - SCREEN_MIDDLE) < reach;
  return isShadow ? color * 0.45 : color;
}

// Paints `paint` where it lies nearer than whatever was nearest so far.
void layer(inout vec3 color, inout float nearest, float ahead, vec3 paint) {
  if (ahead >= nearest) return;
  nearest = ahead;
  color = paint;
}

// A leftover of the LAN, in its colors, at a share of its box.
vec3 paintThing(int kind, vec2 local, vec2 cell) {
  if (kind == 0) {
    bool isPlug = local.x > 0.85;
    bool isLoop = local.y > 0.5 && mod(cell.x, 2.0) < 1.0;
    return isPlug ? uColors[0] : (isLoop || local.y < 0.5 ? CABLE * 1.6 : CABLE);
  }
  if (kind == 1) {
    float box = floor(local.y * 3.0);
    bool isSeam = fract(local.y * 3.0) < 0.2 || local.x < 0.08;
    bool isStain = box == 2.0 && abs(local.x - 0.55) < 0.12;
    vec3 board = CARDBOARD * (0.85 + 0.08 * box);
    return isStain ? vec3(0.85, 0.25, 0.2) : (isSeam ? board * 0.7 : board);
  }
  float can = kind == 2 ? 0.0 : floor(local.y * 2.0);
  float within = kind == 2 ? local.y : fract(local.y * 2.0);
  vec3 tin = pickGlow(can + 2.0);
  return within > 0.78 ? TIN : (local.x < 0.34 ? mix(tin, vec3(1.0), 0.35) : tin);
}

// The leftovers on the road, each where it lies.
void paintThings(inout vec3 color, inout float nearest, vec2 cell) {
  for (int index = 0; index < THING_SLOTS; index++) {
    vec2 thing = uThings[index];
    int kind = int(thing.y + 0.5);
    if (thing.y < -0.5 || thing.x < -ROAD_NEAR + 1.0) continue;
    vec2 size = vec2(THING_WIDTHS[kind], THING_HEIGHT[kind]);
    vec2 local = findBox(cell, thing.x, 0.0, size);
    if (local.x >= 0.0) layer(color, nearest, thing.x, paintThing(kind, local, cell));
  }
}

// The stars over the road, a little cross each, a dot far away.
void paintStars(inout vec3 color, inout float nearest, vec2 cell) {
  for (int index = 0; index < STAR_SLOTS; index++) {
    vec3 star = uStars[index];
    if (star.z < 0.5 || star.x < -ROAD_NEAR + 1.0) continue;
    float scale = scaleAt(star.x);
    vec2 middle = floor(vec2(SCREEN_MIDDLE, rowAt(star.x) + star.y * scale) + 0.5);
    vec2 offset = abs(cell - middle);
    float arm = scale > 0.45 ? 1.0 : 0.0;
    bool isStar = offset.x + offset.y <= arm && max(offset.x, offset.y) <= arm;
    if (isStar) layer(color, nearest, star.x, offset.x + offset.y > 0.0 ? WARM : vec3(1.0));
  }
}

// The street lamps on both sides, which run toward the runner like the road.
void paintLamps(inout vec3 color, inout float nearest, vec2 cell, float way) {
  float passed = floor(way / LAMP_EVERY);
  for (int index = 0; index < 5; index++) {
    float ahead = (passed + float(index)) * LAMP_EVERY - way;
    if (ahead < -ROAD_NEAR + 2.0) continue;
    for (int side = -1; side <= 1; side += 2) {
      vec2 local = findBox(cell, ahead, float(side) * LAMP_SIDE, vec2(1.0, LAMP_TALL));
      bool isLight = local.y > 0.7;
      vec3 light = mix(pickGlow(passed + float(index) + float(side)), vec3(1.0), 0.3);
      if (local.x >= 0.0) layer(color, nearest, ahead, isLight ? light : uBase * 1.3);
    }
  }
}

// The house at the end of the way: a roof, walls, a lit window and the door. Far away only its
// light shows, a warm dot on the horizon.
void paintHouse(inout vec3 color, inout float nearest, vec2 cell) {
  float ahead = max(uRun.z, HOUSE_NEAREST);
  if (HOUSE.y * scaleAt(ahead) < HOUSE_LEAST) {
    bool isLight = cell == floor(vec2(SCREEN_MIDDLE, rowAt(ahead)) + 0.5);
    if (isLight) layer(color, nearest, ahead, WARM);
    return;
  }
  vec2 local = findBox(cell, ahead, 0.0, HOUSE);
  if (local.x < 0.0) return;
  bool isRoof = local.y > 0.6 && abs(local.x - 0.5) < (1.0 - local.y) * 1.25;
  bool isWall = local.y <= 0.6 && abs(local.x - 0.5) < 0.42;
  bool isDoor = abs(local.x - 0.5) < 0.09 && local.y < 0.32;
  bool isWindow = abs(abs(local.x - 0.5) - 0.24) < 0.08 && abs(local.y - 0.38) < 0.08;
  vec3 wall = mix(uColors[1], uBase, 0.35);
  vec3 paint = isRoof ? uColors[2] * 0.75 : (isDoor || isWindow ? WARM : wall);
  if (isRoof || isWall) layer(color, nearest, ahead, paint);
}

// The runner, the player's jelly from behind, hopping on the road. Lost, it lies flat. Home, it is
// inside.
void paintRunner(inout vec3 color, inout float nearest, vec2 cell) {
  bool isOver = uGame.x > 1.5;
  bool isHome = mod(uRun.w, 2.0) > 0.5;
  if (isOver && isHome) return;
  float lift = isOver ? 0.0 : floor(uRun.x + 0.5);
  vec2 local = cell - vec2(RUNNER_LEFT, RUNNER_ROW + lift);
  // Crashed, the sprite squashes to every other row, a little wider.
  if (isOver) local = vec2((local.x + 1.0) * 0.8, local.y * 2.0);
  // Seen from behind it has no eyes, only a lighter top.
  vec2 pixel = floor(local);
  vec3 body = mix(uColors[1], vec3(1.0), pixel.y > 4.5 ? 0.45 : 0.25);
  if (findJelly(pixel) > 0.0) layer(color, nearest, 0.0, body);
}

// The best score so far, HI and `digits` digits, at `at`.
float findBest(vec2 cell, vec2 at, float digits, out bool isHi) {
  isHi = findGlyph(cell, at, 14) + findGlyph(cell, at + vec2(4.0, 0.0), 15) > 0.0;
  return isHi ? 1.0 : findDigits(cell, at + vec2(9.0, 0.0), uGame.w, digits);
}

// The points at the top right, blinking in the glow colors after a new best. At the top left how
// far home is, as a line, and after a run the best score in its place.
vec3 paintScoreBar(vec3 color, vec2 cell) {
  bool isOver = uGame.x > 1.5;
  bool isRecord = isOver && uRun.w > 1.5;
  vec3 ink = isRecord ? pickGlow(floor(cell.x / 4.0) + floor(uGame.y * 3.0 * uLively)) : vec3(0.95);
  if (findNumber(cell, vec2(25.0, 24.0), uGame.z) > 0.0) return ink;
  // After a run the best takes the place of the line, in its own color, short while below 1000.
  bool isHi;
  float digits = uGame.w < 999.5 ? 3.0 : 4.0;
  if (isOver && findBest(cell, vec2(1.0, 24.0), digits, isHi) > 0.0) return uColors[2];
  float share = clamp(uRun.y / max(uRun.y + uRun.z, 1.0), 0.0, 1.0);
  bool isBar = !isOver && cell.y == 26.0 && cell.x >= 2.0 && cell.x <= 18.0;
  bool isDone = (cell.x - 2.0) / 16.0 <= share;
  if (isBar) return isDone ? mix(uColors[0], vec3(1.0), 0.3) : uBase * 0.9;
  return !isOver && cell == vec2(19.0, 26.0) ? WARM : color;
}

#ifdef WINTER
// The flakes stand here with reduced motion.
const float STILL_SNOW = 4.0;

// Snow falling over the world in two depths: slow dim flakes behind, quicker bright ones in front,
// a pixel each. Returns how bright a flake is at a cell, 0 beside them.
float findSnow(vec2 cell) {
  float time = mix(STILL_SNOW, uTime, uLively);
  float sway = floor(1.5 * sin(time * 0.8 + cell.y * 0.35));
  float far = step(0.975, hash(vec2(cell.x, cell.y + floor(time * 3.0)) + 11.0));
  float near = step(0.985, hash(vec2(cell.x + sway, cell.y + floor(time * 6.0)) + 23.0));
  return max(far * 0.55, near);
}
#endif

// The world of a run: night, road, lamps, house, leftovers, stars and the runner, nearest in front.
vec3 paintRun(vec2 cell) {
  float way = uRun.y;
  vec3 color = cell.y >= HORIZON ? paintNight(cell) : paintShadow(paintRoad(cell, way), cell);
  float nearest = 1.0e4;
  paintHouse(color, nearest, cell);
  paintLamps(color, nearest, cell, way);
  paintThings(color, nearest, cell);
  paintStars(color, nearest, cell);
  paintRunner(color, nearest, cell);
  #ifdef WINTER
  color = mix(color, vec3(0.95, 0.97, 1.0), findSnow(cell));
  #endif
  return color;
}

// After a run: a dark band with what happened, AUTSCH across the road or DAHEIM under the house. A
// new best shows REKORD in turns with it, and steadily with reduced motion.
vec3 paintVerdict(vec3 color, vec2 cell) {
  bool isHome = mod(uRun.w, 2.0) > 0.5;
  bool isRecord = uRun.w > 1.5;
  float bottom = isHome ? 3.0 : 14.0;
  if (cell.y < bottom - 1.0 || cell.y > bottom + 5.0) return color;
  float turn = mix(1.0, step(0.5, fract(uGame.y * 0.8)), uLively);
  bool isRecordShown = isRecord && turn > 0.5;
  int word = isRecordShown ? WORD_RECORD : (isHome ? WORD_HOME : WORD_OUCH);
  vec3 ink = isRecordShown ? pickGlow(floor(cell.x / 4.0)) : (isHome ? WARM : vec3(0.95));
  if (findWord(cell, vec2(9.0, bottom), word) > 0.0) return ink;
  return mix(color, uBase * 0.15, 0.8);
}

// The game while it runs or right after: the world, the points, and after the run its verdict.
vec3 paintGame(vec2 cell) {
  vec3 color = paintScoreBar(paintRun(cell), cell);
  return uGame.x > 1.5 ? paintVerdict(color, cell) : color;
}

// The best score at the top, HI and four digits, whenever the cabinet waits for a player.
vec3 paintBest(vec3 color, vec2 cell) {
  bool isHi;
  if (uGame.w < 0.5 || findBest(cell, vec2(10.0, 25.0), 4.0, isHi) < 0.5) return color;
  return isHi ? uColors[2] : vec3(0.9);
}

// START under a waiting player, blinking slowly, lit with reduced motion.
vec3 paintStartWord(vec3 color, vec2 cell, float time) {
  float blink = mix(1.0, step(0.35, fract(time * 0.6)), uLively);
  bool isWord = findWord(cell, vec2(10.0, 2.0), WORD_START) > 0.0;
  return isWord ? mix(color, mix(uColors[0], vec3(1.0), 0.4), blink) : color;
}
