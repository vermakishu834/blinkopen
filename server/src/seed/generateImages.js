// Writes one SVG per product and per category into client/public/placeholders/. Run: npm run images
// The files are committed, so deploying does not need to run this.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { productsByCategory } from './data.js';
import { CATEGORY_EMOJI, PRODUCT_EMOJI, TILE_COLOR } from './productEmoji.js';
import { slugify } from '../utils/slugify.js';

export const productImagePath = (name) => `/placeholders/p-${slugify(name)}.svg`;

const svgFor = (emoji, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img">` +
  `<rect width="200" height="200" fill="${bg}"/>` +
  `<circle cx="100" cy="104" r="74" fill="#fff" opacity=".55"/>` +
  `<text x="100" y="104" font-size="92" text-anchor="middle" dominant-baseline="central" ` +
  `font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${emoji}</text></svg>\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client/public/placeholders');
  let n = 0;
  for (const [slug, list] of Object.entries(productsByCategory)) {
    fs.writeFileSync(path.join(dir, `${slug}.svg`), svgFor(CATEGORY_EMOJI[slug], TILE_COLOR[slug]));
    for (const [name] of list) {
      const emoji = PRODUCT_EMOJI[name];
      if (!emoji) throw new Error(`No emoji for "${name}"`);
      fs.writeFileSync(path.join(dir, path.basename(productImagePath(name))), svgFor(emoji, TILE_COLOR[slug]));
      n++;
    }
  }
  console.log(`Wrote ${n} product images (+ category tiles) to ${dir}`);
}
