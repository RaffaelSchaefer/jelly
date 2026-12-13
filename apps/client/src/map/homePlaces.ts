/**
 * Die Plätze im Wohnzimmer, wie die Karte sie nennt: was die Leiste sagt, solange das Jelly dort
 * ist, und die kurze Bestätigung nach einem Klick. Wo die Plätze stehen und was das Jelly dort tut,
 * weiß `@jelly/stage` (`HOME_PLACES`), hier steht nur der Text dazu.
 *
 * @module
 */

import type { HomePlaceKey } from "@jelly/stage/home-places";

/** Was die Karte über einen Platz sagt. */
interface PlaceText {
  /** Was die Leiste zeigt, solange das Jelly dort ist. */
  where: string;
  /** Die Bestätigung nach dem Klick. `{name}` steht für den Namen des Jellys. */
  going: string;
}

const PLACE_TEXTS: Record<HomePlaceKey, PlaceText> = {
  couch: {
    where: "Auf der Couch",
    going: "{name} hüpft auf die Couch.",
  },
  beanbag: {
    where: "Im Sitzsack",
    going: "{name} lässt sich in den Sitzsack plumpsen.",
  },
  chair: {
    where: "Am Schreibtisch",
    going: "{name} setzt sich an den Rechner.",
  },
  arcade: {
    where: "Am Automaten",
    going: "{name} stellt sich an den Automaten.",
  },
  window: {
    where: "Am Fenster",
    going: "{name} schaut aus dem Fenster.",
  },
  lamp: {
    where: "An der Lampe",
    going: "{name} knipst die Lampe {switch}.",
  },
  pouf: {
    where: "Im Sitzsack",
    going: "{name} kuschelt sich zum Nickerchen in den Sitzsack.",
  },
  plush: {
    where: "Beim Plüsch-Jelly",
    going: "{name} kuschelt mit dem Plüsch-Jelly.",
  },
  // Nur im Dezember, solange der Baum steht.
  tree: {
    where: "Am Weihnachtsbaum",
    going: "{name} setzt sich vor den Weihnachtsbaum und staunt.",
  },
};

/** Was die Leiste ohne Platz sagt, wie in der Halle „Am Platz“. */
export const TEXT_ON_RUG = "Zu Hause";
/** Was die Leiste sagt, solange das Jelly am Automaten spielt (`homeGame.ts`). */
export const TEXT_PLAYING = "Spielt am Automaten";
/** Die Bestätigung, wenn das Jelly von seinem Platz zurück auf den Teppich geht. */
const TEXT_BACK = "{name} geht zurück auf den Teppich.";

/** Setzt den Namen des Jellys in einen Text, an der Lampe auch, ob sie an- oder ausgeht. */
function fill(text: string, jelly: string, lampOn: boolean): string {
  return text.replace("{name}", jelly).replace("{switch}", lampOn ? "aus" : "an");
}

/** Was die Leiste sagt: der Platz, an dem das Jelly ist, sonst „Zu Hause“. */
export function describeHome(place: HomePlaceKey | null): string {
  return place ? PLACE_TEXTS[place].where : TEXT_ON_RUG;
}

/**
 * Die Bestätigung nach einem Klick: wohin das Jelly geht, `null` für den Teppich. `lampOn` sagt, ob
 * die Lampe gerade brennt, so heißt es an ihr „aus“ oder „an“.
 */
export function confirmGoing(place: HomePlaceKey | null, jelly: string, lampOn: boolean): string {
  return fill(place ? PLACE_TEXTS[place].going : TEXT_BACK, jelly, lampOn);
}
