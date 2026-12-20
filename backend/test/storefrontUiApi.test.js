import test from 'node:test';
import assert from 'node:assert/strict';
import { dealMatchesBrand, cjCatalogRejectionReason, applyCatalogCuration } from '../src/services/dealCuration.js';
import { brandsWithDeals, dealsForBrand, sellerNameForSource } from '../src/services/storefrontContent.js';
import { resolveMeta } from '../src/services/storefrontSeo.js';

const luxury = ['Invicta', 'Gucci', 'Rolex'];

test('brand matching uses the verified feed brand when the title omits it', () => {
  const titled = { id: 1, title: 'Gucci Jackie Shoulder Bag', brand: '' };
  const feedOnly = { id: 2, title: 'Pro Diver Men Watch', brand: 'Invicta' };
  assert.equal(dealMatchesBrand(titled, 'Gucci'), true);
  assert.equal(dealMatchesBrand(feedOnly, 'Invicta'), true);
  assert.equal(dealMatchesBrand(feedOnly, 'Rolex'), false);
  assert.deepEqual(
    dealsForBrand([
      { ...titled, is_active: 1 },
      { ...feedOnly, is_active: 1 }
    ], { name: 'Invicta' }).map((deal) => deal.title),
    ['Pro Diver Men Watch']
  );
});

test('public brand links include only brands with active deals', () => {
  const deals = [
    { id: 1, title: 'Gucci Jackie Shoulder Bag', brand: 'Gucci', is_active: 1 },
    { id: 2, title: 'Pro Diver Men Watch', brand: 'Invicta', is_active: 1 },
    { id: 3, title: 'Rolex Submariner', brand: 'Rolex', is_active: 0 }
  ];
  const brands = brandsWithDeals(deals).map((brand) => brand.slug);
  assert.equal(brands.includes('gucci'), true);
  assert.equal(brands.includes('invicta'), true);
  assert.equal(brands.includes('rolex'), false);
  assert.equal(brands.includes('omega'), false);
});

test('empty brand pages stay noindex and Ashford seller names are capitalized', () => {
  assert.match(resolveMeta('/brand/rolex', null, { dealCount: 0 }).robots, /noindex/);
  assert.equal(sellerNameForSource('cj', 'ashford'), 'Ashford');
  assert.equal(sellerNameForSource('cj', 'Ashford'), 'Ashford');
});

test('CJ catalog curation accepts a verified feed brand and still rejects junk titles', () => {
  assert.equal(
    cjCatalogRejectionReason({
      title: 'Pro Diver Men Watch',
      brand: 'Invicta',
      condition: 'New',
      brands: luxury,
      discountPercent: 0,
      currentPrice: 89
    }),
    null
  );
  assert.equal(
    cjCatalogRejectionReason({
      title: 'Replica Pro Diver Men Watch',
      brand: 'Invicta',
      condition: 'New',
      brands: luxury,
      discountPercent: 0,
      currentPrice: 89
    }),
    'junk'
  );
  assert.equal(
    cjCatalogRejectionReason({
      title: 'Pro Diver Men Watch',
      brand: 'Unknown House',
      condition: 'New',
      brands: luxury,
      discountPercent: 0,
      currentPrice: 89
    }),
    'brand'
  );
});

test('startup curation keeps a CJ deal accepted through the feed brand field', () => {
  const rows = [
    {
      id: 1,
      title: 'Pro Diver Men Watch',
      brand: 'Invicta',
      condition: 'New',
      image_url: 'https://cdn.shopify.com/s/files/1/ashford/invicta.jpg',
      is_active: 1,
      discount_percent: 0,
      original_price: null,
      current_price: 89,
      source: 'cj',
      seller_name: 'ashford',
      created_at: '2026-12-19'
    },
    {
      id: 2,
      title: 'Rolex style Submariner watch',
      brand: 'Invicta',
      condition: 'New',
      image_url: 'https://cdn.shopify.com/s/files/1/ashford/style.jpg',
      is_active: 1,
      discount_percent: 0,
      original_price: null,
      current_price: 89,
      source: 'cj',
      seller_name: 'Ashford',
      created_at: '2026-12-19'
    }
  ];
  const deactivated = [];
  const db = {
    run(sql, params) {
      if (String(sql).includes('is_active = 0')) deactivated.push(params[0]);
    }
  };
  applyCatalogCuration(db, rows, luxury);
  assert.deepEqual(deactivated, [2]);
});
