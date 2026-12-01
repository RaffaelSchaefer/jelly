// Lit surfaces of the living room, fragment shader, after roomLight.glsl: an evening in a cosy
// gaming room, untouched by the lights of the stage. What changes slowly over a surface, the sky
// light and the pools of the lights, comes from the vertex shader. Here, per pixel: the toon bands
// of the key light, the moon shining in through the open part of the window with the shadow of its
// cross, on the walls the glow of the garland's bulbs as they twinkle and the LED frame of the TV
// washing the wall around it in the flowing glow colors. Parts finish like the cosmetics of the
// jelly: glossy ones catch a toon highlight and darken toward their rim, plush ones get a light,
// fluffy rim instead.
//
// Defines from livingRoomMaterials.ts besides those of roomLight.glsl: WINDOW_BAR, and as the
// surface asks for them USE_PICTURE, MOON, WALL_BULBS (their number), WALL_LEDS, INK_RING and
// ROOM_OPTIMIZED, which leaves only the picture and the light of the vertices.

uniform vec3 uColor;
// At night the fairy lights and the LED frame glow this much more on the walls.
const float NIGHT_GLOW = 0.9;
#ifdef USE_PICTURE
uniform sampler2D uPicture;
varying vec2 vUv;
#endif
varying vec3 vRoom;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vWorldNormal;
varying vec2 vFinish;
varying vec3 vSky;
varying vec3 vShine;

#ifdef MOON
uniform vec3 uWindowCenter;
uniform vec3 uWindowAcross;
uniform vec3 uWindowUp;
uniform vec4 uWindowSpan;
uniform vec2 uWindowBars;
uniform vec3 uMoonDirection;
uniform vec3 uMoonColor;
uniform vec3 uMoonBlockLow;
uniform vec3 uMoonBlockHigh;

#ifdef SURFACE_FLOOR
// Reports whether the way of the moonlight from the window to a place crosses the box of what
// stands under the window: then the couch keeps the floor behind it dark.
bool isMoonBlocked(vec3 p, float travel) {
  vec3 toward = -uMoonDirection;
  vec3 low = (uMoonBlockLow - p) / toward;
  vec3 high = (uMoonBlockHigh - p) / toward;
  vec3 near = min(low, high);
  vec3 far = max(low, high);
  float enter = max(max(near.x, near.y), near.z);
  float leave = min(min(far.x, far.y), far.z);
  return enter < leave && leave > 0.0 && enter < travel;
}
#endif

// 1 where the moon shines through the open panes onto a surface facing it. Its edges soften the
// farther the light has come from the window.
float findMoon(vec3 p, vec3 n) {
  float facing = dot(n, -uMoonDirection);
  if (facing <= 0.0) return 0.0;
  vec3 across = cross(uWindowAcross, uWindowUp);
  float travel = dot(p - uWindowCenter, across) / dot(uMoonDirection, across);
  if (travel <= 0.0) return 0.0;
#ifdef SURFACE_FLOOR
  if (isMoonBlocked(p, travel)) return 0.0;
#endif
  vec3 through = p - uMoonDirection * travel - uWindowCenter;
  vec2 at = vec2(dot(through, uWindowAcross), dot(through, uWindowUp));
  float soft = 0.03 + 0.03 * travel;
  vec2 low = smoothstep(uWindowSpan.xz - soft, uWindowSpan.xz + soft, at);
  vec2 high = 1.0 - smoothstep(uWindowSpan.yw - soft, uWindowSpan.yw + soft, at);
  vec2 bars = smoothstep(vec2(WINDOW_BAR - soft), vec2(WINDOW_BAR + soft), abs(at - uWindowBars));
  return low.x * low.y * high.x * high.y * bars.x * bars.y * facing;
}
#endif

#ifdef WALL_BULBS
uniform vec4 uBulbs[WALL_BULBS];
uniform vec3 uBulbColors[WALL_BULBS];
// The box around the garland, as far as the glow of its bulbs reaches.
uniform vec3 uBulbLow;
uniform vec3 uBulbHigh;
// As the bulbs twinkle in roomGlow.frag.glsl.
const float BLINK_RATE = 0.35;
const float STILL_LIGHT = 0.8;

// The glow of each bulb on the wall behind it, as bright as the bulb is lit right now.
vec3 shineBulbs(vec3 p) {
  vec3 sum = vec3(0.0);
  if (any(lessThan(p, uBulbLow)) || any(greaterThan(p, uBulbHigh))) return sum;
  for (int i = 0; i < WALL_BULBS; i++) {
    vec3 away = p - uBulbs[i].xyz;
    float halo = exp(-dot(away, away) * 5.0);
    float light = 0.5 + 0.5 * cos(6.2831853 * (uBulbs[i].w - uTime * BLINK_RATE));
    light = smoothstep(0.25, 0.75, mix(STILL_LIGHT, light, uLively));
    sum += uBulbColors[i] * (halo * (0.25 + light));
  }
  return sum * 0.6;
}
#endif

#ifdef WALL_LEDS
uniform vec3 uLedCenter;
uniform vec2 uLedHalf;
uniform vec3 uGlowColors[3];
// As the LEDs flow in roomGlow.frag.glsl.
const float WAVE_LENGTH = 6.0;
const float FLOW_SPEED = 0.15;

// The wall around the LED frame of the TV glows in the color of the nearest LEDs.
vec3 shineLeds(vec3 p) {
  vec2 q = abs(p.xy - uLedCenter.xy) - uLedHalf;
  float outside = max(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), 0.0);
  float glow = exp(-(outside + abs(p.z - uLedCenter.z)) * 2.2);
  float place = fract((p.x + p.y + p.z) / WAVE_LENGTH - uTime * FLOW_SPEED * uLively) * 3.0;
  vec3 color = place < 1.0
    ? mix(uGlowColors[0], uGlowColors[1], place)
    : place < 2.0
      ? mix(uGlowColors[1], uGlowColors[2], place - 1.0)
      : mix(uGlowColors[2], uGlowColors[0], place - 2.0);
  return color * glow * 0.5;
}
#endif

#if defined(SURFACE_THING) && !defined(ROOM_OPTIMIZED)
// Gloss and fluff, as on the cosmetics of the jelly (toon.frag.glsl), a little calmer.
vec3 finish(vec3 color, vec3 albedo) {
  vec3 view = normalize(cameraPosition - vWorld);
  vec3 normal = normalize(vWorldNormal);
  float facing = clamp(dot(normal, view), 0.0, 1.0);
  float gloss = vFinish.x;
  float fluff = vFinish.y;
  float spec = pow(max(dot(normal, normalize(KEY + view)), 0.0), 48.0);
  color += vec3(0.85, 0.92, 1.0) * smoothstep(0.4, 0.55, spec) * 0.35 * gloss;
  float rim = pow(1.0 - facing, 2.5);
  color = mix(color, albedo * 0.22, rim * mix(0.3, 0.75, gloss) * (1.0 - fluff));
  return color + mix(albedo, vec3(1.0), 0.45) * pow(1.0 - facing, 1.6) * 0.28 * fluff;
}
#endif

#ifdef INK_RING
// x and z of the middle of a round rug, its radius, and the ink of its edge.
uniform vec3 uRing;
uniform vec3 uRingInk;
const float RING_WIDTH = 0.05;
#endif

void main() {
  vec3 albedo = uColor;
#ifdef USE_PICTURE
  albedo *= texture2D(uPicture, vUv).rgb;
#endif
#ifdef ROOM_OPTIMIZED
  vec3 color = albedo * (vSky + vShine);
#else
  vec3 n = normalize(vNormal);
  vec3 light = vSky * findRamp(dot(n, KEY)) + vShine;
#ifdef MOON
  float moon = findMoon(vRoom, n);
  light += uMoonColor * moon;
#endif
#ifdef WALL_BULBS
  light += shineBulbs(vRoom) * (1.0 + NIGHT_GLOW * uNight);
#endif
#ifdef WALL_LEDS
  light += shineLeds(vRoom) * (1.0 + NIGHT_GLOW * uNight);
#endif
  vec3 color = albedo * light;
#ifdef MOON
  // Moonlight is cool even on warm colors: a little of it lies on top like a sheen.
  color += uMoonColor * moon * 0.3;
#endif
#ifdef SURFACE_THING
  color = finish(color, albedo);
#endif
#endif
#ifdef INK_RING
  float reach = length(vRoom.xz - uRing.xy);
  float edge = fwidth(reach);
  color = mix(color, uRingInk, smoothstep(uRing.z - RING_WIDTH - edge, uRing.z - RING_WIDTH + edge, reach));
#endif
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
