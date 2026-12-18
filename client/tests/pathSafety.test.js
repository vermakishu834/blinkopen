import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import { api } from '../src/api/client.js';
import { isObjectId } from '../src/utils/ids.js';

beforeEach(() => { globalThis.fetch = vi.fn(async () => new Response('{"ok":1}', { status: 200 })); });

describe('L-1: client-side path traversal', () => {
  it.each([
    '/orders/../admin/orders', '/orders/../../admin/orders', '/orders/..',
    '/orders/%2e%2e/admin', '/orders/..%2Fadmin', '/orders/%2E%2E%2F', '/orders/..%5Cadmin', '/orders/.\\x',
  ])('refuses %s without calling the network', async (path) => {
    await expect(api.get(path)).rejects.toMatchObject({ status: 400 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('allows normal paths, including dots inside query strings', async () => {
    await api.get('/orders/6b24f40314ff3bdfa2ee0e0c');
    await api.get('/products?q=a..b&page=1');
    await api.get('/delivery/check?pincode=400001');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('isObjectId accepts only 24 hex characters', () => {
    expect(isObjectId('6b24f40314ff3bdfa2ee0e0c')).toBe(true);
    for (const bad of ['', '../admin/orders', '6b24f40314ff3bdfa2ee0e0', '6b24f40314ff3bdfa2ee0e0cc', 'zz24f40314ff3bdfa2ee0e0c', null, undefined, 123, {}]) {
      expect(isObjectId(bad)).toBe(false);
    }
  });

  it('the order page really validates its id before calling the API', () => {
    const hook = fs.readFileSync('src/hooks/useOrder.js', 'utf8');
    expect(hook).toMatch(/isObjectId\(id\)/);
    expect(hook.indexOf('isObjectId(id)')).toBeLessThan(hook.indexOf('api.get('));
  });
});
