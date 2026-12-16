import { ALIEXPRESS_OFFICIAL_BRANDS, DEFAULT_LUXURY_BRANDS, titleMatchesBrand } from './dealCuration.js';
import { brandFromTitle, diversifyDealPages } from './catalogDiversity.js';

/** Same public predicate as GET /api/public/deals: active rows only. */
export const PUBLIC_DEAL_SQL = `
  SELECT d.id, d.title, d.image_url, d.original_price, d.current_price, d.discount_percent,
         d.currency, d.condition, d.source, d.created_at, d.updated_at, d.is_active,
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

export function sellerNameForSource(source) {
  const key = String(source || '').toLowerCase();
  if (key === 'aliexpress') return 'AliExpress';
  if (key === 'banggood') return 'Banggood';
  return 'eBay';
}

export function brandDirectory(extraNames = []) {
  const seen = new Map();
  for (const name of [...DEFAULT_LUXURY_BRANDS, ...ALIEXPRESS_OFFICIAL_BRANDS, ...extraNames]) {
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

export function dealInCategory(deal, category) {
  if (!deal || !category) return false;
  const name = foldLabel(deal.category_name).replace(/[^a-z0-9]+/g, ' ').trim();
  const expected = foldLabel(category.name).replace(/[^a-z0-9]+/g, ' ').trim();
  return name === expected || toSlug(deal.category_name) === category.slug;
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
    return byFeatured(list.filter((deal) => titleMatchesBrand(deal.title, [brand.name]))).slice(0, size);
  }
  if (kind === 'landing') {
    const filtered = category ? list.filter((deal) => dealInCategory(deal, category)) : list;
    return byFeatured(filtered).slice(0, size);
  }
  return [];
}

export function dealsForBrand(deals, brand) {
  if (!brand) return [];
  return activeDeals(deals).filter((deal) => titleMatchesBrand(deal.title, [brand.name]));
}

export function brandsWithDeals(deals, directory = brandDirectory()) {
  const list = activeDeals(deals);
  return directory.filter((brand) => list.some((deal) => titleMatchesBrand(deal.title, [brand.name])));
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
              d.currency, d.condition, d.source, d.created_at, d.updated_at, d.is_active,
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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderNav(categories, brands) {
  const categoryLinks = (categories || [])
    .map((category) => `<a href="/category/${category.slug}">${escapeHtml(category.heading || category.name)}</a>`)
    .join(' ');
  const brandLinks = (brands || [])
    .map((brand) => `<a href="/brand/${brand.slug}">${escapeHtml(brand.name)}</a>`)
    .join(' ');
  return `<nav aria-label="Categories">${categoryLinks}</nav><nav aria-label="Brands">${brandLinks}</nav>`;
}

function renderDealItems(deals, names) {
  return deals.map((deal) => {
    const id = Number(deal.id);
    if (!Number.isInteger(id)) return '';
    const brand = brandFromTitle(deal.title, names) || '';
    const source = sellerNameForSource(deal.source);
    const image = safeImageUrl(deal.image_url);
    const img = image
      ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(deal.title || 'Deal')}">`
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
export function renderStorefrontSnapshot({
  heading,
  intro,
  deals = [],
  showDeals = false,
  emptyMessage = '',
  navCategories = [],
  navBrands = [],
  focusDeal = null
}) {
  const names = brandNames();
  const nav = renderNav(navCategories, navBrands);
  if (focusDeal) {
    const brand = brandFromTitle(focusDeal.title, names) || '';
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
      ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(focusDeal.title || 'Deal')}">` : ''}
      ${brand ? `<p>Brand ${escapeHtml(brand)}</p>` : ''}
      <p>Current price ${escapeHtml(current)}</p>
      ${original}
      <p>Source ${escapeHtml(sellerNameForSource(focusDeal.source))}</p>
      <p><a href="/deal/${Number(focusDeal.id)}">${escapeHtml(focusDeal.title || 'Deal')}</a></p>
      ${category ? `<p><a href="/category/${category.slug}">${escapeHtml(category.heading)}</a></p>` : ''}
      ${brandEntry ? `<p><a href="/brand/${brandEntry.slug}">${escapeHtml(brandEntry.name)}</a></p>` : ''}
      ${nav}
    </article>`;
  }

  const list = showDeals
    ? (deals.length
      ? `<ul class="deal-list">${renderDealItems(deals, names)}</ul>`
      : `<p>${escapeHtml(emptyMessage || 'No current deals.')}</p>`)
    : '';
  return `<section>
    <h1>${escapeHtml(heading || 'DealsLuxy')}</h1>
    <p>${escapeHtml(intro || '')}</p>
    ${list}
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

function imageMime(url) {
  const clean = String(url).split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

function rssDate(value) {
  const time = parseTimestamp(value);
  return new Date(time || Date.now()).toUTCString();
}

export function renderRss(deals, { origin = 'https://dealsluxy.com', limit = 50 } = {}) {
  const items = byNewest(activeDeals(deals)).slice(0, limit).map((deal) => {
    const link = `${origin}/deal/${Number(deal.id)}`;
    const current = formatMoney(deal.current_price, deal.currency);
    const original = hasOriginalPrice(deal) ? formatMoney(deal.original_price, deal.currency) : '';
    const description = original ? `${current} (was ${original})` : current;
    const image = safeImageUrl(deal.image_url);
    const media = image
      ? `\n      <enclosure url="${xmlEscape(image)}" type="${imageMime(image)}" length="0" />\n      <media:content url="${xmlEscape(image)}" medium="image" />`
      : '';
    return `    <item>
      <title>${xmlEscape(deal.title || 'Deal')}</title>
      <link>${xmlEscape(link)}</link>
      <guid isPermaLink="true">${xmlEscape(link)}</guid>
      <pubDate>${xmlEscape(rssDate(deal.created_at || deal.updated_at))}</pubDate>
      <description>${xmlEscape(description)}</description>${media}
    </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>DealsLuxy</title>
    <link>${origin}/</link>
    <description>Luxury deals from marketplace sellers.</description>
    <atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}
