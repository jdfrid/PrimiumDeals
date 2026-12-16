import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LUXURY_BRANDS,
  listingRejectionReason,
  parseBrandList,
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
      title: 'Invicta Pro Diver 8926',
      condition: 'New',
      brands
    }),
    'brand'
  );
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
