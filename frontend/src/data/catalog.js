import { ALIEXPRESS_OFFICIAL_BRANDS, CJ_AUTHORIZED_BRANDS, DEFAULT_LUXURY_BRANDS, titleMatchesBrand } from '../../../backend/src/services/dealCuration.js';

const COPY = {
  rolex: {
    logo: '⌚',
    description: 'Discover authentic Rolex watches at incredible prices. Submariner, Datejust, Day-Date, and more luxury timepieces.',
    longDescription: 'Rolex is the world\'s most recognized luxury watch brand. Founded in 1905, Rolex has set the standard for precision, durability, and prestige. Shop pre-owned and new Rolex watches at significant discounts.',
    keywords: ['rolex', 'rolex watch', 'submariner', 'datejust', 'day-date', 'oyster perpetual'],
    category: 'Watches',
    color: 'from-green-600 to-green-800'
  },
  'louis-vuitton': {
    logo: '👜',
    description: 'Shop Louis Vuitton handbags, wallets, and accessories from verified listings.',
    longDescription: 'Louis Vuitton, founded in 1854, is synonymous with luxury travel and fashion. The iconic LV monogram is recognized worldwide. Find authentic Louis Vuitton bags and accessories at amazing prices.',
    keywords: ['louis vuitton', 'lv bag', 'lv wallet', 'neverfull', 'speedy', 'keepall'],
    category: 'Handbags',
    color: 'from-amber-700 to-amber-900'
  },
  gucci: {
    logo: '✨',
    description: 'Gucci handbags, shoes, and accessories. A discount is shown only when the seller published an original price.',
    longDescription: 'Gucci is an Italian luxury fashion house known for its bold designs and the iconic GG logo. From the Dionysus to the Marmont, find your perfect Gucci piece at a fraction of retail.',
    keywords: ['gucci', 'gucci bag', 'gucci belt', 'dionysus', 'marmont', 'gg supreme'],
    category: 'Handbags',
    color: 'from-red-600 to-green-700'
  },
  omega: {
    logo: '⌚',
    description: 'Omega watches on sale. Speedmaster, Seamaster, Constellation, and De Ville at discounted prices.',
    longDescription: 'Omega has been crafting exceptional timepieces since 1848. Famous for being the first watch on the moon, Omega combines Swiss precision with innovative design.',
    keywords: ['omega', 'omega watch', 'speedmaster', 'seamaster', 'constellation', 'moonwatch'],
    category: 'Watches',
    color: 'from-blue-700 to-blue-900'
  },
  prada: {
    logo: '👜',
    description: 'Prada handbags and accessories from verified listings.',
    longDescription: 'Prada, founded in Milan in 1913, represents Italian luxury at its finest. Known for minimalist elegance and the signature triangle logo, Prada remains a fashion icon.',
    keywords: ['prada', 'prada bag', 'prada wallet', 'saffiano', 'galleria', 'cahier'],
    category: 'Handbags',
    color: 'from-gray-800 to-black'
  },
  chanel: {
    logo: '👜',
    description: 'Chanel handbags and accessories. Classic Flap, Boy Bag, and more at discounted prices.',
    longDescription: 'Chanel, founded by Coco Chanel, is the epitome of Parisian elegance. The interlocking CC logo and quilted designs are instantly recognizable symbols of luxury.',
    keywords: ['chanel', 'chanel bag', 'classic flap', 'boy bag', '2.55', 'chanel wallet'],
    category: 'Handbags',
    color: 'from-black to-gray-800'
  },
  cartier: {
    logo: '💎',
    description: 'Cartier jewelry and watches on sale. Love bracelet, Tank watch, and more luxury items.',
    longDescription: 'Cartier, "The King of Jewelers, Jeweler to Kings," has been creating exceptional pieces since 1847. From the iconic Love bracelet to the timeless Tank watch.',
    keywords: ['cartier', 'cartier watch', 'love bracelet', 'tank watch', 'cartier ring', 'juste un clou'],
    category: 'Jewelry',
    color: 'from-red-700 to-red-900'
  },
  hermes: {
    logo: '🧣',
    description: 'Hermès sale - Birkin, Kelly, scarves, and accessories at exceptional prices.',
    longDescription: 'Hermès Paris, founded in 1837, represents the pinnacle of French craftsmanship. The Birkin and Kelly bags are among the most coveted luxury items in the world.',
    keywords: ['hermes', 'birkin', 'kelly bag', 'hermes scarf', 'hermes belt', 'constance'],
    category: 'Handbags',
    color: 'from-orange-500 to-orange-700'
  },
  'tag-heuer': {
    logo: '⌚',
    description: 'TAG Heuer watches on sale. Carrera, Monaco, Aquaracer at discounted prices.',
    longDescription: 'TAG Heuer has been at the forefront of Swiss watchmaking since 1860. Known for precision chronographs and motorsport heritage.',
    keywords: ['tag heuer', 'carrera', 'monaco', 'aquaracer', 'formula 1', 'tag watch'],
    category: 'Watches',
    color: 'from-green-700 to-black'
  },
  balenciaga: {
    logo: '👜',
    description: 'Balenciaga City bags, sneakers, and accessories from verified listings.',
    longDescription: 'Balenciaga, founded in 1917, has become synonymous with avant-garde fashion. The City bag and Triple S sneakers are modern classics.',
    keywords: ['balenciaga', 'city bag', 'balenciaga sneakers', 'triple s', 'speed trainer'],
    category: 'Handbags',
    color: 'from-black to-gray-700'
  }
};

export function toSlug(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildDirectory() {
  const seen = new Map();
  for (const name of [...DEFAULT_LUXURY_BRANDS, ...ALIEXPRESS_OFFICIAL_BRANDS, ...CJ_AUTHORIZED_BRANDS]) {
    const label = String(name || '').trim();
    const slug = toSlug(label);
    if (!slug) continue;
    const current = seen.get(slug);
    if (current && !(/[^\u0000-\u007f]/.test(label) && !/[^\u0000-\u007f]/.test(current.name))) continue;
    const copy = COPY[slug] || {};
    seen.set(slug, {
      slug,
      name: label,
      logo: copy.logo || '✦',
      description: copy.description || `${label} listings from marketplace sellers. A discount is shown only when the seller published an original price.`,
      longDescription: copy.longDescription || `${label} listings from marketplace sellers. A discount is shown only when the seller published an original price.`,
      keywords: copy.keywords || [label],
      category: copy.category || 'Accessories',
      color: copy.color || 'from-slate-800 to-slate-950'
    });
  }
  return [...seen.values()];
}

let directory = null;

export function allBrands() {
  if (!directory) directory = buildDirectory();
  return directory;
}

export function brandBySlug(slug) {
  const key = toSlug(slug);
  return allBrands().find((brand) => brand.slug === key) || null;
}

export function inferBrandName(title) {
  let best = '';
  for (const brand of allBrands()) {
    if (!titleMatchesBrand(title, [brand.name])) continue;
    if (brand.name.length > best.length) best = brand.name;
  }
  return best;
}

export function sellerNameForSource(source, merchantName) {
  const raw = String(merchantName || '').trim();
  const merchant = raw.toLowerCase() === 'ashford' ? 'Ashford' : raw;
  const key = String(source || '').trim().toLowerCase();
  if ((key === 'cj' || key === 'ashford') && merchant) return merchant;
  if (key === 'cj' || key === 'ashford') return 'Ashford';
  if (key === 'aliexpress') return 'AliExpress';
  if (key === 'banggood') return 'Banggood';
  if (!key || key === 'ebay') return 'eBay';
  return key.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}
