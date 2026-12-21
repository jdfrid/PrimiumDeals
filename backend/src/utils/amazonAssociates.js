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
