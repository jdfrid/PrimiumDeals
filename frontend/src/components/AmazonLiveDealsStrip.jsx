import { ExternalLink } from 'lucide-react';
import AmazonOutboundLink from './AmazonOutboundLink';
import { useAmazonAssociateTag } from '../hooks/useAmazonAssociateTag';
import {
  AMAZON_FEATURED_BRANDS,
  AMAZON_FEATURED_CATEGORIES,
  amazonBrandDealsUrl,
  amazonCategoryDealsUrl,
  amazonTodaysDealsUrl
} from '../utils/amazonLinks';

export default function AmazonLiveDealsStrip() {
  const tag = useAmazonAssociateTag();
  if (!tag) return null;

  const dealsUrl = amazonTodaysDealsUrl(tag);

  return (
    <section
      className="border-y border-amber-100 bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 py-6 text-white md:py-8"
      aria-labelledby="amazon-live-deals-heading"
    >
      <div className="container mx-auto px-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">Amazon US</p>
            <h2 id="amazon-live-deals-heading" className="text-xl font-bold md:text-2xl">
              Shop Live Deals on Amazon
            </h2>
            <p className="mt-2 text-sm text-stone-300">
              Open Amazon for current prices and availability on approved brands and categories.
              Check live price on Amazon.
            </p>
          </div>
          <AmazonOutboundLink
            href={dealsUrl}
            tag={tag}
            label="Shop live deals on Amazon"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-stone-950 hover:bg-amber-300"
          >
            Shop live deals on Amazon
            <ExternalLink size={16} />
          </AmazonOutboundLink>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">Brands</p>
          <div className="flex flex-wrap gap-2">
            {AMAZON_FEATURED_BRANDS.map((brand) => (
              <AmazonOutboundLink
                key={brand.slug}
                href={amazonBrandDealsUrl(brand.name, tag)}
                tag={tag}
                brand={brand.name}
                label={`Shop live ${brand.name} deals on Amazon`}
                className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-stone-100 hover:border-amber-300 hover:text-amber-200"
              >
                {brand.name}
              </AmazonOutboundLink>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">Categories</p>
          <div className="flex flex-wrap gap-2">
            {AMAZON_FEATURED_CATEGORIES.map((category) => (
              <AmazonOutboundLink
                key={category.slug}
                href={amazonCategoryDealsUrl(category.slug, tag)}
                tag={tag}
                category={category.name}
                label={`Shop live ${category.name} deals on Amazon`}
                className="inline-flex min-h-11 items-center rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-sm text-amber-100 hover:border-amber-300 hover:bg-amber-400/20"
              >
                {category.name}
              </AmazonOutboundLink>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
