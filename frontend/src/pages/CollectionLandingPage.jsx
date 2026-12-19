import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, ShoppingBag, TrendingDown } from 'lucide-react';
import api from '../services/api';
import SiteLogo from '../components/SiteLogo';
import SourceBadge from '../components/SourceBadge';
import AffiliateDisclosure from '../components/AffiliateDisclosure';
import TelegramChannelCta from '../components/TelegramChannelCta';
import { COLLECTION_PAGES, collectionBySlug } from '../data/collections';
import { hasDisplayedDiscount } from '../utils/dealDisplay';
import { trackOutboundDealClick } from '../utils/analytics';
import { useSeoSnapshot } from '../utils/seoSnapshot';

function DealCard({ deal }) {
  const showDiscount = hasDisplayedDiscount(deal);
  const savings = showDiscount ? deal.original_price - deal.current_price : 0;

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:shadow-xl">
      <Link to={`/deal/${deal.id}`} onClick={() => trackOutboundDealClick(deal)} className="flex flex-1 flex-col">
        <div className="relative aspect-square overflow-hidden bg-gray-50">
          <img
            src={deal.image_url || '/placeholder.jpg'}
            alt={deal.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          {showDiscount && (
            <div className="absolute start-2 top-2 rounded-lg bg-red-500 px-2 py-1 text-sm font-bold text-white shadow-lg">
              -{deal.discount_percent}%
            </div>
          )}
          <div className="absolute end-2 top-2 max-w-[46%]">
            <SourceBadge source={deal.source} merchantName={deal.seller_name} />
          </div>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <h3 className="mb-2 line-clamp-2 text-sm font-medium text-gray-800">{deal.title}</h3>
          <div className="mt-auto flex items-center justify-between">
            <div>
              {showDiscount && (
                <span className="text-sm text-gray-400 line-through">${deal.original_price?.toFixed(0)}</span>
              )}
              <div className="text-xl font-bold text-gray-900">${deal.current_price?.toFixed(0)}</div>
            </div>
            {showDiscount && (
              <div className="rounded bg-green-50 px-2 py-1 text-sm font-medium text-green-600">
                <TrendingDown size={14} className="me-1 inline" />
                Save ${savings?.toFixed(0)}
              </div>
            )}
          </div>
        </div>
      </Link>
      <div className="px-4 pb-4">
        <Link
          to={`/deal/${deal.id}`}
          onClick={() => trackOutboundDealClick(deal)}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-500 py-2.5 text-sm font-medium text-white hover:from-orange-600 hover:to-red-600"
        >
          <ShoppingBag size={16} />
          View Deal
        </Link>
      </div>
    </div>
  );
}

export default function CollectionLandingPage() {
  const location = useLocation();
  const slug = location.pathname.replace(/^\//, '').replace(/\/+$/, '');
  const collection = collectionBySlug(slug);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const snapshotMode = useSeoSnapshot({
    loading,
    failed: loadFailed,
    clientCount: deals.length
  });

  useEffect(() => {
    if (!collection) return undefined;
    document.title = `${collection.title} | DealsLuxy`;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadFailed(false);
      try {
        const data = await api.getPublicDeals({ collection: collection.slug, limit: 48 });
        if (!cancelled) setDeals(data.deals || []);
      } catch (error) {
        console.error('Failed to load collection deals:', error);
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [collection]);

  if (!collection) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Page not found</h1>
        <Link to="/" className="mt-4 inline-block text-orange-600">Back to deals</Link>
      </div>
    );
  }

  if (snapshotMode === 'reveal') return null;

  const related = COLLECTION_PAGES.filter((page) => page.slug !== collection.slug);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 py-14 text-white">
        <div className="mx-auto max-w-7xl px-4">
          <nav className="mb-6 flex items-center gap-2 text-sm text-white/80">
            <Link to="/" className="hover:text-white">Home</Link>
            <ChevronRight size={14} />
            <span className="text-white">{collection.heading}</span>
          </nav>
          <h1 className="mb-4 text-4xl font-bold md:text-5xl">{collection.heading}</h1>
          <p className="max-w-3xl text-white/90">{collection.intro}</p>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl justify-start px-4 py-6">
        <TelegramChannelCta variant="button" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-12">
        {loading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="animate-pulse rounded-xl bg-white p-4">
                <div className="mb-4 aspect-square rounded-lg bg-gray-200" />
                <div className="mb-2 h-4 rounded bg-gray-200" />
                <div className="h-4 w-2/3 rounded bg-gray-200" />
              </div>
            ))}
          </div>
        ) : deals.length === 0 ? (
          <div className="rounded-xl bg-white py-16 text-center">
            <h2 className="text-xl font-semibold text-gray-800">No current deals</h2>
            <p className="mt-2 text-gray-500">Check back soon or browse the other collections.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-5">
            {deals.map((deal) => <DealCard key={deal.id} deal={deal} />)}
          </div>
        )}
      </div>

      <section className="border-t bg-white py-10">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">More collections</h2>
          <div className="flex flex-wrap gap-3">
            {related.map((page) => (
              <Link
                key={page.slug}
                to={page.path}
                className="rounded-full border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 hover:border-orange-200 hover:text-orange-700"
              >
                {page.heading}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-gray-900 py-10 text-white">
        <div className="mx-auto max-w-7xl px-4">
          <SiteLogo showLink={false} variant="dark" size="md" className="mb-4" />
          <AffiliateDisclosure className="text-gray-400" />
        </div>
      </footer>
    </div>
  );
}
