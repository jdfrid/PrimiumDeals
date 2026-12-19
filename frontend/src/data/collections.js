export const TELEGRAM_CHANNEL_URL = 'https://t.me/dealsluxy_deals';

export const COLLECTION_PAGES = [
  {
    path: '/gifts-under-100',
    slug: 'gifts-under-100',
    title: 'Holiday & Luxury Gifts Under $100',
    heading: 'Holiday & Luxury Gifts Under $100',
    description: 'Active luxury and designer gifts priced at $100 or less. A discount is shown only when the seller published an original price.',
    intro: 'Holiday and everyday luxury gifts with a current price of $100 or less. Every listing is an active marketplace deal from a recognized brand, and a markdown appears only when the seller published an original price.'
  },
  {
    path: '/best-watches-under-100',
    slug: 'best-watches-under-100',
    title: 'Best Luxury & Designer Watches Under $100',
    heading: 'Best Luxury & Designer Watches Under $100',
    description: 'Active watch deals at $100 or less, including eBay categories such as Men\'s Watches. A discount is shown only when the seller published an original price.',
    intro: 'Designer and recognized-brand watches currently listed at $100 or less. eBay category names such as Men\'s Watches and Women\'s Watches are included with the Watches catalog.'
  },
  {
    path: '/best-sunglasses-under-150',
    slug: 'best-sunglasses-under-150',
    title: 'Designer Sunglasses Deals Under $150',
    heading: 'Designer Sunglasses Deals Under $150',
    description: 'Active designer sunglasses priced at $150 or less. A discount is shown only when the seller published an original price.',
    intro: 'Designer sunglasses from recognized houses with a current price of $150 or less. Original seller photos are shown, and a strikethrough appears only when the listing published an original price.'
  },
  {
    path: '/end-of-year-sale',
    slug: 'end-of-year-sale',
    title: 'End-of-Year Luxury Deals',
    heading: 'End-of-Year Luxury Deals',
    description: 'Verified active luxury deals ranked by the highest published discount. A discount is shown only when the seller published an original price.',
    intro: 'End-of-year luxury listings ranked by the highest verified markdown. Only active deals are shown, and a discount counts only when the seller published an original price above the current price.'
  }
];

export function collectionBySlug(slug) {
  return COLLECTION_PAGES.find((page) => page.slug === slug) || null;
}
