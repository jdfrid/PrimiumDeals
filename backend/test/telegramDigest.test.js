import test from 'node:test';
import assert from 'node:assert/strict';
import { pickDealsAcrossCategories } from '../src/services/socialAutomation.js';

test('daily digest picks top deals across categories', () => {
  const deals = [
    { id: 1, category_name: 'Watches', discount_percent: 40 },
    { id: 2, category_name: 'Watches', discount_percent: 35 },
    { id: 3, category_name: 'Handbags', discount_percent: 30 },
    { id: 4, category_name: 'Sunglasses', discount_percent: 25 },
    { id: 5, category_name: 'Jewelry', discount_percent: 20 },
    { id: 6, category_name: 'Shoes', discount_percent: 15 }
  ];
  const picked = pickDealsAcrossCategories(deals, 5);
  assert.equal(picked.length, 5);
  assert.deepEqual(picked.map((deal) => deal.category_name), ['Watches', 'Handbags', 'Sunglasses', 'Jewelry', 'Shoes']);
});
