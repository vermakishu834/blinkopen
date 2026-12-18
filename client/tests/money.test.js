import { describe, it, expect } from 'vitest';
import { rupeesToPaise, paiseToInput } from '../src/utils/money.js';

describe('rupeesToPaise (exact, no float maths)', () => {
  it.each([['49', 4900], ['49.5', 4950], ['49.50', 4950], ['0.05', 5], ['19.99', 1999], [' 120 ', 12000], ['1000000', 100000000]])(
    '%s -> %s', (input, paise) => expect(rupeesToPaise(input)).toBe(paise));
  it.each(['', 'abc', '-5', '1.234', '1,5', '49.', '.5', '1e3', '12345678'])('rejects "%s"', (bad) =>
    expect(rupeesToPaise(bad)).toBeNull());
  it('round-trips with paiseToInput', () => {
    for (const p of [1, 5, 99, 100, 4950, 19999]) expect(rupeesToPaise(paiseToInput(p))).toBe(p);
  });
});
