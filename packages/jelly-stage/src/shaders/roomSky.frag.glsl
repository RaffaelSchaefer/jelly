// The night sky behind the window, fragment shader, after roomPixels.glsl: its own color, and while
// the resident looks out (uWatch, livingRoomReactions.ts), now and then a shooting star crosses it,
// a bright head with a fading tail. With reduced motion one stands still, halfway across. In winter
// (WINTER) snow falls in two depths in front of a soft hill of snow, and frost grows into the corners
// of the panes, all in pixels like the screens. With reduced motion the flakes stand still.

uniform float uWatch;

// A star every this many seconds, each across the sky in this many, this long in the sky's width.
const float STAR_EVERY = 8.0;
const float STAR_SECONDS = 1.3;
const float STAR_TRAVEL = 0.7;
const float TAIL = 0.22;
const vec3 STAR = vec3(1.0, 0.95, 0.82);

// The light of the shooting star at a point of the sky, 0 beside it.
float findShootingStar(vec2 uv) {
  float round = floor(uTime / STAR_EVERY);
  float share = mix(0.45, (uTime - round * STAR_EVERY) / STAR_SECONDS, uLively);
  if (share >= 1.0) return 0.0;
  vec2 from = vec2(0.1 + 0.45 * hash(vec2(round, 1.0)), 0.9 - 0.25 * hash(vec2(round, 2.0)));
  vec2 way = normalize(vec2(0.85, -0.5));
  vec2 head = from + way * share * STAR_TRAVEL;
  vec2 behind = head - uv;
  float along = dot(behind, way);
  float across = abs(behind.x * way.y - behind.y * way.x);
  float tail = step(0.0, along) * (1.0 - smoothstep(0.0, TAIL, along));
  float width = mix(0.012, 0.003, clamp(along / TAIL, 0.0, 1.0));
  return tail * (1.0 - smoothstep(width * 0.5, width, across)) * (1.0 - share * 0.6);
}

#ifdef WINTER
// Pixels across and up the sky, square on its 3 by 2.2 jelly units.
const vec2 SKY_GRID = vec2(80.0, 60.0);
// Where the cross of the window divides the sky into its panes (window_bar_v, window_bar_h).
const vec2 PANES = vec2(0.5, 0.56);
// How far the frost reaches into a pane from its corners, in pixels.
const float FROST_REACH = 10.0;
const vec3 FLAKE = vec3(0.93, 0.96, 1.0);
const vec3 SNOW = vec3(0.62, 0.68, 0.98);
const vec3 SNOW_RIM = vec3(0.86, 0.9, 1.0);
const vec3 FROST = vec3(0.84, 0.92, 1.0);
// The flakes stand here with reduced motion.
const float STILL_SNOW = 7.0;

// One depth of snow: every cell of `size` pixels holds a flake or none, falling `speed` pixels a
// second and swaying a little. Returns how much of the flake covers the pixel at `pixel`.
float findFlakes(vec2 pixel, float size, float speed, float radius, float time) {
  vec2 fallen = pixel + vec2(0.0, speed * time);
  vec2 cell = floor(fallen / size);
  if (hash(cell + 9.1) < 0.3) return 0.0;
  vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 3.7))) * size;
  at.x += 1.2 * sin(time * 0.9 + 6.2831853 * hash(cell + 5.3));
  return 1.0 - smoothstep(radius - 0.5, radius + 0.5, length(fallen - at));
}

// The top of the hill of snow at the bottom of the sky, as a share of its height.
float findHill(float across) {
  return 0.13 + 0.035 * sin(across * 7.0 + 1.1) + 0.02 * sin(across * 17.0 + 0.4);
}

// Frost in the corners of the four panes: thick in the corner, thinning to single crystals.
float findFrost(vec2 pixel) {
  vec2 pane = SKY_GRID * PANES;
  vec2 from = vec2(pixel.x < pane.x ? 0.0 : pane.x, pixel.y < pane.y ? 0.0 : pane.y);
  vec2 to = vec2(pixel.x < pane.x ? pane.x : SKY_GRID.x, pixel.y < pane.y ? pane.y : SKY_GRID.y);
  vec2 corner = min(pixel - from, to - pixel);
  float reach = length(corner) / FROST_REACH + 0.5 * (hash(floor(pixel) + 2.3) - 0.5);
  return 1.0 - smoothstep(0.5, 0.9, reach);
}

// Snow falls far behind the hill and near in front of it, frost lies on the glass.
vec3 paintWinter(vec3 color) {
  vec2 pixel = floor(vUv * SKY_GRID) + 0.5;
  float time = mix(STILL_SNOW, uTime, uLively);
  color = mix(color, FLAKE * 0.6, findFlakes(pixel, 7.0, 4.0, 0.6, time));
  float hill = findHill(pixel.x / SKY_GRID.x) * SKY_GRID.y;
  if (pixel.y < hill) {
    color = pixel.y > hill - 1.5 ? SNOW_RIM : mix(SNOW * 0.8, SNOW, pixel.y / hill);
  }
  color = mix(color, FLAKE, findFlakes(pixel, 13.0, 8.0, 1.2, time + 3.1));
  return mix(color, FROST, 0.85 * findFrost(pixel));
}
#endif

void main() {
  vec3 color = uBase + STAR * findShootingStar(vUv) * uWatch;
  #ifdef WINTER
  color = paintWinter(color);
  #endif
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
