import { ExternalLink } from 'lucide-react';
import AmazonOutboundLink from './AmazonOutboundLink';
import { useAmazonAssociateTag } from '../hooks/useAmazonAssociateTag';
import { inferBrandName } from '../data/catalog';
import {
  AMAZON_ASSOCIATE_DISCLOSURE,
  amazonCompareSearchUrl,
  isAmazonSourcedDeal
} from '../utils/amazonLinks';

export default function AmazonComparePriceCta({ deal, compact = false, showDisclosure = true }) {
  const tag = useAmazonAssociateTag();
  if (!tag || !deal || isAmazonSourcedDeal(deal)) return null;

  const href = amazonCompareSearchUrl(
    {
      ...deal,
      brand: deal.brand || inferBrandName(deal.title)
    },
    tag
  );
  if (!href) return null;

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <AmazonOutboundLink
        href={href}
        tag={tag}
        brand={deal.brand || inferBrandName(deal.title)}
        category={deal.category_name}
        label="Compare price on Amazon"
        className={`flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white font-semibold text-stone-900 hover:border-amber-400 hover:bg-amber-50 transition-colors ${
          compact ? 'min-h-10 px-3 py-2 text-sm' : 'min-h-12 px-4 py-3'
        }`}
      >
        Compare price on Amazon
        <ExternalLink size={compact ? 14 : 16} aria-hidden="true" />
      </AmazonOutboundLink>
      {showDisclosure ? (
        <p className={`text-center text-gray-500 ${compact ? 'text-[10px] leading-snug' : 'text-xs leading-relaxed'}`}>
          {AMAZON_ASSOCIATE_DISCLOSURE}
        </p>
      ) : null}
    </div>
  );
}
