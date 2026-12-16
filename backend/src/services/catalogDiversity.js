import { titleMatchesBrand } from './dealCuration.js';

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

function takeDiversePage(deals, pageSize, { sunglassesShare, brandShare, brands }) {
  const sunLimit = Math.max(1, Math.round(pageSize * sunglassesShare));
  const brandLimit = Math.max(1, Math.round(pageSize * brandShare));
  const kept = [];
  const overflow = [];
  const brandCounts = new Map();
  let sunglasses = 0;
  for (const deal of deals) {
    if (kept.length >= pageSize) {
      overflow.push(deal);
      continue;
    }
    const brand = brandFromTitle(deal.title, brands);
    const key = brand ? fold(brand) : '';
    const brandCount = key ? brandCounts.get(key) || 0 : 0;
    const sun = isSunglassesDeal(deal);
    if ((sun && sunglasses >= sunLimit) || (key && brandCount >= brandLimit)) {
      overflow.push(deal);
      continue;
    }
    kept.push(deal);
    if (key) brandCounts.set(key, brandCount + 1);
    if (sun) sunglasses++;
  }
  return { kept, overflow };
}

/**
 * Homepage mix, one page at a time: sunglasses about 30% and any one brand about 15%.
 * Input order is the visit's shuffle. Only a short first page is filled from the overflow.
 */
export function diversifyDeals(deals, { sunglassesShare = 0.3, brandShare = 0.15, brands = [], pageSize = 50 } = {}) {
  const list = Array.isArray(deals) ? deals : [];
  if (!list.length) return [];
  const size = Math.max(1, pageSize);
  const options = { sunglassesShare, brandShare, brands };
  const output = [];
  let rest = list;
  let guard = 0;
  while (rest.length && guard < list.length) {
    const page = takeDiversePage(rest, size, options);
    if (!page.kept.length) {
      if (!output.length) output.push(...rest.slice(0, size));
      break;
    }
    if (page.kept.length < size && output.length === 0) {
      const filled = page.kept.slice();
      for (const deal of page.overflow) {
        if (filled.length >= size) break;
        filled.push(deal);
      }
      output.push(...filled);
      break;
    }
    output.push(...page.kept);
    if (!page.overflow.length) break;
    rest = page.overflow;
    guard += 1;
  }
  return output;
}
