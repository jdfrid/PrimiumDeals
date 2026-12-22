import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import api from '../services/api';
import TelegramChannelCta from '../components/TelegramChannelCta';
import DealCard from '../components/DealCard';
import AmazonDealCta from '../components/AmazonDealCta';
import AffiliateDisclosure from '../components/AffiliateDisclosure';
import { evergreenBySlug, relatedEvergreenPages } from '../data/evergreen';
import { useSeoSnapshot } from '../utils/seoSnapshot';
import NotFoundPage from './NotFoundPage';

export default function EvergreenLandingPage() {
  const { slug } = useParams();
  const page = evergreenBySlug(slug);
  const [deals, setDeals] = useState([]);
  const [relatedDeals, setRelatedDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const snapshotMode = useSeoSnapshot({
    loading: Boolean(page) && loading,
    failed: loadFailed,
    clientCount: deals.length || relatedDeals.length
  });

  useEffect(() => {
    if (!page) {
      document.title = 'Page not found | DealsLuxy';
      return undefined;
    }
    document.title = page.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', page.description);
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadFailed(false);
      try {
        const data = await api.getPublicDeals({ collection: page.slug, limit: 48 });
        const rows = data.deals || [];
        if (!cancelled) setDeals(rows);
        if (!rows.length) {
          const relatedSlug = page.categorySlug === 'watches' || page.relatedCategorySlug === 'watches'
            ? 'luxury-watches'
            : page.categorySlug === 'sunglasses' || page.relatedCategorySlug === 'sunglasses'
              ? 'designer-sunglasses'
              : page.categorySlug === 'handbags' || page.relatedCategorySlug === 'handbags'
                ? 'designer-handbags'
                : null;
          const fallback = relatedSlug && relatedSlug !== page.slug
            ? await api.getPublicDeals({ collection: relatedSlug, limit: 8 })
            : await api.getPublicDeals({ limit: 8, sort: 'featured' });
          let relatedRows = fallback.deals || [];
          if (!relatedRows.length) {
            const featured = await api.getPublicDeals({ limit: 8, sort: 'featured' });
            relatedRows = featured.deals || [];
          }
          if (!cancelled) setRelatedDeals(relatedRows);
        } else if (!cancelled) {
          setRelatedDeals([]);
        }
      } catch (error) {
        console.error('Failed to load evergreen deals:', error);
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page]);

  if (!page) return <NotFoundPage />;
  if (snapshotMode === 'reveal') return null;

  const related = relatedEvergreenPages(page);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 py-14 text-white">
        <div className="mx-auto max-w-7xl px-4">
          <nav className="mb-6 flex items-center gap-2 text-sm text-white/80">
            <Link to="/" className="hover:text-white">Home</Link>
            <ChevronRight size={14} />
            <span className="text-white">{page.heading}</span>
          </nav>
          <h1 className="mb-4 text-4xl font-bold md:text-5xl">{page.heading}</h1>
          <p className="max-w-3xl text-white/90">{page.intro}</p>
          <div className="mt-6 max-w-3xl">
            <AmazonDealCta
              brandName={page.brandName || undefined}
              categoryName={page.heading}
              categorySlug={page.categorySlug || page.relatedCategorySlug || undefined}
              tone="dark"
            />
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl justify-start px-4 py-6">
        <TelegramChannelCta variant="button" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-6">
        <AffiliateDisclosure />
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
        ) : deals.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-5">
            {deals.map((deal, index) => (
              <DealCard key={deal.id} deal={deal} priority={index < 4} listName={page.heading} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white px-4 py-12 text-center">
            <h2 className="text-xl font-semibold text-gray-800">No current deals in this collection</h2>
            <p className="mt-2 text-gray-500">
              This page stays available while listings rotate. Browse related deals or compare live prices on Amazon.
            </p>
            {relatedDeals.length > 0 && (
              <div className="mt-10 text-left">
                <h3 className="mb-4 text-lg font-semibold text-gray-800">Related deals</h3>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {relatedDeals.map((deal, index) => (
                    <DealCard key={deal.id} deal={deal} priority={index < 2} listName="Related deals" />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <section className="border-t bg-white py-10">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Related collections</h2>
          <div className="flex flex-wrap gap-3">
            {related.map((entry) => (
              <Link
                key={entry.slug}
                to={entry.path}
                className="rounded-full border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 hover:border-orange-200 hover:text-orange-700"
              >
                {entry.heading}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
