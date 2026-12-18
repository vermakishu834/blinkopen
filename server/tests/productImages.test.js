import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { productsByCategory } from '../src/seed/data.js';
import { PRODUCT_EMOJI } from '../src/seed/productEmoji.js';
import { productImagePath } from '../src/seed/generateImages.js';

const PUBLIC_DIR = path.resolve('..', 'client', 'public');
const names = Object.values(productsByCategory).flat().map(([name]) => name);

describe('every seeded product has its own picture', () => {
  it('has 80 products, each with an emoji', () => {
    expect(names).toHaveLength(80);
    expect(new Set(names).size).toBe(80);
    for (const n of names) expect(PRODUCT_EMOJI[n], `emoji for ${n}`).toBeTruthy();
  });
  it('has a generated SVG file for every product, with a unique path', () => {
    const paths = names.map(productImagePath);
    expect(new Set(paths).size).toBe(80);
    for (const p of paths) expect(fs.existsSync(path.join(PUBLIC_DIR, p)), p).toBe(true);
  });
  it('image paths pass the admin validator rule (flat /placeholders/ name)', () => {
    for (const n of names) expect(productImagePath(n)).toMatch(/^\/placeholders\/[A-Za-z0-9._-]+$/);
  });
  it('the SVGs contain no scripts or external references (CSP-safe)', () => {
    for (const n of names) {
      const svg = fs.readFileSync(path.join(PUBLIC_DIR, productImagePath(n)), 'utf8');
      expect(svg).not.toMatch(/<script|onload|onclick|href=|url\(|<image|<foreignObject/i);
    }
  });
});
