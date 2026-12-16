import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMarketplacePrice, isFabricatedStoredDiscount } from '../src/services/dealPricing.js';
import ebayService from '../src/services/ebayService.js';

test('drops listings with no original price when a minimum discount is required', () => {
  const priced = resolveMarketplacePrice({
    currentPrice: 180,
    originalPriceValue: null,
    minDiscount: 15
  });
  assert.equal(priced, null);
});

test('keeps a full price with no strikethrough when no minimum is required', () => {
  const priced = resolveMarketplacePrice({
    currentPrice: 180,
    originalPriceValue: undefined,
    minDiscount: 0
  });
  assert.equal(priced.hasRealDiscount, false);
  assert.equal(priced.discountPercent, 0);
  assert.equal(priced.originalPrice, 180);
  assert.notEqual(priced.originalPrice, 180 / 0.9);
});

test('uses the marketplace original price and does not inflate it', () => {
  const priced = resolveMarketplacePrice({
    currentPrice: 150,
    originalPriceValue: '200.00',
    discountPercentage: '25',
    minDiscount: 10
  });
  assert.equal(priced.hasRealDiscount, true);
  assert.equal(priced.discountPercent, 25);
  assert.equal(priced.originalPrice, 200);
  assert.equal(priced.currentPrice, 150);
});

test('a real original below the rule minimum does not pass', () => {
  const priced = resolveMarketplacePrice({
    currentPrice: 180,
    originalPriceValue: 200,
    minDiscount: 15
  });
  assert.equal(priced, null);
});

test('detects the old 10% and 15% invented was-prices and the 28% fallback', () => {
  assert.equal(
    isFabricatedStoredDiscount({ current_price: 90, original_price: 100, discount_percent: 10 }),
    true
  );
  const current = 85;
  assert.equal(
    isFabricatedStoredDiscount({
      current_price: current,
      original_price: current / 0.85,
      discount_percent: 15
    }),
    true
  );
  assert.equal(
    isFabricatedStoredDiscount({
      current_price: 100,
      original_price: 130,
      discount_percent: 28
    }),
    true
  );
});

test('browse results keep a real marketing price and drop listings without one when min discount is set', () => {
  const rows = ebayService.parseBrowseResults(
    {
      itemSummaries: [
        { itemId: 'v1|1|0', title: 'No markdown', price: { value: '100' } },
        {
          itemId: 'v1|2|0',
          title: 'Omega',
          price: { value: '80' },
          marketingPrice: { originalPrice: { value: '100' }, discountPercentage: '20' }
        }
      ]
    },
    10
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, 'Omega');
  assert.equal(rows[0].discountPercent, 20);
  assert.equal(rows[0].originalPrice, 100);
  assert.equal(rows[0].hasRealDiscount, true);
});

test('does not treat a tagged marketplace discount or a different rate as fabricated', () => {
  assert.equal(
    isFabricatedStoredDiscount({
      current_price: 90,
      original_price: 100,
      discount_percent: 10,
      has_real_discount: 1
    }),
    false
  );
  assert.equal(
    isFabricatedStoredDiscount({
      current_price: 150,
      original_price: 200,
      discount_percent: 25
    }),
    false
  );
});
