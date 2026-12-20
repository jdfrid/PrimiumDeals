import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import api from '../services/api';
import TelegramChannelCta from '../components/TelegramChannelCta';
import DealCard from '../components/DealCard';
import { COLLECTION_PAGES, collectionBySlug } from '../data/collections';
import { useSeoSnapshot } from '../utils/seoSnapshot';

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
            {deals.map((deal, index) => <DealCard key={deal.id} deal={deal} priority={index < 4} listName="Collection" />)}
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

    </div>
  );
}
