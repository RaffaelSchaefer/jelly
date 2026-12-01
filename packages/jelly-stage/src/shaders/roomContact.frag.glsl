// Contact shadows of the living room, fragment shader: a rounded rectangle the size of a footprint
// that fades out at its border, as the soft shadows of shadow.frag.glsl do.

uniform vec3 uColor;
varying vec2 vLocal;
varying vec4 vShape;

void main() {
  vec2 size = vShape.xy;
  float radius = min(size.x, size.y) * 0.6;
  vec2 corner = abs(vLocal) - size + radius;
  float distance = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;
  float alpha = vShape.w * (1.0 - smoothstep(-vShape.z, vShape.z, distance));
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
