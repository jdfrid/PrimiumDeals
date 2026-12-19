import { sellerNameForSource } from '../data/catalog';

export function productJsonLd(deal) {
  if (!deal) return null;
  const current = Number(deal.current_price);
  const currency = deal.currency || 'USD';
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: deal.title,
    image: deal.image_url || undefined,
    description: deal.title,
    offers: {
      '@type': 'Offer',
      url: `https://dealsluxy.com/deal/${deal.id}`,
      priceCurrency: currency,
      price: Number.isFinite(current) ? current.toFixed(2) : undefined,
      availability: 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: sellerNameForSource(deal.source, deal.seller_name)
      }
    }
  };
}
