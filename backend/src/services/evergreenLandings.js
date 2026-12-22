/**
 * Permanent /deals/<slug> landing pages. These stay live when individual
 * listings rotate out. Filtering reuses the public catalog predicates only.
 */

import { dealMatchesBrand } from './dealCuration.js';
import {
  brandDirectory,
  byFeatured,
  categoryBySlug,
  dealInCategory,
  selectCollectionDeals,
  toSlug
} from './storefrontContent.js';

const CORE_BRAND_ORDER = [
  'Invicta',
  'Ray-Ban',
  'Michael Kors',
  'Coach',
  'Fossil',
  'Oakley',
  'Seiko',
  'Bulova',
  'Citizen',
  'Tissot',
  'Hamilton'
];

const BRAND_CATEGORY = {
  invicta: 'watches',
  'ray-ban': 'sunglasses',
  'michael-kors': 'handbags',
  coach: 'handbags',
  fossil: 'watches',
  oakley: 'sunglasses',
  seiko: 'watches',
  bulova: 'watches',
  citizen: 'watches',
  tissot: 'watches',
  hamilton: 'watches',
  rolex: 'watches',
  omega: 'watches',
  cartier: 'jewelry',
  'tag-heuer': 'watches',
  breitling: 'watches',
  tudor: 'watches',
  longines: 'watches',
  'grand-seiko': 'watches',
  movado: 'watches',
  'louis-vuitton': 'handbags',
  gucci: 'handbags',
  prada: 'handbags',
  chanel: 'handbags',
  hermes: 'handbags',
  dior: 'handbags',
  burberry: 'handbags',
  'maui-jim': 'sunglasses',
  persol: 'sunglasses',
  olevs: 'watches',
  berny: 'watches',
  'hannah-martin': 'watches',
  oupinke: 'watches',
  bagsmart: 'handbags',
  tigernu: 'handbags'
};

const BRAND_INTROS = {
  invicta: 'Invicta deals on DealsLuxy collect active marketplace listings for Pro Diver, specialty, and everyday Invicta watches. Each card uses the seller photo and current price, and a markdown appears only when that listing published an original price. This page stays available between restocks so shoppers can return to the same Invicta collection.',
  'ray-ban': 'Ray-Ban deals on DealsLuxy list active Aviator, Wayfarer, and other Ray-Ban sunglasses from marketplace sellers. Original seller images are shown, and a strikethrough appears only when the listing published an original price above the current price. The collection URL stays live even when a particular pair sells through.',
  'michael-kors': 'Michael Kors deals on DealsLuxy gather active handbags, watches, and accessories from recognized Michael Kors listings. Prices come from the seller, and a discount is shown only when an original price was published. This evergreen page remains the stable place to browse Michael Kors offers as individual deals rotate.',
  coach: 'Coach deals on DealsLuxy list active Coach handbags, wallets, and leather goods from marketplace sellers. Every card links to the live deal page and keeps the original seller photo. A markdown is shown only when the listing published an original price, and this Coach collection stays indexed between inventory changes.',
  fossil: 'Fossil deals on DealsLuxy collect active Fossil watches and accessories currently listed by marketplace sellers. Current prices come from those listings, and a discount appears only when the seller published an original price. The page remains available when a given Fossil listing expires.',
  oakley: 'Oakley deals on DealsLuxy list active Oakley sunglasses and related gear from marketplace sellers. Seller photos and current prices are shown as published, and a strikethrough appears only for a real original price. This Oakley collection stays live for search and return visits as stock changes.',
  seiko: 'Seiko deals on DealsLuxy show active Seiko watch listings that already passed the catalog filters. Current prices come from the seller, and a discount is shown only when an original price was published. The Seiko collection URL stays permanent even when no matching listing is live.',
  bulova: 'Bulova deals on DealsLuxy collect active Bulova watch listings from marketplace sellers. Each offer keeps the original seller image and current price, with a markdown only when an original price was published. This page remains the stable Bulova destination as individual deals rotate out.',
  citizen: 'Citizen deals on DealsLuxy list active Citizen watch offers from marketplace sellers. Prices and photos come from those listings, and a discount appears only when the seller published an original price. The Citizen collection stays available between restocks.',
  tissot: 'Tissot deals on DealsLuxy gather active Tissot watch listings that meet the catalog rules. Current prices come from the seller, and a strikethrough appears only for a published original price. This Tissot page stays live even when a featured listing sells through.',
  hamilton: 'Hamilton deals on DealsLuxy list active Hamilton watch offers from marketplace sellers. Seller photos and current prices are shown as published, and a discount appears only when an original price was listed. The Hamilton collection URL remains available as inventory changes.'
};

function brandIntro(name, slug) {
  if (BRAND_INTROS[slug]) return BRAND_INTROS[slug];
  return `${name} deals on DealsLuxy list active marketplace listings that already passed the catalog brand and seller checks. Current prices come from the seller, and a discount appears only when that listing published an original price. This ${name} collection stays available when individual deals rotate out.`;
}

function brandPage(brand) {
  const slug = brand.slug;
  const name = brand.name;
  const categorySlug = BRAND_CATEGORY[slug] || null;
  return {
    path: `/deals/${slug}`,
    slug,
    kind: 'brand',
    title: `${name} Deals | DealsLuxy`,
    heading: `${name} Deals`,
    description: `Active ${name} listings from marketplace sellers. A discount is shown only when the seller published an original price.`,
    intro: brandIntro(name, slug),
    brandName: name,
    categorySlug: null,
    relatedCategorySlug: categorySlug,
    maxPrice: null,
    sort: 'featured'
  };
}

function extraSeikoBrand(directory) {
  if (directory.some((brand) => brand.slug === 'seiko')) return [];
  return [{ slug: 'seiko', name: 'Seiko' }];
}

function orderedBrands() {
  const directory = [...brandDirectory(), ...extraSeikoBrand(brandDirectory())];
  const bySlug = new Map(directory.map((brand) => [brand.slug, brand]));
  const ordered = [];
  const seen = new Set();
  for (const name of CORE_BRAND_ORDER) {
    const slug = toSlug(name);
    const brand = bySlug.get(slug) || (slug === 'seiko' ? { slug, name: 'Seiko' } : null);
    if (!brand || seen.has(brand.slug)) continue;
    seen.add(brand.slug);
    ordered.push(brand);
  }
  for (const brand of directory) {
    if (seen.has(brand.slug)) continue;
    seen.add(brand.slug);
    ordered.push(brand);
  }
  return ordered;
}

export const EVERGREEN_CATEGORY_PAGES = [
  {
    path: '/deals/luxury-watches',
    slug: 'luxury-watches',
    kind: 'category',
    title: 'Luxury Watches | DealsLuxy',
    heading: 'Luxury Watches',
    description: 'Active luxury watch deals from recognized brands. A discount is shown only when the seller published an original price.',
    intro: 'Luxury watch deals on DealsLuxy include recognized watchmakers and catalog categories such as Men\'s Watches. Each listing keeps the original seller photo and current price, and a markdown appears only when an original price was published. This collection stays live as individual watches rotate out of the feed.',
    brandName: null,
    categorySlug: 'watches',
    maxPrice: null,
    sort: 'featured'
  },
  {
    path: '/deals/designer-sunglasses',
    slug: 'designer-sunglasses',
    kind: 'category',
    title: 'Designer Sunglasses | DealsLuxy',
    heading: 'Designer Sunglasses',
    description: 'Active designer sunglasses from recognized brands. A discount is shown only when the seller published an original price.',
    intro: 'Designer sunglasses on DealsLuxy come from recognized houses already accepted by the catalog filters. Seller photos and current prices are shown as published, and a strikethrough appears only when the listing included an original price. This page remains the stable sunglasses collection between restocks.',
    brandName: null,
    categorySlug: 'sunglasses',
    maxPrice: null,
    sort: 'featured'
  },
  {
    path: '/deals/designer-handbags',
    slug: 'designer-handbags',
    kind: 'category',
    title: 'Designer Handbags | DealsLuxy',
    heading: 'Designer Handbags',
    description: 'Active designer handbags from recognized houses. A discount is shown only when the seller published an original price.',
    intro: 'Designer handbags on DealsLuxy list active bags from recognized houses, including catalog names such as Women\'s Handbags. Each card uses the seller image and current price, and a discount is shown only when an original price was published. The collection URL stays available as individual bags sell through.',
    brandName: null,
    categorySlug: 'handbags',
    maxPrice: null,
    sort: 'featured'
  }
];

export const EVERGREEN_PRICE_PAGES = [
  {
    path: '/deals/watches-under-100',
    slug: 'watches-under-100',
    kind: 'price',
    title: 'Watches Under $100 | DealsLuxy',
    heading: 'Watches Under $100',
    description: 'Active watch deals priced at $100 or less. A discount is shown only when the seller published an original price.',
    intro: 'Watches under $100 on DealsLuxy are active catalog listings with a current price of $100 or less, including eBay names such as Men\'s Watches. Original seller photos are shown, and a markdown appears only when the listing published an original price. This price-tier page stays live when a given watch leaves the feed.',
    brandName: null,
    categorySlug: 'watches',
    maxPrice: 100,
    sort: 'featured'
  },
  {
    path: '/deals/watches-under-250',
    slug: 'watches-under-250',
    kind: 'price',
    title: 'Watches Under $250 | DealsLuxy',
    heading: 'Watches Under $250',
    description: 'Active watch deals priced at $250 or less. A discount is shown only when the seller published an original price.',
    intro: 'Watches under $250 on DealsLuxy collect active recognized-brand watch listings with a current price of $250 or less. Prices and photos come from the seller, and a discount is shown only when an original price was published. The page remains available as inventory moves above or below that cap.',
    brandName: null,
    categorySlug: 'watches',
    maxPrice: 250,
    sort: 'featured'
  },
  {
    path: '/deals/sunglasses-under-100',
    slug: 'sunglasses-under-100',
    kind: 'price',
    title: 'Sunglasses Under $100 | DealsLuxy',
    heading: 'Sunglasses Under $100',
    description: 'Active designer sunglasses priced at $100 or less. A discount is shown only when the seller published an original price.',
    intro: 'Sunglasses under $100 on DealsLuxy are active designer listings with a current price of $100 or less. Seller photos stay original, and a strikethrough appears only when the listing published an original price. This price-tier collection stays indexed between restocks.',
    brandName: null,
    categorySlug: 'sunglasses',
    maxPrice: 100,
    sort: 'featured'
  },
  {
    path: '/deals/designer-bags-under-200',
    slug: 'designer-bags-under-200',
    kind: 'price',
    title: 'Designer Bags Under $200 | DealsLuxy',
    heading: 'Designer Bags Under $200',
    description: 'Active designer handbags priced at $200 or less. A discount is shown only when the seller published an original price.',
    intro: 'Designer bags under $200 on DealsLuxy list active recognized-house handbags with a current price of $200 or less. Each card keeps the seller photo and current price, and a markdown appears only when an original price was published. This collection URL stays live as individual bags rotate out.',
    brandName: null,
    categorySlug: 'handbags',
    maxPrice: 200,
    sort: 'featured'
  }
];

export const EVERGREEN_BRAND_PAGES = orderedBrands().map(brandPage);

export const EVERGREEN_PAGES = [
  ...EVERGREEN_BRAND_PAGES,
  ...EVERGREEN_CATEGORY_PAGES,
  ...EVERGREEN_PRICE_PAGES
];

export function evergreenBySlug(slug) {
  const key = toSlug(slug);
  if (!key) return null;
  return EVERGREEN_PAGES.find((page) => page.slug === key) || null;
}

export const FEATURED_EVERGREEN_PAGES = [
  ...CORE_BRAND_ORDER.map((name) => evergreenBySlug(toSlug(name))).filter(Boolean),
  ...EVERGREEN_CATEGORY_PAGES,
  ...EVERGREEN_PRICE_PAGES
];

export function evergreenByPath(pathname) {
  const pathName = String(pathname || '').split('?')[0].replace(/\/+$/, '') || '/';
  return EVERGREEN_PAGES.find((page) => page.path === pathName) || null;
}

export function selectEvergreenDeals(page, deals, { limit = 24 } = {}) {
  if (!page) return [];
  return selectCollectionDeals(page, deals, { limit });
}

export function relatedEvergreenDeals(page, deals, { limit = 8 } = {}) {
  if (!page) return [];
  const list = (deals || []).filter((deal) => deal && deal.id != null && Number(deal.is_active) !== 0);
  const size = Math.max(1, limit);
  const relatedCategory = page.categorySlug || page.relatedCategorySlug;
  if (relatedCategory) {
    const category = categoryBySlug(relatedCategory);
    const sameCategory = byFeatured(list.filter((deal) => dealInCategory(deal, category)));
    if (sameCategory.length) return sameCategory.slice(0, size);
  }
  if (page.brandName) {
    const others = byFeatured(list.filter((deal) => !dealMatchesBrand(deal, page.brandName)));
    if (others.length) return others.slice(0, size);
  }
  return byFeatured(list).slice(0, size);
}

export function relatedEvergreenPages(page, limit = 8) {
  if (!page) return [];
  const others = EVERGREEN_PAGES.filter((entry) => entry.slug !== page.slug);
  const ranked = [];
  const push = (entry) => {
    if (entry && !ranked.some((item) => item.slug === entry.slug)) ranked.push(entry);
  };
  if (page.kind === 'brand') {
    const relatedCategory = page.relatedCategorySlug;
    for (const entry of others) {
      if (entry.kind === 'brand' && entry.relatedCategorySlug && entry.relatedCategorySlug === relatedCategory) push(entry);
    }
    for (const entry of others) {
      if (entry.kind !== 'brand' && entry.categorySlug === relatedCategory) push(entry);
    }
  } else {
    for (const entry of others) {
      if (entry.categorySlug === page.categorySlug) push(entry);
    }
    for (const entry of others) {
      if (entry.kind === 'brand' && entry.relatedCategorySlug === page.categorySlug) push(entry);
    }
  }
  for (const entry of FEATURED_EVERGREEN_PAGES) {
    if (entry.slug !== page.slug) push(entry);
  }
  return ranked.slice(0, Math.max(1, limit));
}

export function evergreenAmazonContext(page) {
  if (!page) return {};
  if (page.brandName) {
    return { kind: 'brand', brand: { slug: page.slug, name: page.brandName } };
  }
  const categorySlug = page.categorySlug || page.relatedCategorySlug;
  const category = categorySlug ? categoryBySlug(categorySlug) : null;
  return { kind: 'category', category };
}
