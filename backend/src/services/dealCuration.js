/**
 * Luxury catalog rules: recognized brands, no parts/replicas, larger photos, one row per title.
 * An empty brand list means "do not filter by brand". A missing setting uses the default list.
 */

export const DEFAULT_LUXURY_BRANDS = [
  'Rolex', 'Omega', 'Cartier', 'TAG Heuer', 'Breitling', 'IWC', 'Panerai', 'Tudor',
  'Patek Philippe', 'Audemars Piguet', 'Vacheron Constantin', 'Jaeger-LeCoultre',
  'Blancpain', 'Hublot', 'Zenith', 'Chopard', 'Bulgari', 'Bvlgari', 'Piaget',
  'Longines', 'Grand Seiko', 'Baume & Mercier', 'Oris', 'Nomos', 'Glashutte', 'Glashütte',
  'A. Lange & Sohne', 'A. Lange & Söhne', 'Richard Mille', 'Girard-Perregaux',
  'Ulysse Nardin', 'Bell & Ross', 'Frederique Constant', 'Montblanc',
  'Louis Vuitton', 'Gucci', 'Prada', 'Chanel', 'Hermes', 'Hermès', 'Dior',
  'Burberry', 'Fendi', 'Balenciaga', 'Saint Laurent', 'Yves Saint Laurent', 'YSL',
  'Bottega Veneta', 'Celine', 'Céline', 'Valentino', 'Givenchy', 'Versace',
  'Dolce & Gabbana', 'Ferragamo', 'Salvatore Ferragamo', 'Loewe', 'Goyard',
  'Chloe', 'Chloé', 'Miu Miu', 'Alexander McQueen', 'Stella McCartney', 'Tom Ford',
  'Brunello Cucinelli', 'Loro Piana', 'Moncler', 'Max Mara', 'Balmain',
  'Jimmy Choo', 'Christian Louboutin', 'Louboutin', 'Manolo Blahnik', 'Berluti',
  'Tiffany', 'Tiffany & Co', 'Van Cleef', 'David Yurman', 'Mikimoto', 'Graff',
  'Harry Winston', 'Boucheron', 'Chaumet', 'Messika', 'Pomellato', 'Buccellati',
  'Off-White', 'The Row',
  'Invicta', 'Michael Kors', 'Coach', 'Ray-Ban', 'Fossil'
];

/** Brands added after the first allow-list seed. Startup appends any that are missing. */
export const OWNER_ALLOWLIST_ADDITIONS = ['Invicta', 'Michael Kors', 'Coach', 'Ray-Ban', 'Fossil'];

/**
 * Real brands that sell from their own AliExpress official stores.
 * Not part of the eBay luxury allow-list. LIGE is omitted: the shop in the
 * logs was a dropshipping store, not the brand's own official store.
 */
export const ALIEXPRESS_OFFICIAL_BRANDS = [
  'OLEVS',
  'BERNY',
  'BAGSMART',
  'Tigernu',
  'Hannah Martin',
  'OUPINKE'
];

/** Lowest current price for a deal accepted through ALIEXPRESS_OFFICIAL_BRANDS. */
export const ALIEXPRESS_OFFICIAL_MIN_PRICE = 30;

/** Reject a real discount above this. Per-rule caps cannot go higher. */
export const GLOBAL_MAX_DISCOUNT = 70;

const TITLE_JUNK = [
  /\breplica\b/i,
  /\breplika\b/i,
  /\bfake\b/i,
  /\bcounterfeit\b/i,
  /\bknock[\s-]?off\b/i,
  /\binspired\b/i,
  /\bhomage\b/i,
  /\blook[\s-]?alike\b/i,
  /\bsuper\s*clone\b/i,
  /\b1\s*:\s*1\b/,
  /\bunbranded\b/i,
  /\bstyle\b/i,
  /\bstyle of\b/i,
  /\bin the style\b/i,
  /\bAAA\+?\b/,
  /\bmirror\b/i,
  /\bcopy\b/i,
  /\bno\s+box\b/i,
  /\bno\s+papers?\b/i,
  /\bwithout\s+(the\s+)?(box|papers)\b/i,
  /\b(box|papers)\s+not\s+included\b/i,
  /\bfor parts\b/i,
  /\bparts only\b/i,
  /\bnot working\b/i,
  /\breplacement\b/i,
  /\bwatch bands?\b/i,
  /\bwatch straps?\b/i,
  /\b(band|strap|bezel|clasp|buckle|dial|crystal|movement) only\b/i,
  /\b(box|papers|manual|booklet) only\b/i,
  /\bempty box\b/i,
  /\bpresentation box\b/i,
  /\bwatch box\b/i,
  /\bowner'?s manual\b/i,
  /\binstruction manual\b/i,
  /\bextra links?\b/i,
  /\bbezel insert\b/i,
  /\bdisplay box\b/i,
  /\bdust bag only\b/i,
  /\bpouch only\b/i,
  /\bwatch winder\b/i,
  /\b(?:strap|band) for\b/i
];

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

export function parseBrandList(value) {
  const parts = String(value || '')
    .split(/[\n,]/)
    .map((part) => part.trim())
    .filter(Boolean);
  const seen = new Set();
  const brands = [];
  for (const part of parts) {
    const key = fold(part);
    if (seen.has(key)) continue;
    seen.add(key);
    brands.push(part);
  }
  return brands;
}

export function brandsForSetting(row) {
  if (!row) return DEFAULT_LUXURY_BRANDS.slice();
  const synced = syncAllowList(row.value);
  if (!String(synced || '').trim()) return [];
  return parseBrandList(synced);
}

/**
 * Keep a saved allow-list, and append Invicta, Michael Kors, Coach, Ray-Ban, and Fossil
 * when they are absent so startup cleanup does not drop those existing deals.
 * A blank list still means "do not filter by brand" and is left blank.
 */
export function syncAllowList(storedValue) {
  const raw = storedValue == null ? '' : String(storedValue);
  if (!raw.trim()) return raw;
  const current = parseBrandList(raw);
  const folded = new Set(current.map((brand) => fold(brand)));
  const missing = OWNER_ALLOWLIST_ADDITIONS.filter((brand) => !folded.has(fold(brand)));
  if (missing.length === 0) return raw;
  return `${raw.replace(/\s*$/, '')}\n${missing.join('\n')}`;
}

export function titleMatchesBrand(title, brands) {
  const foldedTitle = fold(title);
  for (const brand of brands || []) {
    const token = fold(brand).replace(/&/g, ' & ').replace(/\s+/g, ' ').trim();
    if (!token) continue;
    const pattern = token
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/-/g, '[-\\s]?')
      .replace(/\s+/g, '[-\\s]?')
      .replace(/&/g, '(?:&|and)');
    const re = new RegExp(`(?:^|[^a-z0-9])${pattern}(?:[^a-z0-9]|$)`, 'i');
    if (re.test(foldedTitle)) return true;
  }
  return false;
}

/** New retail condition. Used, pre-owned, refurbished, open box, and defective new do not pass. */
export function isNewRetailCondition(condition) {
  const text = fold(condition).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return false;
  if (/\b(used|pre owned|preowned|refurbished|for parts|open box|like new)\b/.test(text)) return false;
  if (/\bwithout tags\b/.test(text) || /\bwith defects\b/.test(text)) return false;
  if (
    text === 'new' ||
    text === 'brand new' ||
    text === 'new with tags' ||
    text === 'new with box' ||
    text === 'new in box' ||
    text === 'new with box and papers' ||
    text === 'new with box papers' ||
    text === 'new with packaging'
  ) {
    return true;
  }
  return /^((brand )?new)\b/.test(text) && /\b(with box and papers|with box papers|with packaging)\b/.test(text);
}

/** More than the global cap below the published original price. */
export function isSteepDiscount({ discountPercent, originalPrice, currentPrice }) {
  const discount = Number(discountPercent);
  if (Number.isFinite(discount) && discount > GLOBAL_MAX_DISCOUNT) return true;
  const original = Number(originalPrice);
  const current = Number(currentPrice);
  if (Number.isFinite(original) && original > 0 && Number.isFinite(current) && current >= 0) {
    return (original - current) / original > GLOBAL_MAX_DISCOUNT / 100;
  }
  return false;
}

/** "Rolex style" and "style of", not a genuine "casual style" phrase. */
export function hasCounterfeitStyle(title, brands) {
  const text = String(title || '');
  if (/\bstyle of\b/i.test(text) || /\bin the style\b/i.test(text)) return true;
  const folded = fold(text);
  for (const brand of brands || []) {
    const token = fold(brand).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[-\\s]?');
    if (token.length < 2) continue;
    if (new RegExp(`(?:^|[^a-z0-9])${token}[-\\s]+style(?:[^a-z0-9]|$)`, 'i').test(folded)) return true;
  }
  return false;
}

const SHOP_FILLER = new Set(['official', 'store', 'shop', 'flagship', 'authorized', 'authorised', 'outlet', 'brand', 'mall', 'the']);

/** The shop name is the brand, or the brand plus words like Official Store. A reseller name does not pass. */
export function shopNameIsBrandStore(shopName, brands) {
  const shop = fold(shopName).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!shop) return false;
  for (const brand of brands || []) {
    const token = fold(brand).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (token.length < 3) continue;
    if (shop === token) return true;
    const pattern = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    if (!new RegExp(`(?:^|\\s)${pattern}(?:\\s|$)`, 'i').test(shop)) continue;
    const rest = shop
      .replace(new RegExp(pattern, 'ig'), ' ')
      .split(/\s+/)
      .filter((word) => word && !SHOP_FILLER.has(word));
    if (rest.length === 0) return true;
  }
  return false;
}

/** Six-digit Rolex refs only. A colour code such as Burberry 110987 is not in this list. */
const ROLEX_REFERENCES = [
  '114060', '116233', '116234', '116334', '116500', '116503', '116506', '116508', '116509',
  '116515', '116518', '116519', '116520', '116610', '116613', '116621', '116622', '116680',
  '116710', '124060', '124300', '126233', '126234', '126300', '126331', '126333', '126334',
  '126500', '126503', '126506', '126508', '126509', '126515', '126518', '126519', '126529',
  '126610', '126613', '126621', '126622', '126710', '126711', '126720',
  '226570', '228206', '228235', '228238', '326934'
];

const WATCH_REFERENCE_RULES = [
  {
    owners: ['Seiko', 'Grand Seiko'],
    pattern: /\b(?:SNXS|SNZG|SNKL|SRPD|SRPE|SRPB|SBGA|SBGR|SARB|SARX|SBDX|SKX|SPB|SNK|SRP|SLA|SSB|SSC|SNE|SUR|SSA)\d+[A-Z0-9]*\b/i
  },
  {
    owners: ['Seiko', 'Grand Seiko'],
    pattern: /\b(?:7S26|4R36|6R35)\b/i
  },
  {
    owners: ['Rolex'],
    pattern: new RegExp(`\\b(?:${ROLEX_REFERENCES.join('|')})[A-Z]{0,4}\\b`, 'i')
  },
  {
    owners: ['Omega'],
    pattern: /\b\d{3}\.\d{2}\.\d{2}(?:\.\d{2}){0,4}\b/
  },
  {
    owners: ['Cartier'],
    pattern: /\bW(?:SSA|STA|GSA)[A-Z0-9]*\b/i
  },
  {
    owners: ['Tudor'],
    pattern: /\bM79\d{2,}[A-Z0-9]*\b/i
  },
  {
    owners: ['Panerai'],
    pattern: /\bPAM0\d*[A-Z0-9]*\b/i
  },
  {
    owners: ['Breitling'],
    pattern: /\bAB01\d*[A-Z0-9]*\b/i
  },
  {
    owners: ['Casio', 'G-Shock'],
    pattern: /\b(?:GMW-B\d{4}|GW-M\d{4}|GA-?\d{4}|DW-?\d{4}|GM-?\d{4}|AE-?\d{4}|F-?91W|A168[A-Z0-9]*|AQ-[A-Z]{0,3}\d{2,4}[A-Z0-9]*|GST-[A-Z]{0,3}\d{2,4}[A-Z0-9]*|MTG-[A-Z]{0,3}\d{2,4}[A-Z0-9]*|MRG-[A-Z]{0,3}\d{2,4}[A-Z0-9]*)\b/i
  }
];

function referenceBrandNames(title) {
  const names = [...DEFAULT_LUXURY_BRANDS, ...ALIEXPRESS_OFFICIAL_BRANDS, 'Casio', 'G-Shock', 'Seiko', 'Citizen', 'Tissot'];
  const seen = new Set();
  const found = [];
  for (const brand of names) {
    const key = fold(brand);
    if (seen.has(key) || !titleMatchesBrand(title, [brand])) continue;
    seen.add(key);
    found.push(brand);
  }
  return found;
}

function referenceOwnedByTitle(title, owners) {
  const named = referenceBrandNames(title);
  if (!named.length) return false;
  const ownerKeys = new Set(owners.map((brand) => fold(brand)));
  const hasOwner = named.some((brand) => ownerKeys.has(fold(brand)));
  const hasOther = named.some((brand) => !ownerKeys.has(fold(brand)));
  return hasOwner && !hasOther;
}

/**
 * A model code that belongs to a different watch brand. Empty when the title is
 * that brand's own reference, or when the token is a shared movement or a size.
 * NH35/NH36 is allowed unless the title also says Seiko.
 */
export function foreignWatchReference(title) {
  const text = String(title || '');
  if (/\bnh3[56]\b/i.test(text) && /\bseiko\b/i.test(text)) return 'NH35';
  for (const rule of WATCH_REFERENCE_RULES) {
    const match = text.match(rule.pattern);
    if (!match) continue;
    if (referenceOwnedByTitle(text, rule.owners)) continue;
    return match[0];
  }
  return '';
}

/** Top-rated, or at least 98% positive with 500 feedback. Missing seller data does not pass. */
export function isReputableEbaySeller(seller = {}) {
  if (seller.topRated === true || seller.topRated === 1 || seller.seller_top_rated === 1) return true;
  const percent = Number(String(seller.feedbackPercent ?? seller.seller_rating ?? '').replace('%', ''));
  const score = Number(seller.feedbackScore ?? seller.seller_feedback_score);
  return Number.isFinite(percent) && Number.isFinite(score) && percent >= 98 && score >= 500;
}

/** Ashford / CJ authorized houses that are not on the eBay luxury allow-list. */
export const CJ_AUTHORIZED_BRANDS = [
  'Maui Jim',
  'Oliver Peoples',
  'Paul Smith',
  'Roberto Cavalli',
  'GV2',
  'GV2 by Gevril',
  'Gevril',
  'Garrett Leight',
  'Movado',
  'Citizen',
  'Tissot',
  'Hamilton',
  'Bulova',
  'Oakley',
  'Persol',
  'Swarovski'
];

export function cjBrandsForAllowList(brands) {
  if (!brands || brands.length === 0) return [];
  const seen = new Set();
  const out = [];
  for (const brand of [...brands, ...CJ_AUTHORIZED_BRANDS]) {
    const key = fold(brand);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(String(brand).trim());
  }
  return out;
}

export function cjCatalogRejectionReason({ title, brand, condition, brands, discountPercent, originalPrice, currentPrice }) {
  const allow = cjBrandsForAllowList(brands);
  const reason = listingRejectionReason({
    title,
    condition,
    brands: allow,
    discountPercent,
    originalPrice,
    currentPrice
  });
  if (reason !== 'brand') return reason;
  if (allow.length && titleMatchesBrand(brand, allow)) return null;
  return 'brand';
}

/** Match a catalog row to a brand using the title or a verified feed brand field. */
export function dealMatchesBrand(deal, brandName) {
  const name = String(brandName || '').trim();
  if (!deal || !name) return false;
  if (titleMatchesBrand(deal.title, [name])) return true;
  const stored = String(deal.brand || '').trim();
  return Boolean(stored) && titleMatchesBrand(stored, [name]);
}

export function listingRejectionReason({ title, condition, brands, discountPercent, originalPrice, currentPrice }) {
  if (!isNewRetailCondition(condition)) return 'condition';
  const name = String(title || '');
  if (/for parts|not working|parts only|for repair/i.test(String(condition || '')) || TITLE_JUNK.some((pattern) => pattern.test(name)) || hasCounterfeitStyle(name, brands)) {
    return 'junk';
  }
  if (foreignWatchReference(name)) return 'reference';
  if (isSteepDiscount({ discountPercent, originalPrice, currentPrice })) return 'discount';
  if (brands && brands.length > 0 && !titleMatchesBrand(name, brands)) return 'brand';
  return null;
}

export function ebayRejectionReason(input) {
  const base = listingRejectionReason(input);
  if (base) return base;
  if (!isReputableEbaySeller(input.seller || input)) return 'seller';
  return null;
}

function isOfficialAliExpress({ shopName, official, brands }) {
  if (official === true || official === 1 || official === 'true' || official === '1') return true;
  return shopNameIsBrandStore(shopName, brands);
}

function homageTermPattern(term) {
  const body = String(term || '')
    .toLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/-/g, '[-\\s]?')
    .replace(/\s+/g, '[-\\s]?');
  return new RegExp(`(?:^|[^a-z0-9])${body}(?:[^a-z0-9]|$)`, 'i');
}

/** Luxury names, model names, and homage wording. Whole words only, on the folded title. */
const ALIEXPRESS_HOMAGE_PATTERNS = [
  'Rolex', 'Submariner', 'Sub', 'Daytona', 'GMT', 'Datejust', 'Day-Date', 'Explorer', 'Yacht-Master', 'Oyster',
  'Omega', 'Seamaster', 'Speedmaster', 'Planet Ocean', 'Aqua Terra', 'Patek', 'Philippe', 'Nautilus', 'Aquanaut',
  'Audemars', 'Royal Oak', 'Cartier', 'Tank', 'Santos', 'Ballon Bleu', 'Hublot', 'Big Bang', 'Tudor', 'Black Bay',
  'Breitling', 'Navitimer', 'Panerai', 'Luminor', 'IWC', 'Portugieser', 'Jaeger', 'Blancpain', 'Fifty Fathoms',
  'Vacheron', 'Richard Mille', 'Seiko mod', 'Seiko', 'Grand Seiko', 'Casio', 'G-Shock', 'Citizen', 'Tissot',
  'Longines', 'Oris', 'Zenith', 'Tag Heuer', 'Bulgari', 'Bvlgari', 'mod', 'mods', 'custom', 'Louis Vuitton', 'LV',
  'Gucci', 'Chanel', 'Hermes', 'Prada', 'Dior', 'homage', 'inspired', 'replica', 'AAA', 'mirror', 'clone', 'style',
  'copy', 'fake', 'luxury brand', 'top brand', 'famous brand', 'top luxury', 'swiss', 'geneva',
  'original design', 'same as', 'similar to', 'like the'
].map(homageTermPattern).concat([
  /(?:^|[^a-z0-9])bell(?:[\s-]+(?:and|&)[\s-]+|[\s-]+)ross(?:[^a-z0-9]|$)/i,
  /(?:^|[^a-z0-9])1\s*:\s*1(?:[^a-z0-9]|$)/i
]);

export function hasAliExpressHomage(title) {
  const folded = fold(title);
  return ALIEXPRESS_HOMAGE_PATTERNS.some((pattern) => pattern.test(folded));
}

function shopHasOfficialOrFlagship(shopName) {
  const shop = fold(shopName).replace(/[^a-z0-9]+/g, ' ');
  return /\bofficial\b/.test(shop) || /\bflagship\b/.test(shop);
}

/**
 * New-brand path only. Undefined when the title names none of those brands.
 * The generic official API flag is not consulted. The shop must be that same
 * brand plus filler words, and it must say official or flagship.
 */
function genuineAliExpressBrandRejection({ title, shopName, currentPrice }) {
  const titled = ALIEXPRESS_OFFICIAL_BRANDS.filter((brand) => titleMatchesBrand(title, [brand]));
  if (!titled.length) return undefined;
  if (hasAliExpressHomage(title)) return 'homage';
  const price = Number(currentPrice);
  if (!Number.isFinite(price) || price < ALIEXPRESS_OFFICIAL_MIN_PRICE) return 'price';
  const ownStore = titled.some(
    (brand) => shopNameIsBrandStore(shopName, [brand]) && shopHasOfficialOrFlagship(shopName)
  );
  if (!ownStore) return 'seller';
  return null;
}

/**
 * AliExpress: a luxury allow-list brand must be in the title, and the shop must be
 * that brand or marked official. A separate official-store list can pass only when
 * the title and the shop are the same brand and the title is not a homage.
 * Counterfeit wording and discounts over the global cap still fail.
 */
export function aliexpressRejectionReason({ title, condition, brands, shopName, official, discountPercent, originalPrice, currentPrice }) {
  if (!isNewRetailCondition(condition || 'New')) return 'condition';
  const name = `${title || ''} ${shopName || ''}`;
  if (TITLE_JUNK.some((pattern) => pattern.test(name)) || hasCounterfeitStyle(title, brands)) return 'junk';
  if (foreignWatchReference(title)) return 'reference';
  if (isSteepDiscount({ discountPercent, originalPrice, currentPrice })) return 'discount';
  if (brands && brands.length > 0 && titleMatchesBrand(title, brands)) {
    if (!isOfficialAliExpress({ shopName, official, brands })) return 'seller';
    return null;
  }
  const genuine = genuineAliExpressBrandRejection({ title, shopName, currentPrice });
  if (genuine !== undefined) return genuine;
  return 'brand';
}

/** "<brand> watch|bag|sunglasses" queries, skipping duplicate and very short names. */
export function aliexpressSearchQueries(brands, { limit = 30 } = {}) {
  const kinds = ['watch', 'bag', 'sunglasses'];
  const seen = new Set();
  const names = [];
  for (const brand of brands || []) {
    const key = fold(brand);
    if (key.length < 4 || seen.has(key)) continue;
    seen.add(key);
    names.push(String(brand).trim());
  }
  const queries = [];
  for (const name of names) {
    for (const kind of kinds) {
      queries.push(`${name} ${kind}`);
      if (queries.length >= limit) return queries;
    }
  }
  return queries;
}

export function upgradeEbayImageUrl(url) {
  if (!url || typeof url !== 'string') return url || '';
  return url.replace(/\/s-l(\d+)(\.[a-z0-9]+)(?=$|[?#])/i, (match, size, ext) => {
    const pixels = Number(size);
    if (!Number.isFinite(pixels) || pixels >= 800) return match;
    return `/s-l800${ext}`;
  });
}

export function normalizeTitle(title) {
  return fold(title)
    .replace(/&amp;/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function applyCatalogCuration(db, rows, brands) {
  let deactivated = 0;
  let images = 0;
  let duplicates = 0;
  const byReason = {};
  const active = [];

  for (const row of rows) {
    const upgraded = upgradeEbayImageUrl(row.image_url);
    if (upgraded && upgraded !== row.image_url) {
      db.run('UPDATE deals SET image_url = ? WHERE id = ?', [upgraded, row.id]);
      row.image_url = upgraded;
      images++;
    }
    if (!Number(row.is_active)) continue;
    const source = String(row.source || 'ebay').toLowerCase();
    const pricing = {
      discountPercent: row.discount_percent,
      originalPrice: row.original_price,
      currentPrice: row.current_price
    };
    const reason = source === 'aliexpress'
      ? aliexpressRejectionReason({
          title: row.title,
          condition: row.condition || 'New',
          brands,
          shopName: row.seller_name,
          ...pricing
        })
      : source === 'ebay'
        ? ebayRejectionReason({
            title: row.title,
            condition: row.condition,
            brands,
            seller: row,
            ...pricing
          })
        : source === 'cj'
          ? cjCatalogRejectionReason({
              title: row.title,
              brand: row.brand,
              condition: row.condition || 'New',
              brands,
              ...pricing
            })
          : listingRejectionReason({
              title: row.title,
              condition: row.condition,
              brands,
              ...pricing
            });
    if (reason) {
      db.run('UPDATE deals SET is_active = 0 WHERE id = ?', [row.id]);
      deactivated++;
      byReason[reason] = (byReason[reason] || 0) + 1;
      continue;
    }
    active.push(row);
  }

  const groups = new Map();
  for (const row of active) {
    const key = normalizeTitle(row.title);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => {
      const score = (row) => (Number(row.discount_percent) > 0 || Number(row.has_real_discount) === 1 ? 1 : 0);
      if (score(a) !== score(b)) return score(b) - score(a);
      const at = Date.parse(a.created_at || '') || 0;
      const bt = Date.parse(b.created_at || '') || 0;
      if (at !== bt) return bt - at;
      return Number(b.id) - Number(a.id);
    });
    for (const extra of group.slice(1)) {
      db.run('UPDATE deals SET is_active = 0 WHERE id = ?', [extra.id]);
      duplicates++;
    }
  }

  return { deactivated, images, duplicates, byReason };
}
