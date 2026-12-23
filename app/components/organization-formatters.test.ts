import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
const { formatCurrency } = (await import(
  new URL('./organization-formatters.ts', import.meta.url).href,
)) as typeof import('./organization-formatters');

describe('formatCurrency', () => {
  it('formats LKR and another supported currency using the existing locale', () => {
    const amount = 1234.5;
    const lkr = formatCurrency(amount, 'LKR');
    const usd = formatCurrency(amount, 'USD');

    assert.equal(
      lkr,
      new Intl.NumberFormat('en-LK', {
        style: 'currency',
        currency: 'LKR',
        maximumFractionDigits: 2,
      }).format(amount),
    );
    assert.equal(
      usd,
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

    assert.equal(zero, formatter.format(0));
    assert.equal(negative, formatter.format(-42.5));
  });

  it('rounds fractional values and uses no more than two fraction digits', () => {
    const formatter = new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    });

    assert.equal(formatCurrency(12.345, 'USD'), formatter.format(12.345));
    assert.equal(formatCurrency(12.3, 'USD'), formatter.format(12.3));
    assert.equal(
      formatter.formatToParts(12.345).filter((part) => part.type === 'fraction').length,
      1,
    );
  });

  it('groups digits in large amounts', () => {
    const amount = 1234567.89;
    const formatted = formatCurrency(amount, 'USD');
    const expectedParts = new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).formatToParts(amount);

    assert.ok(expectedParts.some((part) => part.type === 'group'));
    assert.equal(formatted, expectedParts.map((part) => part.value).join(''));
  });

  it('preserves Intl RangeError behavior for an invalid currency code', () => {
    assert.throws(() => formatCurrency(10, 'NOT_A_CURRENCY'), RangeError);
  });
});
