import { ALIEXPRESS_OFFICIAL_BRANDS, CJ_AUTHORIZED_BRANDS, titleMatchesBrand } from './dealCuration.js';

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

export function brandFromTitle(title, brands) {
  let best = '';
  for (const brand of brands || []) {
    if (!titleMatchesBrand(title, [brand])) continue;
    if (fold(brand).length > fold(best).length) best = brand;
  }
  return best;
}

export function isSunglassesDeal(deal) {
  const category = String(deal?.category_name || '').toLowerCase();
  if (category.includes('sunglass')) return true;
  return /\bsunglasses?\b/i.test(String(deal?.title || ''));
}

function isAliExpressDeal(deal) {
  return String(deal?.source || '').toLowerCase() === 'aliexpress';
}

function brandsForMix(brands) {
  const seen = new Set();
  const out = [];
  for (const brand of [...(brands || []), ...ALIEXPRESS_OFFICIAL_BRANDS, ...CJ_AUTHORIZED_BRANDS]) {
    const key = fold(brand);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(brand);
  }
  return out;
}

function takeDiversePage(deals, pageSize, { sunglassesShare, brandShare, aliExpressShare, brands, capAliExpress }) {
  const sunLimit = Math.max(1, Math.round(pageSize * sunglassesShare));
  const brandLimit = Math.max(1, Math.round(pageSize * brandShare));
  const aliLimit = Math.max(1, Math.round(pageSize * aliExpressShare));
  const kept = [];
  const overflow = [];
  const brandCounts = new Map();
  let sunglasses = 0;
  let aliExpress = 0;
  for (const deal of deals) {
    if (kept.length >= pageSize) {
      overflow.push(deal);
      continue;
    }
    const brand = brandFromTitle(deal.title, brands);
    const key = brand ? fold(brand) : '';
    const brandCount = key ? brandCounts.get(key) || 0 : 0;
    const sun = isSunglassesDeal(deal);
    const ali = capAliExpress && isAliExpressDeal(deal);
    if ((sun && sunglasses >= sunLimit) || (key && brandCount >= brandLimit) || (ali && aliExpress >= aliLimit)) {
      overflow.push(deal);
      continue;
    }
    kept.push(deal);
    if (key) brandCounts.set(key, brandCount + 1);
    if (sun) sunglasses++;
    if (ali) aliExpress++;
  }
  return { kept, overflow };
}

/**
 * Homepage pages. Sunglasses stay about 30% and any one brand about 15%.
 * Page 1 also keeps AliExpress at about 20% so eBay listings lead.
 * Every input deal is returned on some page.
 */
export function diversifyDealPages(deals, { sunglassesShare = 0.3, brandShare = 0.15, aliExpressShare = 0.2, brands = [], pageSize = 50 } = {}) {
  const list = Array.isArray(deals) ? deals : [];
  if (!list.length) return [];
  const size = Math.max(1, pageSize);
  const options = {
    sunglassesShare,
    brandShare,
    aliExpressShare,
    brands: brandsForMix(brands)
  };
  const aliLimit = Math.max(1, Math.round(size * aliExpressShare));
  const pages = [];
  let rest = list;
  let guard = 0;
  while (rest.length && guard <= list.length) {
    const isFirst = pages.length === 0;
    const page = takeDiversePage(rest, size, { ...options, capAliExpress: isFirst });
    if (!page.kept.length) {
      pages.push(rest.slice(0, size));
      rest = rest.slice(size);
      guard += 1;
      continue;
    }
    if (isFirst && page.kept.length < size) {
      const filled = page.kept.slice();
      const deferred = [];
      let aliCount = filled.filter(isAliExpressDeal).length;
      for (const deal of page.overflow) {
        const ali = isAliExpressDeal(deal);
        if (filled.length < size && !(ali && aliCount >= aliLimit)) {
          filled.push(deal);
          if (ali) aliCount += 1;
        } else {
          deferred.push(deal);
        }
      }
      pages.push(filled);
      rest = deferred;
      guard += 1;
      continue;
    }
    pages.push(page.kept);
    if (!page.overflow.length) break;
    rest = page.overflow;
    guard += 1;
  }
  return pages;
}

/**
 * Homepage mix, one page at a time: sunglasses about 30% and any one brand about 15%.
 * Page 1 also caps AliExpress at about 20%. Input order is the visit's shuffle.
 */
export function diversifyDeals(deals, options = {}) {
  return diversifyDealPages(deals, options).flat();
}
