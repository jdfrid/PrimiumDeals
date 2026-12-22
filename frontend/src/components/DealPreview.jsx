import { TrendingDown, ShoppingBag } from 'lucide-react';
import { getTrackClickUrl } from '../utils/trackClickUrl';
import { hasDisplayedDiscount } from '../utils/dealDisplay';
import { trackOutboundDealClick } from '../utils/analytics';
import { inferBrandName } from '../data/catalog';
import AffiliateDisclosure from './AffiliateDisclosure';
import AmazonComparePriceCta from './AmazonComparePriceCta';
import SourceBadge from './SourceBadge';
import DealImage from './DealImage';
import { sellerNameForSource } from '../data/catalog';
import { shopCtaLabel } from '../utils/catalogUi';

function formatMoney(amount, currency = 'USD') {
  const n = Number(amount);
  if (Number.isNaN(n)) return '—';
  const sym = currency === 'USD' ? '$' : `${currency} `;
  return `${sym}${n.toFixed(0)}`;
}

/**
 * Shared deal detail body for landing page and query-param modal.
 */
export default function DealPreview({ deal, loading, error, className = '', footer, layout = 'stack' }) {
  if (loading) {
    return (
      <div className={`animate-pulse space-y-4 ${className}`}>
        <div className="aspect-square max-w-md mx-auto bg-gray-200 rounded-xl" />
        <div className="h-6 bg-gray-200 rounded w-3/4 mx-auto" />
        <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`text-center py-8 ${className}`}>
        <p className="text-red-600 font-medium">{error}</p>
      </div>
    );
  }

  if (!deal) return null;

  const showDiscount = hasDisplayedDiscount(deal);
  const savings = showDiscount ? Number(deal.original_price) - Number(deal.current_price) : null;
  const currency = deal.currency || 'USD';
  const brand = deal.brand || inferBrandName(deal.title);
  const twoCol = layout === 'page';

  const imageBlock = (
    <div className={`relative aspect-square overflow-hidden rounded-xl bg-gray-50 border border-gray-100 ${twoCol ? 'w-full' : 'max-w-md mx-auto'}`}>
      <DealImage
        url={deal.image_url}
        alt={deal.title || ''}
        priority
        thumb={false}
        className="w-full h-full object-cover"
      />
      {showDiscount && (
        <div className="absolute top-3 start-3 bg-red-500 text-white px-2 py-1 rounded-lg text-sm font-bold shadow-lg">
          -{deal.discount_percent}%
        </div>
      )}
      <div className="absolute top-3 end-3 max-w-[46%]">
        <SourceBadge source={deal.source} merchantName={deal.seller_name} />
      </div>
      {deal.category_name && (
        <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm px-2 py-1 rounded text-xs font-medium text-gray-600 shadow">
          {deal.category_icon} {deal.category_name}
        </div>
      )}
    </div>
  );

  const details = (
    <div className={twoCol ? 'space-y-4' : 'mt-6 space-y-4'}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 leading-snug">{deal.title}</h1>
        <SourceBadge source={deal.source} merchantName={deal.seller_name} />
      </div>

      {brand ? <p className="text-sm font-medium text-gray-600">Brand: {brand}</p> : null}

      <div className="flex flex-wrap items-end gap-3">
        {showDiscount && (
          <span className="text-gray-400 line-through">{formatMoney(deal.original_price, currency)}</span>
        )}
        <span className="text-3xl font-bold text-gray-900">{formatMoney(deal.current_price, currency)}</span>
        {savings != null && savings > 0 && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-green-600 text-sm font-medium bg-green-50 px-2 py-1 rounded">
            <TrendingDown size={14} />
            Save {formatMoney(savings, currency)}
          </span>
        )}
      </div>

      {deal.condition && (
        <p className="text-sm text-gray-600">
          <span className="font-medium text-gray-700">Condition:</span> {deal.condition}
        </p>
      )}

      <p className="text-sm text-gray-500 leading-relaxed border-t border-gray-100 pt-4">
        This item is sold and fulfilled by the marketplace seller ({sellerNameForSource(deal.source, deal.seller_name)}).
        We link out for convenience; pricing and availability are determined by the seller.
      </p>
    </div>
  );

  return (
    <div className={className}>
      {twoCol ? (
        <div className="grid gap-8 md:grid-cols-2 md:items-start">
          {imageBlock}
          <div>
            {details}
            {footer != null ? <div className="mt-6 space-y-3">{footer}</div> : null}
          </div>
        </div>
      ) : (
        <>
          {imageBlock}
          {details}
          {footer != null ? <div className="mt-6 space-y-3">{footer}</div> : null}
        </>
      )}
    </div>
  );
}

export function DealPreviewTrackCta({ deal, dealId, className = '' }) {
  const id = deal?.id ?? dealId;
  if (id == null) return null;
  const href = getTrackClickUrl(id);
  const label = shopCtaLabel(deal || {});
  return (
    <div className="space-y-2">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={(event) => {
          const sameTab = event.currentTarget.target !== '_blank';
          if (sameTab) event.preventDefault();
          trackOutboundDealClick(
            {
              ...(deal || { id }),
              brand: deal?.brand || inferBrandName(deal?.title),
              category: deal?.category_name
            },
            { sameTab, href: event.currentTarget.href }
          );
        }}
        className={`flex w-full min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 text-white py-3 font-semibold shadow-md hover:from-orange-600 hover:to-red-600 transition-all ${className}`}
      >
        <ShoppingBag size={18} />
        {label}
      </a>
      <AmazonComparePriceCta deal={deal} />
      <AffiliateDisclosure />
    </div>
  );
}
