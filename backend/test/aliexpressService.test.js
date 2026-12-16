import test from 'node:test';
import assert from 'node:assert/strict';
import aliexpressService, {
  signTopRequest,
  formatGmt8Timestamp,
  dollarsToAliExpressCents,
  aliExpressSalePriceParams,
  mapAffiliateProduct,
  extractAffiliateProducts,
  extractPromotionLink
} from '../src/services/aliexpressService.js';

test('signs TOP requests with uppercase HMAC-SHA256 and ignores the sign field', () => {
  const sign = signTopRequest(
    {
      method: 'aliexpress.affiliate.product.query',
      app_key: 'app-key',
      timestamp: '2026-12-16 12:00:00',
      sign: 'should-not-affect',
      keywords: 'omega'
    },
    'test-secret'
  );
  assert.equal(sign, signTopRequest({
    keywords: 'omega',
    timestamp: '2026-12-16 12:00:00',
    app_key: 'app-key',
    method: 'aliexpress.affiliate.product.query'
  }, 'test-secret'));
  assert.match(sign, /^[0-9A-F]{64}$/);
});

test('stays unconfigured when the app secret is missing and defaults the tracking id', () => {
  const previous = {
    key: process.env.ALIEXPRESS_APP_KEY,
    secret: process.env.ALIEXPRESS_APP_SECRET,
    tracking: process.env.ALIEXPRESS_TRACKING_ID
  };
  delete process.env.ALIEXPRESS_APP_KEY;
  delete process.env.ALIEXPRESS_APP_SECRET;
  delete process.env.ALIEXPRESS_TRACKING_ID;
  assert.equal(aliexpressService.isConfigured(), false);
  assert.equal(aliexpressService.trackingId, 'default');
  if (previous.key != null) process.env.ALIEXPRESS_APP_KEY = previous.key;
  if (previous.secret != null) process.env.ALIEXPRESS_APP_SECRET = previous.secret;
  if (previous.tracking != null) process.env.ALIEXPRESS_TRACKING_ID = previous.tracking;
});

test('converts dollar rule bounds to AliExpress cents', () => {
  assert.equal(dollarsToAliExpressCents(31.41), 3141);
  assert.equal(dollarsToAliExpressCents(100), 10000);
  assert.equal(dollarsToAliExpressCents(5000), 500000);
  assert.equal(dollarsToAliExpressCents(0), null);
  assert.equal(dollarsToAliExpressCents(-5), null);
  assert.deepEqual(aliExpressSalePriceParams(100, 5000), {
    min_sale_price: 10000,
    max_sale_price: 500000
  });
  assert.deepEqual(aliExpressSalePriceParams(0, 0), {});
});

test('formats timestamps in GMT+8', () => {
  assert.equal(formatGmt8Timestamp(new Date('2026-12-16T04:00:00.000Z')), '2026-12-16 12:00:00');
});

test('keeps a real AliExpress sale versus original price and drops listings without one', () => {
  const kept = mapAffiliateProduct({
    product_id: 99,
    product_title: 'Omega Seamaster homage',
    target_sale_price: '80',
    target_original_price: '100',
    target_sale_price_currency: 'USD',
    promotion_link: 'https://s.click.aliexpress.com/e/example',
    product_main_image_url: 'https://ae01.alicdn.com/example.jpg',
    second_level_category_name: 'Watches'
  }, { minDiscount: 10 });
  assert.equal(kept.sourceItemId, 'ae:99');
  assert.equal(kept.hasRealDiscount, true);
  assert.equal(kept.discountPercent, 20);
  assert.equal(kept.affiliateUrl, 'https://s.click.aliexpress.com/e/example');

  const dropped = mapAffiliateProduct({
    product_id: 100,
    product_title: 'Plain watch',
    target_sale_price: '40',
    target_original_price: '40'
  }, { minDiscount: 10 });
  assert.equal(dropped, null);
});

test('reads products and promotion links from AliExpress envelopes', () => {
  const products = extractAffiliateProducts({
    aliexpress_affiliate_product_query_response: {
      resp_result: { result: { products: { product: [{ product_id: 1 }] } } }
    }
  });
  assert.equal(products.length, 1);
  assert.throws(() => extractAffiliateProducts({ error_response: { msg: 'nope', code: 50 } }));
  assert.equal(extractPromotionLink({
    aliexpress_affiliate_link_generate_response: {
      resp_result: { result: { promotion_links: { promotion_link: [{ promotion_link: 'https://s.click.aliexpress.com/e/abc' }] } } }
    }
  }), 'https://s.click.aliexpress.com/e/abc');
});
