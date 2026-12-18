import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const headers = Object.fromEntries(config.headers[0].headers.map((h) => [h.key, h.value]));
const csp = Object.fromEntries(headers['Content-Security-Policy'].split(';').map((d) => {
  const [name, ...values] = d.trim().split(/\s+/);
  return [name, values];
}));

describe('M-5: frontend security headers (vercel.json)', () => {
  it('has a strict Content-Security-Policy: no inline/eval scripts, no framing, no plugins', () => {
    expect(csp['default-src']).toEqual(["'self'"]);
    expect(csp['script-src']).toEqual(["'self'"]); // no 'unsafe-inline', no 'unsafe-eval', no CDNs
    expect(csp['style-src']).toEqual(["'self'"]);
    expect(csp['frame-ancestors']).toEqual(["'none'"]);
    expect(csp['object-src']).toEqual(["'none'"]);
    expect(csp['base-uri']).toEqual(["'self'"]);
    expect(csp['form-action']).toEqual(["'self'"]);
    expect(csp['connect-src']).toEqual(["'self'"]); // the API is reached through our own /api rewrite
    expect(JSON.stringify(csp)).not.toMatch(/unsafe-|\*|http:/);
    expect(csp).toHaveProperty('upgrade-insecure-requests');
  });

  it('sets the other standard headers', () => {
    expect(headers['Strict-Transport-Security']).toMatch(/max-age=\d{7,}/);
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBeTruthy();
    expect(headers['Permissions-Policy']).toMatch(/camera=\(\)/);
  });

  it('applies the headers to every path', () => {
    expect(config.headers[0].source).toBe('/(.*)');
  });
});

describe('Vercel rewrites (same-origin API, so SameSite=Strict cookies work)', () => {
  const [api, uploads, spa] = config.rewrites;
  it('proxies /api and /uploads to the https backend, keeping the path', () => {
    expect(api.source).toBe('/api/:path*');
    expect(api.destination).toMatch(/^https:\/\/[^/]+\/api\/:path\*$/);
    expect(uploads.source).toBe('/uploads/:path*');
    expect(uploads.destination).toMatch(/^https:\/\/[^/]+\/uploads\/:path\*$/);
    expect(new URL(api.destination.replace(':path*', 'x')).host).toBe(new URL(uploads.destination.replace(':path*', 'x')).host);
  });
  it('falls back to index.html for client-side routes, and only AFTER the API rules', () => {
    expect(spa).toEqual({ source: '/(.*)', destination: '/index.html' });
    expect(config.rewrites.indexOf(spa)).toBe(config.rewrites.length - 1);
  });
});

describe('the built site really satisfies this CSP', () => {
  const built = fs.existsSync('dist/index.html');
  it.skipIf(!built)('dist/index.html has no inline <script> or inline event handlers', () => {
    const html = fs.readFileSync('dist/index.html', 'utf8');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i); // every script has a src
    expect(html).not.toMatch(/\son[a-z]+\s*=/i); // no onclick="..." etc.
    expect(html).not.toMatch(/\sstyle\s*=/i);
  });
  it.skipIf(!built)('built JavaScript contains no eval()/new Function()', () => {
    for (const f of fs.readdirSync('dist/assets').filter((n) => n.endsWith('.js'))) {
      const js = fs.readFileSync(`dist/assets/${f}`, 'utf8');
      expect(js).not.toMatch(/\beval\s*\(/);
      expect(js).not.toMatch(/new Function\s*\(/);
    }
  });
});
