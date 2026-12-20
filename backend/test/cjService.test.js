import test from 'node:test';
import assert from 'node:assert/strict';
import cjService, {
  cjPartnerIds,
  extractShoppingProducts,
  isCjConfigured,
  mapCjCategory,
  mapCjProduct,
  resolveCjPrice,
  cjRejectionReason
} from '../src/services/cjService.js';
import { deactivateUnavailableCjDeals, shouldSkipAutomaticCjSync, syncCjCatalog } from '../src/services/cjSync.js';
import { cjCatalogRejectionReason } from '../src/services/dealCuration.js';
import { sellerNameForSource } from '../src/services/storefrontContent.js';
import { resolveDealOutboundUrl } from '../src/utils/dealOutboundUrl.js';
import { dealJsonLd } from '../src/services/storefrontSeo.js';
import { renderRss } from '../src/services/storefrontContent.js';

const allow = ['Invicta', 'Gucci', 'Saint Laurent', 'Maui Jim'];

function ashfordProduct(overrides = {}) {
  return {
    id: 'ash-100',
    title: 'Invicta Pro Diver Men Watch',
    brand: 'Invicta',
    description: 'Stainless steel watch',
    price: { amount: '89.99', currency: 'USD' },
    salePrice: null,
    imageLink: 'https://cdn.shopify.com/s/files/1/ashford/invicta.jpg',
    link: 'https://www.ashford.com/products/invicta-pro-diver',
    availability: 'in stock',
    googleProductCategory: { id: '201', name: 'Apparel & Accessories > Jewelry > Watches' },
    productType: 'Watches',
    advertiserId: '2173013',
    advertiserName: 'Ashford',
    joinedStatus: 'joined',
    linkCode: { clickUrl: 'https://www.anrdoezrs.net/click-123-456?url=https%3A%2F%2Fwww.ashford.com%2Fproducts%2Finvicta' },
    ...overrides
  };
}

test('defaults partner ids to Ashford and stays unconfigured without a token', () => {
  const previous = {
    token: process.env.CJ_API_TOKEN,
    partners: process.env.CJ_PARTNER_IDS,
    ashford: process.env.CJ_ASHFORD_ADVERTISER_ID
  };
  delete process.env.CJ_API_TOKEN;
  delete process.env.CJ_PARTNER_IDS;
  delete process.env.CJ_ASHFORD_ADVERTISER_ID;
  assert.equal(isCjConfigured(), false);
  assert.equal(cjService.isConfigured(), false);
  assert.deepEqual(cjPartnerIds(), ['2173013']);
  process.env.CJ_PARTNER_IDS = '2173013,999';
  assert.deepEqual(cjPartnerIds(), ['2173013', '999']);
  if (previous.token != null) process.env.CJ_API_TOKEN = previous.token;
  else delete process.env.CJ_API_TOKEN;
  if (previous.partners != null) process.env.CJ_PARTNER_IDS = previous.partners;
  else delete process.env.CJ_PARTNER_IDS;
  if (previous.ashford != null) process.env.CJ_ASHFORD_ADVERTISER_ID = previous.ashford;
  else delete process.env.CJ_ASHFORD_ADVERTISER_ID;
});

test('parses shoppingProducts GraphQL payloads and surfaces API errors', () => {
  const parsed = extractShoppingProducts({
    data: {
      shoppingProducts: {
        totalCount: 9179,
        count: 1,
        limit: 100,
        resultList: [ashfordProduct()]
      }
    }
  });
  assert.equal(parsed.totalCount, 9179);
  assert.equal(parsed.resultList[0].title, 'Invicta Pro Diver Men Watch');
  assert.throws(() => extractShoppingProducts({ errors: [{ message: 'unauthorized' }] }), /unauthorized/);
});

test('null salePrice stores the Ashford price with no fabricated discount', () => {
  const priced = resolveCjPrice(ashfordProduct());
  assert.equal(priced.currentPrice, 89.99);
  assert.equal(priced.originalPrice, null);
  assert.equal(priced.discountPercent, 0);
  assert.equal(priced.hasRealDiscount, false);

  const mapped = mapCjProduct(ashfordProduct({ advertiserName: 'ashford' }), { brands: allow });
  assert.equal(mapped.source, 'cj');
  assert.equal(mapped.sellerName, 'Ashford');
  assert.equal(mapped.brand, 'Invicta');
  assert.equal(mapped.originalPrice, null);
  assert.equal(mapped.discountPercent, 0);
  assert.equal(mapped.currentPrice, 89.99);
  assert.equal(mapped.affiliateUrl, ashfordProduct().linkCode.clickUrl);
  assert.equal(mapped.imageUrl, 'https://cdn.shopify.com/s/files/1/ashford/invicta.jpg');
});

test('computes a real discount only when salePrice is lower and caps it at 70%', () => {
  const sale = resolveCjPrice(ashfordProduct({
    price: { amount: '200', currency: 'USD' },
    salePrice: { amount: '150', currency: 'USD' }
  }));
  assert.equal(sale.currentPrice, 150);
  assert.equal(sale.originalPrice, 200);
  assert.equal(sale.discountPercent, 25);
  assert.equal(sale.hasRealDiscount, true);

  const steep = mapCjProduct(ashfordProduct({
    price: { amount: '200', currency: 'USD' },
    salePrice: { amount: '40', currency: 'USD' }
  }), { brands: allow });
  assert.equal(steep, null);

  const notLower = resolveCjPrice(ashfordProduct({
    salePrice: { amount: '99.99', currency: 'USD' }
  }));
  assert.equal(notLower.originalPrice, null);
  assert.equal(notLower.discountPercent, 0);
});

test('maps luxury categories and skips generic apparel', () => {
  assert.equal(mapCjCategory({ title: 'Maui Jim Polarized Sunglasses', googleProductCategory: { name: 'Sunglasses' } }), 'Sunglasses');
  assert.equal(mapCjCategory({ title: 'Gucci Leather Handbag' }), 'Handbags');
  assert.equal(mapCjCategory({ title: 'Saint Laurent Silk Shirt', googleProductCategory: { name: 'Apparel & Accessories > Clothing > Shirts' } }), '');
  assert.equal(mapCjProduct(ashfordProduct({
    title: 'Gucci Cotton T-Shirt',
    brand: 'Gucci',
    googleProductCategory: { name: 'Apparel & Accessories > Clothing' },
    productType: 'Shirts'
  }), { brands: allow }), null);
});

test('reuses anti-counterfeit filters and accepts Ashford authorized brands', () => {
  assert.equal(cjRejectionReason({
    title: 'Rolex style Submariner watch',
    brand: 'Invicta',
    condition: 'New',
    brands: allow,
    discountPercent: 0,
    currentPrice: 80
  }), 'junk');
  assert.equal(mapCjProduct(ashfordProduct({ title: 'Replica Invicta watch' }), { brands: allow }), null);
  assert.equal(mapCjProduct(ashfordProduct({
    title: 'Maui Jim Red Sands Sunglasses',
    brand: 'Maui Jim',
    googleProductCategory: { name: 'Sunglasses' },
    productType: 'Sunglasses'
  }), { brands: allow })?.categoryName, 'Sunglasses');
  assert.equal(mapCjProduct(ashfordProduct({ availability: 'out of stock' }), { brands: allow }), null);
  assert.equal(mapCjProduct(ashfordProduct({ imageLink: '' }), { brands: allow }), null);
});

test('CJ curation keeps a feed-brand match and scheduled sync honors the admin toggle', () => {
  assert.equal(cjCatalogRejectionReason({
    title: 'Pro Diver Men Watch',
    brand: 'Invicta',
    condition: 'New',
    brands: allow,
    currentPrice: 89
  }), null);
  assert.deepEqual(shouldSkipAutomaticCjSync({ configured: true, providerEnabled: false }), {
    skip: true,
    reason: 'CJ provider disabled'
  });
  assert.deepEqual(shouldSkipAutomaticCjSync({ configured: true, providerEnabled: true }), {
    skip: false,
    reason: null
  });
});

test('out-of-stock CJ products deactivate matching public deals immediately', () => {
  const rows = [
    { id: 11, ebay_item_id: 'cj:2173013:ash-100', source_item_id: 'cj:2173013:ash-100', is_active: 1 },
    { id: 12, ebay_item_id: 'cj:2173013:other', source_item_id: 'cj:2173013:other', is_active: 1 }
  ];
  const prepareFn = (sql) => ({
    get: (a, b) => rows.find((row) => row.ebay_item_id === a || row.source_item_id === b) || null,
    run: (id) => {
      const row = rows.find((item) => item.id === id);
      if (row) row.is_active = 0;
      return { changes: row ? 1 : 0 };
    }
  });
  const removed = deactivateUnavailableCjDeals(['cj:2173013:ash-100'], prepareFn);
  assert.equal(removed, 1);
  assert.equal(rows[0].is_active, 0);
  assert.equal(rows[1].is_active, 1);
});

test('CJ fetch records unavailable product ids from the current slice', async () => {
  const previous = process.env.CJ_API_TOKEN;
  process.env.CJ_API_TOKEN = 'test-cj-token-not-real';
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async text() {
      return JSON.stringify({
        data: {
          shoppingProducts: {
            totalCount: 2,
            count: 2,
            limit: 100,
            resultList: [
              ashfordProduct(),
              ashfordProduct({ id: 'ash-oos', availability: 'out of stock' })
            ]
          }
        }
      });
    }
  });
  try {
    const fetched = await cjService.fetchCuratedProducts({ brands: allow, startOffset: 0, maxPages: 1 });
    assert.equal(fetched.items.length, 1);
    assert.deepEqual(fetched.unavailableIds, ['cj:2173013:ash-oos']);
  } finally {
    global.fetch = originalFetch;
    if (previous != null) process.env.CJ_API_TOKEN = previous;
    else delete process.env.CJ_API_TOKEN;
  }
});

test('CJ sync no-ops when CJ_API_TOKEN is missing', async () => {
  const previous = process.env.CJ_API_TOKEN;
  delete process.env.CJ_API_TOKEN;
  const result = await syncCjCatalog();
  assert.equal(result.skipped, true);
  assert.equal(result.itemsFound, 0);
  if (previous != null) process.env.CJ_API_TOKEN = previous;
});

test('CJ fetch sends the verified GraphQL query and bearer header', async () => {
  const previous = process.env.CJ_API_TOKEN;
  process.env.CJ_API_TOKEN = 'test-cj-token-not-real';
  const calls = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          data: { shoppingProducts: { totalCount: 1, count: 1, limit: 100, resultList: [ashfordProduct()] } }
        });
      }
    };
  };
  try {
    const batch = await cjService.queryShoppingProducts({ offset: 0, limit: 100 });
    assert.equal(batch.resultList.length, 1);
    assert.equal(calls[0].url, 'https://ads.api.cj.com/query');
    assert.equal(calls[0].options.headers.Authorization, 'Bearer test-cj-token-not-real');
    const body = JSON.parse(calls[0].options.body);
    assert.match(body.query, /shoppingProducts/);
    assert.equal(body.variables.companyId, '7818884');
    assert.equal(body.variables.pid, '101961042');
    assert.deepEqual(body.variables.partnerIds, ['2173013']);
  } finally {
    global.fetch = originalFetch;
    if (previous != null) process.env.CJ_API_TOKEN = previous;
    else delete process.env.CJ_API_TOKEN;
  }
});

test('source labels, outbound URLs, schema, and RSS do not treat CJ as eBay', () => {
  assert.equal(sellerNameForSource('cj'), 'Ashford');
  assert.equal(sellerNameForSource('cj', 'Ashford'), 'Ashford');
  assert.equal(sellerNameForSource('cj', 'ashford'), 'Ashford');
  assert.equal(sellerNameForSource('aliexpress'), 'AliExpress');
  assert.equal(sellerNameForSource('unknown-shop'), 'Unknown Shop');
  assert.equal(sellerNameForSource(''), 'eBay');

  const clickUrl = 'https://www.kqzyfj.com/click-7818884-15734343?url=https%3A%2F%2Fwww.ashford.com%2Fp';
  assert.equal(resolveDealOutboundUrl({ source: 'cj', ebay_url: clickUrl, ebay_item_id: 'cj:2173013:1' }), clickUrl);
  assert.equal(resolveDealOutboundUrl({ source: 'mystery', ebay_url: 'https://merchant.example/item/9' }), 'https://merchant.example/item/9');

  const jsonLd = dealJsonLd({
    id: 44,
    title: 'Invicta Pro Diver Men Watch',
    current_price: 89.99,
    source: 'cj',
    seller_name: 'Ashford'
  });
  assert.equal(jsonLd.offers.seller.name, 'Ashford');

  const xml = renderRss([{
    id: 44,
    title: 'Invicta Pro Diver Men Watch',
    current_price: 89.99,
    original_price: null,
    currency: 'USD',
    source: 'cj',
    seller_name: 'Ashford',
    image_url: 'https://cdn.shopify.com/s/files/1/ashford/invicta.jpg',
    is_active: 1,
    created_at: '2026-12-19'
  }]);
  assert.match(xml, /<source>Ashford<\/source>/);
  assert.match(xml, /<dc:creator>Ashford<\/dc:creator>/);
  assert.match(xml, /<link>https:\/\/dealsluxy\.com\/deal\/44<\/link>/);
  assert.equal(xml.includes('was USD'), false);
  assert.equal(xml.includes('eBay'), false);
});
