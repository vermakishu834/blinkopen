import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const sources = walk('src').filter((f) => /\.(jsx?|html)$/.test(f));

describe('frontend security rules', () => {
  it('never uses dangerouslySetInnerHTML or innerHTML (XSS)', () => {
    for (const file of sources) {
      const code = fs.readFileSync(file, 'utf8');
      expect(code, file).not.toMatch(/dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write/);
    }
  });

  it('never stores tokens or passwords in localStorage/sessionStorage', () => {
    for (const file of sources) {
      const code = fs.readFileSync(file, 'utf8');
      const uses = [...code.matchAll(/(localStorage|sessionStorage)\.setItem\(([^)]*)\)/g)];
      for (const m of uses) expect(m[2], file).not.toMatch(/token|password|jwt|auth/i);
    }
  });
});
