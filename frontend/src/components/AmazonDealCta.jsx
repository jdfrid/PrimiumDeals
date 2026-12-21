import { ExternalLink } from 'lucide-react';
import AmazonOutboundLink from './AmazonOutboundLink';
import { useAmazonAssociateTag } from '../hooks/useAmazonAssociateTag';
import {
  amazonBrandCtaLabel,
  amazonBrandDealsUrl,
  amazonCategoryCtaLabel,
  amazonCategoryDealsUrl
} from '../utils/amazonLinks';

export default function AmazonDealCta({ brandName, categoryName, categorySlug, tone = 'light' }) {
  const tag = useAmazonAssociateTag();
  if (!tag) return null;

  const href = brandName
    ? amazonBrandDealsUrl(brandName, tag)
    : amazonCategoryDealsUrl(categorySlug || categoryName, tag);
  const label = brandName
    ? amazonBrandCtaLabel(brandName)
    : amazonCategoryCtaLabel(categoryName);
  const dark = tone === 'dark';

  return (
    <aside
      className={`rounded-2xl border px-4 py-4 md:px-5 ${
        dark
          ? 'border-white/20 bg-white/10 text-white'
          : 'border-amber-200 bg-amber-50 text-stone-900'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className={`text-sm font-semibold ${dark ? 'text-white' : 'text-stone-900'}`}>{label}</p>
          <p className={`mt-1 text-sm ${dark ? 'text-white/80' : 'text-stone-600'}`}>
            Check live price on Amazon. Current price and availability are shown on Amazon.
          </p>
        </div>
        <AmazonOutboundLink
          href={href}
          tag={tag}
          brand={brandName}
          category={categoryName}
          label={label}
          className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold ${
            dark
              ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
              : 'bg-stone-900 text-white hover:bg-stone-800'
          }`}
        >
          Shop live deals on Amazon
          <ExternalLink size={16} />
        </AmazonOutboundLink>
      </div>
    </aside>
  );
}
