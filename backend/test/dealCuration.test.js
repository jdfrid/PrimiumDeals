import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LUXURY_BRANDS,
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
    null
  );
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
