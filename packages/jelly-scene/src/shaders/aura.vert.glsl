// Die Ebene bleibt auch im Duett und aus der Vogelperspektive der Kamera zugewandt.
varying vec2 vPoint;

void main() {
  vPoint = position.xy;
  vec2 scale = vec2(length(modelViewMatrix[0].xyz), length(modelViewMatrix[1].xyz));
  vec4 center = modelViewMatrix[3];
  center.xy += vPoint * scale;
  gl_Position = projectionMatrix * center;
}
