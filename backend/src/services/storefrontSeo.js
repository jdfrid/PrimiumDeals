import fs from 'fs';
import path from 'path';

export const CANONICAL_ORIGIN = 'https://dealsluxy.com';
export const OG_IMAGE = `${CANONICAL_ORIGIN}/og-image.jpg`;

const ALTERNATE_HOSTS = new Set([
  'deals-a.com',
  'www.deals-a.com',
  'www.dealsluxy.com',
  'primiumdeals.onrender.com'
]);

const BRANDS = {
  rolex: 'Rolex',
  'louis-vuitton': 'Louis Vuitton',
  gucci: 'Gucci',
  omega: 'Omega',
  prada: 'Prada',
  chanel: 'Chanel',
  cartier: 'Cartier',
  hermes: 'Hermès',
  'tag-heuer': 'TAG Heuer',
  balenciaga: 'Balenciaga'
};

const CATEGORIES = {
  watches: 'Luxury watches',
  handbags: 'Designer handbags',
  jewelry: 'Fine jewelry',
  sunglasses: 'Designer sunglasses',
  shoes: 'Designer shoes',
  accessories: 'Luxury accessories',
  fragrances: 'Designer fragrances'
};

const LANDINGS = {
  '/designer-sale': {
    title: 'Designer Sale | DealsLuxy',
    description: 'Recognized luxury brands. A discount is shown only when the seller published an original price.'
  },
  '/luxury-watches-sale': {
    title: 'Luxury Watches | DealsLuxy',
    description: 'Rolex, Omega, TAG Heuer, and other recognized watchmakers. A discount is shown only when the seller published an original price.'
  },
  '/designer-bags-sale': {
    title: 'Designer Bags | DealsLuxy',
    description: 'Louis Vuitton, Gucci, Prada, and other recognized houses. A discount is shown only when the seller published an original price.'
  }
};

const STATIC_PAGES = {
  '/': {
    title: 'DealsLuxy | Luxury Deals',
    description: 'Luxury brands and designer deals from verified sellers — watches, handbags, jewelry and more. A discount appears only when the seller published an original price.'
  },
  '/todays-deals': {
    title: "Today's Deals | DealsLuxy",
    description: 'Luxury deals added recently. Prices and discounts come from the seller listing.'
  },
  '/today': {
    title: "Today's Deals | DealsLuxy",
    description: 'Luxury deals added recently. Prices and discounts come from the seller listing.'
  },
  '/new': {
    title: 'New Deals | DealsLuxy',
    description: 'Newly listed luxury deals. A discount appears only when the seller published an original price.'
  },
  '/contact': {
    title: 'Contact | DealsLuxy',
    description: 'Contact DealsLuxy about a listing, the newsletter, or this website.'
  },
  '/terms': {
    title: 'Terms of Service | DealsLuxy',
    description: 'Terms for using DealsLuxy, an affiliate site that links to marketplace sellers.'
  },
  '/privacy': {
    title: 'Privacy Policy | DealsLuxy',
    description: 'How DealsLuxy uses analytics cookies, newsletter email, the contact form, and affiliate links.'
  },
  '/how-it-works': {
    title: 'How It Works | DealsLuxy',
    description: 'How DealsLuxy finds luxury listings and when a discount is shown.'
  },
  '/about': {
    title: 'About DealsLuxy',
    description: 'DealsLuxy lists luxury products from marketplace sellers and links out through the eBay Partner Network.'
  }
};

const SITEMAP_CHUNK = 1000;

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
  const path = normalizePath(pathname);
  return path === '/' ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${path}`;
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

export function dealJsonLd(deal) {
  const current = Number(deal.current_price);
  const original = Number(deal.original_price);
  const discount = Number(deal.discount_percent) || 0;
  const currency = deal.currency || 'USD';
  const offer = {
    '@type': 'Offer',
    url: canonicalUrl(`/deal/${deal.id}`),
    priceCurrency: currency,
    price: Number.isFinite(current) ? current.toFixed(2) : undefined,
    availability: 'https://schema.org/InStock',
    seller: {
      '@type': 'Organization',
      name: deal.source === 'banggood' ? 'Banggood' : 'eBay'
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
    offers: offer
  };
}

/**
 * @returns {null | {title: string, description: string, canonical: string, robots?: string, image?: string, jsonLd: object[]}}
 */
export function resolveMeta(pathname, deal) {
  const path = normalizePath(pathname);
  if (path === '/app' || path.startsWith('/app/')) {
    return {
      title: 'ShareCharge',
      description: 'ShareCharge demo.',
      canonical: canonicalUrl(path),
      robots: 'noindex, nofollow',
      jsonLd: []
    };
  }
  if (STATIC_PAGES[path]) {
    const page = STATIC_PAGES[path];
    return {
      ...page,
      canonical: canonicalUrl(path),
      jsonLd: [webPageJsonLd({ ...page, url: canonicalUrl(path) })]
    };
  }
  if (LANDINGS[path]) {
    const page = LANDINGS[path];
    return {
      ...page,
      canonical: canonicalUrl(path),
      jsonLd: [webPageJsonLd({ ...page, url: canonicalUrl(path) })]
    };
  }
  const dealMatch = path.match(/^\/deal\/(\d+)$/);
  if (dealMatch) {
    if (!deal || String(deal.id) !== dealMatch[1]) return null;
    const title = `${String(deal.title || 'Deal').slice(0, 80)} | DealsLuxy`;
    const description = `Current price ${deal.currency || 'USD'} ${deal.current_price}. Sold by the marketplace seller.`;
    return {
      title,
      description,
      canonical: canonicalUrl(path),
      image: deal.image_url || OG_IMAGE,
      jsonLd: [dealJsonLd(deal)]
    };
  }
  const brandMatch = path.match(/^\/brand\/([a-z0-9-]+)$/);
  if (brandMatch && BRANDS[brandMatch[1]]) {
    const name = BRANDS[brandMatch[1]];
    const title = `${name} | DealsLuxy`;
    const description = `${name} listings from marketplace sellers. A discount is shown only when the seller published an original price.`;
    return {
      title,
      description,
      canonical: canonicalUrl(path),
      jsonLd: [webPageJsonLd({ title, description, url: canonicalUrl(path) })]
    };
  }
  const categoryMatch = path.match(/^\/category\/([a-z0-9-]+)$/);
  if (categoryMatch && CATEGORIES[categoryMatch[1]]) {
    const name = CATEGORIES[categoryMatch[1]];
    const title = `${name} | DealsLuxy`;
    const description = `${name} from recognized brands. A discount is shown only when the seller published an original price.`;
    return {
      title,
      description,
      canonical: canonicalUrl(path),
      jsonLd: [webPageJsonLd({ title, description, url: canonicalUrl(path) })]
    };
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
  if (blocks) out = out.replace('</head>', `${blocks}\n</head>`);
  return out;
}

export function robotsTxt() {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /app

Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml
`;
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function lastmod(value) {
  const text = String(value || '');
  const match = text.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

export function staticSitemapPaths() {
  const paths = Object.keys(STATIC_PAGES).filter((path) => path !== '/today' && path !== '/new' && path !== '/about');
  paths.push(...Object.keys(LANDINGS));
  for (const slug of Object.keys(BRANDS)) paths.push(`/brand/${slug}`);
  for (const slug of Object.keys(CATEGORIES)) paths.push(`/category/${slug}`);
  return paths;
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
  try {
    return prepare('SELECT id, updated_at FROM deals WHERE is_active = 1 ORDER BY id').all() || [];
  } catch {
    return [];
  }
}

export function sitemapDocument(prepare, which) {
  const deals = loadActiveDeals(prepare);
  const staticEntries = staticSitemapPaths().map((path) => ({ loc: canonicalUrl(path) }));
  const dealEntries = deals.map((deal) => ({
    loc: canonicalUrl(`/deal/${deal.id}`),
    lastmod: lastmod(deal.updated_at)
  }));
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
  sendXml(res, sitemapDocument(prepare, 'all'));
}

export function sendSitemapStatic(_req, res, prepare) {
  const doc = sitemapDocument(prepare, 'static') || sitemapDocument(prepare, 'all');
  sendXml(res, doc);
}

export function sendSitemapDeals(req, res, prepare) {
  sendXml(res, sitemapDocument(prepare, Number(req.params.page)));
}

export function readIndexHtml(distDir) {
  return fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
}

export function sendStorefront(req, res, { html, prepare }) {
  const pathname = normalizePath(req.path);
  if (/\.[a-z0-9]{2,8}$/i.test(pathname)) {
    res.status(404).type('text/plain').send('Not found');
    return;
  }
  let deal = null;
  const dealMatch = pathname.match(/^\/deal\/(\d+)$/);
  if (dealMatch) {
    try {
      deal = prepare(
        `SELECT id, title, image_url, current_price, original_price, discount_percent, currency, source
         FROM deals WHERE id = ? AND is_active = 1`
      ).get(dealMatch[1]);
    } catch {
      deal = null;
    }
  }
  const meta = resolveMeta(pathname, deal);
  res.set({ 'Cache-Control': 'no-store, private, max-age=0', Pragma: 'no-cache' });
  if (!meta) {
    const body = injectSeo(html, {
      title: 'Page not found | DealsLuxy',
      description: 'This page is not on DealsLuxy.',
      canonical: `${CANONICAL_ORIGIN}/`,
      robots: 'noindex, nofollow',
      jsonLd: []
    });
    res.status(404).type('html').send(body);
    return;
  }
  res.status(200).type('html').send(injectSeo(html, meta));
}
