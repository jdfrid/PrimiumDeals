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

export function listingRejectionReason({ title, condition, brands }) {
  const conditionText = String(condition || '');
  if (/for parts|not working|parts only|for repair/i.test(conditionText)) return 'condition';
  const name = String(title || '');
  if (TITLE_JUNK.some((pattern) => pattern.test(name))) return 'junk';
  if (brands && brands.length > 0 && !titleMatchesBrand(name, brands)) return 'brand';
  return null;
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
  const active = [];

  for (const row of rows) {
    const upgraded = upgradeEbayImageUrl(row.image_url);
    if (upgraded && upgraded !== row.image_url) {
      db.run('UPDATE deals SET image_url = ? WHERE id = ?', [upgraded, row.id]);
      row.image_url = upgraded;
      images++;
    }
    if (!Number(row.is_active)) continue;
    const reason = listingRejectionReason({
      title: row.title,
      condition: row.condition,
      brands
    });
    if (reason) {
      db.run('UPDATE deals SET is_active = 0 WHERE id = ?', [row.id]);
      deactivated++;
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

  return { deactivated, images, duplicates };
}
