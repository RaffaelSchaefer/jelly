// The night sky behind the window, fragment shader, after roomPixels.glsl: its own color, and while
// the resident looks out (uWatch, livingRoomReactions.ts), now and then a shooting star crosses it,
// a bright head with a fading tail. With reduced motion one stands still, halfway across.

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

void main() {
  vec3 color = uBase + STAR * findShootingStar(vUv) * uWatch;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
