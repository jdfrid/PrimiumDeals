import { Link } from 'react-router-dom';
import { ShoppingBag, TrendingDown } from 'lucide-react';
import { hasDisplayedDiscount } from '../utils/dealDisplay';
import { trackOutboundDealClick } from '../utils/analytics';
import { displayCategoryName } from '../utils/catalogUi';
import SourceBadge from './SourceBadge';
import DealImage from './DealImage';

export default function DealCard({ deal, priority = false, listName = 'Deals' }) {
  const showDiscount = hasDisplayedDiscount(deal);
  const savings = showDiscount ? Number(deal.original_price) - Number(deal.current_price) : 0;

  const handleCardNav = () => {
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'select_item', {
        item_list_name: listName,
        items: [{
          item_id: deal.id?.toString(),
          item_name: deal.title?.substring(0, 100),
          item_category: deal.category_name || 'Uncategorized',
          item_brand: deal.source || 'ebay',
          price: deal.current_price,
          discount: deal.discount_percent,
          currency: 'USD'
        }]
      });
    }
    trackOutboundDealClick(deal);
  };

  return (
    <div className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col">
      <Link
        to={`/deal/${deal.id}`}
        onClick={handleCardNav}
        className="flex flex-col flex-1 min-h-0"
      >
        <div className="relative aspect-square overflow-hidden bg-gray-50">
          <DealImage
            url={deal.image_url}
            alt={deal.title}
            priority={priority}
            thumb
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {showDiscount && (
            <div className="absolute top-2 start-2 bg-red-500 text-white px-2 py-1 rounded-lg text-sm font-bold shadow-lg">
              -{deal.discount_percent}%
            </div>
          )}
          <div className="absolute top-2 end-2 max-w-[46%]">
            <SourceBadge source={deal.source} merchantName={deal.seller_name} />
          </div>
          {deal.category_name && (
            <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-sm px-2 py-1 rounded text-xs font-medium text-gray-600 shadow">
              {deal.category_icon} {displayCategoryName(deal.category_name)}
            </div>
          )}
        </div>

        <div className="p-3 sm:p-4 flex flex-col flex-1">
          <h3 className="font-medium text-gray-800 text-sm line-clamp-2 mb-3 leading-relaxed group-hover:text-blue-600 transition-colors">
            {deal.title}
          </h3>
          <div className="mt-auto">
            {showDiscount && (
              <div className="flex items-center gap-2 mb-1">
                <span className="text-gray-400 text-sm line-through">${deal.original_price?.toFixed(0)}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-1">
              <div className="text-xl sm:text-2xl font-bold text-gray-900">${deal.current_price?.toFixed(0)}</div>
              {showDiscount && savings > 0 && (
                <div className="inline-flex items-center gap-1 whitespace-nowrap text-green-600 text-xs sm:text-sm font-medium bg-green-50 px-2 py-1 rounded">
                  <TrendingDown size={14} />
                  <span>Save ${savings.toFixed(0)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </Link>
      <div className="px-3 sm:px-4 pb-3 sm:pb-4">
        <Link
          to={`/deal/${deal.id}`}
          onClick={handleCardNav}
          className="mt-1 w-full min-h-11 bg-gradient-to-r from-orange-500 to-red-500 text-white py-2.5 rounded-lg font-medium text-sm hover:from-orange-600 hover:to-red-600 transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
        >
          <ShoppingBag size={16} />
          View Deal
        </Link>
      </div>
    </div>
  );
}
