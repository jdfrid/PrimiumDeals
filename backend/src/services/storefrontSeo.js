import fs from 'fs';
import path from 'path';
import { brandFromTitle } from './catalogDiversity.js';
import { brandsForSetting } from './dealCuration.js';
import {
  brandBySlug,
  brandDirectory,
  brandNames,
  brandsWithDeals,
  CATEGORY_PAGES,
  categoriesWithDeals,
  categoryBySlug,
  collectionByPath,
  COLLECTION_PAGES,
  dealInCategory,
  dealsForBrand,
  landingCategory,
  lastmodStamp,
  loadDealById,
  loadPublicDeals,
  newestStamp,
  renderAmazonSnapshotBlock,
  renderCategoryRss,
  renderRss,
  renderStorefrontSnapshot,
  selectSnapshotDeals,
  sellerNameForSource
} from './storefrontContent.js';
import {
  evergreenAmazonContext,
  evergreenByPath,
  EVERGREEN_PAGES,
  FEATURED_EVERGREEN_PAGES,
  relatedEvergreenDeals,
  relatedEvergreenPages,
  selectEvergreenDeals
} from './evergreenLandings.js';

export const CANONICAL_ORIGIN = 'https://dealsluxy.com';
export const OG_IMAGE = `${CANONICAL_ORIGIN}/og-image.jpg`;
const SNIPPET_TTL_MS = 8 * 60 * 1000;

const ALTERNATE_HOSTS = new Set([
  'deals-a.com',
  'www.deals-a.com',
  'www.dealsluxy.com',
  'primiumdeals.onrender.com'
]);

const LANDINGS = {
  '/designer-sale': {
    title: 'Designer Sale | DealsLuxy',
    heading: 'Designer Sale',
    description: 'Recognized luxury brands. A discount is shown only when the seller published an original price.'
  },
  '/luxury-watches-sale': {
    title: 'Luxury Watches | DealsLuxy',
    heading: 'Luxury Watches',
    description: 'Rolex, Omega, TAG Heuer, and other recognized watchmakers. A discount is shown only when the seller published an original price.'
  },
  '/designer-bags-sale': {
    title: 'Designer Bags | DealsLuxy',
    heading: 'Designer Bags',
    description: 'Louis Vuitton, Gucci, Prada, and other recognized houses. A discount is shown only when the seller published an original price.'
  }
};

const STATIC_PAGES = {
  '/': {
    title: 'DealsLuxy | Luxury Deals',
    heading: 'Luxury Deals',
    description: 'Luxury brands and designer deals from verified sellers — watches, handbags, jewelry and more. A discount appears only when the seller published an original price.'
  },
  '/todays-deals': {
    title: "Today's Deals | DealsLuxy",
    heading: "Today's Deals",
    description: 'Luxury deals added recently. Prices and discounts come from the seller listing.'
  },
  '/today': {
    title: "Today's Deals | DealsLuxy",
    heading: "Today's Deals",
    description: 'Luxury deals added recently. Prices and discounts come from the seller listing.'
  },
  '/new': {
    title: 'New Deals | DealsLuxy',
    heading: 'New Deals',
    description: 'Newly listed luxury deals. A discount appears only when the seller published an original price.'
  },
  '/contact': {
    title: 'Contact | DealsLuxy',
    heading: 'Contact',
    description: 'Contact DealsLuxy about a listing, the newsletter, or this website.'
  },
  '/terms': {
    title: 'Terms of Service | DealsLuxy',
    heading: 'Terms of Service',
    description: 'Terms for using DealsLuxy, an affiliate site that links to marketplace sellers.'
  },
  '/privacy': {
    title: 'Privacy Policy | DealsLuxy',
    heading: 'Privacy Policy',
    description: 'How DealsLuxy uses analytics cookies, newsletter email, the contact form, and affiliate links.'
  },
  '/how-it-works': {
    title: 'How It Works | DealsLuxy',
    heading: 'How It Works',
    description: 'How DealsLuxy finds luxury listings and when a discount is shown.'
  },
  '/about': {
    title: 'About DealsLuxy',
    heading: 'About DealsLuxy',
    description: 'DealsLuxy lists luxury products from marketplace sellers and links out through affiliate programs.'
  }
};

const SITEMAP_CHUNK = 1000;
const snippetCache = new Map();

export function clearStorefrontCache() {
  snippetCache.clear();
}

function remember(key, value) {
  snippetCache.set(key, { at: Date.now(), value });
  if (snippetCache.size > 400) {
    const first = snippetCache.keys().next().value;
    snippetCache.delete(first);
  }
  return value;
}

function recall(key) {
  const hit = snippetCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > SNIPPET_TTL_MS) {
    snippetCache.delete(key);
    return null;
  }
  return hit.value;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizePath(pathname) {
  const raw = String(pathname || '/').split('?')[0];
  if (raw.length > 1 && raw.endsWith('/')) return raw.replace(/\/+$/, '') || '/';
  return raw || '/';
}

export function canonicalUrl(pathname) {
  const pathName = normalizePath(pathname);
  return pathName === '/' ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${pathName}`;
}

export function redirectAlternateHosts(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path === '/api' || req.path.startsWith('/api/')) return next();
  const host = String(req.headers.host || '').split(':')[0].toLowerCase();
  if (!ALTERNATE_HOSTS.has(host)) return next();
  res.redirect(301, `${CANONICAL_ORIGIN}${req.originalUrl || req.url || '/'}`);
}

function webPageJsonLd({ title, description, url }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url
  };
}

export function itemListJsonLd(deals, pageUrl) {
  const items = (deals || []).filter((deal) => deal && deal.id != null).map((deal, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: deal.title,
    url: canonicalUrl(`/deal/${deal.id}`)
  }));
  if (!items.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    url: pageUrl,
    numberOfItems: items.length,
    itemListElement: items
  };
}

export function dealJsonLd(deal) {
  const current = Number(deal.current_price);
  const original = Number(deal.original_price);
  const discount = Number(deal.discount_percent) || 0;
  const currency = deal.currency || 'USD';
  const brand = deal.brand || brandFromTitle(deal.title, brandNames()) || '';
  const offer = {
    '@type': 'Offer',
    url: canonicalUrl(`/deal/${deal.id}`),
    priceCurrency: currency,
    price: Number.isFinite(current) ? current.toFixed(2) : undefined,
    availability: 'https://schema.org/InStock',
    seller: {
      '@type': 'Organization',
      name: sellerNameForSource(deal.source, deal.seller_name)
    }
  };
  if (discount > 0 && Number.isFinite(original) && Number.isFinite(current) && original > current) {
    offer.priceSpecification = {
      '@type': 'UnitPriceSpecification',
      price: current.toFixed(2),
      priceCurrency: currency,
      referenceQuantity: {
        '@type': 'QuantitativeValue',
        value: 1
      }
    };
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: deal.title,
    image: deal.image_url || undefined,
    description: deal.title,
    brand: brand ? { '@type': 'Brand', name: brand } : undefined,
    offers: offer
  };
}

function listingRobots(context) {
  if (!context) return 'index, follow';
  if (context.indexable === false) return 'noindex, follow';
  if (context.dealCount === 0) return 'noindex, follow';
  return 'index, follow';
}

function withList(meta, deals) {
  const list = itemListJsonLd(deals, meta.canonical);
  return list ? { ...meta, jsonLd: [...(meta.jsonLd || []), list] } : meta;
}

export function breadcrumbJsonLd(items) {
  const list = (items || []).filter((item) => item && item.name && item.url);
  if (!list.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: list.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url
    }))
  };
}

function collectionMeta(page, deals) {
  const canonical = canonicalUrl(page.path);
  const crumbs = breadcrumbJsonLd([
    { name: 'Home', url: canonicalUrl('/') },
    { name: page.heading, url: canonical }
  ]);
  const meta = {
    title: page.title,
    heading: page.heading,
    description: page.description,
    intro: page.intro,
    canonical,
    jsonLd: [
      webPageJsonLd({ title: page.title, description: page.description, url: canonical }),
      crumbs
    ].filter(Boolean)
  };
  return withList(meta, deals);
}

/**
 * @returns {null | {title: string, description: string, canonical: string, heading?: string, robots?: string, image?: string, jsonLd: object[]}}
 */
export function resolveMeta(pathname, deal, context = null) {
  const pathName = normalizePath(pathname);
  const deals = context?.deals || [];
  if (pathName === '/app' || pathName.startsWith('/app/')) {
    return {
      title: 'ShareCharge',
      heading: 'ShareCharge',
      description: 'ShareCharge demo.',
      canonical: canonicalUrl(pathName),
      robots: 'noindex, nofollow',
      jsonLd: []
    };
  }
  if (pathName === '/today' || pathName === '/new') {
    const page = STATIC_PAGES[pathName];
    const canonical = canonicalUrl('/todays-deals');
    return withList({
      ...page,
      canonical,
      robots: 'noindex, follow',
      jsonLd: [webPageJsonLd({ ...page, url: canonical })]
    }, deals);
  }
  if (pathName === '/about') {
    const page = STATIC_PAGES[pathName];
    const canonical = canonicalUrl('/how-it-works');
    return {
      ...page,
      canonical,
      robots: 'noindex, follow',
      jsonLd: [webPageJsonLd({ ...page, url: canonical })]
    };
  }
  if (STATIC_PAGES[pathName]) {
    const page = STATIC_PAGES[pathName];
    const meta = {
      ...page,
      canonical: canonicalUrl(pathName),
      jsonLd: [webPageJsonLd({ ...page, url: canonicalUrl(pathName) })]
    };
    if (pathName === '/' || pathName === '/todays-deals') return withList(meta, deals);
    return meta;
  }
  if (LANDINGS[pathName]) {
    const page = LANDINGS[pathName];
    return withList({
      ...page,
      canonical: canonicalUrl(pathName),
      jsonLd: [webPageJsonLd({ ...page, url: canonicalUrl(pathName) })]
    }, deals);
  }
  const collection = collectionByPath(pathName);
  if (collection) {
    const meta = collectionMeta(collection, deals);
    if (context && (context.indexable === false || context.dealCount === 0)) {
      return { ...meta, robots: 'noindex, follow' };
    }
    return meta;
  }
  const evergreen = evergreenByPath(pathName);
  if (evergreen) {
    return collectionMeta(evergreen, deals);
  }
  if (pathName === '/deals' || pathName.startsWith('/deals/')) return null;
  const dealMatch = pathName.match(/^\/deal\/(\d+)$/);
  if (dealMatch) {
    if (!deal || String(deal.id) !== dealMatch[1]) return null;
    const title = `${String(deal.title || 'Deal').slice(0, 80)} | DealsLuxy`;
    const description = `Current price ${deal.currency || 'USD'} ${deal.current_price}. Sold by the marketplace seller.`;
    return {
      title,
      heading: deal.title,
      description,
      canonical: canonicalUrl(pathName),
      image: deal.image_url || OG_IMAGE,
      jsonLd: [dealJsonLd(deal)]
    };
  }
  const brandMatch = pathName.match(/^\/brand\/([a-z0-9-]+)$/);
  if (brandMatch) {
    const brand = brandBySlug(brandMatch[1]);
    if (!brand) return null;
    const title = `${brand.name} | DealsLuxy`;
    const description = `${brand.name} listings from marketplace sellers. A discount is shown only when the seller published an original price.`;
    const canonical = canonicalUrl(pathName);
    return withList({
      title,
      heading: brand.name,
      description,
      canonical,
      robots: listingRobots(context),
      jsonLd: [webPageJsonLd({ title, description, url: canonical })]
    }, deals);
  }
  const categoryMatch = pathName.match(/^\/category\/([a-z0-9-]+)$/);
  if (categoryMatch) {
    const category = categoryBySlug(categoryMatch[1]);
    if (!category) return null;
    const title = `${category.heading} | DealsLuxy`;
    const canonical = canonicalUrl(pathName);
    return withList({
      title,
      heading: category.heading,
      description: category.description,
      canonical,
      robots: listingRobots(context),
      jsonLd: [webPageJsonLd({ title, description: category.description, url: canonical })]
    }, deals);
  }
  return null;
}

export function injectSeo(html, meta) {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const url = escapeHtml(meta.canonical);
  const image = escapeHtml(meta.image || OG_IMAGE);
  const robots = escapeHtml(meta.robots || 'index, follow');
  let out = String(html);
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  out = out.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/i, `$1${description}$2`);
  out = out.replace(/(<meta\s+name="title"\s+content=")[^"]*(")/i, `$1${title}$2`);
  out = out.replace(/(<meta\s+name="robots"\s+content=")[^"]*(")/i, `$1${robots}$2`);
  out = out.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, `$1${url}$2`);
  out = out.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/i, `$1${url}$2`);
  out = out.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/i, `$1${title}$2`);
  out = out.replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/i, `$1${description}$2`);
  out = out.replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/i, `$1${image}$2`);
  out = out.replace(/(<meta\s+property="twitter:url"\s+content=")[^"]*(")/i, `$1${url}$2`);
  out = out.replace(/(<meta\s+name="twitter:url"\s+content=")[^"]*(")/i, `$1${url}$2`);
  out = out.replace(/(<meta\s+property="twitter:title"\s+content=")[^"]*(")/i, `$1${title}$2`);
  out = out.replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/i, `$1${title}$2`);
  out = out.replace(/(<meta\s+property="twitter:description"\s+content=")[^"]*(")/i, `$1${description}$2`);
  out = out.replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/i, `$1${description}$2`);
  out = out.replace(/(<meta\s+property="twitter:image"\s+content=")[^"]*(")/i, `$1${image}$2`);
  out = out.replace(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i, `$1${image}$2`);
  const blocks = (meta.jsonLd || [])
    .map((entry) => `<script type="application/ld+json">${JSON.stringify(entry).replace(/</g, '\\u003c')}</script>`)
    .join('\n');
  const rss = [
    out.includes(`${CANONICAL_ORIGIN}/rss.xml`)
      ? ''
      : `<link rel="alternate" type="application/rss+xml" title="Dealsluxy Live Luxury Deals" href="${escapeHtml(`${CANONICAL_ORIGIN}/rss.xml`)}">`,
    ...CATEGORY_PAGES.map((category) => `<link rel="alternate" type="application/rss+xml" title="DealsLuxy ${escapeHtml(category.name)} deals" href="${escapeHtml(`${CANONICAL_ORIGIN}/rss/${category.slug}.xml`)}">`)
  ].filter(Boolean).join('\n');
  const headExtra = `${blocks ? `${blocks}\n` : ''}${rss}\n`;
  out = out.replace('</head>', `${headExtra}</head>`);
  return out;
}

export function injectSnapshot(html, snapshot) {
  if (!snapshot) return html;
  const block = `<div id="seo-snapshot"><style>#seo-snapshot{font-family:Georgia,serif;max-width:48rem;margin:1.5rem auto;padding:0 1rem;line-height:1.5}#seo-snapshot img{width:6rem;height:6rem;object-fit:cover}#seo-snapshot a{color:#9a3412}#seo-snapshot li{margin:0 0 1rem}</style>${snapshot}</div><script>var n=document.getElementById("seo-snapshot");if(n)n.hidden=true;</script>`;
  if (html.includes('<div id="root">')) {
    return html.replace('<div id="root">', `${block}<div id="root">`);
  }
  return html.replace('</body>', `${block}</body>`);
}

export function robotsTxt() {
  // Google keeps the longest matching path. Allow: /api/public/ beats Disallow: /api/.
  // /api/public/contact is a write endpoint and stays blocked.
  return `User-agent: *
Allow: /
Allow: /api/public/
Disallow: /api/public/contact
Disallow: /admin
Disallow: /api/
Disallow: /app

Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml
`;
}

/**
 * Google's robots.txt precedence for User-agent: *: the longest matching
 * Allow/Disallow path wins. An equal-length tie allows the URL.
 */
export function robotsAllows(pathname, body = robotsTxt()) {
  const path = String(pathname || '/').split('?')[0] || '/';
  const lines = String(body).split(/\r?\n/);
  let applies = false;
  const rules = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const agent = /^user-agent:\s*(.*)$/i.exec(line);
    if (agent) {
      applies = agent[1].trim() === '*';
      continue;
    }
    if (!applies) continue;
    const allow = /^allow:\s*(.*)$/i.exec(line);
    if (allow) {
      rules.push({ allow: true, path: allow[1].trim() });
      continue;
    }
    const disallow = /^disallow:\s*(.*)$/i.exec(line);
    if (disallow) rules.push({ allow: false, path: disallow[1].trim() });
  }
  let winner = null;
  for (const rule of rules) {
    if (!rule.path || !path.startsWith(rule.path)) continue;
    if (
      !winner
      || rule.path.length > winner.path.length
      || (rule.path.length === winner.path.length && rule.allow && !winner.allow)
    ) {
      winner = rule;
    }
  }
  return winner ? winner.allow : true;
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function staticSitemapPaths() {
  const paths = Object.keys(STATIC_PAGES).filter((entry) => entry !== '/today' && entry !== '/new' && entry !== '/about');
  paths.push(...Object.keys(LANDINGS));
  paths.push(...COLLECTION_PAGES.map((page) => page.path));
  paths.push(...EVERGREEN_PAGES.map((page) => page.path));
  return paths;
}

export function indexableSitemapEntries(deals) {
  const list = Array.isArray(deals) ? deals.filter((deal) => deal && deal.id != null && Number(deal.is_active) !== 0) : [];
  const catalogStamp = newestStamp(list);
  const staticEntries = staticSitemapPaths().map((entry) => ({
    loc: canonicalUrl(entry),
    lastmod: catalogStamp
  }));
  const categoryEntries = categoriesWithDeals(list).map((category) => ({
    loc: canonicalUrl(`/category/${category.slug}`),
    lastmod: newestStamp(list.filter((deal) => dealInCategory(deal, category))) || catalogStamp
  }));
  const brandEntries = brandsWithDeals(list).map((brand) => ({
    loc: canonicalUrl(`/brand/${brand.slug}`),
    lastmod: newestStamp(dealsForBrand(list, brand)) || catalogStamp
  }));
  const dealEntries = list.map((deal) => ({
    loc: canonicalUrl(`/deal/${deal.id}`),
    lastmod: lastmodStamp(deal.updated_at || deal.created_at)
  }));
  return { staticEntries, categoryEntries, brandEntries, dealEntries };
}

export function renderUrlSet(entries) {
  const body = entries
    .map((entry) => {
      const mod = entry.lastmod ? `\n    <lastmod>${xmlEscape(entry.lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${xmlEscape(entry.loc)}</loc>${mod}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function renderSitemapIndex(locs) {
  const body = locs.map((loc) => `  <sitemap>\n    <loc>${xmlEscape(loc)}</loc>\n  </sitemap>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

export function loadActiveDeals(prepare) {
  return loadPublicDeals(prepare).map((deal) => ({
    id: deal.id,
    updated_at: deal.updated_at || deal.created_at || null
  }));
}

export function sitemapDocument(prepare, which) {
  const grouped = indexableSitemapEntries(loadPublicDeals(prepare));
  const staticEntries = [...grouped.staticEntries, ...grouped.categoryEntries, ...grouped.brandEntries];
  const dealEntries = grouped.dealEntries;
  const useIndex = dealEntries.length > SITEMAP_CHUNK;
  const requested = which == null || which === 'all' ? (useIndex ? 'index' : 'all') : which;
  if (!useIndex) {
    if (requested !== 'all') return null;
    return { status: 200, body: renderUrlSet([...staticEntries, ...dealEntries]) };
  }
  const pages = Math.ceil(dealEntries.length / SITEMAP_CHUNK);
  if (requested === 'index') {
    const locs = [`${CANONICAL_ORIGIN}/sitemap-static.xml`];
    for (let i = 1; i <= pages; i += 1) locs.push(`${CANONICAL_ORIGIN}/sitemap-deals-${i}.xml`);
    return { status: 200, body: renderSitemapIndex(locs) };
  }
  if (which === 'static') return { status: 200, body: renderUrlSet(staticEntries) };
  const page = Number(which);
  if (!Number.isInteger(page) || page < 1 || page > pages) return null;
  const slice = dealEntries.slice((page - 1) * SITEMAP_CHUNK, page * SITEMAP_CHUNK);
  return { status: 200, body: renderUrlSet(slice) };
}

export function sendXml(res, doc) {
  if (!doc) {
    res.status(404).type('text/plain').send('Not found');
    return;
  }
  res.status(doc.status).type('application/xml').send(doc.body);
}

export function sendRobots(_req, res) {
  res.type('text/plain').send(robotsTxt());
}

export function sendSitemap(req, res, prepare) {
  const hit = recall('sitemap:all');
  if (hit) {
    sendXml(res, hit);
    return;
  }
  const doc = sitemapDocument(prepare, 'all');
  if (doc) remember('sitemap:all', doc);
  sendXml(res, doc);
}

export function sendSitemapStatic(_req, res, prepare) {
  const doc = sitemapDocument(prepare, 'static') || sitemapDocument(prepare, 'all');
  sendXml(res, doc);
}

export function sendSitemapDeals(req, res, prepare) {
  sendXml(res, sitemapDocument(prepare, Number(req.params.page)));
}

function sendRssXml(res, body) {
  res.status(200);
  res.set('Content-Type', 'application/rss+xml; charset=utf-8');
  res.send(body);
}

export function sendRss(_req, res, prepare) {
  const hit = recall('rss');
  if (hit) {
    sendRssXml(res, hit);
    return;
  }
  const body = renderRss(loadPublicDeals(prepare), { origin: CANONICAL_ORIGIN });
  remember('rss', body);
  sendRssXml(res, body);
}

export function sendCategoryRss(req, res, prepare) {
  const slug = String(req.params.category || '').toLowerCase();
  const category = categoryBySlug(slug);
  if (!category) {
    res.status(404).type('text/plain').send('Not found');
    return;
  }
  const cacheKey = `rss:${category.slug}`;
  const hit = recall(cacheKey);
  if (hit) {
    sendRssXml(res, hit);
    return;
  }
  const body = renderCategoryRss(loadPublicDeals(prepare), category, { origin: CANONICAL_ORIGIN });
  remember(cacheKey, body);
  sendRssXml(res, body);
}

export function readIndexHtml(distDir) {
  return fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
}

function notFoundMeta() {
  return {
    title: 'Page not found | DealsLuxy',
    heading: 'Page not found',
    description: 'This page is not on DealsLuxy.',
    canonical: `${CANONICAL_ORIGIN}/`,
    robots: 'noindex, nofollow',
    jsonLd: []
  };
}

function mixBrands(prepare) {
  try {
    const row = prepare('SELECT value FROM settings WHERE key = ?').get('luxury_brands');
    const names = brandsForSetting(row);
    if (names.length) return [...names, ...brandNames().filter((name) => !names.includes(name))];
  } catch {
    /* settings are optional for the snapshot */
  }
  return brandNames();
}

function cachedCatalog(prepare) {
  const hit = recall('catalog');
  if (hit) return hit;
  return remember('catalog', loadPublicDeals(prepare));
}

function pageKind(pathname) {
  if (pathname === '/') return 'home';
  if (pathname === '/todays-deals' || pathname === '/today' || pathname === '/new') return 'today';
  if (LANDINGS[pathname]) return 'landing';
  if (collectionByPath(pathname)) return 'collection';
  if (evergreenByPath(pathname)) return 'evergreen';
  if (/^\/brand\/[a-z0-9-]+$/.test(pathname)) return 'brand';
  if (/^\/category\/[a-z0-9-]+$/.test(pathname)) return 'category';
  return 'static';
}

function sendHtml(res, status, body) {
  res.set({ 'Cache-Control': 'no-store, private, max-age=0', Pragma: 'no-cache' });
  res.status(status).type('html').send(body);
}

export function sendStorefront(req, res, { html, prepare }) {
  const pathname = normalizePath(req.path);
  if (/\.[a-z0-9]{2,8}$/i.test(pathname)) {
    res.status(404).type('text/plain').send('Not found');
    return;
  }
  const cacheKey = `page:${pathname}:${html.length}:${html.slice(-80)}`;
  const cached = recall(cacheKey);
  if (cached) {
    res.set({ 'Cache-Control': 'no-store, private, max-age=0', Pragma: 'no-cache' });
    res.status(cached.status).type('html').send(cached.body);
    return;
  }

  const finish = (status, meta, snapshot) => {
    const body = injectSnapshot(injectSeo(html, meta), snapshot);
    remember(cacheKey, { status, body });
    sendHtml(res, status, body);
  };

  const dealMatch = pathname.match(/^\/deal\/(\d+)$/);
  if (dealMatch) {
    const row = loadDealById(prepare, dealMatch[1]);
    if (!row) {
      finish(404, notFoundMeta(), renderStorefrontSnapshot({
        heading: 'Page not found',
        intro: 'This page is not on DealsLuxy.',
        showDeals: false,
        amazonHtml: renderAmazonSnapshotBlock()
      }));
      return;
    }
    if (Number(row.is_active) === 0) {
      finish(410, {
        title: 'Deal unavailable | DealsLuxy',
        heading: 'Deal unavailable',
        description: 'This listing is no longer active.',
        canonical: canonicalUrl(pathname),
        robots: 'noindex, nofollow',
        jsonLd: []
      }, renderStorefrontSnapshot({
        heading: 'Deal unavailable',
        intro: 'This listing is no longer active.',
        showDeals: false,
        amazonHtml: renderAmazonSnapshotBlock()
      }));
      return;
    }
    const meta = resolveMeta(pathname, row);
    const catalog = cachedCatalog(prepare);
    finish(200, meta, renderStorefrontSnapshot({
      heading: row.title,
      intro: meta.description,
      showDeals: false,
      focusDeal: row,
      navCategories: categoriesWithDeals(catalog),
      navBrands: brandsWithDeals(catalog),
      evergreenPages: FEATURED_EVERGREEN_PAGES,
      amazonHtml: renderAmazonSnapshotBlock({ kind: 'deal', deal: row })
    }));
    return;
  }

  const metaProbe = resolveMeta(pathname, null);
  if (!metaProbe) {
    finish(404, notFoundMeta(), renderStorefrontSnapshot({
      heading: 'Page not found',
      intro: 'This page is not on DealsLuxy.',
      showDeals: false,
      evergreenPages: FEATURED_EVERGREEN_PAGES,
      amazonHtml: renderAmazonSnapshotBlock()
    }));
    return;
  }

  const kind = pageKind(pathname);
  const catalog = cachedCatalog(prepare);
  const evergreen = kind === 'evergreen' ? evergreenByPath(pathname) : null;
  const brand = kind === 'brand' ? brandBySlug(pathname.split('/')[2]) : null;
  const collection = kind === 'collection' ? collectionByPath(pathname) : null;
  const category = kind === 'category'
    ? categoryBySlug(pathname.split('/')[2])
    : (kind === 'landing' ? landingCategory(pathname) : collection);
  const selected = kind === 'evergreen'
    ? selectEvergreenDeals(evergreen, catalog, { limit: 24 })
    : selectSnapshotDeals(kind, catalog, {
      brand,
      category,
      brands: mixBrands(prepare)
    });
  const relatedFallback = kind === 'evergreen' && selected.length === 0
    ? relatedEvergreenDeals(evergreen, catalog, { limit: 8 })
    : [];
  const shownDeals = selected.length ? selected : relatedFallback;
  const listingKind = kind === 'brand' || kind === 'category' || kind === 'collection';
  const indexable = listingKind ? selected.length > 0 : true;
  const counted = kind === 'brand' && brand ? dealsForBrand(catalog, brand).length : selected.length;
  const meta = resolveMeta(pathname, null, {
    deals: shownDeals,
    indexable: indexable && metaProbe.robots !== 'noindex, follow' && metaProbe.robots !== 'noindex, nofollow',
    dealCount: listingKind ? counted : undefined
  });
  const showDeals = kind === 'home' || kind === 'today' || kind === 'brand' || kind === 'category' || kind === 'landing' || kind === 'collection' || kind === 'evergreen';
  const amazonContext = kind === 'evergreen' ? evergreenAmazonContext(evergreen) : { kind, brand, category };
  finish(200, meta, renderStorefrontSnapshot({
    heading: meta.heading || meta.title,
    intro: meta.intro || meta.description,
    deals: shownDeals,
    showDeals,
    fallbackNote: kind === 'evergreen' && selected.length === 0
      ? 'No current deals in this collection. Related deals are listed below, and you can compare live prices on Amazon.'
      : '',
    emptyMessage: kind === 'evergreen'
      ? 'No current deals in this collection. Related deals are listed below, and you can compare live prices on Amazon.'
      : (kind === 'brand'
        ? 'No current deals for this brand. Browse active brands or all deals.'
        : 'No current deals.'),
    navCategories: categoriesWithDeals(catalog),
    navBrands: brandsWithDeals(catalog),
    relatedCollections: kind === 'collection'
      ? COLLECTION_PAGES.filter((page) => page.path !== pathname)
      : (kind === 'evergreen' ? relatedEvergreenPages(evergreen) : []),
    evergreenPages: FEATURED_EVERGREEN_PAGES,
    amazonHtml: renderAmazonSnapshotBlock(amazonContext)
  }));
}
