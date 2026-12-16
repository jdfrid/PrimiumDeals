import { createHmac } from 'crypto';
import { resolveMarketplacePrice } from './dealPricing.js';

const API_URL = 'https://api-sg.aliexpress.com/sync';

/** GMT+8 timestamp required by the AliExpress Open Platform TOP protocol. */
export function formatGmt8Timestamp(date = new Date()) {
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
}

/**
 * Uppercase HMAC-SHA256 of the sorted non-empty key+value pairs.
 * `sign` itself is excluded. The app secret is the HMAC key and is never logged.
 */
export function signTopRequest(params, appSecret) {
  const base = Object.keys(params)
    .filter((key) => key !== 'sign' && params[key] != null && String(params[key]) !== '')
    .sort()
    .map((key) => `${key}${params[key]}`)
    .join('');
  return createHmac('sha256', appSecret).update(base, 'utf8').digest('hex').toUpperCase();
}

export function extractAffiliateProducts(payload) {
  if (!payload || typeof payload !== 'object') return [];
  if (payload.error_response) {
    const err = payload.error_response;
    const message = err.sub_msg || err.msg || err.code || 'AliExpress API error';
    const error = new Error(String(message));
    error.code = err.code;
    throw error;
  }
  const wrapper =
    payload.aliexpress_affiliate_product_query_response ||
    payload.aliexpress_affiliate_product_hotproduct_query_response ||
    payload;
  const result = wrapper.resp_result?.result || wrapper.result || {};
  let products = result.products?.product || result.products || [];
  if (!Array.isArray(products)) products = products ? [products] : [];
  return products;
}

export function extractPromotionLink(payload) {
  if (!payload || payload.error_response) return '';
  const wrapper = payload.aliexpress_affiliate_link_generate_response || payload;
  const result = wrapper.resp_result?.result || wrapper.result || {};
  const links = result.promotion_links?.promotion_link || result.promotion_links || [];
  const list = Array.isArray(links) ? links : [links];
  const first = list.find(Boolean) || {};
  return first.promotion_link || first.promotionLink || '';
}

/**
 * AliExpress min_sale_price / max_sale_price are the lowest currency unit (cents for USD).
 * $31.41 is 3141. Dollar rule bounds must be converted before the request.
 */
export function dollarsToAliExpressCents(dollars) {
  const amount = Number(dollars);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100);
}

export function aliExpressSalePriceParams(minPrice, maxPrice) {
  const params = {};
  const minCents = dollarsToAliExpressCents(minPrice);
  const maxCents = dollarsToAliExpressCents(maxPrice);
  if (minCents != null) params.min_sale_price = minCents;
  if (maxCents != null) params.max_sale_price = maxCents;
  return params;
}

function parseMoney(value) {
  if (value == null || value === '') return null;
  const n = Number(String(value).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : null;
}

export let loggedAliExpressFields = false;

/** True only when a response field itself says the shop is official or brand-authorized. */
export function aliExpressOfficialFlag(product) {
  if (!product || typeof product !== 'object') return false;
  if (!loggedAliExpressFields) {
    loggedAliExpressFields = true;
    console.log(`🌏 AliExpress product.query fields: ${Object.keys(product).sort().join(', ')}`);
  }
  for (const [key, value] of Object.entries(product)) {
    if (!/official|authorized|authorised|flagship|brand_?store/i.test(key)) continue;
    if (value === true || value === 1 || value === '1' || value === 'true' || value === 'Y' || value === 'yes') return true;
    if (typeof value === 'string' && /\b(official|authorized|authorised|flagship)\b/i.test(value)) return true;
  }
  return false;
}

export function mapAffiliateProduct(product, { minDiscount = 0, trackingId = 'default' } = {}) {
  const current = parseMoney(product.target_sale_price) ?? parseMoney(product.sale_price);
  const original = parseMoney(product.target_original_price) ?? parseMoney(product.original_price);
  const priced = resolveMarketplacePrice({
    currentPrice: current,
    originalPriceValue: original,
    minDiscount
  });
  if (!priced) return null;

  const productId = String(product.product_id || '').trim();
  if (!productId) return null;
  const itemId = `ae:${productId}`;
  const detailUrl = product.product_detail_url || '';
  const promotionLink = product.promotion_link || '';
  const affiliateUrl = promotionLink || detailUrl;

  return {
    ebayItemId: itemId,
    sourceItemId: itemId,
    source: 'aliexpress',
    title: product.product_title || '',
    imageUrl: product.product_main_image_url || '',
    originalPrice: priced.originalPrice,
    currentPrice: priced.currentPrice,
    discountPercent: priced.discountPercent,
    hasRealDiscount: priced.hasRealDiscount,
    currency: product.target_sale_price_currency || product.sale_price_currency || 'USD',
    condition: 'New',
    ebayUrl: affiliateUrl,
    affiliateUrl,
    detailUrl,
    needsAffiliateLink: !promotionLink && !!detailUrl,
    categoryId: String(product.second_level_category_id || product.first_level_category_id || ''),
    categoryName: product.second_level_category_name || product.first_level_category_name || '',
    sellerName: product.shop_name || product.store_name || product.shop_title || '',
    shopId: String(product.shop_id || ''),
    shopUrl: product.shop_url || '',
    official: aliExpressOfficialFlag(product),
    trackingId
  };
}

class AliExpressService {
  constructor() {
    this.endpoint = API_URL;
  }

  get appKey() {
    return (process.env.ALIEXPRESS_APP_KEY || '').trim();
  }

  get appSecret() {
    return process.env.ALIEXPRESS_APP_SECRET || '';
  }

  get trackingId() {
    return (process.env.ALIEXPRESS_TRACKING_ID || 'default').trim() || 'default';
  }

  isConfigured() {
    return !!(this.appKey && String(this.appSecret).trim());
  }

  status() {
    return {
      configured: this.isConfigured(),
      trackingId: this.trackingId,
      appKeySet: !!this.appKey,
      appSecretSet: !!String(this.appSecret).trim()
    };
  }

  async call(method, business = {}) {
    if (!this.isConfigured()) {
      throw new Error('AliExpress is not configured. Set ALIEXPRESS_APP_KEY and ALIEXPRESS_APP_SECRET.');
    }
    const params = {
      method,
      app_key: this.appKey,
      timestamp: formatGmt8Timestamp(),
      format: 'json',
      v: '2.0',
      sign_method: 'sha256',
      simplify: 'true'
    };
    for (const [key, value] of Object.entries(business)) {
      if (value == null || value === '') continue;
      params[key] = String(value);
    }
    params.sign = signTopRequest(params, this.appSecret);
    const body = new URLSearchParams(params);
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body,
      redirect: 'manual'
    });
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`AliExpress returned a non-JSON response (${response.status})`);
    }
    if (!response.ok && data.error_response) {
      extractAffiliateProducts(data);
    }
    return data;
  }

  async searchProducts({ keywords, minPrice = 0, maxPrice = 0, minDiscount = 0, categoryIds = '', sort = '', pages = 2, stats = null } = {}) {
    if (!this.isConfigured()) return [];
    const pageCount = Math.min(2, Math.max(1, Number(pages) || 2));
    const mapped = [];
    const seen = new Set();
    for (let page = 1; page <= pageCount; page++) {
      let batch = [];
      try {
        batch = await this.searchProductsPage({ keywords, minPrice, maxPrice, minDiscount, categoryIds, sort, page, stats });
      } catch (error) {
        if (page === 1) throw error;
        console.warn(`⚠️ AliExpress page ${page} skipped:`, error.message);
        break;
      }
      for (const item of batch) {
        if (seen.has(item.sourceItemId)) continue;
        seen.add(item.sourceItemId);
        mapped.push(item);
      }
      if (batch.length < 50) break;
      if (page < pageCount) await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return mapped;
  }

  async searchProductsPage({ keywords, minPrice = 0, maxPrice = 0, minDiscount = 0, categoryIds = '', sort = '', page = 1, stats = null } = {}) {
    const allowedSort = new Set(['LAST_VOLUME_DESC', 'LAST_VOLUME_ASC', 'SALE_PRICE_ASC', 'SALE_PRICE_DESC']);
    const business = {
      keywords,
      page_no: page,
      page_size: 50,
      target_currency: 'USD',
      target_language: 'EN',
      ship_to_country: 'US',
      tracking_id: this.trackingId,
      platform_product_type: 'ALL'
    };
    const categories = String(categoryIds || '').trim();
    if (categories) business.category_ids = categories;
    if (allowedSort.has(String(sort || '').trim())) business.sort = String(sort).trim();
    Object.assign(business, aliExpressSalePriceParams(minPrice, maxPrice));

    const data = await this.call('aliexpress.affiliate.product.query', business);
    const products = extractAffiliateProducts(data);
    if (stats) {
      stats.apiRows = (stats.apiRows || 0) + products.length;
      stats.shops = stats.shops || new Map();
      for (const product of products) {
        const shop = String(product.shop_name || product.store_name || '').replace(/\s+/g, ' ').trim() || '(none)';
        const key = `${shop} [${product.shop_id || ''}]`;
        stats.shops.set(key, (stats.shops.get(key) || 0) + 1);
      }
    }
    const mapped = [];
    for (const product of products) {
      const item = mapAffiliateProduct(product, { minDiscount, trackingId: this.trackingId });
      if (!item) {
        if (stats) stats.unpricedOrLowDiscount = (stats.unpricedOrLowDiscount || 0) + 1;
        continue;
      }
      if (item.needsAffiliateLink) {
        try {
          const link = await this.generateLink(item.detailUrl);
          if (link) {
            item.affiliateUrl = link;
            item.ebayUrl = link;
          }
        } catch (err) {
          console.warn(`AliExpress link.generate skipped for ${item.sourceItemId}:`, err.message);
        }
      }
      mapped.push(item);
    }
    return mapped;
  }

  async generateLink(sourceUrl) {
    if (!sourceUrl) return '';
    const data = await this.call('aliexpress.affiliate.link.generate', {
      promotion_link_type: 0,
      source_values: sourceUrl,
      tracking_id: this.trackingId
    });
    return extractPromotionLink(data);
  }
}

const aliexpressService = new AliExpressService();
export default aliexpressService;
