import { sellerNameForSource } from '../data/catalog.js';

const PLURAL_NAMES = {
  backpack: 'Backpacks',
  wallet: 'Wallets',
  ring: 'Rings',
  necklace: 'Necklaces',
  bracelet: 'Bracelets',
  earring: 'Earrings',
  watch: 'Watches',
  handbag: 'Handbags',
  sunglass: 'Sunglasses'
};

export function displayCategoryName(name) {
  const raw = String(name || '').trim();
  if (!raw) return '';
  const key = raw.toLowerCase();
  if (PLURAL_NAMES[key]) return PLURAL_NAMES[key];
  if (/s$/i.test(raw) || /y$/i.test(raw) || /'s\b/i.test(raw) || /\s/.test(raw)) return raw;
  return `${raw}s`;
}

export function splitCategoryChips(categories, { minCount = 5 } = {}) {
  const list = Array.isArray(categories) ? [...categories] : [];
  list.sort((a, b) => (Number(b.deal_count) || 0) - (Number(a.deal_count) || 0));
  const primary = [];
  const more = [];
  for (const category of list) {
    const count = Number(category.deal_count) || 0;
    if (count <= 0) continue;
    if (count < minCount) more.push(category);
    else primary.push(category);
  }
  return { primary, more };
}

export function formatDealCount({ page = 1, limit = 50, total = 0, shown = 0 } = {}) {
  const catalog = Math.max(0, Number(total) || 0);
  const pageNumber = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Number(limit) || 50);
  const visible = Math.max(0, Number(shown) || 0);
  if (catalog === 0) return '0 deals found';
  if (catalog <= pageSize && pageNumber === 1) {
    return `${catalog} deal${catalog === 1 ? '' : 's'} found`;
  }
  const start = (pageNumber - 1) * pageSize + 1;
  const end = Math.min(catalog, start + Math.max(visible, 1) - 1);
  return `Showing ${start}–${end} of ${catalog} deals`;
}

export function shopCtaLabel(deal) {
  const source = String(deal?.source || '').trim().toLowerCase();
  const merchant = sellerNameForSource(deal?.source, deal?.seller_name);
  if (!merchant) return 'View Deal';
  if (source === 'cj' || source === 'ashford' || /^ashford$/i.test(merchant)) return 'Shop on Ashford';
  if (!source || source === 'ebay' || /^ebay$/i.test(merchant)) return 'Shop on eBay';
  if (source === 'aliexpress' || /^aliexpress$/i.test(merchant)) return 'Shop on AliExpress';
  if (source === 'banggood' || /^banggood$/i.test(merchant)) return 'Shop on Banggood';
  const named = String(deal?.seller_name || merchant).trim();
  return named ? `Shop at ${named}` : 'View Deal';
}

export function listingSearchParams({ q, category, sort, page, deal } = {}) {
  const params = new URLSearchParams();
  if (q) params.set('q', String(q));
  if (category) params.set('category', String(category));
  if (sort && sort !== 'random') params.set('sort', String(sort));
  if (page && Number(page) > 1) params.set('page', String(page));
  if (deal) params.set('deal', String(deal));
  return params;
}
