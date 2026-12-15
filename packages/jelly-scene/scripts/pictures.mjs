/**
 * Schreibt `src/cosmeticPictureData.ts` aus den Bildern in `art/cosmetics`: das gemalte Bild jedes
 * Cosmetics als Data-URL. So bündeln App (Vite) und Server-Bühne (esbuild) sie ohne eigenen Loader,
 * und die App braucht keine Anfrage, die ihre CSP ablehnt. Mit `pnpm pictures` nach jedem neuen
 * Bild ausführen. `--check` meldet nur, ob die Datei aktuell ist und jedes Bild im Budget liegt.
 *
 * @module
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ART = new URL("../art/cosmetics/", import.meta.url);
const TARGET = new URL("../src/cosmeticPictureData.ts", import.meta.url);
/** So viele Bytes darf ein Bild höchstens haben: Die Bilder liegen im Haupt-Chunk des Pets. */
const limits = JSON.parse(
  readFileSync(new URL("../art/cosmeticSizes.json", import.meta.url), "utf8"),
);

/** Nur ausgewählte Modelle tragen die größere Fassung für die Nahaufnahme im Studio. */
export function pictureBudget(key) {
  return limits.large.includes(key) ? limits.largeBytes : limits.defaultBytes;
}
const HEAD = `/**
 * Die gemalten Bilder der Cosmetics als Data-URL. Geschrieben von \`pnpm pictures\` aus
 * \`art/cosmetics\`, nicht von Hand ändern. Ein Cosmetic ohne Bild bleibt einfarbig je Material.
 *
 * @module
 */

/** Die Bilder nach Schlüssel des Cosmetics. */
export const COSMETIC_PICTURE_DATA: Readonly<Record<string, string>> = {
`;

/** Die Bilder im Art-Ordner nach Schlüssel, sortiert. */
export function readPictures() {
  return readdirSync(ART)
    .filter((name) => name.endsWith(".webp"))
    .sort()
    .map((name) => ({ key: name.slice(0, -5), bytes: readFileSync(new URL(name, ART)) }));
}

/** Der Text des Datenmoduls. */
export function writePictureModule() {
  const lines = readPictures().map(
    ({ key, bytes }) => `  "${key}": "data:image/webp;base64,${bytes.toString("base64")}",\n`,
  );
  return `${HEAD}${lines.join("")}};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = writePictureModule();
  const heavy = readPictures().filter(({ key, bytes }) => bytes.length > pictureBudget(key));
  for (const { key, bytes } of heavy)
    console.error(`${key}: ${bytes.length} Bytes, über dem Budget`);
  if (process.argv.includes("--check")) {
    const current = existsSync(TARGET) && readFileSync(TARGET, "utf8") === text;
    process.exit(current && heavy.length === 0 ? 0 : 1);
  }
  writeFileSync(TARGET, text);
  const total = readPictures().reduce((sum, { bytes }) => sum + bytes.length, 0);
  console.log(`${readPictures().length} Bilder, ${total} Bytes`);
  if (heavy.length > 0) process.exit(1);
}
