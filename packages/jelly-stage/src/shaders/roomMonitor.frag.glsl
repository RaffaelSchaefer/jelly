// Monitors of the gaming desk, fragment shader, after roomPixels.glsl: lines appear one after the
// other at the bottom, are typed out and push the older ones up, under a title bar. By its seed a
// monitor shows code with a blinking cursor or a chat with bubbles left and right. They type by their
// own clock, uTypeTime, which runs faster while the resident sits at the desk, and then they shine
// brighter (uBusy, livingRoomReactions.ts). With reduced motion the lines stand still.

uniform float uTypeTime;
uniform float uBusy;

// Lines and characters on the screen, the share of the height the title bar takes, lines per second.
const float LINES = 11.0;
const float COLUMNS = 46.0;
const float BAR = 0.09;
const float RATE = 0.55;
// How long a new line slides in, as a share of its turn, and how much brighter busy monitors shine.
const float SLIDE = 0.2;
const float BUSY_GLOW = 0.3;

// 1 on the glyph of a character: a short bar with air around it, so a row reads as text.
float findGlyph(vec2 inCell) {
  return step(0.12, inCell.x) * step(inCell.x, 0.88) * step(0.3, inCell.y) * step(inCell.y, 0.72);
}

float measureWord(float line, int word) {
  return 2.0 + floor(hash(vec2(line, float(word) + 2.0)) * 7.0);
}

// Where the code of a line starts and ends, in characters. Some lines stay empty.
vec2 measureCode(float line) {
  float start = 3.0 + 2.0 * floor(hash(vec2(line, 1.0)) * 4.0);
  if (hash(vec2(line, 11.0)) < 0.15) return vec2(start);
  int words = 2 + int(hash(vec2(line, 9.0)) * 4.0);
  float end = start;
  for (int word = 0; word < 5; word++) {
    if (word < words) end += measureWord(line, word) + 1.0;
  }
  return vec2(start, end - 1.0);
}

// A line of code: indent and words, colored by their kind, typed up to `typed`, after its number.
vec3 paintCode(vec3 color, float line, vec2 place, float typed) {
  float column = floor(place.x);
  vec2 span = measureCode(line);
  if (column < 2.0) return mix(color, uBase * 1.6, findGlyph(fract(place)));
  if (column < span.x || column >= mix(span.x, span.y, typed)) return color;
  float end = span.x;
  for (int word = 0; word < 5; word++) {
    float size = measureWord(line, word);
    if (column >= end && column < end + size) {
      vec3 ink = word == 0 ? uColors[0] : word == 2 ? uColors[2] : mix(uColors[1], vec3(1.0), 0.5);
      return mix(color, ink, findGlyph(fract(place)));
    }
    end += size + 1.0;
  }
  return color;
}

// One message of a chat: a bubble on the left or on the right, with its text typed into it.
vec3 paintChat(vec3 color, float line, vec2 place, float typed) {
  float width = 8.0 + floor(hash(vec2(line, 8.0)) * 22.0);
  bool isMine = hash(vec2(line, 7.0)) < 0.5;
  float inside = place.x - (isMine ? COLUMNS - 2.0 - width : 2.0);
  if (inside < 0.0 || inside > width || abs(place.y - 0.5) > 0.4) return color;
  vec3 bubble = isMine ? uColors[0] * 0.5 : uColors[1] * 0.5;
  float text = step(1.0, inside) * step(inside, 1.0 + typed * (width - 2.0));
  return mix(bubble, vec3(0.95), text * findGlyph(fract(place)));
}

// The title bar with three colored dots on the left.
vec3 paintTitleBar(float column, float height) {
  float slot = floor(column) - 1.0;
  bool isDot = slot >= 0.0 && slot < 6.0 && mod(slot, 2.0) < 1.0 && abs(height - 0.5) < 0.25;
  return isDot ? pickGlow(slot / 2.0) : mix(uBase, vec3(0.6), 0.25);
}

// The cursor after the newest line of code, blinking unless motion is reduced.
float findCursor(float line, vec2 place, float typed) {
  vec2 span = measureCode(line);
  bool isThere = floor(place.x) == floor(mix(span.x, span.y + 1.0, typed));
  float blink = mix(1.0, step(0.5, fract(uTime * 1.6)), uLively);
  return isThere ? blink * findGlyph(vec2(0.5, place.y)) : 0.0;
}

void main() {
  float turns = mix(3.6, uTypeTime * RATE, uLively) + floor(vSeed * 50.0);
  float typing = fract(turns);
  float offset = floor(turns) + smoothstep(0.0, SLIDE, typing);
  float fromTop = (1.0 - BAR - vUv.y) / (1.0 - BAR) * LINES;
  vec3 color = uBase * 0.35;
  if (fromTop < 0.0) {
    color = paintTitleBar(vUv.x * COLUMNS, (vUv.y - 1.0 + BAR) / BAR);
  } else {
    float line = floor(fromTop + offset);
    float newest = floor(turns) + LINES;
    float typed = line < newest ? 1.0 : line > newest ? 0.0 : smoothstep(SLIDE, 0.9, typing);
    vec2 place = vec2(vUv.x * COLUMNS, fract(fromTop + offset));
    bool isCode = vSeed < 0.5;
    color = isCode ? paintCode(color, line, place, typed) : paintChat(color, line, place, typed);
    if (isCode && line == newest) color = mix(color, vec3(0.9), findCursor(line, place, typed));
  }
  color *= 1.0 + BUSY_GLOW * uBusy;
  gl_FragColor = vec4(showPixels(color, vUv * vec2(2.0 * COLUMNS, 70.0)), 1.0);
  #include <colorspace_fragment>
}
