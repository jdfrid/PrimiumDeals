import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Copy, Check } from 'lucide-react';
import api from '../services/api';
import DealPreview, { DealPreviewTrackCta } from '../components/DealPreview';
import DealCard from '../components/DealCard';
import { getDealShareUrl } from '../utils/dealShareUrl';
import { productJsonLd } from '../utils/productJsonLd';
import { useSeoSnapshot } from '../utils/seoSnapshot';
import TelegramChannelCta from '../components/TelegramChannelCta';
import AmazonComparePriceCta from '../components/AmazonComparePriceCta';
import { shopCtaLabel } from '../utils/catalogUi';
import { getTrackClickUrl } from '../utils/trackClickUrl';
import { trackOutboundDealClick } from '../utils/analytics';

export default function DealLandingPage() {
  const { dealId } = useParams();
  const [deal, setDeal] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const snapshotMode = useSeoSnapshot({
    loading,
    failed: Boolean(error),
    clientCount: deal ? 1 : 0
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setRelated([]);
      try {
        const row = await api.getPublicDealById(dealId);
        if (!cancelled) {
          setDeal(row);
          document.title = `${row.title?.slice(0, 80) || 'Deal'} | Dealsluxy`;
        }
        try {
          const relatedPayload = await api.getPublicRelatedDeals(dealId);
          if (!cancelled) setRelated(relatedPayload.deals || []);
        } catch {
          if (!cancelled) setRelated([]);
        }
      } catch (e) {
        if (!cancelled) setError(e.message || 'Deal not found');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dealId]);

  if (snapshotMode === 'reveal') return null;

  const shareUrl = deal ? getDealShareUrl(deal.id) : '';

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="bg-gray-50 pb-44 md:pb-8">
      <main className="mx-auto max-w-6xl px-4 py-6 md:py-8">
        <p className="mb-4 text-sm">
          <Link to="/" className="inline-flex min-h-11 items-center text-gray-600 hover:text-gray-900">← All deals</Link>
        </p>
        <DealPreview
          deal={deal}
          loading={loading}
          error={error}
          layout="page"
          footer={
            deal ? (
              <>
                <DealPreviewTrackCta deal={deal} />
                <div className="flex justify-center md:justify-start">
                  <TelegramChannelCta variant="button" />
                </div>
                <button
                  type="button"
                  onClick={copyShareLink}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-3 font-medium text-gray-800 hover:bg-gray-50 transition-colors"
                >
                  {copied ? <Check size={18} className="text-green-600" /> : <Copy size={18} />}
                  {copied ? 'Copied!' : 'Copy share link'}
                </button>
              </>
            ) : null
          }
        />
        {deal ? (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(deal)).replace(/</g, '\\u003c') }} />
        ) : null}

        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-xl font-bold text-gray-900">Related deals</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {related.map((item) => (
                <DealCard key={item.id} deal={item} listName="Related deals" />
              ))}
            </div>
          </section>
        )}
      </main>

      {deal ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 p-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
          <div className="mx-auto max-w-6xl space-y-2">
            <div className="flex items-center gap-3">
              <div className="min-w-0">
                <div className="text-lg font-bold text-gray-900">${Number(deal.current_price).toFixed(0)}</div>
                <div className="truncate text-xs text-gray-500">{shopCtaLabel(deal)}</div>
              </div>
              <a
                href={getTrackClickUrl(deal.id)}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={(event) => {
                  trackOutboundDealClick(deal, { href: event.currentTarget.href });
                }}
                className="ml-auto inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-red-500 px-4 font-semibold text-white"
              >
                {shopCtaLabel(deal)}
              </a>
            </div>
            <AmazonComparePriceCta deal={deal} compact />
          </div>
        </div>
      ) : null}
    </div>
  );
}
