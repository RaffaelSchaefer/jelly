// Die Glüh-Aura schmiegt sich an Kopf und Körper. Die Leuchtaura hat eine goldene Korona.
uniform vec3 uTint;
uniform float uTime;
uniform float uBright;
varying vec2 vPoint;

float sparkle(vec2 p, float size) {
  vec2 q = abs(p) / size;
  float rays = sqrt(q.x) + sqrt(q.y * 0.72);
  return 1.0 - smoothstep(0.78, 1.22, rays);
}

void main() {
  vec2 p = vPoint;
  float head = length(p - vec2(0.0, 0.63)) - 0.67;
  float body = length((p + vec2(0.0, 0.52)) * vec2(0.85, 1.12)) - 0.76;
  float join = max(0.4 - abs(body - head), 0.0);
  float d = max(0.0, min(body, head) - join * join / 1.6);
  float breath = 0.5 + 0.5 * sin(uTime * 2.2);
  float falloff = d / (0.28 + 0.04 * breath + 0.09 * uBright);
  float halo = exp(-falloff * falloff);
  float edge = exp(-d * 14.0);
  float stars = sparkle(p - vec2(-0.88, 0.65), 0.08 + 0.04 * breath)
              + sparkle(p - vec2(0.76, 0.99), 0.125 - 0.04 * breath)
              + sparkle(p - vec2(1.05, -0.07), 0.065);
  vec3 tint = mix(uTint, vec3(1.0, 0.44, 0.07), uBright);
  vec3 color = mix(tint, vec3(1.0, 0.99, 0.9), min(1.0, stars + 0.72 * edge));
  float alpha = min(1.0, halo * (0.52 + uBright * 0.21) + 0.32 * edge + stars);
  gl_FragColor = vec4(color, alpha * smoothstep(-1.49, -1.02, p.y));
  #include <colorspace_fragment>
}
