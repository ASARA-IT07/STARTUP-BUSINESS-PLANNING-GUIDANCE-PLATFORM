import { describe, expect, it } from 'vitest';
import { formatCurrency } from './organization-formatters';

describe('formatCurrency', () => {
  it('formats LKR and another supported currency using the existing locale', () => {
    const amount = 1234.5;
    const lkr = formatCurrency(amount, 'LKR');
    const usd = formatCurrency(amount, 'USD');

    expect(
      lkr,
    ).toBe(
      new Intl.NumberFormat('en-LK', {
        style: 'currency',
        currency: 'LKR',
        maximumFractionDigits: 2,
      }).format(amount),
    );
    expect(
      usd,
    ).toBe(
      new Intl.NumberFormat('en-LK', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }).format(amount),
    );
  });

  it('formats zero and negative amounts', () => {
    const zero = formatCurrency(0, 'USD');
    const negative = formatCurrency(-42.5, 'USD');
    const formatter = new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    });

    expect(zero).toBe(formatter.format(0));
    expect(negative).toBe(formatter.format(-42.5));
  });

  it('rounds fractional values and uses no more than two fraction digits', () => {
    const formatter = new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    });

    expect(formatCurrency(12.345, 'USD')).toBe(formatter.format(12.345));
    expect(formatCurrency(12.3, 'USD')).toBe(formatter.format(12.3));
    expect(
      formatter
        .formatToParts(12.345)
        .filter((part) => part.type === 'fraction'),
    ).toHaveLength(1);
  });

  it('groups digits in large amounts', () => {
    const amount = 1234567.89;
    const formatted = formatCurrency(amount, 'USD');
    const expectedParts = new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).formatToParts(amount);

    expect(expectedParts.some((part) => part.type === 'group')).toBe(true);
    expect(formatted).toBe(expectedParts.map((part) => part.value).join(''));
  });

  it('preserves Intl RangeError behavior for an invalid currency code', () => {
    expect(() => formatCurrency(10, 'NOT_A_CURRENCY')).toThrow(RangeError);
  });
});
