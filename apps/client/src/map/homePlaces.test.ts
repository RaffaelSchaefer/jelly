import { HOME_PLACES } from "@jelly/stage/home-places";
import { expect, it } from "vitest";

import { confirmGoing, describeHome } from "./homePlaces";

it("sagt in der Leiste den Platz, an dem das Jelly ist, sonst „Zu Hause“", () => {
  expect(describeHome("couch")).toBe("Auf der Couch");
  expect(describeHome(null)).toBe("Zu Hause");
  for (const place of HOME_PLACES) expect(describeHome(place)).not.toBe("Zu Hause");
});

it("bestätigt mit dem Namen des Jellys, an der Lampe je nachdem, ob sie brennt", () => {
  expect(confirmGoing("couch", "Pixel", true)).toBe("Pixel hüpft auf die Couch.");
  expect(confirmGoing("lamp", "Pixel", true)).toBe("Pixel knipst die Lampe aus.");
  expect(confirmGoing("lamp", "Pixel", false)).toBe("Pixel knipst die Lampe an.");
  expect(confirmGoing(null, "Pixel", true)).toBe("Pixel geht zurück auf den Teppich.");
  for (const place of HOME_PLACES) expect(confirmGoing(place, "Pixel", true)).toMatch(/^Pixel /);
});
