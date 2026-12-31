/**
 * Share cards (1200 × 630) for social media and chat apps: logo on the left,
 * the page's own photo on the right. The photos are portrait, so a plain crop
 * would cut the doors in half.
 *
 * Run after adding a photo to SHARE_IMAGES: node scripts/share-images.mjs
 */
import { readFileSync } from "node:fs";
import sharp from "sharp";

const root = new URL("../", import.meta.url).pathname;
const source = readFileSync(`${root}lib/share-images.ts`, "utf8");
const names = [...source.matchAll(/^ {2}"([\w-]+)",$/gm)].map((m) => m[1]);
if (!names.length) throw new Error("No names found in lib/share-images.ts");

const [W, H] = [1200, 630];
const logo = await sharp(`${root}public/brand/logo-stacked.svg`, { density: 300 })
  .resize({ width: 440 })
  .png()
  .toBuffer({ resolveWithObject: true });

await Promise.all(
  names.map(async (name) => {
    const photo = await sharp(`${root}public/images/${name}.jpg`)
      .resize(W / 2, H, { fit: "cover", position: "centre" })
      .toBuffer();
    await sharp({ create: { width: W, height: H, channels: 3, background: "#f2f0ea" } })
      .composite([
        { input: photo, left: W / 2, top: 0 },
        { input: logo.data, left: Math.round((W / 2 - logo.info.width) / 2), top: Math.round((H - logo.info.height) / 2) },
      ])
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(`${root}public/og/${name}.jpg`);
  }),
);
console.log(`${names.length} share images written to public/og/`);
