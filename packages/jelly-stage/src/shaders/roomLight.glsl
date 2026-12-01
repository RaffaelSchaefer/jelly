// The light of the living room that changes slowly over a surface, shared by roomSurface.vert.glsl:
// computed once per vertex, which the merge made dense enough on floor and walls (livingRoom.ts
// subdivides long edges), so it costs next to nothing per pixel.
//
// A key light from the direction of the stage's sun shades in toon bands, under a lavender sky
// light that is lighter toward the open front and darker in the back corners and toward the top of
// the walls. Walls and floor darken where they meet. Lamp, TV, sign, arcade, monitors and PC add
// pools of colored light, the lamp breathes with its shade and the TV flickers with its picture.
//
// Defines from livingRoomMaterials.ts: LIGHT_COUNT, HALF_WIDTH, HALF_DEPTH, and SURFACE_WALL or
// SURFACE_FLOOR for walls and floor. uLively is 0 with reduced motion: then the light stays still.
// uNight is 1 while the floor lamp is off: the sky light gets darker and cooler, the screens, the
// fairy lights and the moon carry the room (livingRoomReactions.ts).

uniform float uTime;
uniform float uLively;
uniform float uNight;
uniform vec4 uLights[LIGHT_COUNT];
uniform vec3 uLightColors[LIGHT_COUNT];

// The key light, as the sun of the stage, and the sky light above and below.
const vec3 KEY = vec3(-0.4402, 0.7826, 0.4402);
const vec3 SKY = vec3(0.88, 0.85, 0.95);
const vec3 GROUND = vec3(0.6, 0.56, 0.8);
// The toon bands of the key light: in shade, half lit and lit.
const float SHADE = 0.7;
const float HALF_LIT = 0.86;
// How dark the back of the room and its back corners get, and the creases of walls and floor.
const float BACK_MOOD = 0.78;
const float CORNER_DARK = 0.16;
// No lamp hangs from the ceiling, so the walls darken toward their top.
const float HIGH_DARK = 0.16;
const float CREASE_DARK = 0.78;
const float CREASE_REACH = 1.2;
// Light reaches a little around the edge of what it shines on.
const float WRAP = 0.35;
// With the lamp off, the sky light keeps this much of itself, in a cooler color.
const vec3 NIGHT = vec3(0.3, 0.33, 0.52);
// The lamp breathes as its shade does in roomGlow.frag.glsl, the TV flickers with its picture.
const float BREATH_RATE = 0.12;
const float BREATH_DEPTH = 0.12;

#if !defined(SURFACE_WALL) && !defined(SURFACE_FLOOR)
#define SURFACE_THING
#endif

float findRamp(float key) {
  return SHADE + (HALF_LIT - SHADE) * smoothstep(-0.06, 0.06, key)
    + (1.0 - HALF_LIT) * smoothstep(0.3, 0.42, key);
}

// The sky light: lighter toward the open front, darker toward the back wall, most in the back
// corners, and toward the top of the walls.
vec3 findSky(vec3 p, vec3 n) {
  float front = smoothstep(-HALF_DEPTH, HALF_DEPTH * 0.5, p.z);
  float side = smoothstep(HALF_WIDTH - 3.0, HALF_WIDTH, abs(p.x));
  float back = 1.0 - smoothstep(-HALF_DEPTH, -HALF_DEPTH + 3.5, p.z);
  float high = smoothstep(1.5, 6.5, p.y);
  float mood = mix(BACK_MOOD, 1.0, front) * (1.0 - CORNER_DARK * side * back) * (1.0 - HIGH_DARK * high);
  return mix(GROUND, SKY, n.y * 0.5 + 0.5) * mood * mix(vec3(1.0), NIGHT, uNight);
}

#ifndef SURFACE_THING
// Darker where walls and floor meet: the distance to each of them counts only on surfaces across.
float findCrease(vec3 p, vec3 n) {
  float toFloor = mix(p.y, 100.0, abs(n.y));
  float toSide = mix(HALF_WIDTH - abs(p.x), 100.0, abs(n.x));
  float toBack = mix(p.z + HALF_DEPTH, 100.0, abs(n.z));
  float near = max(min(toFloor, min(toSide, toBack)), 0.0);
  return mix(CREASE_DARK, 1.0, smoothstep(0.0, CREASE_REACH, near));
}
#endif

// The pools of the lights, each with a soft toon edge around a smooth middle, so it reads from far.
vec3 shineLights(vec3 p, vec3 n) {
  float breath = 1.0 + sin(6.2831853 * uTime * BREATH_RATE) * BREATH_DEPTH * uLively;
  float flicker = 1.0 + uLively * (0.1 * sin(uTime * 1.7) + 0.07 * sin(uTime * 4.3 + 1.0)
    + 0.05 * sin(uTime * 9.1 + 2.0));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < LIGHT_COUNT; i++) {
    vec3 toLight = uLights[i].xyz - p;
    float distance2 = max(dot(toLight, toLight), 1e-4);
    float reach2 = uLights[i].w * uLights[i].w;
    if (distance2 >= reach2) continue;
    float fade = 1.0 - distance2 / reach2;
    float wrap = clamp((dot(n, toLight * inversesqrt(distance2)) + WRAP) / (1.0 + WRAP), 0.0, 1.0);
    float pulse = i == 0 ? breath : i == 1 ? flicker : 1.0;
    float pool = fade * fade;
    pool = 0.5 * smoothstep(0.03, 0.14, pool) + 0.5 * pool;
    sum += uLightColors[i] * (pool * wrap * pulse);
  }
  return sum;
}
