/**
 * Photos that have a share card in public/og/ (same file name). After adding
 * a name here, run `node scripts/share-images.mjs`. A photo without a card
 * falls back to the default share image.
 */
const SHARE_IMAGES = new Set([
  "col-3d",
  "col-atelier",
  "col-fineer",
  "col-glas",
  "door-draai",
  "door-roomdivider",
  "door-schuif",
  "door-wandvlak",
  "glas-bo",
  "glas-guus",
  "glas-jesse",
  "glas-lucas",
  "glas-merle",
  "greep-vouw",
  "hero-taatsdeur",
  "hout-bo",
  "hout-bo-detail",
  "hout-guus",
  "hout-guus-detail",
  "hout-jesse",
  "hout-jim",
  "hout-lucas",
  "hout-mees",
  "hout-merle",
  "hout-mik",
  "materiaal-eiken-stalen",
  "materialen-hero",
  "profiel-kussenprofiel",
  "profiel-schuine-dagkant",
]);

/** The share image for a page that shows this photo, for `pageMetadata({ image })`. */
export function shareImage(photo?: { src: string; alt: string }) {
  const name = photo?.src.match(/^\/images\/([\w-]+)\.jpg$/)?.[1];
  return photo && name && SHARE_IMAGES.has(name) ? { url: `/og/${name}.jpg`, alt: photo.alt } : undefined;
}
