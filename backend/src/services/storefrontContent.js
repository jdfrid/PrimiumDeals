import { ALIEXPRESS_OFFICIAL_BRANDS, CJ_AUTHORIZED_BRANDS, DEFAULT_LUXURY_BRANDS, dealMatchesBrand, upgradeEbayImageUrl } from './dealCuration.js';
import { brandFromTitle, diversifyDealPages } from './catalogDiversity.js';
import {
  AMAZON_ASSOCIATE_DISCLOSURE,
  AMAZON_FEATURED_CATEGORIES,
  AMAZON_STRIP_CHIPS,
  AMAZON_LINK_REL,
  amazonBrandCtaLabel,
  amazonBrandDealsUrl,
  amazonCategoryCtaLabel,
  amazonCategoryDealsUrl,
  amazonCompareSearchUrl,
  amazonSearchUrl,
  amazonTodaysDealsUrl,
  buildAmazonCompareQuery,
  isAmazonSourcedDeal,
  resolveAmazonAssociateTag
} from '../utils/amazonAssociates.js';

/** Same public predicate as GET /api/public/deals: active rows only. */
export const PUBLIC_DEAL_SQL = `
  SELECT d.id, d.title, d.image_url, d.original_price, d.current_price, d.discount_percent,
         d.currency, d.condition, d.source, d.seller_name, d.brand, d.created_at, d.updated_at, d.is_active,
         c.name AS category_name
  FROM deals d
  LEFT JOIN categories c ON d.category_id = c.id
  WHERE d.is_active = 1
`;

export const CATEGORY_PAGES = [
  {
    slug: 'watches',
    name: 'Watches',
    heading: 'Luxury watches',
    description: 'Luxury watches from recognized brands. A discount is shown only when the seller published an original price.'
  },
  {
    slug: 'handbags',
    name: 'Handbags',
    heading: 'Designer handbags',
    description: 'Designer handbags from recognized houses. A discount is shown only when the seller published an original price.'
  },
  {
    slug: 'jewelry',
    name: 'Jewelry',
    heading: 'Fine jewelry',
    description: 'Fine jewelry from recognized brands. A discount is shown only when the seller published an original price.'
  },
  {
    slug: 'sunglasses',
    name: 'Sunglasses',
    heading: 'Designer sunglasses',
    description: 'Designer sunglasses from recognized brands. A discount is shown only when the seller published an original price.'
  },
  {
    slug: 'shoes',
    name: 'Shoes',
    heading: 'Designer shoes',
    description: 'Designer shoes from recognized brands. A discount is shown only when the seller published an original price.'
  },
  {
    slug: 'accessories',
    name: 'Accessories',
    heading: 'Luxury accessories',
    description: 'Luxury accessories from recognized brands. A discount is shown only when the seller published an original price.'
  },
  {
    slug: 'fragrances',
    name: 'Fragrances',
    heading: 'Designer fragrances',
    description: 'Designer fragrances from recognized brands. A discount is shown only when the seller published an original price.'
  }
];

const LANDING_CATEGORY = {
  '/luxury-watches-sale': 'watches',
  '/designer-bags-sale': 'handbags'
};

/** Seasonal / price-cap collections. Unique intro copy is used in the SEO snapshot. */
export const COLLECTION_PAGES = [
  {
    path: '/gifts-under-100',
    slug: 'gifts-under-100',
    title: 'Holiday & Luxury Gifts Under $100 | DealsLuxy',
    heading: 'Holiday & Luxury Gifts Under $100',
    description: 'Active luxury and designer gifts priced at $100 or less. A discount is shown only when the seller published an original price.',
    intro: 'Holiday and everyday luxury gifts with a current price of $100 or less. Every listing is an active marketplace deal from a recognized brand, and a markdown appears only when the seller published an original price.',
    maxPrice: 100,
    categorySlug: null,
    sort: 'featured'
  },
  {
    path: '/best-watches-under-100',
    slug: 'best-watches-under-100',
    title: 'Best Luxury & Designer Watches Under $100 | DealsLuxy',
    heading: 'Best Luxury & Designer Watches Under $100',
    description: 'Active watch deals at $100 or less, including eBay categories such as Men\'s Watches. A discount is shown only when the seller published an original price.',
    intro: 'Designer and recognized-brand watches currently listed at $100 or less. eBay category names such as Men\'s Watches and Women\'s Watches are included with the Watches catalog.',
    maxPrice: 100,
    categorySlug: 'watches',
    sort: 'featured'
  },
  {
    path: '/best-sunglasses-under-150',
    slug: 'best-sunglasses-under-150',
    title: 'Designer Sunglasses Deals Under $150 | DealsLuxy',
    heading: 'Designer Sunglasses Deals Under $150',
    description: 'Active designer sunglasses priced at $150 or less. A discount is shown only when the seller published an original price.',
    intro: 'Designer sunglasses from recognized houses with a current price of $150 or less. Original seller photos are shown, and a strikethrough appears only when the listing published an original price.',
    maxPrice: 150,
    categorySlug: 'sunglasses',
    sort: 'featured'
  },
  {
    path: '/end-of-year-sale',
    slug: 'end-of-year-sale',
    title: 'End-of-Year Luxury Deals | DealsLuxy',
    heading: 'End-of-Year Luxury Deals',
    description: 'Verified active luxury deals ranked by the highest published discount. A discount is shown only when the seller published an original price.',
    intro: 'End-of-year luxury listings ranked by the highest verified markdown. Only active deals are shown, and a discount counts only when the seller published an original price above the current price.',
    maxPrice: null,
    categorySlug: null,
    sort: 'discount'
  }
];

const CATEGORY_NAME_HINTS = {
  watches: ['watch'],
  handbags: ['handbag', 'purse'],
  jewelry: ['jewel'],
  sunglasses: ['sunglass'],
  shoes: ['shoe'],
  accessories: ['accessor'],
  fragrances: ['fragrance', 'perfume', 'cologne']
};

export function foldLabel(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

/** Lowercase hyphenated slug. Spaces, hyphens, and "&" fold together. */
export function toSlug(value) {
  return foldLabel(value)
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeMerchantName(merchantName, source) {
  const merchant = String(merchantName || '').trim();
  if (merchant.toLowerCase() === 'ashford') return 'Ashford';
  const key = String(source || '').trim().toLowerCase();
  if ((key === 'cj' || key === 'ashford') && !merchant) return 'Ashford';
  return merchant;
}

export function sellerNameForSource(source, merchantName) {
  const merchant = normalizeMerchantName(merchantName, source);
  const key = String(source || '').trim().toLowerCase();
  if ((key === 'cj' || key === 'ashford') && merchant) return merchant;
  if (key === 'cj' || key === 'ashford') return 'Ashford';
  if (key === 'aliexpress') return 'AliExpress';
  if (key === 'banggood') return 'Banggood';
  if (!key || key === 'ebay') return 'eBay';
  return key.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function brandDirectory(extraNames = []) {
  const seen = new Map();
  for (const name of [...DEFAULT_LUXURY_BRANDS, ...ALIEXPRESS_OFFICIAL_BRANDS, ...CJ_AUTHORIZED_BRANDS, ...extraNames]) {
    const label = String(name || '').trim();
    const slug = toSlug(label);
    if (!slug) continue;
    const current = seen.get(slug);
    if (!current) {
      seen.set(slug, { slug, name: label });
      continue;
    }
    if (/[^\u0000-\u007f]/.test(label) && !/[^\u0000-\u007f]/.test(current.name)) {
      seen.set(slug, { slug, name: label });
    }
  }
  return [...seen.values()];
}

export function brandBySlug(slug, extraNames) {
  const key = toSlug(slug);
  if (!key) return null;
  return brandDirectory(extraNames).find((brand) => brand.slug === key) || null;
}

export function categoryBySlug(slug) {
  const key = toSlug(slug);
  return CATEGORY_PAGES.find((category) => category.slug === key) || null;
}

export function collectionByPath(pathname) {
  const pathName = String(pathname || '').split('?')[0].replace(/\/+$/, '') || '/';
  return COLLECTION_PAGES.find((page) => page.path === pathName) || null;
}

export function collectionBySlug(slug) {
  const key = toSlug(slug);
  return COLLECTION_PAGES.find((page) => page.slug === key) || null;
}

export function dealInCategory(deal, category) {
  if (!deal || !category) return false;
  const name = foldLabel(deal.category_name).replace(/[^a-z0-9]+/g, ' ').trim();
  const expected = foldLabel(category.name).replace(/[^a-z0-9]+/g, ' ').trim();
  if (name === expected || toSlug(deal.category_name) === category.slug) return true;
  const hints = CATEGORY_NAME_HINTS[category.slug] || [];
  return hints.some((hint) => name.includes(hint));
}

export function brandNames(extraNames) {
  return brandDirectory(extraNames).map((brand) => brand.name);
}

export function parseTimestamp(value) {
  const text = String(value || '').trim();
  if (!text) return 0;
  const iso = text.includes('T') ? text : text.replace(' ', 'T');
  const parsed = Date.parse(iso);
  if (Number.isFinite(parsed)) return parsed;
  const day = text.match(/\d{4}-\d{2}-\d{2}/);
  if (!day) return 0;
  const dayParsed = Date.parse(`${day[0]}T00:00:00Z`);
  return Number.isFinite(dayParsed) ? dayParsed : 0;
}

export function lastmodStamp(value) {
  const match = String(value || '').match(/\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const time = parseTimestamp(value);
  if (!time) return null;
  return new Date(time).toISOString().slice(0, 10);
}

export function newestStamp(deals) {
  let bestTime = 0;
  let best = null;
  for (const deal of deals || []) {
    const raw = deal.updated_at || deal.created_at;
    const time = parseTimestamp(raw);
    if (time >= bestTime && raw) {
      bestTime = time;
      best = raw;
    }
  }
  return lastmodStamp(best);
}

function featuredRank(deal) {
  const discount = Number(deal.discount_percent) || 0;
  if (discount >= 5 && discount <= 70) return 0;
  if (discount > 0) return 1;
  return 2;
}

function byTimeThenId(a, b) {
  const time = parseTimestamp(b.updated_at || b.created_at) - parseTimestamp(a.updated_at || a.created_at);
  if (time) return time;
  return Number(b.id) - Number(a.id);
}

export function byFeatured(deals) {
  return (deals || []).slice().sort((a, b) => {
    const rank = featuredRank(a) - featuredRank(b);
    if (rank) return rank;
    return byTimeThenId(a, b);
  });
}

export function byNewest(deals) {
  return (deals || []).slice().sort((a, b) => {
    const time = parseTimestamp(b.created_at || b.updated_at) - parseTimestamp(a.created_at || a.updated_at);
    if (time) return time;
    return Number(b.id) - Number(a.id);
  });
}

export function activeDeals(deals) {
  return (deals || []).filter((deal) => deal && deal.id != null && Number(deal.is_active) !== 0);
}

/**
 * Stable listing for crawlers. Homepage uses the same page-1 caps as the API
 * (sunglasses ~30%, one brand ~15%, AliExpress ~20%) on a featured ordering.
 */
export function selectSnapshotDeals(kind, deals, { brand, category, brands, limit = 24 } = {}) {
  const list = activeDeals(deals);
  const size = Math.max(1, limit);
  if (kind === 'home') {
    const names = brands && brands.length ? brands : brandNames();
    const pages = diversifyDealPages(byFeatured(list), { brands: names, pageSize: size });
    return (pages[0] || []).slice(0, size);
  }
  if (kind === 'today') return byNewest(list).slice(0, size);
  if (kind === 'category' && category) {
    return byFeatured(list.filter((deal) => dealInCategory(deal, category))).slice(0, size);
  }
  if (kind === 'brand' && brand) {
    return byFeatured(list.filter((deal) => dealMatchesBrand(deal, brand.name))).slice(0, size);
  }
  if (kind === 'landing') {
    const filtered = category ? list.filter((deal) => dealInCategory(deal, category)) : list;
    return byFeatured(filtered).slice(0, size);
  }
  if (kind === 'collection') {
    return selectCollectionDeals(category, list, { limit: size });
  }
  return [];
}

export function dealsForBrand(deals, brand) {
  if (!brand) return [];
  return activeDeals(deals).filter((deal) => dealMatchesBrand(deal, brand.name));
}

export function brandsWithDeals(deals, directory = brandDirectory()) {
  const list = activeDeals(deals);
  return directory.filter((brand) => list.some((deal) => dealMatchesBrand(deal, brand.name)));
}

export function categoriesWithDeals(deals) {
  const list = activeDeals(deals);
  return CATEGORY_PAGES.filter((category) => list.some((deal) => dealInCategory(deal, category)));
}

export function landingCategory(pathname) {
  const slug = LANDING_CATEGORY[pathname];
  return slug ? categoryBySlug(slug) : null;
}

export function loadPublicDeals(prepare) {
  try {
    const rows = prepare(PUBLIC_DEAL_SQL).all() || [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export function loadDealById(prepare, id) {
  try {
    return prepare(
      `SELECT d.id, d.title, d.image_url, d.original_price, d.current_price, d.discount_percent,
              d.currency, d.condition, d.source, d.seller_name, d.brand, d.created_at, d.updated_at, d.is_active,
              c.name AS category_name
       FROM deals d
       LEFT JOIN categories c ON d.category_id = c.id
       WHERE d.id = ?`
    ).get(id) || null;
  } catch {
    return null;
  }
}

export function safeImageUrl(url) {
  const text = String(url || '').trim();
  if (!/^https?:\/\//i.test(text)) return '';
  if (/[\s"'<>]/.test(text)) return '';
  return text;
}

export function formatMoney(amount, currency = 'USD') {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '';
  return `${currency || 'USD'} ${value.toFixed(2)}`;
}

export function hasOriginalPrice(deal) {
  const original = Number(deal?.original_price);
  return Number.isFinite(original) && original > 0;
}

/** True only when the seller published an original price above the current price. */
export function hasPublishedDiscount(deal) {
  const original = Number(deal?.original_price);
  const current = Number(deal?.current_price);
  return Number.isFinite(original) && Number.isFinite(current) && original > current;
}

export function publishedDiscountPercent(deal) {
  if (!hasPublishedDiscount(deal)) return 0;
  const stored = Number(deal?.discount_percent);
  if (Number.isFinite(stored) && stored > 0) return Math.round(stored);
  const original = Number(deal.original_price);
  const current = Number(deal.current_price);
  return Math.round(((original - current) / original) * 100);
}

export function cleanDealTitle(title) {
  return String(title || 'Deal').replace(/\s+/g, ' ').trim() || 'Deal';
}

function currentPrice(deal) {
  const value = Number(deal?.current_price);
  return Number.isFinite(value) ? value : Infinity;
}

export function byHighestDiscount(deals) {
  return (deals || []).slice().sort((a, b) => {
    const aReal = hasPublishedDiscount(a) ? 1 : 0;
    const bReal = hasPublishedDiscount(b) ? 1 : 0;
    if (aReal !== bReal) return bReal - aReal;
    const discount = (Number(b.discount_percent) || 0) - (Number(a.discount_percent) || 0);
    if (discount) return discount;
    return byTimeThenId(a, b);
  });
}

export function selectCollectionDeals(collection, deals, { limit = 24 } = {}) {
  if (!collection) return [];
  let list = activeDeals(deals);
  if (collection.brandName) {
    list = list.filter((deal) => dealMatchesBrand(deal, collection.brandName));
  }
  if (collection.categorySlug) {
    const category = categoryBySlug(collection.categorySlug);
    list = list.filter((deal) => dealInCategory(deal, category));
  }
  if (collection.maxPrice != null) {
    const cap = Number(collection.maxPrice);
    list = list.filter((deal) => currentPrice(deal) <= cap);
  }
  const ordered = collection.sort === 'discount' ? byHighestDiscount(list) : byFeatured(list);
  return ordered.slice(0, Math.max(1, limit));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderNav(categories, brands, evergreenPages = []) {
  const categoryLinks = (categories || [])
    .map((category) => `<a href="/category/${category.slug}">${escapeHtml(category.heading || category.name)}</a>`)
    .join(' ');
  const brandLinks = (brands || [])
    .map((brand) => `<a href="/brand/${brand.slug}">${escapeHtml(brand.name)}</a>`)
    .join(' ');
  const collectionLinks = COLLECTION_PAGES
    .map((page) => `<a href="${page.path}">${escapeHtml(page.heading)}</a>`)
    .join(' ');
  const evergreenLinks = (evergreenPages || [])
    .map((page) => `<a href="${page.path}">${escapeHtml(page.heading)}</a>`)
    .join(' ');
  const evergreenNav = evergreenLinks
    ? `<nav aria-label="Shop by Brand and Price">${evergreenLinks}</nav>`
    : '';
  return `<nav aria-label="Categories">${categoryLinks}</nav><nav aria-label="Brands">${brandLinks}</nav><nav aria-label="Collections">${collectionLinks}</nav>${evergreenNav}`;
}

function renderDealItems(deals, names) {
  return deals.map((deal) => {
    const id = Number(deal.id);
    if (!Number.isInteger(id)) return '';
    const brand = String(deal.brand || '').trim() || brandFromTitle(deal.title, names) || '';
    const source = sellerNameForSource(deal.source, deal.seller_name);
    const image = safeImageUrl(deal.image_url);
    const img = image
      ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(deal.title || 'Deal')}" referrerpolicy="no-referrer">`
      : '';
    const current = formatMoney(deal.current_price, deal.currency);
    const original = hasOriginalPrice(deal)
      ? `<span class="original-price">Original price ${escapeHtml(formatMoney(deal.original_price, deal.currency))}</span>`
      : '';
    return `<li>
      <a href="/deal/${id}">${img}<span class="name">${escapeHtml(deal.title || 'Deal')}</span></a>
      ${brand ? `<span class="brand">${escapeHtml(brand)}</span>` : ''}
      <span class="price">Current price ${escapeHtml(current)}</span>
      ${original}
      <span class="source">${escapeHtml(source)}</span>
    </li>`;
  }).join('');
}

/**
 * Semantic HTML for non-JS crawlers. The storefront hides this node before paint.
 */
function amazonAnchor(href, label) {
  if (!href) return '';
  return `<a href="${escapeHtml(href)}" target="_blank" rel="${AMAZON_LINK_REL}">${escapeHtml(label)}</a>`;
}

export function renderAmazonSnapshotBlock({ kind, brand, category, deal, tag = resolveAmazonAssociateTag() } = {}) {
  const disclosure = `<p>${escapeHtml(AMAZON_ASSOCIATE_DISCLOSURE)}</p>`;
  if (!tag) return disclosure;

  if (kind === 'deal' && deal) {
    if (isAmazonSourcedDeal(deal)) return disclosure;
    const names = brandNames();
    const inferredBrand = String(deal.brand || '').trim() || brandFromTitle(deal.title, names) || '';
    const query = buildAmazonCompareQuery({ brand: inferredBrand, title: deal.title });
    const href = query ? amazonSearchUrl(query, tag) : amazonCompareSearchUrl({ ...deal, brand: inferredBrand }, tag);
    if (!href) return disclosure;
    return `<nav aria-label="Compare price on Amazon"><p>${amazonAnchor(href, 'Compare price on Amazon')}</p>${disclosure}</nav>`;
  }
  if (kind === 'brand' && brand) {
    const href = amazonBrandDealsUrl(brand.name, tag);
    return `<nav aria-label="Amazon brand deals"><p>${amazonAnchor(href, amazonBrandCtaLabel(brand.name))}</p><p>Check live price on Amazon.</p>${disclosure}</nav>`;
  }
  if ((kind === 'category' || kind === 'landing') && category) {
    const href = amazonCategoryDealsUrl(category.slug, tag);
    const labelName = AMAZON_FEATURED_CATEGORIES.find((entry) => entry.slug === category.slug)?.name || category.name;
    return `<nav aria-label="Amazon category deals"><p>${amazonAnchor(href, amazonCategoryCtaLabel(labelName))}</p><p>Check live price on Amazon.</p>${disclosure}</nav>`;
  }
  if (kind === 'home' || kind === 'today') {
    const chipLinks = AMAZON_STRIP_CHIPS
      .map((chip) => amazonAnchor(amazonSearchUrl(chip.query, tag), chip.label))
      .join(' ');
    return `<nav aria-label="Compare live luxury deals on Amazon"><h2>Compare live luxury deals on Amazon</h2><p>${amazonAnchor(amazonTodaysDealsUrl(tag), 'Compare live luxury deals on Amazon')}</p><p>${chipLinks}</p>${disclosure}</nav>`;
  }
  return disclosure;
}

export function renderStorefrontSnapshot({
  heading,
  intro,
  deals = [],
  showDeals = false,
  emptyMessage = '',
  fallbackNote = '',
  navCategories = [],
  navBrands = [],
  relatedCollections = [],
  evergreenPages = [],
  focusDeal = null,
  amazonHtml = ''
}) {
  const names = brandNames();
  const nav = renderNav(navCategories, navBrands, evergreenPages);
  const amazon = amazonHtml || `<p>${escapeHtml(AMAZON_ASSOCIATE_DISCLOSURE)}</p>`;
  if (focusDeal) {
    const brand = String(focusDeal.brand || '').trim() || brandFromTitle(focusDeal.title, names) || '';
    const brandEntry = brand ? brandBySlug(toSlug(brand)) : null;
    const category = CATEGORY_PAGES.find((entry) => dealInCategory(focusDeal, entry));
    const image = safeImageUrl(focusDeal.image_url);
    const current = formatMoney(focusDeal.current_price, focusDeal.currency);
    const original = hasOriginalPrice(focusDeal)
      ? `<p>Original price ${escapeHtml(formatMoney(focusDeal.original_price, focusDeal.currency))}</p>`
      : '';
    return `<article>
      <h1>${escapeHtml(heading || focusDeal.title)}</h1>
      <p>${escapeHtml(intro || '')}</p>
      ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(focusDeal.title || 'Deal')}" referrerpolicy="no-referrer">` : ''}
      ${brand ? `<p>Brand ${escapeHtml(brand)}</p>` : ''}
      <p>Current price ${escapeHtml(current)}</p>
      ${original}
      <p>Source ${escapeHtml(sellerNameForSource(focusDeal.source, focusDeal.seller_name))}</p>
      <p><a href="/deal/${Number(focusDeal.id)}">${escapeHtml(focusDeal.title || 'Deal')}</a></p>
      ${category ? `<p><a href="/category/${category.slug}">${escapeHtml(category.heading)}</a></p>` : ''}
      ${brandEntry ? `<p><a href="/brand/${brandEntry.slug}">${escapeHtml(brandEntry.name)}</a></p>` : ''}
      ${amazon}
      ${nav}
    </article>`;
  }

  const list = showDeals
    ? (deals.length
      ? `<ul class="deal-list">${renderDealItems(deals, names)}</ul>`
      : `<p>${escapeHtml(emptyMessage || 'No current deals.')}</p>`)
    : '';
  const related = (relatedCollections || [])
    .map((page) => `<a href="${page.path}">${escapeHtml(page.heading)}</a>`)
    .join(' ');
  const relatedNav = related ? `<nav aria-label="Related collections">${related}</nav>` : '';
  return `<section>
    <h1>${escapeHtml(heading || 'DealsLuxy')}</h1>
    <p>${escapeHtml(intro || '')}</p>
    ${fallbackNote ? `<p>${escapeHtml(fallbackNote)}</p>` : ''}
    ${list}
    ${relatedNav}
    ${amazon}
    ${nav}
  </section>`;
}

function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rssDate(value) {
  const time = parseTimestamp(value);
  return new Date(time || Date.now()).toUTCString();
}

const RSS_UTM = 'utm_source=rss&utm_medium=feed&utm_campaign=deals';

function rssDealLink(origin, deal, { utm = false } = {}) {
  const base = `${origin}/deal/${Number(deal.id)}`;
  return utm ? `${base}?${RSS_UTM}` : base;
}

function rssImageUrl(deal) {
  const original = safeImageUrl(deal?.image_url);
  if (!original) return '';
  return safeImageUrl(upgradeEbayImageUrl(original)) || original;
}

function rssMediaTags(deal) {
  const image = rssImageUrl(deal);
  if (!image) return '';
  // Pinterest Business Auto-RSS requires both media:content and an enclosure.
  return `\n      <enclosure url="${xmlEscape(image)}" type="image/jpeg" length="0" />\n      <media:content url="${xmlEscape(image)}" medium="image" />`;
}

function rssBrandName(deal) {
  const stored = String(deal?.brand || '').trim();
  if (stored) return stored;
  return brandFromTitle(deal?.title, brandNames()) || '';
}

export function rssItemTitle(deal) {
  const product = cleanDealTitle(deal?.title);
  const brand = rssBrandName(deal);
  const headed = brand && !product.toLowerCase().startsWith(brand.toLowerCase())
    ? `${brand} ${product}`
    : product;
  const current = formatMoney(deal?.current_price, deal?.currency);
  if (hasPublishedDiscount(deal)) {
    return `${headed} — ${current} (${publishedDiscountPercent(deal)}% off)`;
  }
  return current ? `${headed} — ${current}` : headed;
}

export function rssItemDescription(deal) {
  const current = formatMoney(deal?.current_price, deal?.currency);
  const seller = sellerNameForSource(deal?.source, deal?.seller_name);
  const parts = [];
  if (current) parts.push(`Price ${current}`);
  if (hasOriginalPrice(deal)) parts.push(`original price ${formatMoney(deal.original_price, deal.currency)}`);
  if (hasPublishedDiscount(deal)) parts.push(`${publishedDiscountPercent(deal)}% off`);
  parts.push(`merchant ${seller}`);
  return parts.join('. ') + '.';
}

function rssItemXml(deal, link) {
  const seller = sellerNameForSource(deal.source, deal.seller_name);
  return `    <item>
      <title>${xmlEscape(rssItemTitle(deal))}</title>
      <link>${xmlEscape(link)}</link>
      <guid isPermaLink="true">${xmlEscape(link)}</guid>
      <pubDate>${xmlEscape(rssDate(deal.created_at || deal.updated_at))}</pubDate>
      <description>${xmlEscape(rssItemDescription(deal))}</description>
      <dc:creator>${xmlEscape(seller)}</dc:creator>
      <source>${xmlEscape(seller)}</source>${rssMediaTags(deal)}
    </item>`;
}

export function renderRss(deals, { origin = 'https://dealsluxy.com', limit = 50 } = {}) {
  const items = byNewest(activeDeals(deals)).slice(0, limit).map((deal) => (
    rssItemXml(deal, rssDealLink(origin, deal))
  )).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Dealsluxy Live Luxury Deals</title>
    <link>${origin}/</link>
    <description>Live curated luxury deals from marketplace sellers.</description>
    <atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

export function renderCategoryRss(deals, category, { origin = 'https://dealsluxy.com', limit = 50 } = {}) {
  if (!category) return null;
  const items = byNewest(activeDeals(deals).filter((deal) => dealInCategory(deal, category))).slice(0, limit).map((deal) => (
    rssItemXml(deal, rssDealLink(origin, deal, { utm: true }))
  )).join('\n');
  const self = `${origin}/rss/${category.slug}.xml`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>DealsLuxy ${xmlEscape(category.heading || category.name)}</title>
    <link>${origin}/category/${category.slug}</link>
    <description>${xmlEscape(category.description || 'Luxury deals from marketplace sellers.')}</description>
    <atom:link href="${xmlEscape(self)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}
