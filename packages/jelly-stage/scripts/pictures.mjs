/**
 * Writes `src/newsPictureData.ts` from the pictures in `art/news`: every picture of the Jelly-News
 * as a data URL. So the server page (esbuild) and the app (Vite) bundle them without a loader of
 * their own, and the app needs no request its CSP would refuse. Beside it `src/newsTestCardData.ts`
 * from `art/backdrops/testcard.webp`, the test card of the stage screens, and
 * `src/livingRoomPictureData.ts` from `art/living-room`, the pictures of the living room, and
 * `src/livingRoomWinterPictureData.ts` with the pictures of its decorations of December, which load
 * in a chunk of their own. Run with `pnpm pictures` after a picture changed. `--check` only reports
 * whether all four files are up to date, for the tests.
 *
 * @module
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { ROOM_PICTURES, WINTER_PICTURES } from "../src/livingRoomLayout.ts";
import { NEWS_PICTURES } from "../src/newsLines.ts";

const ART = new URL("../art/news/", import.meta.url);
const TARGET = new URL("../src/newsPictureData.ts", import.meta.url);
const HEAD = `/**
 * The pictures of the Jelly-News as data URLs. Written by \`pnpm pictures\` from \`art/news\`, do not
 * edit by hand. A picture without a file is missing here, its report shows the drawn card instead.
 *
 * @module
 */

import type { NewsPicture } from "./newsLines.ts";

/** The pictures by their key. */
export const NEWS_PICTURE_DATA: Partial<Record<NewsPicture, string>> = {
`;
const TEST_CARD = new URL("../art/backdrops/testcard.webp", import.meta.url);
const TEST_CARD_TARGET = new URL("../src/newsTestCardData.ts", import.meta.url);
const TEST_CARD_HEAD = `/**
 * The test card of the stage screens as a data URL. Written by \`pnpm pictures\` from
 * \`art/backdrops/testcard.webp\`, do not edit by hand. Without the file it is null, and the screens
 * keep their equalizer between broadcasts.
 *
 * @module
 */

/** The test card. */
export const NEWS_TEST_CARD_DATA: string | null = `;

const ROOM_ART = new URL("../art/living-room/", import.meta.url);
const ROOM_TARGET = new URL("../src/livingRoomPictureData.ts", import.meta.url);
const ROOM_HEAD = `/**
 * The pictures of the living room as data URLs. Written by \`pnpm pictures\` from
 * \`art/living-room\`, do not edit by hand. A picture without a file is missing here, its surfaces
 * keep their flat color.
 *
 * @module
 */

import type { RoomPicture } from "./livingRoomLayout.ts";

/** The pictures by their key. */
export const LIVING_ROOM_PICTURE_DATA: Partial<Record<RoomPicture, string>> = {
`;

const WINTER_TARGET = new URL("../src/livingRoomWinterPictureData.ts", import.meta.url);
const WINTER_HEAD = `/**
 * The pictures of the decorations of December in the living room as data URLs. Written by
 * \`pnpm pictures\` from \`art/living-room\`, do not edit by hand. They load with the decorations only,
 * in a chunk of their own (\`livingRoomWinter.ts\`).
 *
 * @module
 */

import type { RoomPicture } from "./livingRoomLayout.ts";

/** The pictures by their key. */
export const LIVING_ROOM_WINTER_PICTURE_DATA: Partial<Record<RoomPicture, string>> = {
`;

/** Returns one line of a picture module per key with a file in `folder`. */
function listPictureLines(keys, folder) {
  return keys.flatMap((key) => {
    const file = new URL(`${key}.webp`, folder);
    if (!existsSync(file)) return [];
    return [`  "${key}": "data:image/webp;base64,${readFileSync(file).toString("base64")}",\n`];
  });
}

/** Returns the module text for the pictures that exist. */
export function writePictureModule() {
  return `${HEAD}${listPictureLines(NEWS_PICTURES, ART).join("")}};\n`;
}

/** Returns the module text for the pictures of the living room that exist. */
export function writeRoomPictureModule() {
  return `${ROOM_HEAD}${listPictureLines(ROOM_PICTURES, ROOM_ART).join("")}};\n`;
}

/** Returns the module text for the pictures of the decorations of December that exist. */
export function writeWinterPictureModule() {
  return `${WINTER_HEAD}${listPictureLines(WINTER_PICTURES, ROOM_ART).join("")}};\n`;
}

/** Returns the module text for the test card, null in it when there is no file. */
export function writeTestCardModule() {
  const data = existsSync(TEST_CARD)
    ? `"data:image/webp;base64,${readFileSync(TEST_CARD).toString("base64")}"`
    : "null";
  return `${TEST_CARD_HEAD}${data};\n`;
}

/** Reports whether a module on disk says exactly what it should. */
function isCurrent(target, text) {
  return existsSync(target) && readFileSync(target, "utf8") === text;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = writePictureModule();
  const testCard = writeTestCardModule();
  const room = writeRoomPictureModule();
  const winter = writeWinterPictureModule();
  if (process.argv.includes("--check")) {
    const current = [
      isCurrent(TARGET, text),
      isCurrent(TEST_CARD_TARGET, testCard),
      isCurrent(ROOM_TARGET, room),
      isCurrent(WINTER_TARGET, winter),
    ];
    process.exit(current.every(Boolean) ? 0 : 1);
  }
  writeFileSync(TARGET, text);
  writeFileSync(TEST_CARD_TARGET, testCard);
  writeFileSync(ROOM_TARGET, room);
  writeFileSync(WINTER_TARGET, winter);
  console.log(
    `${text.split("\n").length - HEAD.split("\n").length - 1} pictures, ${text.length} bytes`,
  );
  console.log(`test card: ${testCard.length} bytes`);
  const roomCount = room.split("\n").length - ROOM_HEAD.split("\n").length - 1;
  console.log(`living room: ${roomCount} pictures, ${room.length} bytes`);
  console.log(`winter: ${winter.length} bytes`);
}
