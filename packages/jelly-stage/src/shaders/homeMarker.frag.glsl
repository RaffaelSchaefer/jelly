// The marker of a place at home, fragment shader: a ring of light in the glow color of the resident
// with a fine line of its ink around it, so it reads on the yellow couch, on the beanbags, on wood
// and at night alike, a soft pool of light inside, and, unless motion is reduced, a slow breath and
// a ripple running out from the middle to the ring, as the pointer at a trip's goal sends its own.
// It grows in from the middle with uPresence. RADIUS comes from homeMarker.ts, in jelly units.

uniform float uTime;
uniform float uLively;
uniform float uPresence;
uniform vec3 uGlow;
uniform vec3 uInk;
varying vec2 vLocal;

// Breaths and ripples per second.
const float BREATH_RATE = 0.8;
const float RIPPLE_RATE = 0.6;

// A soft line at `center`, 1 on the line and fading to 0 at about `width` away.
float softLine(float value, float center, float width) {
  float offset = (value - center) / width;
  return exp(-offset * offset);
}

void main() {
  float reach = length(vLocal) / max(uPresence, 0.001);
  float breath = mix(0.5, 0.5 + 0.5 * sin(uTime * BREATH_RATE * 6.2831853), uLively);
  float radius = RADIUS * (0.97 + 0.06 * breath);
  float line = softLine(reach, radius, 0.09);
  float ink = softLine(reach, radius + 0.15, 0.05);
  float pool = (1.0 - smoothstep(radius * 0.15, radius, reach)) * (0.36 + 0.14 * breath);
  float wave = fract(uTime * RIPPLE_RATE);
  float ripple = softLine(reach, radius * wave, 0.06) * (1.0 - wave) * 0.6 * uLively;
  float halo = softLine(reach, radius, 0.3) * 0.4;
  float light = min(1.0, line + pool + ripple + halo);
  vec3 color = mix(uGlow, vec3(1.0), 0.6 * line);
  color = mix(color, uInk, ink);
  float alpha = max(light, ink) * min(1.0, uPresence * 1.5);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
