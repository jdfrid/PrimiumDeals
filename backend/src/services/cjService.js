import {
  titleMatchesBrand,
  DEFAULT_LUXURY_BRANDS,
  GLOBAL_MAX_DISCOUNT,
  CJ_AUTHORIZED_BRANDS,
  cjBrandsForAllowList,
  listingRejectionReason
} from './dealCuration.js';

const API_URL = 'https://ads.api.cj.com/query';
const DEFAULT_COMPANY_ID = '7818884';
const DEFAULT_PROPERTY_ID = '101961042';
const DEFAULT_ASHFORD_ADVERTISER_ID = '2173013';
const PAGE_SIZE = 100;
const MAX_PAGES = 16;
const PER_CATEGORY_CAP = 40;
const PAGE_DELAY_MS = 250;
const OFFSET_SETTING = 'cj_catalog_offset';

export const CJ_SHOPPING_PRODUCTS_QUERY = `
  query($companyId: ID!, $partnerIds: [ID!], $pid: ID!, $limit: Int!, $offset: Int!) {
    shoppingProducts(companyId: $companyId, partnerIds: $partnerIds, limit: $limit, offset: $offset) {
      totalCount
      count
      limit
      resultList {
        id
        title
        brand
        description
        price { amount currency }
        salePrice { amount currency }
        imageLink
        link
        availability
        googleProductCategory { id name }
        productType
        advertiserId
        advertiserName
        joinedStatus
        linkCode(pid: $pid) { clickUrl }
      }
    }
  }
`;

export { CJ_AUTHORIZED_BRANDS, cjBrandsForAllowList };

const CATEGORY_RULES = [
  { name: 'Sunglasses', patterns: [/\bsunglasses?\b/i, /\beyewear\b/i] },
  { name: 'Watches', patterns: [/\bwatches\b/i, /\bwatch\b/i, /\bwristwatch(?:es)?\b/i] },
  { name: 'Handbags', patterns: [/\bhandbags?\b/i, /\bshoulder bags?\b/i, /\btote bags?\b/i, /\bcrossbody\b/i, /\bclutches\b/i, /\bpurses?\b/i, /\bwallets?\b/i, /\bbags?\b/i] },
  { name: 'Jewelry', patterns: [/\bjewel(?:ry|lery)\b/i, /\bnecklaces?\b/i, /\bbracelets?\b/i, /\bearrings?\b/i, /\bpendants?\b/i, /\brings?\b/i] },
  { name: 'Shoes', patterns: [/\bshoes?\b/i, /\bsneakers?\b/i, /\bboots?\b/i, /\bloafers?\b/i, /\bsandals?\b/i, /\bpumps?\b/i] },
  { name: 'Fragrances', patterns: [/\bfragrances?\b/i, /\bperfumes?\b/i, /\bcolognes?\b/i, /\beau de\b/i] },
  { name: 'Accessories', patterns: [/\baccessories\b/i, /\bbelts?\b/i, /\bscar(?:f|ves)\b/i, /\bcufflinks?\b/i, /\bhats?\b/i, /\bties?\b/i] }
];

const SKIP_CATEGORY = [
  /\bapparel\b/i,
  /\bclothing\b/i,
  /\bshirts?\b/i,
  /\bdresses\b/i,
  /\bpants\b/i,
  /\bjeans\b/i,
  /\bjackets?\b/i,
  /\bsweaters?\b/i
];

function envValue(name, fallback = '') {
  const value = String(process.env[name] || '').trim();
  return value || fallback;
}

export function cjCompanyId() {
  return envValue('CJ_COMPANY_ID', DEFAULT_COMPANY_ID);
}

export function cjPropertyId() {
  return envValue('CJ_PROPERTY_ID', DEFAULT_PROPERTY_ID);
}

export function cjAshfordAdvertiserId() {
  return envValue('CJ_ASHFORD_ADVERTISER_ID', DEFAULT_ASHFORD_ADVERTISER_ID);
}

export function cjPartnerIds() {
  const override = envValue('CJ_PARTNER_IDS');
  const raw = override || cjAshfordAdvertiserId();
  const ids = raw.split(',').map((part) => part.trim()).filter(Boolean);
  return ids.length ? ids : [DEFAULT_ASHFORD_ADVERTISER_ID];
}

export function cjApiToken() {
  return envValue('CJ_API_TOKEN');
}

export function isCjConfigured() {
  return Boolean(cjApiToken());
}

export function cjStatus() {
  return {
    configured: isCjConfigured(),
    companyId: cjCompanyId(),
    propertyId: cjPropertyId(),
    partnerIds: cjPartnerIds(),
    tokenSet: Boolean(cjApiToken())
  };
}

function parseAmount(value) {
  if (value == null || value === '') return null;
  const amount = Number(String(value).replace(/[^0-9.]/g, ''));
  return Number.isFinite(amount) ? amount : null;
}

function moneyAmount(money) {
  if (!money || typeof money !== 'object') return { amount: null, currency: '' };
  return {
    amount: parseAmount(money.amount),
    currency: String(money.currency || '').trim().toUpperCase()
  };
}

function isHttpsUrl(value) {
  return /^https?:\/\//i.test(String(value || '').trim());
}

export function isInStock(availability) {
  const text = String(availability || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  return text === 'in stock' || text === 'instock';
}

function categoryHaystack({ googleProductCategory, productType, title } = {}) {
  const googleName = String(googleProductCategory?.name || googleProductCategory || '')
    .replace(/apparel\s*&\s*accessories/ig, ' ')
    .trim();
  return [googleName, productType || '', title || ''].join(' ');
}

export function mapCjCategory(product = {}) {
  const haystack = categoryHaystack(product);
  for (const rule of CATEGORY_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(haystack))) return rule.name;
  }
  if (SKIP_CATEGORY.some((pattern) => pattern.test(haystack))) return '';
  return '';
}

/**
 * Ashford's `price` is usually already the selling price and `salePrice` is null.
 * Never invent an original price or discount when salePrice is missing or not lower.
 */
export function resolveCjPrice(product) {
  const price = moneyAmount(product?.price);
  if (price.amount == null || price.amount <= 0) return null;
  if (price.currency && price.currency !== 'USD') return null;

  const sale = moneyAmount(product?.salePrice);
  const saleIsReal =
    sale.amount != null &&
    sale.amount > 0 &&
    sale.amount < price.amount &&
    (!sale.currency || sale.currency === 'USD');

  if (!saleIsReal) {
    return {
      currentPrice: Math.round(price.amount * 100) / 100,
      originalPrice: null,
      discountPercent: 0,
      hasRealDiscount: false,
      currency: 'USD'
    };
  }

  const currentPrice = Math.round(sale.amount * 100) / 100;
  const originalPrice = Math.round(price.amount * 100) / 100;
  const discountPercent = Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
  return {
    currentPrice,
    originalPrice,
    discountPercent,
    hasRealDiscount: discountPercent >= 1,
    currency: 'USD'
  };
}

export function cjRejectionReason({
  title,
  brand,
  condition = 'New',
  brands,
  discountPercent,
  originalPrice,
  currentPrice
}) {
  const allow = cjBrandsForAllowList(brands && brands.length ? brands : DEFAULT_LUXURY_BRANDS);
  const reason = listingRejectionReason({
    title,
    condition,
    brands: allow,
    discountPercent,
    originalPrice,
    currentPrice
  });
  if (reason !== 'brand') return reason;
  if (allow.length && titleMatchesBrand(brand, allow)) return null;
  return 'brand';
}

export function cjSourceItemId(product) {
  if (!product || typeof product !== 'object') return '';
  const advertiserId = String(product.advertiserId || cjAshfordAdvertiserId()).trim();
  const productId = String(product.id || '').trim();
  if (!productId) return '';
  return `cj:${advertiserId}:${productId}`;
}

export function mapCjProduct(product, { brands } = {}) {
  if (!product || typeof product !== 'object') return null;
  const title = String(product.title || '').trim();
  if (!title) return null;
  if (!isInStock(product.availability)) return null;
  const imageUrl = String(product.imageLink || '').trim();
  if (!isHttpsUrl(imageUrl)) return null;
  const clickUrl = String(product.linkCode?.clickUrl || '').trim();
  if (!isHttpsUrl(clickUrl)) return null;

  const priced = resolveCjPrice(product);
  if (!priced) return null;
  if (priced.hasRealDiscount && priced.discountPercent > GLOBAL_MAX_DISCOUNT) return null;

  const categoryName = mapCjCategory(product);
  if (!categoryName) return null;

  const rejection = cjRejectionReason({
    title,
    brand: product.brand,
    condition: 'New',
    brands,
    discountPercent: priced.discountPercent,
    originalPrice: priced.originalPrice,
    currentPrice: priced.currentPrice
  });
  if (rejection) return null;

  const advertiserId = String(product.advertiserId || cjAshfordAdvertiserId()).trim();
  const productId = String(product.id || '').trim();
  if (!productId) return null;
  const sourceItemId = cjSourceItemId(product);
  const rawMerchant = String(product.advertiserName || '').trim() || 'Ashford';
  const merchantName = rawMerchant.toLowerCase() === 'ashford' ? 'Ashford' : rawMerchant;

  return {
    ebayItemId: sourceItemId,
    sourceItemId,
    source: 'cj',
    title,
    description: String(product.description || '').trim(),
    imageUrl,
    originalPrice: priced.originalPrice,
    currentPrice: priced.currentPrice,
    discountPercent: priced.discountPercent,
    hasRealDiscount: priced.hasRealDiscount,
    currency: priced.currency,
    condition: 'New',
    ebayUrl: clickUrl,
    affiliateUrl: clickUrl,
    categoryName,
    categoryId: String(product.googleProductCategory?.id || ''),
    sellerName: merchantName,
    merchantName,
    brand: String(product.brand || '').trim(),
    advertiserId,
    advertiserName: merchantName
  };
}

export function extractShoppingProducts(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('CJ API returned an empty response');
  }
  if (Array.isArray(payload.errors) && payload.errors.length) {
    const message = payload.errors.map((err) => err?.message || 'CJ GraphQL error').join('; ');
    throw new Error(message);
  }
  const block = payload.data?.shoppingProducts;
  if (!block || typeof block !== 'object') {
    throw new Error('CJ API response is missing shoppingProducts');
  }
  const list = Array.isArray(block.resultList) ? block.resultList : [];
  return {
    totalCount: Number(block.totalCount) || 0,
    count: Number(block.count) || list.length,
    limit: Number(block.limit) || list.length,
    resultList: list
  };
}

class CjService {
  get endpoint() {
    return API_URL;
  }

  isConfigured() {
    return isCjConfigured();
  }

  status() {
    return cjStatus();
  }

  async queryShoppingProducts({ offset = 0, limit = PAGE_SIZE } = {}) {
    if (!this.isConfigured()) {
      throw new Error('CJ is not configured. Set CJ_API_TOKEN.');
    }
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cjApiToken()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        query: CJ_SHOPPING_PRODUCTS_QUERY,
        variables: {
          companyId: cjCompanyId(),
          partnerIds: cjPartnerIds(),
          pid: cjPropertyId(),
          limit: Math.max(1, Number(limit) || PAGE_SIZE),
          offset: Math.max(0, Number(offset) || 0)
        }
      })
    });
    const text = await response.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`CJ returned a non-JSON response (${response.status})`);
    }
    if (!response.ok) {
      const detail = payload?.errors?.[0]?.message || payload?.message || response.statusText;
      throw new Error(`CJ API HTTP ${response.status}: ${detail}`);
    }
    return extractShoppingProducts(payload);
  }

  /**
   * Pull a curated slice of the partner feed. Offsets rotate between runs so later
   * pages of watches, sunglasses, handbags, and jewelry are reached without
   * downloading the entire catalog on every sync.
   */
  async fetchCuratedProducts({ brands, startOffset = 0, maxPages = MAX_PAGES } = {}) {
    if (!this.isConfigured()) return { items: [], unavailableIds: [], nextOffset: 0, totalCount: 0, fetched: 0 };

    const items = [];
    const unavailableIds = [];
    const seen = new Set();
    const seenUnavailable = new Set();
    const perCategory = new Map();
    let offset = Math.max(0, Number(startOffset) || 0);
    let totalCount = 0;
    let fetched = 0;
    const pages = Math.max(1, Number(maxPages) || MAX_PAGES);

    for (let page = 0; page < pages; page++) {
      const batch = await this.queryShoppingProducts({ offset, limit: PAGE_SIZE });
      totalCount = batch.totalCount || totalCount;
      fetched += batch.resultList.length;
      for (const product of batch.resultList) {
        if (!isInStock(product?.availability)) {
          const sourceItemId = cjSourceItemId(product);
          if (sourceItemId && !seenUnavailable.has(sourceItemId)) {
            seenUnavailable.add(sourceItemId);
            unavailableIds.push(sourceItemId);
          }
          continue;
        }
        const mapped = mapCjProduct(product, { brands });
        if (!mapped) continue;
        if (seen.has(mapped.sourceItemId)) continue;
        const savedForCategory = perCategory.get(mapped.categoryName) || 0;
        if (savedForCategory >= PER_CATEGORY_CAP) continue;
        seen.add(mapped.sourceItemId);
        perCategory.set(mapped.categoryName, savedForCategory + 1);
        items.push(mapped);
      }
      offset += PAGE_SIZE;
      if (totalCount > 0 && offset >= totalCount) {
        offset = 0;
        break;
      }
      if (batch.resultList.length < PAGE_SIZE) {
        offset = 0;
        break;
      }
      if (page < pages - 1) await new Promise((resolve) => setTimeout(resolve, PAGE_DELAY_MS));
    }

    return { items, unavailableIds, nextOffset: offset, totalCount, fetched };
  }
}

const cjService = new CjService();
export default cjService;
export { OFFSET_SETTING, PAGE_SIZE, MAX_PAGES, PER_CATEGORY_CAP };
