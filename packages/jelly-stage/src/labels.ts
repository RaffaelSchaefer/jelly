/**
 * Paints the texts over the 3D stage: names, signs, emote bubbles and rising toasts. It only reads
 * where the jellies are on screen and holds no state of its own.
 *
 * @module
 */

import type { StageEffect } from "./effects.ts";
import type { StagePlayer } from "./types.ts";

import { findPalette } from "./jellies.ts";
import { fitsBounds, type TextBounds } from "./newsCameraBounds.ts";

const TEXT_COLOR = "#ffffff";
const TEXT_OUTLINE = "rgba(28, 38, 52, 0.85)";
const PLAIN_TEXT: TextColors = { fill: TEXT_COLOR, edge: TEXT_OUTLINE };
const SIGN_FILL = "#fff3c9";
const SIGN_EDGE = "rgba(120, 92, 20, 0.35)";
const SIGN_TEXT = "#3b2f0f";

/** Text sizes as shares of the jelly height on screen. */
const NAME_FONT_SHARE = 0.17;
const MIN_FONT_PIXELS = 11;
const NAME_GAP_SHARE = 0.08;
const SIGN_FONT_SHARE = 0.15;
const SIGN_GAP_SHARE = 0.1;
const SIGN_PADDING = 6;
const SIGN_RADIUS = 6;
const BUBBLE_FONT_SHARE = 0.36;
const TOAST_FONT_SHARE = 0.18;
const TOAST_RISE_SHARE = 0.45;
const OUTLINE_PIXELS = 3;
/** A marked name is this much larger than the others. */
const MARKED_NAME_SCALE = 1.15;
const MARKED_NAME_WEIGHT = "800";
const MARKER_SHARE = 0.11;
const MIN_MARKER_PIXELS = 6;
/** A marker is this much longer than half its width. */
const MARKER_STRETCH = 1.4;
const MARKER_EDGE_PIXELS = 2;
/**
 * A jelly in a tower writes beside itself, where nothing of the tower is: its name to the right, its
 * sign to the left, level with its face. This far from its middle, as shares of its height.
 */
const ASIDE_SHARE = 0.62;
const ASIDE_LEVEL_SHARE = 0.55;
/** Room between a marker beside a jelly and its name, in pixels. */
const ASIDE_GAP_PIXELS = 3;

/** Colors of a text or marker. */
interface TextColors {
  fill: string;
  edge: string;
}

/** Where a jelly is on screen, in CSS pixels. */
export interface LabelAnchor {
  player: StagePlayer;
  /** Middle of the feet. */
  x: number;
  y: number;
  /** Where the head is sideways: Perspective and lens can tilt a jelly. */
  headX: number;
  /** Height of the jelly from feet to the top of its head. */
  height: number;
  /** Which level of a tower it sits on, 0 at the bottom. Missing outside a tower. */
  tier?: number;
  /** The height its texts are sized for, when a close camera caps them. Missing: its height. */
  textHeight?: number;
  /** A nearer jelly covers where its name and sign would go, so it shows neither. */
  muted?: boolean;
}

/** Jellies whose names show in any crowd, besides those in a beam of light. The big stage has none. */
export interface LabelMarks {
  ownId: number | null;
  targetId: number | null;
  hoveredId: number | null;
}

/** A rectangle on the screen a text has taken. */
interface TextBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The texts of a frame so far, and where texts may go at all. */
interface TextRoom {
  taken: TextBox[];
  bounds: TextBounds | null;
}

/** Everything the texts of a frame need. */
export interface LabelScene {
  /** Sorted from back to front. Texts are placed from the front, so nearer jellies keep theirs. */
  anchors: LabelAnchor[];
  effects: StageEffect[];
  signLabels: Map<string, string>;
  now: number;
  marks: LabelMarks;
  /**
   * While the news are filmed: texts only inside the free band and clear of the news look, the
   * rest is left out. Missing anywhere, as in the usual view.
   */
  bounds?: TextBounds | null;
}

/**
 * Paints all texts of a frame over the picture of the stage. Marked names come first and always
 * show. After them, the texts of the nearest jellies win: a name or sign that would overlap one
 * already painted is left out.
 */
export function drawLabels(context: CanvasRenderingContext2D, scene: LabelScene): void {
  const room: TextRoom = { taken: [], bounds: scene.bounds ?? null };
  const visible = scene.anchors.filter((anchor) => !anchor.muted);
  const marked = listMarked({ ...scene, anchors: visible });
  for (const anchor of marked) {
    drawMarkedName(context, anchor, scene.marks, room);
  }
  for (const anchor of [...visible].reverse()) {
    if (!marked.includes(anchor)) {
      drawName(context, anchor, room);
    }
    const signLabel = scene.signLabels.get(anchor.player.sign ?? "");
    if (signLabel) {
      drawSign(context, signLabel, anchor, room);
    }
  }
  drawMarkers(context, scene);
  drawEffects(context, scene);
}

/** Returns the marked jellies in painting order. Names that collide stack up in this order. */
function listMarked(scene: LabelScene): LabelAnchor[] {
  const { hoveredId, targetId, ownId } = scene.marks;
  const lit = scene.effects.flatMap((effect) =>
    effect.kind === "spotlight" ? [effect.playerId] : [],
  );
  return [...new Set([hoveredId, targetId, ownId, ...lit])].flatMap(
    (id) => scene.anchors.find((anchor) => anchor.player.id === id) ?? [],
  );
}

/** Returns the colors of the own jelly, so its name and marker match it. */
function findOwnColors(player: StagePlayer): TextColors {
  const palette = findPalette(player.color);
  return { fill: palette.glow, edge: palette.outline };
}

/** Reports whether a box overlaps none of the texts already taken. */
function isFree(taken: TextBox[], box: TextBox): boolean {
  return taken.every(
    (other) =>
      box.x + box.width <= other.x ||
      other.x + other.width <= box.x ||
      box.y + box.height <= other.y ||
      other.y + other.height <= box.y,
  );
}

/** Takes a box for a text, unless it overlaps one already taken or lies where texts may not go. */
function claimBox(room: TextRoom, box: TextBox): boolean {
  if (!fitsBounds(box, room.bounds) || !isFree(room.taken, box)) return false;
  room.taken.push(box);
  return true;
}

/** Writes text with a dark edge, so it stays readable on any background. */
function writeOutlined(
  context: CanvasRenderingContext2D,
  text: string,
  position: { x: number; y: number },
  colors = PLAIN_TEXT,
): void {
  context.strokeStyle = colors.edge;
  context.lineWidth = OUTLINE_PIXELS;
  context.lineJoin = "round";
  context.strokeText(text, position.x, position.y);
  context.fillStyle = colors.fill;
  context.fillText(text, position.x, position.y);
}

/** Returns the height the texts of a jelly are sized for: its height, unless a close camera caps it. */
function findTextHeight(anchor: LabelAnchor): number {
  return anchor.textHeight ?? anchor.height;
}

/** Sets a font scaled to the jelly, but never below a readable size. Returns the size. */
function useFont(context: CanvasRenderingContext2D, pixels: number, weight = "600"): number {
  const size = Math.max(MIN_FONT_PIXELS, Math.round(pixels));
  context.font = `${weight} ${size}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  return size;
}

/** Returns the sides of a jelly in a tower and the height of its face, where its texts go. */
function findAside(anchor: LabelAnchor) {
  const middle = (anchor.x + anchor.headX) / 2;
  const reach = anchor.height * ASIDE_SHARE;
  return {
    left: middle - reach,
    right: middle + reach,
    y: anchor.y - anchor.height * ASIDE_LEVEL_SHARE,
  };
}

/** Returns the size of a marker: half its width and its length. */
function measureMarker(anchor: LabelAnchor) {
  const size = Math.max(MIN_MARKER_PIXELS, findTextHeight(anchor) * MARKER_SHARE);
  return { size, length: size * MARKER_STRETCH };
}

/**
 * Returns the box of a name: below the jelly, or beside it in a tower, where the jelly below and
 * the one on top cannot cover it. A marker beside it comes first.
 */
function placeName(anchor: LabelAnchor, size: number, width: number, isMarked: boolean): TextBox {
  if (anchor.tier === undefined) {
    return {
      x: anchor.x - width / 2,
      y: anchor.y + anchor.height * NAME_GAP_SHARE,
      width,
      height: size,
    };
  }
  const aside = findAside(anchor);
  const marker = isMarked ? measureMarker(anchor).length + ASIDE_GAP_PIXELS : 0;
  return { x: aside.right + marker, y: aside.y - size / 2, width, height: size };
}

/** Returns the middle of a box, where its text is written. */
function findMiddle(box: TextBox) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Returns name and level of a jelly. Level 0 is none, as at home without a LAN. */
function nameLabel(player: LabelAnchor["player"]): string {
  return player.level > 0 ? `${player.name} · ${player.level}` : player.name;
}

/** Writes name and level below a jelly, if there is room. */
function drawName(context: CanvasRenderingContext2D, anchor: LabelAnchor, room: TextRoom): void {
  const size = useFont(context, findTextHeight(anchor) * NAME_FONT_SHARE);
  const text = nameLabel(anchor.player);
  const box = placeName(anchor, size, context.measureText(text).width + OUTLINE_PIXELS, false);
  if (claimBox(room, box)) {
    writeOutlined(context, text, findMiddle(box));
  }
}

/**
 * Writes name and level of a marked jelly below it. Only another marked name can push it further
 * down: a jelly stands right next to its target, so their names would always collide. Pushed out of
 * where texts may go, under the lower third of the news, it is left out.
 */
function drawMarkedName(
  context: CanvasRenderingContext2D,
  anchor: LabelAnchor,
  marks: LabelMarks,
  room: TextRoom,
): void {
  const pixels = findTextHeight(anchor) * NAME_FONT_SHARE * MARKED_NAME_SCALE;
  const size = useFont(context, pixels, MARKED_NAME_WEIGHT);
  const text = nameLabel(anchor.player);
  const width = context.measureText(text).width + OUTLINE_PIXELS;
  const box = placeName(anchor, size, width, hasMarker(anchor, marks));
  while (!isFree(room.taken, box)) {
    box.y += size;
  }
  if (!claimBox(room, box)) return;
  const colors = marks.ownId === anchor.player.id ? findOwnColors(anchor.player) : PLAIN_TEXT;
  writeOutlined(context, text, findMiddle(box), colors);
}

/** Returns where the sign of a jelly hangs and how high it is, with its font set. */
function placeSign(context: CanvasRenderingContext2D, anchor: LabelAnchor) {
  const size = useFont(context, findTextHeight(anchor) * SIGN_FONT_SHARE);
  const boxHeight = size + SIGN_PADDING;
  return { boxHeight, centerY: anchor.y - anchor.height * (1 + SIGN_GAP_SHARE) - boxHeight / 2 };
}

/** Returns the box of a sign `width` wide: over the head, or left of a jelly in a tower. */
function placeSignBox(context: CanvasRenderingContext2D, anchor: LabelAnchor, width: number) {
  const { boxHeight, centerY } = placeSign(context, anchor);
  if (anchor.tier === undefined) {
    return { x: anchor.x - width / 2, y: centerY - boxHeight / 2, width, height: boxHeight };
  }
  const aside = findAside(anchor);
  return { x: aside.left - width, y: aside.y - boxHeight / 2, width, height: boxHeight };
}

/** Paints a sign over the head, if there is room. */
function drawSign(
  context: CanvasRenderingContext2D,
  label: string,
  anchor: LabelAnchor,
  room: TextRoom,
): void {
  useFont(context, findTextHeight(anchor) * SIGN_FONT_SHARE);
  const box = placeSignBox(context, anchor, context.measureText(label).width + 2 * SIGN_PADDING);
  if (!claimBox(room, box)) {
    return;
  }
  context.fillStyle = SIGN_FILL;
  context.strokeStyle = SIGN_EDGE;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(box.x, box.y, box.width, box.height, SIGN_RADIUS);
  context.fill();
  context.stroke();
  context.fillStyle = SIGN_TEXT;
  const middle = findMiddle(box);
  context.fillText(label, middle.x, middle.y);
}

/** Reports whether a jelly gets a marker: the own one and the one it stands next to. */
function hasMarker(anchor: LabelAnchor, marks: LabelMarks): boolean {
  return marks.ownId === anchor.player.id || marks.targetId === anchor.player.id;
}

/** Points at the own jelly and the one it stands next to. */
function drawMarkers(context: CanvasRenderingContext2D, scene: LabelScene): void {
  for (const anchor of scene.anchors) {
    if (hasMarker(anchor, scene.marks)) {
      const isOwn = scene.marks.ownId === anchor.player.id;
      drawMarker(context, anchor, isOwn ? findOwnColors(anchor.player) : PLAIN_TEXT, scene);
    }
  }
}

/**
 * Returns the corners of a triangle pointing at a jelly: down from above its head and sign, or, in a
 * tower, from its side toward its face, before its name. The tip comes first.
 */
function findMarkerCorners(
  context: CanvasRenderingContext2D,
  anchor: LabelAnchor,
  scene: LabelScene,
): { x: number; y: number }[] {
  const { size, length } = measureMarker(anchor);
  if (anchor.tier !== undefined) {
    const { right, y } = findAside(anchor);
    return [
      { x: right, y },
      { x: right + length, y: y - size },
      { x: right + length, y: y + size },
    ];
  }
  const { boxHeight, centerY } = placeSign(context, anchor);
  const hasSign = scene.signLabels.has(anchor.player.sign ?? "");
  const tipY = hasSign ? centerY - boxHeight / 2 - SIGN_PADDING : centerY + boxHeight / 2;
  return [
    { x: anchor.x, y: tipY },
    { x: anchor.x - size, y: tipY - length },
    { x: anchor.x + size, y: tipY - length },
  ];
}

/** Returns the box around some points. */
function surround(points: { x: number; y: number }[]): TextBox {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Paints a triangle pointing at a jelly, unless it lies where texts may not go. */
function drawMarker(
  context: CanvasRenderingContext2D,
  anchor: LabelAnchor,
  colors: TextColors,
  scene: LabelScene,
): void {
  const corners = findMarkerCorners(context, anchor, scene);
  if (!fitsBounds(surround(corners), scene.bounds ?? null)) return;
  context.beginPath();
  for (const { x, y } of corners) context.lineTo(x, y);
  context.closePath();
  context.fillStyle = colors.fill;
  context.strokeStyle = colors.edge;
  context.lineWidth = MARKER_EDGE_PIXELS;
  context.lineJoin = "round";
  context.stroke();
  context.fill();
}

/**
 * Returns where bubbles and rising texts of a jelly start: over its head, or, in a tower, where the
 * jelly on top is, left of its face, so they rise beside the tower.
 */
function placeEffect(anchor: LabelAnchor, size: number) {
  if (anchor.tier === undefined) return { x: anchor.x, y: anchor.y - anchor.height };
  const aside = findAside(anchor);
  return { x: aside.left - size / 2, y: aside.y + size / 2 };
}

/** Returns the box of a text `size` high written around a point, with its font set. */
function boxText(
  context: CanvasRenderingContext2D,
  text: string,
  at: { x: number; y: number },
  size: number,
): TextBox {
  const { width } = context.measureText(text);
  return { x: at.x - width / 2, y: at.y - size / 2, width, height: size };
}

/** Paints one bubble or rising text over its jelly, unless it lies where texts may not go. */
function drawEffect(
  context: CanvasRenderingContext2D,
  effect: Extract<StageEffect, { kind: "bubble" | "toast" }>,
  anchor: LabelAnchor,
  scene: LabelScene,
): void {
  const progress = (scene.now - effect.startedAt) / (effect.endsAt - effect.startedAt);
  const isBubble = effect.kind === "bubble";
  const share = isBubble ? BUBBLE_FONT_SHARE : TOAST_FONT_SHARE;
  const size = useFont(context, findTextHeight(anchor) * share, isBubble ? "600" : "700");
  const spot = placeEffect(anchor, size);
  const at = isBubble
    ? { x: spot.x, y: spot.y - size }
    : { x: spot.x, y: spot.y - progress * anchor.height * TOAST_RISE_SHARE };
  const text = isBubble ? effect.glyph : effect.text;
  if (!fitsBounds(boxText(context, text, at, size), scene.bounds ?? null)) return;
  context.globalAlpha = Math.min(1, 2 * (1 - progress));
  if (isBubble) context.fillText(text, at.x, at.y);
  else writeOutlined(context, text, at);
  context.globalAlpha = 1;
}

/** Paints bubbles and rising texts over their jellies. */
function drawEffects(context: CanvasRenderingContext2D, scene: LabelScene): void {
  const anchorById = new Map(scene.anchors.map((anchor) => [anchor.player.id, anchor]));
  for (const effect of scene.effects) {
    const anchor = anchorById.get(effect.playerId);
    if (anchor && (effect.kind === "bubble" || effect.kind === "toast")) {
      drawEffect(context, effect, anchor, scene);
    }
  }
}
