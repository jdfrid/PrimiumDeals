import test from 'node:test';
import assert from 'node:assert/strict';
import { diversifyDealPages } from '../src/services/catalogDiversity.js';
import {
  ALIEXPRESS_OFFICIAL_BRANDS,
  ALIEXPRESS_OFFICIAL_MIN_PRICE,
  DEFAULT_LUXURY_BRANDS,
  aliexpressRejectionReason,
  applyCatalogCuration,
  ebayRejectionReason,
  foreignWatchReference,
  hasAliExpressHomage,
  listingRejectionReason
} from '../src/services/dealCuration.js';
import {
  aliExpressQueriesForRule,
  aliExpressQueryPriceBounds,
  targetedRuleDefinitions
} from '../src/services/queryRules.js';

const luxury = ['Rolex', 'Omega', 'Gucci'];
const plain = {
  title: 'OLEVS Men Quartz Watch Stainless Steel Waterproof',
  condition: 'New',
  brands: luxury,
  currentPrice: 45,
  originalPrice: 90,
  discountPercent: 50
};

function decide(overrides) {
  return aliexpressRejectionReason({ ...plain, ...overrides });
}

test('AliExpress official brands are separate from the eBay allow-list and exclude LIGE', () => {
  assert.equal(ALIEXPRESS_OFFICIAL_BRANDS.includes('LIGE'), false);
  assert.equal(ALIEXPRESS_OFFICIAL_BRANDS.includes('Pagani Design'), false);
  assert.equal(ALIEXPRESS_OFFICIAL_MIN_PRICE, 30);
  for (const brand of ALIEXPRESS_OFFICIAL_BRANDS) {
    assert.equal(
      DEFAULT_LUXURY_BRANDS.some((item) => item.toLowerCase() === brand.toLowerCase()),
      false,
      brand
    );
  }
  assert.equal(
    listingRejectionReason({ title: plain.title, condition: 'New', brands: DEFAULT_LUXURY_BRANDS }),
    'brand'
  );
  assert.equal(
    ebayRejectionReason({
      title: plain.title,
      condition: 'New',
      brands: DEFAULT_LUXURY_BRANDS,
      currentPrice: 45,
      discountPercent: 40,
      seller: { topRated: true }
    }),
    'brand'
  );
});

test('an AliExpress item passes only from that brand official or flagship store', () => {
  assert.equal(decide({ shopName: 'OLEVS Official Store' }), null);
  assert.equal(decide({ shopName: 'OLEVS Flagship Store' }), null);
  assert.equal(decide({ shopName: '  olevs   official   store ' }), null);
  assert.equal(
    decide({ title: 'Pagani Design Men Quartz Watch', shopName: 'PAGANI DESIGN Official Store', official: true }),
    'brand'
  );

  for (const shopName of [
    'OLEVS Watch Factory Store',
    'OLEVS Direct Store',
    'OLEVS Watches Choice Store',
    'OLEVS',
    'OLEVS Store',
    'LIGE Watch Dropshipping Store',
    'Pagani Design Official Store'
  ]) {
    assert.equal(decide({ shopName, official: true }), 'seller', shopName);
  }
  assert.equal(
    decide({ title: 'Pagani Design Men Quartz Watch', shopName: 'PAGANI DESIGN Choice', official: true }),
    'brand'
  );
  assert.equal(
    decide({ title: 'LIGE Men Watch', shopName: 'LIGE Watch Dropshipping Store', official: true }),
    'brand'
  );
});

test('homage titles are rejected and short tokens match only as whole words', () => {
  assert.equal(
    decide({
      title: 'Pagani Design PD-1662 Watch Men Submariner Homage',
      shopName: 'Pagani Design Official Store'
    }),
    'junk'
  );
  assert.equal(
    decide({ title: 'OLEVS Watch Men GMT Luxury', shopName: 'OLEVS Official Store' }),
    'homage'
  );
  assert.equal(
    decide({ title: 'BERNY Watch Inspired by Rolex Daytona', shopName: 'BERNY Official Store' }),
    'junk'
  );
  assert.equal(
    decide({ title: 'OLEVS Submariner watch', shopName: 'OLEVS Official Store' }),
    'homage'
  );
  assert.equal(decide({ title: 'OLEVS style watch', shopName: 'OLEVS Official Store' }), 'junk');
  assert.equal(decide({ title: 'OLEVS mod watch', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(decide({ title: 'OLEVS LV watch', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(decide({ title: 'OLEVS Tank watch', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(decide({ title: 'OLEVS G-Shock', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(decide({ title: 'OLEVS G Shock', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(hasAliExpressHomage('OLEVS Men Quartz Watch Stainless Steel Waterproof'), false);
  assert.equal(hasAliExpressHomage('OLEVS modern model submersible customer favorite'), false);
  assert.equal(hasAliExpressHomage('OLEVS luxury watch'), false);
  assert.equal(hasAliExpressHomage('OLEVS luxury brand watch'), true);
  assert.equal(hasAliExpressHomage('OLEVS mods'), true);
  assert.equal(hasAliExpressHomage('Bell & Ross'), true);
});

test('another brand reference code is rejected and own-brand codes and movements stay', () => {
  const shop = 'BERNY Official Store';
  for (const code of ['SNXS75', 'SKX007', 'SRPD55', 'SPB143', 'SBGA211', 'SARB033', '7S26']) {
    assert.equal(decide({ title: `BERNY Titanium Men Watch ${code}`, shopName: shop }), 'reference', code);
    assert.equal(foreignWatchReference(`Seiko ${code}`), '');
  }
  assert.equal(decide({ title: 'BERNY diver 116610', shopName: shop }), 'reference');
  assert.equal(decide({ title: 'OLEVS diver 126610LN', shopName: 'OLEVS Official Store' }), 'reference');
  assert.equal(decide({ title: 'BERNY diver 116610LV', shopName: shop }), 'reference');
  assert.equal(decide({ title: 'BERNY GMT 126710BLNR', shopName: shop }), 'reference');
  assert.equal(foreignWatchReference('Rolex Submariner 116610'), '');
  assert.equal(foreignWatchReference('Rolex Submariner 126610LN'), '');
  assert.equal(foreignWatchReference('Rolex GMT-Master II 126710BLNR'), '');
  assert.equal(foreignWatchReference('Burberry BE3147 110987 Light Gold'), '');
  assert.equal(foreignWatchReference("Burberry Dark Grey Rectangular Men's Sunglasses BE3163 110987 60 BE3163 110987"), '');
  assert.equal(foreignWatchReference('BERNY SNXS watch'), '');
  assert.equal(foreignWatchReference('BERNY AQ-'), '');
  assert.equal(foreignWatchReference('BERNY GST- note'), '');
  assert.equal(decide({ title: 'BERNY AQ-S810', shopName: shop }), 'reference');
  assert.equal(
    ebayRejectionReason({
      title: 'Rolex Submariner 116610',
      condition: 'New',
      brands: ['Rolex', 'Fossil', 'Burberry'],
      currentPrice: 8000,
      discountPercent: 20,
      seller: { topRated: true }
    }),
    null
  );
  assert.equal(
    ebayRejectionReason({
      title: 'Burberry BE3147 110987 Light Gold / Dark Grey 58mm Unisex Sunglasses',
      condition: 'New',
      brands: ['Rolex', 'Fossil', 'Burberry'],
      currentPrice: 180,
      originalPrice: 320,
      discountPercent: 44,
      seller: { topRated: true }
    }),
    null
  );
  assert.equal(
    ebayRejectionReason({
      title: 'Fossil Grant SNXS75',
      condition: 'New',
      brands: ['Rolex', 'Fossil'],
      currentPrice: 120,
      discountPercent: 30,
      seller: { topRated: true }
    }),
    'reference'
  );
  assert.equal(decide({ title: 'BERNY GA-2100', shopName: shop }), 'reference');
  assert.equal(decide({ title: 'OLEVS DW-5600', shopName: 'OLEVS Official Store' }), 'reference');
  assert.equal(foreignWatchReference('Casio GA-2100'), '');
  assert.equal(foreignWatchReference('G-Shock DW-5600'), '');
  assert.equal(decide({ title: 'BERNY 310.30.42', shopName: shop }), 'reference');
  assert.equal(foreignWatchReference('Omega Seamaster 310.30.42'), '');
  assert.equal(decide({ title: 'BERNY WSSA0018', shopName: shop }), 'reference');
  assert.equal(decide({ title: 'BERNY M79030', shopName: shop }), 'reference');
  assert.equal(decide({ title: 'BERNY PAM01312', shopName: shop }), 'reference');
  assert.equal(decide({ title: 'BERNY AB011012', shopName: shop }), 'reference');
  assert.equal(foreignWatchReference('Cartier Santos WSSA0018'), '');
  assert.equal(foreignWatchReference('Tudor Black Bay M79030'), '');
  assert.equal(foreignWatchReference('Panerai Luminor PAM01312'), '');
  assert.equal(foreignWatchReference('Breitling Navitimer AB011012'), '');

  assert.equal(decide({ title: 'BERNY MIYOTA 8215 Automatic 40mm 20ATM', shopName: shop }), null);
  assert.equal(decide({ title: 'BERNY ST2130 Field Watch 10Bar 2026', shopName: shop }), null);
  assert.equal(decide({ title: 'BERNY NH35 mechanical', shopName: shop }), null);
  assert.equal(decide({ title: 'BERNY Seiko NH35', shopName: shop }), 'reference');
  assert.equal(
    decide({
      title: 'BAGSMART Camera Backpack for Nikon Canon DSLR 15.6inch',
      shopName: 'BAGSMART Official Store'
    }),
    null
  );
  assert.equal(decide({ title: 'OLEVS top brand watch', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(decide({ title: 'OLEVS top luxury diver', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(decide({ title: 'OLEVS swiss geneva', shopName: 'OLEVS Official Store' }), 'homage');
  assert.equal(
    aliexpressRejectionReason({
      title: 'Rolex Submariner Swiss Made 116610',
      shopName: 'Rolex Official Store',
      condition: 'New',
      brands: ['Rolex'],
      currentPrice: 8000,
      discountPercent: 20
    }),
    null
  );
});

test('new official-store brands keep the discount cap, new-only rule, and a 30 dollar floor', () => {
  assert.equal(decide({ shopName: 'OLEVS Official Store', currentPrice: 30 }), null);
  assert.equal(decide({ shopName: 'OLEVS Official Store', currentPrice: 29.99, originalPrice: 40, discountPercent: 25 }), 'price');
  assert.equal(decide({ shopName: 'OLEVS Official Store', currentPrice: null, originalPrice: null, discountPercent: null }), 'price');
  assert.equal(
    decide({ shopName: 'OLEVS Official Store', discountPercent: 71, currentPrice: 40, originalPrice: 80 }),
    'discount'
  );
  assert.equal(decide({ shopName: 'OLEVS Official Store', condition: 'Pre-owned' }), 'condition');
  assert.equal(
    aliexpressRejectionReason({
      title: 'Rolex Submariner GMT',
      shopName: 'Rolex Official Store',
      condition: 'New',
      brands: ['Rolex'],
      currentPrice: 8000,
      discountPercent: 20
    }),
    null
  );
  assert.equal(
    aliexpressRejectionReason({
      title: 'Omega Seamaster',
      official: true,
      condition: 'New',
      brands: ['Omega']
    }),
    null
  );
});

test('startup curation keeps a genuine official-store deal and deactivates failures', () => {
  const rows = [
    row(1, plain.title, 'OLEVS Official Store', 45, 'aliexpress'),
    row(2, 'Pagani Design PD-1662 Watch Men Submariner Homage', 'Pagani Design Official Store', 50, 'aliexpress'),
    row(3, 'OLEVS Watch Men GMT Luxury', 'OLEVS Official Store', 45, 'aliexpress'),
    row(4, plain.title, 'OLEVS Watch Factory Store', 45, 'aliexpress'),
    row(5, plain.title, 'OLEVS Official Store', 22, 'aliexpress'),
    row(6, 'Rolex Submariner 116610', 'Rolex Official Store', 4000, 'aliexpress'),
    row(7, plain.title, 'OLEVS Official Store', 45, 'ebay'),
    row(8, 'BERNY Titanium Men Watch Supper Luminous Sport Field Quartz Wristwatch Sapphire SNXS75 Watches', 'BERNY Official Store', 52, 'aliexpress'),
    row(9, "2026 New PAGANI DESIGN Men's Watches Fashion Sports Gold Watch", 'Pagani Design Official Store', 65, 'aliexpress')
  ];
  const db = trackingDb();
  applyCatalogCuration(db, rows, luxury);
  assert.deepEqual(db.deactivated.sort((a, b) => a - b), [2, 3, 4, 5, 7, 8, 9]);
});

test('the dedicated AliExpress rule searches genuine brands every run at a 30 dollar floor', () => {
  const ali = targetedRuleDefinitions(DEFAULT_LUXURY_BRANDS).find((rule) => rule.name === 'AliExpress official stores');
  assert.equal(ali.sources, 'aliexpress');
  assert.equal(ali.min_price, 20);
  assert.equal(ali.min_discount, 25);
  const required = [
    'OLEVS watch',
    'OLEVS Official Store',
    'BERNY watch',
    'BAGSMART backpack',
    'BAGSMART Official Store',
    'Tigernu backpack',
    'Hannah Martin watch',
    'OUPINKE watch'
  ];
  const keywords = ali.aliexpress_keywords.split(',').map((part) => part.trim());
  const rolex = keywords.findIndex((query) => query.toLowerCase() === 'rolex watch');
  const first = aliExpressQueriesForRule(ali, rolex, DEFAULT_LUXURY_BRANDS);
  const second = aliExpressQueriesForRule(ali, first.nextCursor, DEFAULT_LUXURY_BRANDS);
  for (const query of required) {
    assert.equal(first.queries.includes(query), true, query);
    assert.equal(second.queries.includes(query), true, `next ${query}`);
  }
  assert.equal(first.queries.includes('Fossil watch'), true);
  assert.equal(first.queries.includes('Pagani Design watch'), false);
  assert.equal(first.queries.includes('Pagani Design Official Store'), false);
  const both = aliExpressQueriesForRule({ aliexpress_keywords: 'omega watch, rolex watch', sources: 'both' }, 0);
  assert.equal(both.queries.includes('OLEVS watch'), false);
  assert.deepEqual(aliExpressQueryPriceBounds('OLEVS watch', 20, 5000), { minPrice: 30, maxPrice: 5000 });
  assert.deepEqual(aliExpressQueryPriceBounds('Rolex watch', 20, 5000), { minPrice: 20, maxPrice: 5000 });
  assert.deepEqual(aliExpressQueryPriceBounds('BAGSMART backpack', 20, 25), { minPrice: 30, maxPrice: 30 });
});

test('homepage caps AliExpress and each official brand without dropping deals', () => {
  const ebayBrands = ['Omega', 'Cartier', 'Tudor', 'Longines', 'Fossil', 'Gucci', 'Prada', 'Coach', 'Invicta'];
  const ebay = [];
  for (const brand of ebayBrands) {
    for (let i = 0; i < 5; i++) ebay.push({ id: `ebay-${brand}-${i}`, title: `${brand} watch ${i}`, source: 'ebay', category_name: 'Watches' });
  }
  const olevs = Array.from({ length: 20 }, (_, i) => ({
    id: `olevs-${i}`,
    title: 'OLEVS Men Quartz Watch Stainless Steel Waterproof',
    source: 'aliexpress',
    category_name: 'Watches'
  }));
  const brandPages = diversifyDealPages([...olevs, ...ebay], { brands: ebayBrands, pageSize: 50 });
  const brandPage = brandPages[0];
  const olevsOnPage = brandPage.filter((deal) => deal.id.startsWith('olevs-')).length;
  assert.ok(olevsOnPage <= 8, `OLEVS ${olevsOnPage}`);
  assert.equal(brandPages.flat().length, olevs.length + ebay.length);

  const officialTitles = {
    OLEVS: 'OLEVS Men Quartz Watch Stainless Steel Waterproof',
    BERNY: 'BERNY Men Quartz Watch',
    BAGSMART: 'BAGSMART backpack travel',
    Tigernu: 'Tigernu backpack travel',
    'Hannah Martin': 'Hannah Martin Men Quartz Watch',
    OUPINKE: 'OUPINKE Men Quartz Watch'
  };
  const aliDeals = [];
  for (const [brand, title] of Object.entries(officialTitles)) {
    for (let i = 0; i < 4; i++) {
      aliDeals.push({ id: `ae-${brand}-${i}`, title, source: 'aliexpress', category_name: 'Watches' });
    }
  }
  const mixedPages = diversifyDealPages([...aliDeals, ...ebay], { brands: ebayBrands, pageSize: 50 });
  const aliOnPage = mixedPages[0].filter((deal) => deal.source === 'aliexpress').length;
  assert.ok(aliOnPage <= 10, `AliExpress ${aliOnPage}`);
  assert.equal(mixedPages.flat().filter((deal) => deal.source === 'aliexpress').length, aliDeals.length);
  assert.equal(mixedPages.flat().length, aliDeals.length + ebay.length);
});

function row(id, title, sellerName, current, source) {
  const original = current < 30 ? 40 : current * 2;
  return {
    id,
    title,
    condition: 'New',
    image_url: `https://ae01.alicdn.com/kf/${id}.jpg`,
    is_active: 1,
    discount_percent: 50,
    original_price: original,
    current_price: current,
    has_real_discount: 1,
    created_at: '2026-12-16',
    source,
    seller_name: sellerName,
    seller_top_rated: 1
  };
}

function trackingDb() {
  const deactivated = [];
  return {
    deactivated,
    run(sql, params) {
      if (String(sql).includes('is_active')) deactivated.push(params[0]);
      return { changes: 1 };
    }
  };
}
