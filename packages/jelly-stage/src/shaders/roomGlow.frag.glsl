// Self-lit parts of the living room that move, fragment shader. A define picks the motion: TWINKLE
// lets the bulbs of the garland blink each at its own pace like the fairy lights of the lounge,
// SPARKLE the bulbs of the tree alike on a clock of their own, which runs faster while the resident
// sits at the tree, BREATHE lets the lamp swell and ebb slowly, FLOW runs the glow colors along LED strips and fans
// like the LEDs of the hall. uLively is 0 with reduced motion: then all of it stands still and evenly
// lit.

uniform float uTime;
// The clock of the tree's bulbs in seconds, see uTreeTime in livingRoomReactions.ts.
uniform float uTreeTime;
uniform float uLively;
// 1 while the floor lamp burns: its shade glows. Off, it keeps a little of its color.
uniform float uLamp;
uniform vec3 uColors[3];
varying vec3 vWorld;
varying vec3 vColor;
varying float vSeed;

// Rounds per second through dark and lit, as the twinkling bulbs of bulbs.ts, and how lit every bulb
// stays with reduced motion. A lit bulb shines this much whiter than its color, in winter (WINTER)
// less, so red and green stay the colors of Christmas.
const float BLINK_RATE = 0.35;
const float STILL_LIGHT = 0.8;
#ifdef WINTER
const float WHITE_SHINE = 0.12;
#else
const float WHITE_SHINE = 0.45;
#endif
// Breaths per second of the lamp, how far it swells and ebbs around its color, and how much of it
// stays when it is off.
const float BREATH_RATE = 0.12;
const float BREATH_DEPTH = 0.12;
const float SHADE_OFF = 0.32;
// Jelly units for one round through the three colors, and rounds per second.
const float WAVE_LENGTH = 6.0;
const float FLOW_SPEED = 0.15;

#if defined(TWINKLE) || defined(SPARKLE)
// A lit bulb shines almost white, a dark one keeps a little of its color, as in bulb.frag.glsl.
vec3 shine() {
  #ifdef SPARKLE
  float clock = uTreeTime;
  #else
  float clock = uTime;
  #endif
  float light = 0.5 + 0.5 * cos(6.2831853 * (vSeed - clock * BLINK_RATE));
  light = mix(STILL_LIGHT, light, uLively);
  return mix(vColor * 0.35, mix(vColor, vec3(1.0), WHITE_SHINE), smoothstep(0.25, 0.75, light));
}
#elif defined(BREATHE)
vec3 shine() {
  float breath = sin(6.2831853 * uTime * BREATH_RATE) * BREATH_DEPTH * uLively * uLamp;
  return vColor * (1.0 + breath) * mix(SHADE_OFF, 1.0, uLamp);
}
#else
// The color follows the place along the strip, so neighbouring strips show one wave.
vec3 shine() {
  float along = vWorld.x + vWorld.y + vWorld.z;
  float place = fract(along / WAVE_LENGTH - uTime * FLOW_SPEED * uLively) * 3.0;
  vec3 color = place < 1.0
    ? mix(uColors[0], uColors[1], place)
    : place < 2.0
      ? mix(uColors[1], uColors[2], place - 1.0)
      : mix(uColors[2], uColors[0], place - 2.0);
  // LEDs shine a little whiter than their color.
  return mix(color, vec3(1.0), 0.2);
}
#endif

void main() {
  gl_FragColor = vec4(shine(), 1.0);
  #include <colorspace_fragment>
}
