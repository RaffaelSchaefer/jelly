import assert from "node:assert/strict";
import { test } from "node:test";

import { chooseMark } from "./homeMark.ts";

const QUIET = { hovered: null, wished: null, place: null, isPlaying: false };

test("the marker offers the place under the pointer, unless the resident already sits there", () => {
  assert.equal(chooseMark(QUIET), null);
  assert.equal(chooseMark({ ...QUIET, hovered: "couch" }), "couch");
  assert.equal(chooseMark({ ...QUIET, hovered: "couch", place: "couch" }), null);
  assert.equal(chooseMark({ ...QUIET, hovered: "chair", place: "couch" }), "chair");
});

test("after a click it marks the target until the resident got there, the pointer goes first", () => {
  assert.equal(chooseMark({ ...QUIET, wished: "lamp" }), "lamp");
  assert.equal(chooseMark({ ...QUIET, wished: "lamp", place: "lamp" }), null);
  assert.equal(chooseMark({ ...QUIET, wished: "lamp", hovered: "pouf" }), "pouf");
  assert.equal(chooseMark({ ...QUIET, wished: "lamp", hovered: "pouf", place: "pouf" }), "lamp");
});

test("a game of the arcade has the picture to itself", () => {
  assert.equal(chooseMark({ ...QUIET, hovered: "couch", wished: "chair", isPlaying: true }), null);
});
