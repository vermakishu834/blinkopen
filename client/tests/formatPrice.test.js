import { describe, it, expect } from 'vitest';
import { formatPrice } from '../src/utils/formatPrice.js';

describe('formatPrice (paise -> rupees)', () => {
  it.each([
    [0, '₹0'], [4800, '₹48'], [4850, '₹48.50'], [5, '₹0.05'],
    [123456, '₹1,234.56'], [10000000, '₹1,00,000'],
  ])('%i -> %s', (paise, expected) => expect(formatPrice(paise)).toBe(expected));
});
