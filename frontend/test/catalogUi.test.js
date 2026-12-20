import test from 'node:test';
import assert from 'node:assert/strict';
import {
  displayCategoryName,
  formatDealCount,
  listingSearchParams,
  shopCtaLabel,
  splitCategoryChips
} from '../src/utils/catalogUi.js';
import { dealFullImageUrl, dealImageAttrs, dealThumbUrl } from '../src/utils/dealImages.js';
import { sellerNameForSource } from '../src/data/catalog.js';


test('formats the true catalog total instead of the current page length', () => {
  assert.equal(formatDealCount({ page: 1, limit: 50, total: 50, shown: 50 }), '50 deals found');
  assert.equal(formatDealCount({ page: 1, limit: 50, total: 609, shown: 50 }), 'Showing 1–50 of 609 deals');
  assert.equal(formatDealCount({ page: 2, limit: 50, total: 609, shown: 50 }), 'Showing 51–100 of 609 deals');
  assert.equal(formatDealCount({ page: 1, limit: 50, total: 0, shown: 0 }), '0 deals found');
});

test('pluralizes category chips and tucks tiny categories into More', () => {
  assert.equal(displayCategoryName('Backpack'), 'Backpacks');
  assert.equal(displayCategoryName('Jewelry'), 'Jewelry');
  assert.equal(displayCategoryName('Wallets'), 'Wallets');
  assert.equal(displayCategoryName("Men's Watches"), "Men's Watches");
  const { primary, more } = splitCategoryChips([
    { id: 1, name: 'Watches', deal_count: 257 },
    { id: 73, name: 'Backpack', deal_count: 33 },
    { id: 14, name: 'Rings', deal_count: 3 },
    { id: 15, name: 'Earrings', deal_count: 1 }
  ]);
  assert.deepEqual(primary.map((row) => row.name), ['Watches', 'Backpack']);
  assert.deepEqual(more.map((row) => row.name), ['Rings', 'Earrings']);
});

test('store-specific CTA labels and Ashford capitalization', () => {
  assert.equal(sellerNameForSource('cj', 'ashford'), 'Ashford');
  assert.equal(shopCtaLabel({ source: 'cj', seller_name: 'ashford' }), 'Shop on Ashford');
  assert.equal(shopCtaLabel({ source: 'ebay', seller_name: 'la_via' }), 'Shop on eBay');
  assert.equal(shopCtaLabel({ source: 'aliexpress' }), 'Shop on AliExpress');
  assert.equal(shopCtaLabel({ source: 'other', seller_name: 'Nordstrom' }), 'Shop at Nordstrom');
});

test('rewrites verified seller CDN URLs for grid thumbs and keeps originals on deal pages', () => {
  const ebay = 'https://i.ebayimg.com/images/g/21AAAeSwUBRrJlMx/s-l1600.jpg';
  assert.equal(dealThumbUrl(ebay), 'https://i.ebayimg.com/images/g/21AAAeSwUBRrJlMx/s-l500.jpg');
  assert.equal(dealFullImageUrl(ebay), ebay);

  const shopify = 'https://cdn.shopify.com/s/files/1/0909/1625/8087/files/IN-48946_F.jpg?v=1793628210';
  assert.match(dealThumbUrl(shopify), /width=480/);
  assert.equal(dealFullImageUrl(shopify), shopify);

  const ali = 'https://ae-pic-a1.aliexpress-media.com/kf/S276887c789d74ad782ccb62a3ca0f2fac.jpg';
  assert.equal(dealThumbUrl(ali), `${ali}_480x480.jpg`);

  const unknown = 'https://images.example.com/photo.jpg';
  assert.equal(dealThumbUrl(unknown), unknown);
  assert.equal(dealThumbUrl('not-a-url'), '/placeholder.jpg');

  const eager = dealImageAttrs({ url: ebay, priority: true, thumb: true });
  assert.equal(eager.loading, 'eager');
  assert.equal(eager.fetchPriority, 'high');
  assert.equal(eager.width, 480);
  const lazy = dealImageAttrs({ url: ebay, priority: false });
  assert.equal(lazy.loading, 'lazy');
  assert.equal(lazy.decoding, 'async');
});

test('URL query helper preserves listing state', () => {
  const params = listingSearchParams({ q: 'gucci', category: 2, sort: 'newest', page: 3 });
  assert.equal(params.get('q'), 'gucci');
  assert.equal(params.get('category'), '2');
  assert.equal(params.get('sort'), 'newest');
  assert.equal(params.get('page'), '3');
  const defaults = listingSearchParams({ sort: 'random', page: 1 });
  assert.equal(defaults.toString(), '');
});
