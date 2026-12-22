/**
 * Amazon Associates US helpers for the pre-PA-API storefront.
 * Links go straight to amazon.com with the public associate tag.
 * Prices, ratings, availability, and product images are never stored here.
 */

export const DEFAULT_AMAZON_ASSOCIATE_TAG = 'dealsluxy-20';
export const AMAZON_ASSOCIATE_DISCLOSURE = 'As an Amazon Associate I earn from qualifying purchases.';
export const AMAZON_LINK_REL = 'sponsored noopener noreferrer';
export const AMAZON_US_ORIGIN = 'https://www.amazon.com';

const TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export const AMAZON_FEATURED_BRANDS = [
  { slug: 'invicta', name: 'Invicta', query: 'Invicta watches' },
  { slug: 'michael-kors', name: 'Michael Kors', query: 'Michael Kors' },
  { slug: 'coach', name: 'Coach', query: 'Coach handbags' },
  { slug: 'ray-ban', name: 'Ray-Ban', query: 'Ray-Ban sunglasses' },
  { slug: 'fossil', name: 'Fossil', query: 'Fossil watches' },
  { slug: 'seiko', name: 'Seiko', query: 'Seiko watches' },
  { slug: 'tissot', name: 'Tissot', query: 'Tissot watches' }
];

export const AMAZON_FEATURED_CATEGORIES = [
  { slug: 'watches', name: 'Luxury Watches', query: 'luxury watches' },
  { slug: 'sunglasses', name: 'Designer Sunglasses', query: 'designer sunglasses' },
  { slug: 'jewelry', name: 'Fine Jewelry', query: 'fine jewelry' },
  { slug: 'handbags', name: 'Designer Handbags', query: 'designer handbags' }
];

/** Compact homepage chips: short labels, direct Amazon search queries. */
export const AMAZON_STRIP_CHIPS = [
  { id: 'watches', label: 'Watches', query: 'luxury watches', kind: 'category' },
  { id: 'sunglasses', label: 'Sunglasses', query: 'designer sunglasses', kind: 'category' },
  { id: 'handbags', label: 'Handbags', query: 'designer handbags', kind: 'category' },
  { id: 'jewelry', label: 'Jewelry', query: 'fine jewelry', kind: 'category' },
  { id: 'invicta', label: 'Invicta', query: 'Invicta watches', kind: 'brand' },
  { id: 'ray-ban', label: 'Ray-Ban', query: 'Ray-Ban sunglasses', kind: 'brand' },
  { id: 'michael-kors', label: 'Michael Kors', query: 'Michael Kors', kind: 'brand' },
  { id: 'coach', label: 'Coach', query: 'Coach handbags', kind: 'brand' },
  { id: 'fossil', label: 'Fossil', query: 'Fossil watches', kind: 'brand' },
  { id: 'seiko', label: 'Seiko', query: 'Seiko watches', kind: 'brand' },
  { id: 'citizen', label: 'Citizen', query: 'Citizen watches', kind: 'brand' }
];

const AMAZON_QUERY_FILLER_PHRASES = [
  '100% authentic',
  '100 percent authentic',
  'brand new',
  'free shipping',
  'fast shipping',
  'with tags',
  'with box',
  'w/ box',
  'w/box',
  'in box',
  'bnwt',
  'bnib',
  'nwt',
  'nib',
  'authentic',
  'genuine',
  'original',
  'new'
];

const AMAZON_QUERY_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'of', 'to', 'by', 'from', 'on', 'in', 'at', 'w'
]);

const AMAZON_COMPARE_MAX_WORDS = 8;
const AMAZON_COMPARE_MAX_CHARS = 70;
const AMAZON_PRODUCT_TYPE_WORDS = new Set([
  'watch', 'watches', 'sunglasses', 'sunglass', 'handbag', 'handbags',
  'bag', 'bags', 'wallet', 'wallets', 'jewelry', 'necklace', 'bracelet',
  'ring', 'rings', 'earrings', 'earring', 'fragrance', 'perfume', 'shoes'
]);

const CATEGORY_QUERIES = {
  watches: 'luxury watches',
  handbags: 'designer handbags',
  jewelry: 'fine jewelry',
  sunglasses: 'designer sunglasses',
  shoes: 'designer shoes',
  accessories: 'luxury accessories',
  fragrances: 'designer fragrance'
};

/**
 * Public associate tag.
 * Unset → dealsluxy-20. Explicitly empty → disabled (null).
 */
function readEnv(env) {
  if (env) return env;
  if (typeof process !== 'undefined' && process.env) return process.env;
  return {};
}

export function resolveAmazonAssociateTag(env) {
  const source = readEnv(env);
  if (!Object.prototype.hasOwnProperty.call(source, 'AMAZON_ASSOCIATE_TAG')) {
    return DEFAULT_AMAZON_ASSOCIATE_TAG;
  }
  const raw = source.AMAZON_ASSOCIATE_TAG;
  if (raw == null) return DEFAULT_AMAZON_ASSOCIATE_TAG;
  const tag = String(raw).trim();
  if (!tag) return null;
  return TAG_PATTERN.test(tag) ? tag : null;
}

export function amazonAssociatesEnabled(env) {
  return Boolean(resolveAmazonAssociateTag(env));
}

export function publicAmazonConfig(env) {
  const amazonAssociateTag = resolveAmazonAssociateTag(env);
  return {
    amazonAssociateTag,
    amazonAssociatesEnabled: Boolean(amazonAssociateTag),
    amazonDisclosure: AMAZON_ASSOCIATE_DISCLOSURE
  };
}

function taggedAmazonUrl(pathname, params, tag) {
  if (!tag) return null;
  const url = new URL(pathname, AMAZON_US_ORIGIN);
  for (const [key, value] of Object.entries(params || {})) {
    if (value != null && value !== '') url.searchParams.set(key, String(value));
  }
  url.searchParams.set('tag', tag);
  return url.toString();
}

export function amazonSearchUrl(query, tag = resolveAmazonAssociateTag()) {
  const keywords = String(query || '').trim();
  if (!keywords) return amazonTodaysDealsUrl(tag);
  return taggedAmazonUrl('/s', { k: keywords }, tag);
}

export function amazonTodaysDealsUrl(tag = resolveAmazonAssociateTag()) {
  return taggedAmazonUrl('/gp/goldbox', {}, tag);
}

export function amazonBrandDealsUrl(brandName, tag = resolveAmazonAssociateTag()) {
  const name = String(brandName || '').trim();
  if (!name) return amazonTodaysDealsUrl(tag);
  const featured = AMAZON_FEATURED_BRANDS.find(
    (brand) => brand.name.toLowerCase() === name.toLowerCase() || brand.slug === name.toLowerCase()
  );
  return amazonSearchUrl(featured ? featured.query : name, tag);
}

export function amazonCategoryDealsUrl(categorySlugOrName, tag = resolveAmazonAssociateTag()) {
  const raw = String(categorySlugOrName || '').trim();
  if (!raw) return amazonTodaysDealsUrl(tag);
  const slug = raw.toLowerCase().replace(/\s+/g, '-');
  const featured = AMAZON_FEATURED_CATEGORIES.find(
    (category) => category.slug === slug || category.name.toLowerCase() === raw.toLowerCase()
  );
  const query = featured?.query || CATEGORY_QUERIES[slug] || raw;
  return amazonSearchUrl(query, tag);
}

export function isDirectAmazonAssociateUrl(href, tag = resolveAmazonAssociateTag()) {
  if (!href || !tag) return false;
  try {
    const url = new URL(href);
    return (
      url.protocol === 'https:'
      && url.hostname === 'www.amazon.com'
      && url.searchParams.get('tag') === tag
      && !url.username
      && !url.password
    );
  } catch {
    return false;
  }
}

export function amazonBrandCtaLabel(brandName) {
  const name = String(brandName || '').trim() || 'Brand';
  return `Check Live ${name} Deals on Amazon`;
}

export function amazonCategoryCtaLabel(categoryName) {
  const name = String(categoryName || '').trim() || 'Category';
  return `Check Live ${name} Deals on Amazon`;
}

function foldAmazonQueryText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function titleContainsBrand(title, brand) {
  const needle = foldAmazonQueryText(brand);
  if (!needle) return true;
  return ` ${foldAmazonQueryText(title)} `.includes(` ${needle} `);
}

function isAmazonModelToken(token) {
  const compact = String(token || '').replace(/-/g, '');
  if (/^\d{4,}$/.test(compact)) return true;
  return /[A-Za-z]/.test(compact) && /\d/.test(compact) && compact.length >= 4;
}

function isProtectedAmazonQueryToken(token) {
  return isAmazonModelToken(token) || AMAZON_PRODUCT_TYPE_WORDS.has(String(token || '').toLowerCase());
}

function stripAmazonQueryNoise(text) {
  let out = String(text || '');
  out = out.replace(/\[[^\]]*]/g, ' ');
  out = out.replace(/\([^)]*\)/g, ' ');
  out = out.replace(/\b(?:msrp|rrp)\b[:\s-]*\$?\s*[\d,.]+/gi, ' ');
  out = out.replace(/\$\s*[\d,.]+/g, ' ');
  for (const phrase of AMAZON_QUERY_FILLER_PHRASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    out = out.replace(new RegExp(`(?:^|[^A-Za-z0-9])${escaped}(?=$|[^A-Za-z0-9])`, 'gi'), ' ');
  }
  out = out.replace(/['\u2019]/g, '');
  out = out.replace(/[^\p{L}\p{N}\s+-]/gu, ' ');
  out = out.replace(/[_/|]+/g, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

function capAmazonCompareTokens(tokens) {
  const selected = [...tokens];
  const dropLastNonModel = () => {
    for (let i = selected.length - 1; i >= 0; i -= 1) {
      if (!isProtectedAmazonQueryToken(selected[i])) {
        selected.splice(i, 1);
        return true;
      }
    }
    if (selected.length) selected.pop();
    return selected.length > 0;
  };

  while (selected.length > AMAZON_COMPARE_MAX_WORDS) dropLastNonModel();
  while (selected.join(' ').length > AMAZON_COMPARE_MAX_CHARS && selected.length > 1) {
    dropLastNonModel();
  }
  let query = selected.join(' ');
  if (query.length > AMAZON_COMPARE_MAX_CHARS) query = query.slice(0, AMAZON_COMPARE_MAX_CHARS).trim();
  return query;
}

/**
 * Build a short Amazon search query from a marketplace deal title.
 * Keeps brand + model/SKU tokens and drops listing filler so search stays specific.
 */
export function buildAmazonCompareQuery({ brand, title, model } = {}) {
  const cleanedTitle = stripAmazonQueryNoise(title);
  const cleanedBrand = stripAmazonQueryNoise(brand);
  const cleanedModel = stripAmazonQueryNoise(model);
  const parts = [];
  if (cleanedBrand && !titleContainsBrand(cleanedTitle, cleanedBrand)) parts.push(cleanedBrand);
  if (cleanedTitle) parts.push(cleanedTitle);
  if (cleanedModel && !titleContainsBrand(`${parts.join(' ')}`, cleanedModel)) parts.push(cleanedModel);

  const tokens = [];
  const seen = new Set();
  for (const token of parts.join(' ').split(/\s+/).filter(Boolean)) {
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    if (AMAZON_QUERY_STOP_WORDS.has(key) && !isAmazonModelToken(token)) continue;
    seen.add(key);
    tokens.push(token);
  }
  return capAmazonCompareTokens(tokens);
}

export function isAmazonSourcedDeal(deal) {
  if (!deal) return false;
  const source = String(deal.source || '').trim().toLowerCase();
  if (source === 'amazon') return true;
  const seller = String(deal.seller_name || '').trim().toLowerCase();
  if (seller === 'amazon' || seller.startsWith('amazon ')) return true;
  const href = String(deal.ebay_url || deal.affiliate_url || deal.product_url || deal.url || '').toLowerCase();
  return /(?:^|[/.])amazon\.[a-z.]+/.test(href) || href.includes('amzn.to/') || href.includes('amzn.com/');
}

export function amazonCompareSearchUrl(deal, tag = resolveAmazonAssociateTag()) {
  if (!tag || isAmazonSourcedDeal(deal)) return null;
  const query = buildAmazonCompareQuery({
    brand: deal?.brand,
    title: deal?.title,
    model: deal?.model || deal?.sku || deal?.mpn
  });
  if (!query) return amazonTodaysDealsUrl(tag);
  return amazonSearchUrl(query, tag);
}
