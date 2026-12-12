import {
  formatInrFromPaise,
  paiseToRupeesInput,
  rupeesToPaise,
} from '../utils/currency';

describe('INR Paise / Rupee Conversion Utilities', () => {
  it('formats paise as INR currency cleanly', () => {
    expect(formatInrFromPaise(149900)).toBe('₹1,499.00');
    expect(formatInrFromPaise(50)).toBe('₹0.50');
    expect(formatInrFromPaise(0)).toBe('₹0.00');
  });

  it('converts rupee strings to integer paise and rejects invalid values', () => {
    expect(rupeesToPaise('1499')).toBe(149900);
    expect(rupeesToPaise('499.50')).toBe(49950);
    expect(rupeesToPaise('0.01')).toBe(1);
    expect(rupeesToPaise('')).toBeNull();
    expect(rupeesToPaise('-10')).toBeNull();
    expect(rupeesToPaise('12.345')).toBeNull();
    expect(rupeesToPaise('abc')).toBeNull();
  });

  it('converts integer paise back to rupee form input strings', () => {
    expect(paiseToRupeesInput(149900)).toBe('1499');
    expect(paiseToRupeesInput(49950)).toBe('499.50');
  });
});
