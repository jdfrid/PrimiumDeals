import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LUXURY_BRANDS,
  aliexpressRejectionReason,
  aliexpressSearchQueries,
  ebayRejectionReason,
  isNewRetailCondition,
  listingRejectionReason,
  parseBrandList,
  syncAllowList,
  upgradeEbayImageUrl,
  normalizeTitle,
  titleMatchesBrand
} from '../src/services/dealCuration.js';

const brands = DEFAULT_LUXURY_BRANDS;

test('keeps a complete luxury listing and rejects parts, replicas, and off-list brands', () => {
  assert.equal(
    listingRejectionReason({
      title: 'Rolex Submariner 16610 with box and papers',
      condition: 'Pre-owned',
      brands
    }),
    'condition'
  );
  assert.equal(
    listingRejectionReason({
      title: 'Rolex Submariner 16610 with box and papers',
      condition: 'New',
      brands
    }),
    null
  );
  assert.equal(isNewRetailCondition('New with tags'), true);
  assert.equal(isNewRetailCondition('New in box'), true);
  assert.equal(isNewRetailCondition('New with box and papers'), true);
  assert.equal(isNewRetailCondition('New with packaging'), true);
  assert.equal(isNewRetailCondition('Brand New with box & papers'), true);
  assert.equal(isNewRetailCondition('New without tags'), false);
  assert.equal(isNewRetailCondition('New with defects'), false);
  assert.equal(isNewRetailCondition('Open box'), false);
  assert.equal(isNewRetailCondition('Like New'), false);
  assert.equal(isNewRetailCondition('Certified - Refurbished'), false);
  assert.equal(isNewRetailCondition('Pre-owned with box and papers'), false);
  assert.equal(
    listingRejectionReason({
      title: 'Casio G-Shock',
      condition: 'New',
      brands
    }),
    'brand'
  );
  for (const title of [
    'Invicta Pro Diver 8926',
    'Michael Kors Lexington watch',
    'Coach Tabby shoulder bag',
    'Ray-Ban Aviator',
    'Ray Ban Wayfarer',
    'Rayban Clubmaster',
    'Fossil Grant chronograph'
  ]) {
    assert.equal(listingRejectionReason({ title, condition: 'New', brands }), null, title);
  }
  assert.equal(
    listingRejectionReason({
      title: 'Rolex Submariner watch band',
      condition: 'New',
      brands
    }),
    'junk'
  );
  assert.equal(
    listingRejectionReason({
      title: 'Rolex style Submariner homage',
      condition: 'New',
      brands
    }),
    'junk'
  );
  assert.equal(
    listingRejectionReason({
      title: 'Omega Speedmaster',
      condition: 'For parts or not working',
      brands
    }),
    'condition'
  );
  assert.equal(
    listingRejectionReason({
      title: 'Gucci replica Marmont inspired',
      condition: 'New',
      brands
    }),
    'junk'
  );
});

test('a saved allow-list gains the owner brands without replacing a cleared list', () => {
  const synced = syncAllowList('Rolex\nOmega');
  for (const brand of ['Invicta', 'Michael Kors', 'Coach', 'Ray-Ban', 'Fossil']) {
    assert.equal(synced.includes(brand), true, brand);
  }
  assert.equal(synced.startsWith('Rolex\nOmega'), true);
  assert.equal(syncAllowList(''), '');
  assert.equal(syncAllowList('Rolex\nInvicta\nMichael Kors\nCoach\nRay-Ban\nFossil'), 'Rolex\nInvicta\nMichael Kors\nCoach\nRay-Ban\nFossil');
});

test('AliExpress requires the brand in the title and an official shop', () => {
  const allow = ['Rolex', 'Gucci', 'Omega'];
  assert.equal(
    aliexpressRejectionReason({
      title: 'Gucci Marmont shoulder bag',
      shopName: 'Gucci Official Store',
      condition: 'New',
      brands: allow
    }),
    null
  );
  assert.equal(
    aliexpressRejectionReason({
      title: 'Omega Seamaster',
      official: true,
      condition: 'New',
      brands: allow
    }),
    null
  );
  assert.equal(aliexpressRejectionReason({ title: 'Omega Seamaster', condition: 'New', brands: allow }), 'seller');
  assert.equal(
    aliexpressRejectionReason({
      title: 'Marmont shoulder bag',
      shopName: 'Gucci Official Store',
      condition: 'New',
      brands: allow
    }),
    'brand'
  );
  assert.equal(
    aliexpressRejectionReason({
      title: 'Gucci Marmont bag',
      shopName: 'Gucci Official Store',
      condition: 'New',
      brands: allow,
      discountPercent: 91
    }),
    'discount'
  );
  assert.equal(aliexpressRejectionReason({ title: 'Rolex style Submariner', shopName: 'Rolex', condition: 'New', brands: allow }), 'junk');
  assert.equal(aliexpressRejectionReason({ title: 'Replica Omega watch', shopName: 'Omega', condition: 'New', brands: allow }), 'junk');
  assert.equal(aliexpressRejectionReason({ title: 'AAA 1:1 Gucci mirror copy', shopName: 'Gucci', condition: 'New', brands: allow }), 'junk');
  assert.equal(aliexpressRejectionReason({ title: 'inspired Gucci bag', shopName: 'Gucci', condition: 'New', brands: allow }), 'junk');
  assert.equal(aliexpressRejectionReason({ title: 'homage knock-off watch', shopName: 'Gucci Official Store', condition: 'New', brands: allow }), 'junk');
  assert.equal(aliexpressRejectionReason({ title: 'plastic fashion watch', condition: 'New', brands: allow }), 'brand');
  const queries = aliexpressSearchQueries(['Rolex', 'Hermès', 'Hermes', 'LV', 'Gucci'], { limit: 6 });
  assert.deepEqual(queries, ['Rolex watch', 'Rolex bag', 'Rolex sunglasses', 'Hermès watch', 'Hermès bag', 'Hermès sunglasses']);
});

test('eBay keeps new listings from reputable sellers and rejects steep discounts', () => {
  const item = {
    title: 'Rolex Submariner',
    condition: 'New with tags',
    brands,
    discountPercent: 40
  };
  assert.equal(ebayRejectionReason({ ...item, seller: { topRated: true } }), null);
  assert.equal(ebayRejectionReason({ ...item, seller: { feedbackPercent: 98.4, feedbackScore: 500 } }), null);
  assert.equal(ebayRejectionReason({ ...item, seller: { feedbackPercent: 99, feedbackScore: 499 } }), 'seller');
  assert.equal(ebayRejectionReason({ ...item, seller: { feedbackPercent: 97, feedbackScore: 2000 } }), 'seller');
  assert.equal(ebayRejectionReason(item), 'seller');
  assert.equal(ebayRejectionReason({ ...item, condition: 'Pre-owned', seller: { topRated: true } }), 'condition');
  assert.equal(ebayRejectionReason({ ...item, title: 'Rolex no box no papers', seller: { topRated: true } }), 'junk');
  assert.equal(ebayRejectionReason({ ...item, discountPercent: 70, seller: { topRated: true } }), null);
  assert.equal(ebayRejectionReason({ ...item, discountPercent: 71, seller: { topRated: true } }), 'discount');
  assert.equal(
    listingRejectionReason({ title: 'Fossil Grant casual style watch', condition: 'New', brands }),
    'junk'
  );
  assert.equal(
    ebayRejectionReason({
      title: 'Fossil Grant casual style watch',
      condition: 'New',
      brands,
      seller: { topRated: true }
    }),
    'junk'
  );
  assert.equal(
    ebayRejectionReason({
      title: 'Modern Style',
      condition: 'New',
      brands,
      seller: { topRated: true }
    }),
    'junk'
  );
  assert.equal(
    aliexpressRejectionReason({
      title: 'Fossil Grant casual style watch',
      shopName: 'Fossil Official Store',
      condition: 'New',
      brands
    }),
    'junk'
  );
  assert.equal(
    aliexpressRejectionReason({
      title: 'Modern Style',
      shopName: 'Fossil Official Store',
      condition: 'New',
      brands
    }),
    'junk'
  );
  assert.equal(
    aliexpressRejectionReason({
      title: 'Fossil Grant watch',
      shopName: 'Fossil Style Store',
      condition: 'New',
      brands
    }),
    'junk'
  );
  assert.equal(
    listingRejectionReason({ title: 'Rolex style Submariner', condition: 'New', brands }),
    'junk'
  );
  assert.equal(
    aliexpressRejectionReason({
      title: 'Rolex style Submariner',
      shopName: 'Rolex Official Store',
      condition: 'New',
      brands
    }),
    'junk'
  );
  assert.equal(
    listingRejectionReason({
      title: 'Rolex Submariner AAA mirror',
      condition: 'New',
      brands
    }),
    'junk'
  );
});

test('an empty allow-list does not filter by brand', () => {
  assert.equal(
    listingRejectionReason({ title: 'Invicta Pro Diver', condition: 'New', brands: [] }),
    null
  );
});

test('brand matching ignores accents and punctuation', () => {
  assert.equal(titleMatchesBrand('Hermes Birkin 30', ['Hermès']), true);
  assert.equal(parseBrandList('Rolex\nOmega, Rolex').length, 2);
  assert.equal(normalizeTitle('Rolex  Submariner!'), normalizeTitle('rolex submariner'));
});

test('small eBay thumbs are requested at 800 pixels and large ones stay', () => {
  assert.equal(
    upgradeEbayImageUrl('https://i.ebayimg.com/images/g/abc/s-l225.jpg'),
    'https://i.ebayimg.com/images/g/abc/s-l800.jpg'
  );
  assert.equal(
    upgradeEbayImageUrl('https://i.ebayimg.com/images/g/abc/s-l1600.webp'),
    'https://i.ebayimg.com/images/g/abc/s-l1600.webp'
  );
});
