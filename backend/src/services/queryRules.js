import { ALIEXPRESS_OFFICIAL_MIN_PRICE, DEFAULT_LUXURY_BRANDS, GLOBAL_MAX_DISCOUNT } from './dealCuration.js';

export { GLOBAL_MAX_DISCOUNT };
export const BROAD_RULE_NAME = 'Luxury deals (broad)';
export const RULES_IMPORT_VERSION = '2026-12-16-v1';
export const RULES_IMPORT_SETTING = 'query_rules_import_version';
export const BROAD_RULE_SETTING = 'broad_rule_deactivated_once';
export const SUNGLASSES_PER_BRAND_CAP = 12;
export const STALE_DEAL_SQL =
  "UPDATE deals SET is_active = 0 WHERE updated_at < datetime('now', '-7 days') AND is_active = 1";

const EBAY_SORTS = new Set(['newlyListed', 'endingSoonest', 'price', 'distance']);
const ALIEXPRESS_SORTS = new Set(['LAST_VOLUME_DESC', 'LAST_VOLUME_ASC', 'SALE_PRICE_ASC', 'SALE_PRICE_DESC']);
const SOURCES = new Set(['ebay', 'aliexpress', 'both']);
const PRIORITY_OFFICIAL_BRANDS = ['Fossil', 'Michael Kors', 'Coach', 'Ray-Ban', 'Invicta'];

/** Searched on every run of a sources=aliexpress rule. Not rotated away. */
export const ALIEXPRESS_GENUINE_QUERIES = [
  'OLEVS watch',
  'OLEVS Official Store',
  'Pagani Design watch',
  'Pagani Design Official Store',
  'BERNY watch',
  'BERNY Official Store',
  'BAGSMART backpack',
  'BAGSMART Official Store',
  'Tigernu backpack',
  'Tigernu Official Store',
  'Hannah Martin watch',
  'Hannah Martin Official Store',
  'OUPINKE watch',
  'OUPINKE Official Store'
];
const PRODUCT_KINDS = ['watch', 'bag', 'sunglasses', 'wallet'];
const ALIEXPRESS_QUERIES_PER_RUN = 20;
const ALIEXPRESS_ROTATE_AFTER = 24;

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

export function splitCommaList(value) {
  return String(value || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function clampRuleMaxDiscount(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.min(GLOBAL_MAX_DISCOUNT, Math.max(0, number));
}

export function normalizeRuleFields(input = {}) {
  const out = { ...input };
  if ('sources' in input) {
    const sources = String(input.sources || 'both').trim().toLowerCase();
    out.sources = SOURCES.has(sources) ? sources : 'both';
  }
  if ('ebay_sort' in input) {
    const sort = String(input.ebay_sort || '').trim();
    out.ebay_sort = EBAY_SORTS.has(sort) ? sort : null;
  }
  if ('aliexpress_sort' in input) {
    const sort = String(input.aliexpress_sort || '').trim();
    out.aliexpress_sort = ALIEXPRESS_SORTS.has(sort) ? sort : null;
  }
  if ('max_discount' in input) out.max_discount = clampRuleMaxDiscount(input.max_discount);
  return out;
}

export function ruleSources(rule = {}) {
  const sources = String(rule.sources || 'both').trim().toLowerCase();
  if (sources === 'ebay') return { ebay: true, aliexpress: false };
  if (sources === 'aliexpress') return { ebay: false, aliexpress: true };
  return { ebay: true, aliexpress: true };
}

/**
 * A rule may turn an existing deal off only for authenticity failures.
 * Its own price band, minimum discount, or per-rule cap must not.
 * "refresh" keeps the row and updates its timestamp so the 7-day cleanup
 * does not drop a listing a daily rule still returned.
 */
export function dealActionForRule({ rejection, outsidePrice = false, belowMinDiscount = false, aboveRuleMax = false } = {}) {
  if (rejection) return 'deactivate';
  if (outsidePrice || belowMinDiscount || aboveRuleMax) return 'refresh';
  return 'save';
}

export function aliExpressCursorKey(ruleId) {
  return `ae_query_cursor_${ruleId}`;
}

export function withOfficialStoreVariants(keywords) {
  const out = [];
  const seen = new Set();
  for (const keyword of keywords || []) {
    const text = String(keyword || '').trim();
    if (!text) continue;
    const key = fold(text);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(text);
    }
    if (!/official store/i.test(text)) {
      const variant = `${text} official store`;
      const variantKey = fold(variant);
      if (!seen.has(variantKey)) {
        seen.add(variantKey);
        out.push(variant);
      }
    }
  }
  return out;
}

export function isLegacyOfficialStoreList(keywords) {
  const list = splitCommaList(keywords);
  if (!list.length) return false;
  const official = list.filter((query) => /official store/i.test(query)).length;
  return official * 2 >= list.length;
}

export function plainBrandQueries(brands) {
  const ordered = [];
  const seen = new Set();
  const push = (brand) => {
    const name = String(brand || '').trim();
    const key = fold(name);
    if (key.length < 4 || seen.has(key)) return;
    seen.add(key);
    ordered.push(name);
  };
  for (const brand of PRIORITY_OFFICIAL_BRANDS) {
    const match = (brands || []).find((item) => fold(item) === fold(brand));
    if (match) push(match);
  }
  for (const brand of brands || []) push(brand);
  const queries = [];
  for (const name of ordered) {
    for (const kind of PRODUCT_KINDS) queries.push(`${name} ${kind}`);
  }
  return queries;
}

export function isGenuineAliExpressQuery(keyword) {
  const key = fold(keyword);
  return ALIEXPRESS_GENUINE_QUERIES.some((query) => fold(query) === key);
}

/**
 * Genuine-brand queries use at least the official-store price floor.
 * Other queries keep the rule bounds. A max below that floor is raised so $30 is inside the window.
 */
export function aliExpressQueryPriceBounds(keyword, minPrice = 0, maxPrice = 0) {
  if (!isGenuineAliExpressQuery(keyword)) return { minPrice, maxPrice };
  const floor = Number(minPrice);
  const base = Number.isFinite(floor) ? floor : 0;
  const min = Math.max(base, ALIEXPRESS_OFFICIAL_MIN_PRICE);
  const cap = Number(maxPrice);
  const max = Number.isFinite(cap) && cap > 0 && cap < min ? min : maxPrice;
  return { minPrice: min, maxPrice: max };
}

function withGenuineAliExpressQueries(planned) {
  const keys = new Set(ALIEXPRESS_GENUINE_QUERIES.map((query) => fold(query)));
  const rest = planned.queries.filter((query) => !keys.has(fold(query)));
  return { ...planned, queries: [...ALIEXPRESS_GENUINE_QUERIES, ...rest] };
}

export function aliExpressQueriesForRule(rule = {}, cursor = 0, brands = []) {
  const planned = planAliExpressQueries(rule, cursor, brands);
  if (String(rule.sources || '').trim().toLowerCase() !== 'aliexpress') return planned;
  return withGenuineAliExpressQueries(planned);
}

function planAliExpressQueries(rule = {}, cursor = 0, brands = []) {
  const explicit = splitCommaList(rule.aliexpress_keywords);
  const list = isLegacyOfficialStoreList(rule.aliexpress_keywords)
    ? plainBrandQueries(brands)
    : explicit.length > 0
      ? explicit
      : splitCommaList(rule.keywords);
  // The dedicated AliExpress rule checks the priority brands on every run, so a
  // rotating cursor cannot leave Fossil, Michael Kors, Coach, Ray-Ban and Invicta
  // unqueried for days.
  if (String(rule.sources || '').trim().toLowerCase() === 'aliexpress' && list.length > ALIEXPRESS_ROTATE_AFTER) {
    const priority = [];
    for (const brand of PRIORITY_OFFICIAL_BRANDS) {
      for (const kind of PRODUCT_KINDS) {
        const query = brand + ' ' + kind;
        if (list.some((item) => fold(item) === fold(query))) priority.push(query);
      }
    }
    const priorityKeys = new Set(priority.map((query) => fold(query)));
    const rest = list.filter((query) => !priorityKeys.has(fold(query)));
    const startRest = rest.length ? ((Number(cursor) || 0) % rest.length + rest.length) % rest.length : 0;
    const queries = [...priority];
    const count = Math.min(ALIEXPRESS_QUERIES_PER_RUN, rest.length);
    for (let i = 0; i < count; i++) queries.push(rest[(startRest + i) % rest.length]);
    return { queries, nextCursor: rest.length ? (startRest + count) % rest.length : 0, rotated: rest.length > 0 };
  }
  const start = list.length ? ((Number(cursor) || 0) % list.length + list.length) % list.length : 0;
  if (list.length <= ALIEXPRESS_ROTATE_AFTER) {
    return { queries: list, nextCursor: start, rotated: false };
  }
  const queries = [];
  const count = Math.min(ALIEXPRESS_QUERIES_PER_RUN, list.length);
  for (let i = 0; i < count; i++) queries.push(list[(start + i) % list.length]);
  return { queries, nextCursor: (start + queries.length) % list.length, rotated: true };
}

function keywordsFor(pairs, brands) {
  const allowed = new Set((brands || []).map((brand) => fold(brand)));
  return pairs
    .filter(([brand]) => allowed.has(fold(brand)))
    .map(([, keyword]) => keyword)
    .join(', ');
}

function ruleRow(partial, brands) {
  const queriesEbay = partial.sources !== 'aliexpress';
  return {
    ebay_category_ids: partial.ebay_category_ids || '',
    min_price: partial.min_price,
    max_price: partial.max_price,
    min_discount: partial.min_discount,
    max_discount: GLOBAL_MAX_DISCOUNT,
    schedule_cron: partial.schedule_cron,
    sources: partial.sources || 'both',
    aliexpress_keywords: partial.aliexpress_keywords || '',
    aliexpress_category_ids: partial.aliexpress_category_ids || '',
    ebay_sort: queriesEbay ? partial.ebay_sort || 'newlyListed' : null,
    aliexpress_sort: partial.sources === 'ebay' ? null : partial.aliexpress_sort || 'LAST_VOLUME_DESC',
    keywords: partial.keywords || keywordsFor(partial.pairs || [], brands),
    name: partial.name
  };
}

/**
 * Targeted rules. Bulova, Tory Burch, Marc Jacobs, Longchamp, and Swarovski
 * are omitted because they are not on the luxury allow-list.
 * Wallets use eBay 45258 (women's wallets) and 2996 (men's wallets).
 */
export function targetedRuleDefinitions(brands = DEFAULT_LUXURY_BRANDS) {
  const list = brands && brands.length ? brands : DEFAULT_LUXURY_BRANDS;
  const plain = plainBrandQueries(list).join(', ');
  return [
    ruleRow({
      name: 'Watches - Swiss luxury',
      pairs: [
        ['Omega', 'omega watch'],
        ['Longines', 'longines watch'],
        ['TAG Heuer', 'tag heuer watch'],
        ['Tudor', 'tudor watch'],
        ['Breitling', 'breitling watch'],
        ['Cartier', 'cartier watch'],
        ['Grand Seiko', 'grand seiko watch']
      ],
      ebay_category_ids: '31387',
      min_price: 300,
      max_price: 5000,
      min_discount: 20,
      schedule_cron: '0 1 * * *'
    }, list),
    ruleRow({
      name: 'Watches - accessible brands',
      pairs: [
        ['Michael Kors', 'michael kors watch'],
        ['Fossil', 'fossil watch'],
        ['Invicta', 'invicta watch'],
        ['Coach', 'coach watch']
      ],
      ebay_category_ids: '31387',
      min_price: 80,
      max_price: 800,
      min_discount: 25,
      schedule_cron: '0 3 * * *'
    }, list),
    ruleRow({
      name: 'Sunglasses',
      pairs: [
        ['Gucci', 'gucci sunglasses'],
        ['Prada', 'prada sunglasses'],
        ['Ray-Ban', 'ray-ban sunglasses'],
        ['Tom Ford', 'tom ford sunglasses'],
        ['Versace', 'versace sunglasses'],
        ['Dior', 'dior sunglasses'],
        ['Miu Miu', 'miu miu sunglasses'],
        ['Burberry', 'burberry sunglasses']
      ],
      ebay_category_ids: '79720',
      min_price: 80,
      max_price: 800,
      min_discount: 30,
      schedule_cron: '0 5 * * *'
    }, list),
    ruleRow({
      name: 'Handbags',
      pairs: [
        ['Coach', 'coach handbag'],
        ['Michael Kors', 'michael kors handbag'],
        ['Gucci', 'gucci bag'],
        ['Prada', 'prada bag'],
        ['Saint Laurent', 'saint laurent bag']
      ],
      ebay_category_ids: '169291',
      min_price: 100,
      max_price: 3000,
      min_discount: 25,
      schedule_cron: '0 7 * * *'
    }, list),
    ruleRow({
      name: 'Wallets & small leather goods',
      pairs: [
        ['Coach', 'coach wallet'],
        ['Michael Kors', 'michael kors wallet'],
        ['Gucci', 'gucci wallet'],
        ['Prada', 'prada wallet'],
        ['Louis Vuitton', 'louis vuitton wallet']
      ],
      ebay_category_ids: '45258,2996',
      min_price: 80,
      max_price: 1500,
      min_discount: 25,
      schedule_cron: '0 9 * * *'
    }, list),
    ruleRow({
      name: 'Jewelry',
      pairs: [
        ['Tiffany', 'tiffany necklace'],
        ['Tiffany', 'tiffany bracelet'],
        ['Cartier', 'cartier bracelet'],
        ['Michael Kors', 'michael kors jewelry'],
        ['Bvlgari', 'bvlgari jewelry'],
        ['David Yurman', 'david yurman jewelry']
      ],
      ebay_category_ids: '281',
      min_price: 100,
      max_price: 5000,
      min_discount: 25,
      schedule_cron: '0 11 * * *'
    }, list),
    ruleRow({
      name: 'AliExpress official stores',
      keywords: 'brand watches bags sunglasses wallets',
      aliexpress_keywords: plain,
      sources: 'aliexpress',
      min_price: 20,
      max_price: 5000,
      min_discount: 25,
      schedule_cron: '0 13 * * *',
      ebay_sort: null,
      aliexpress_sort: 'LAST_VOLUME_DESC'
    }, list)
  ];
}

const RULE_WRITE_COLUMNS = [
  'keywords',
  'ebay_category_ids',
  'min_price',
  'max_price',
  'min_discount',
  'max_discount',
  'schedule_cron',
  'sources',
  'aliexpress_keywords',
  'aliexpress_category_ids',
  'ebay_sort',
  'aliexpress_sort'
];

export function seedTargetedQueryRules(db, brands = DEFAULT_LUXURY_BRANDS) {
  const definitions = targetedRuleDefinitions(brands);
  let deactivatedBroad = 0;
  const marked = db.get('SELECT value FROM settings WHERE key = ?', BROAD_RULE_SETTING);
  if (String(marked?.value || '') !== '1') {
    const deactivated = db.run(
      'UPDATE query_rules SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE name = ? AND is_active = 1',
      BROAD_RULE_NAME
    );
    deactivatedBroad = Number(deactivated?.changes || 0);
    db.run(
      'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP',
      BROAD_RULE_SETTING,
      '1'
    );
  }
  let inserted = 0;
  let skipped = 0;
  for (const rule of definitions) {
    const existing = db.get('SELECT id FROM query_rules WHERE name = ? ORDER BY id LIMIT 1', rule.name);
    if (existing?.id) {
      skipped++;
      continue;
    }
    const values = RULE_WRITE_COLUMNS.map((column) => rule[column] ?? null);
    db.run(
      `INSERT INTO query_rules (name, ${RULE_WRITE_COLUMNS.join(', ')}, is_active) VALUES (${['?'].concat(RULE_WRITE_COLUMNS.map(() => '?')).join(', ')}, 1)`,
      rule.name,
      ...values
    );
    inserted++;
  }
  return {
    deactivatedBroad,
    inserted,
    skipped,
    updated: 0,
    names: definitions.map((rule) => rule.name)
  };
}
