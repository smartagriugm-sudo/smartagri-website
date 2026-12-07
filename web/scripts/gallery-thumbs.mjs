// Gallery thumbnails: for every photo in public/brand/uploads/gallery, write
// a copy 800px wide next to it (photo.webp -> photo.thumb.webp). The gallery
// grids load these; the lightbox still opens the full photo. A photo is 1600px
// wide, so a grid tile downloads about a quarter of the data.
//
// Runs before `npm run dev` and `npm run build` (package.json), so photos added
// by the CMS or the importers get theirs on the next build. Thumbnails are not
// committed (.gitignore). An existing, newer thumbnail is left alone.
//   node scripts/gallery-thumbs.mjs
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const GALLERY = path.join(ROOT, "public", "brand", "uploads", "gallery");
const WIDTH = 800;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const out = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else if (e.name.endsWith(".webp") && !e.name.endsWith(".thumb.webp")) out.push(full);
  }
  return out;
}

const photos = await walk(GALLERY);
let made = 0;
for (const photo of photos) {
  const thumb = photo.replace(/\.webp$/, ".thumb.webp");
  const [src, dst] = await Promise.all([stat(photo), stat(thumb).catch(() => null)]);
  if (dst && dst.mtimeMs >= src.mtimeMs) continue;
  try {
    await sharp(photo).resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: 72 }).toFile(thumb);
    made += 1;
  } catch (err) {
    // A broken photo must not stop the build; the grid falls back to the full file.
    console.warn(`gallery-thumbs: skipped ${path.relative(ROOT, photo)}: ${err.message}`);
  }
}
console.log(`gallery-thumbs: ${made} made, ${photos.length - made} up to date.`);
