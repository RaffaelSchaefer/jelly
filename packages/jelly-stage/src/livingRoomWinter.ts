/**
 * The decorations of December as data: the model `livingRoomWinter.glb` (built by
 * `apps/client/blender/build_living_room.py` with the area `winter`) and its pictures. Only
 * `livingRoomDecor.ts` imports this module, and only dynamically, so a bundler puts it into a chunk
 * of its own that a page loads in winter only. Nothing else may import it.
 *
 * @module
 */

import { LIVING_ROOM_WINTER_PICTURE_DATA } from "./livingRoomWinterPictureData.ts";
import winterModel from "./livingRoomWinter.glb?url&inline";

/** The model of the decorations as a data URL. */
export const WINTER_MODEL: string = winterModel;
/** Their pictures as data URLs, by their key. */
export const WINTER_PICTURE_DATA = LIVING_ROOM_WINTER_PICTURE_DATA;
