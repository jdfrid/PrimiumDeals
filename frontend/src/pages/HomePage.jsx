import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter, Star } from 'lucide-react';
import api from '../services/api';
import NewsletterPopup from '../components/NewsletterPopup';
import NewsletterFooter from '../components/NewsletterFooter';
import AffiliateDisclosure from '../components/AffiliateDisclosure';
import TelegramChannelCta from '../components/TelegramChannelCta';
import DealCard from '../components/DealCard';
import AmazonLiveDealsStrip from '../components/AmazonLiveDealsStrip';
import ShopByBrandPrice from '../components/ShopByBrandPrice';
import { useSeoSnapshot } from '../utils/seoSnapshot';
import { displayCategoryName, formatDealCount, listingSearchParams, splitCategoryChips } from '../utils/catalogUi';

function CategoryButton({ category, active, onClick, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
        active
          ? 'bg-blue-600 text-white shadow-md'
          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
      }`}
    >
      {category.icon && <span>{category.icon}</span>}
      <span>{category.name}</span>
      <span className={`text-xs ${active ? 'text-blue-100' : 'text-gray-400'}`}>({count})</span>
    </button>
  );
}

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const searchTerm = params.get('q') || '';
  const selectedCategory = params.get('category') ? Number(params.get('category')) || params.get('category') : null;
  const sortBy = params.get('sort') || 'random';
  const page = Math.max(1, Number(params.get('page') || 1) || 1);

  const [deals, setDeals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState(null);
  const [catalogTotal, setCatalogTotal] = useState(null);
  const [showMoreCategories, setShowMoreCategories] = useState(false);
  const [randomSeed, setRandomSeed] = useState(() => {
    try {
      return sessionStorage.getItem('dealsluxy_home_seed');
    } catch {
      return null;
    }
  });
  const [dealsLoadError, setDealsLoadError] = useState(null);
  const snapshotMode = useSeoSnapshot({
    loading,
    failed: Boolean(dealsLoadError),
    clientCount: deals.length,
    userFiltered: selectedCategory != null || Boolean(searchTerm)
  });

  const { primary, more } = useMemo(() => splitCategoryChips(categories), [categories]);
  const visibleCategories = showMoreCategories ? [...primary, ...more] : primary;

  const updateParams = (patch) => {
    const next = listingSearchParams({
      q: patch.q !== undefined ? patch.q : searchTerm,
      category: patch.category !== undefined ? patch.category : selectedCategory,
      sort: patch.sort !== undefined ? patch.sort : sortBy,
      page: patch.page !== undefined ? patch.page : page,
      deal: params.get('deal')
    });
    setParams(next, { replace: false });
  };

  useEffect(() => {
    document.title = 'DealsLuxy | Luxury Deals';
  }, []);

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadDeals();
  }, [selectedCategory, sortBy, page, searchTerm]);

  const loadCategories = async () => {
    try {
      const data = await api.getPublicCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const loadDeals = async () => {
    setLoading(true);
    setDealsLoadError(null);
    try {
      const request = { page, sort: sortBy, limit: 50 };
      if (selectedCategory) request.category = selectedCategory;
      if (searchTerm) request.search = searchTerm;
      if (sortBy === 'random' && !searchTerm && !selectedCategory) {
        let seed = randomSeed;
        try {
          seed = seed || sessionStorage.getItem('dealsluxy_home_seed');
        } catch {
          /* private mode */
        }
        if (seed) request.seed = seed;
      }
      const data = await api.getPublicDeals(request);
      setDeals(data.deals || []);
      setPagination(data.pagination);
      if (data.catalogTotal != null) setCatalogTotal(data.catalogTotal);
      if (data.seed) {
        try {
          sessionStorage.setItem('dealsluxy_home_seed', String(data.seed));
        } catch {
          /* private mode */
        }
        if (!randomSeed) setRandomSeed(String(data.seed));
      }

      if (typeof window.gtag === 'function' && data.deals?.length > 0) {
        window.gtag('event', 'view_item_list', {
          item_list_name: selectedCategory ? categories.find((c) => String(c.id) === String(selectedCategory))?.name : 'All Deals',
          items: data.deals.slice(0, 10).map((deal, index) => ({
            item_id: deal.id?.toString(),
            item_name: deal.title?.substring(0, 100),
            item_category: deal.category_name || 'Uncategorized',
            item_brand: deal.source || 'ebay',
            price: deal.current_price,
            index
          }))
        });
      }
    } catch (error) {
      console.error('Failed to load deals:', error);
      setDealsLoadError(error.message || 'Could not reach the deals API.');
    } finally {
      setLoading(false);
    }
  };

  const handleSortChange = (newSort) => {
    updateParams({ sort: newSort, page: 1 });
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'filter_used', { filter_type: 'sort', filter_value: newSort });
    }
  };

  const handleCategoryChange = (catId) => {
    const catName = catId ? categories.find((c) => String(c.id) === String(catId))?.name : 'All';
    updateParams({ category: catId, page: 1 });
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'filter_used', { filter_type: 'category', filter_value: catName || 'All' });
    }
  };

  if (snapshotMode === 'reveal') return null;

  const countLabel = formatDealCount({
    page: pagination?.page || page,
    limit: pagination?.limit || 50,
    total: pagination?.total || 0,
    shown: deals.length
  });

  return (
    <div className="bg-gray-50">
      {dealsLoadError && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 text-sm px-4 py-2 text-center">
          <strong className="font-semibold">Unable to load deals.</strong>{' '}
          {dealsLoadError}
        </div>
      )}

      <div className="bg-white border-b border-gray-100">
        <div className="container mx-auto px-4 relative py-2">
          <button
            type="button"
            onClick={() => document.getElementById('categories-scroll')?.scrollBy({ left: -200, behavior: 'smooth' })}
            className="absolute left-1 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white shadow-lg hover:bg-gray-50 md:flex"
            aria-label="Scroll categories left"
          >
            <ChevronLeft size={18} />
          </button>

          <div
            id="categories-scroll"
            className="flex items-center gap-2 overflow-x-auto scrollbar-hide px-0 md:px-12"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            <CategoryButton
              category={{ name: 'All', icon: '🏷️' }}
              active={!selectedCategory}
              onClick={() => handleCategoryChange(null)}
              count={catalogTotal || pagination?.total || 0}
            />
            {visibleCategories.map((cat) => (
              <CategoryButton
                key={cat.id}
                category={{ ...cat, name: displayCategoryName(cat.name) }}
                active={String(selectedCategory) === String(cat.id)}
                onClick={() => handleCategoryChange(cat.id)}
                count={cat.deal_count}
              />
            ))}
            {more.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMoreCategories((open) => !open)}
                className="inline-flex min-h-11 items-center rounded-full bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 whitespace-nowrap"
              >
                {showMoreCategories ? 'Less' : `More (${more.length})`}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => document.getElementById('categories-scroll')?.scrollBy({ left: 200, behavior: 'smooth' })}
            className="absolute right-1 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white shadow-lg hover:bg-gray-50 md:flex"
            aria-label="Scroll categories right"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 text-white py-2 md:py-8">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2 md:gap-4">
            <div>
              <div className="mb-1 hidden items-center gap-2 md:flex">
                <Star className="text-yellow-300 fill-yellow-300" size={18} />
                <span className="text-white/90 text-xs md:text-sm font-medium">Exclusive Luxury Deals</span>
              </div>
              <h1 className="text-lg md:text-3xl font-bold mb-0 md:mb-1">Premium Brands, Real Prices</h1>
              <p className="hidden text-sm text-white/90 md:block md:text-base">Watches, handbags, and jewelry from recognized luxury brands.</p>
            </div>
            <div className="hidden text-right md:block">
              <div className="text-4xl md:text-5xl font-bold">Real prices</div>
              <div className="text-white/80">A discount only when the seller listed one</div>
            </div>
          </div>
        </div>
      </div>

      <AmazonLiveDealsStrip />

      <div className="hidden md:block">
        <TelegramChannelCta />
      </div>

      <main className="container mx-auto px-4 py-3 md:py-6">
        <div className="mb-3 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 md:px-4 md:py-3">
          <AffiliateDisclosure className="text-amber-950" />
        </div>

        <div className="mb-3 flex flex-row items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm md:p-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Filter size={18} />
            <span><strong className="text-gray-900">{countLabel}</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-gray-600 sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value)}
              className="min-h-11 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-100 bg-white"
            >
              <option value="random">Random</option>
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="discount">Highest Discount</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl overflow-hidden shadow-sm">
                <div className="aspect-square bg-gray-200 animate-pulse" />
                <div className="p-4 space-y-3">
                  <div className="h-4 bg-gray-200 rounded animate-pulse" />
                  <div className="h-6 bg-gray-200 rounded w-1/2 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : deals.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl">
            <div className="text-6xl mb-4">🔍</div>
            <h3 className="text-xl font-semibold mb-2 text-gray-800">No deals found</h3>
            <p className="text-gray-500">Try adjusting your search or filters</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {deals.map((deal, index) => (
                <DealCard key={deal.id} deal={deal} priority={index < 4} />
              ))}
            </div>

            {pagination && pagination.pages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => updateParams({ page: Math.max(1, page - 1) })}
                  disabled={page === 1}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={20} />
                </button>

                {[...Array(Math.min(7, pagination.pages))].map((_, i) => {
                  let pageNum;
                  if (pagination.pages <= 7) pageNum = i + 1;
                  else if (page <= 4) pageNum = i + 1;
                  else if (page >= pagination.pages - 3) pageNum = pagination.pages - 6 + i;
                  else pageNum = page - 3 + i;

                  return (
                    <button
                      type="button"
                      key={pageNum}
                      onClick={() => updateParams({ page: pageNum })}
                      className={`h-11 min-w-11 rounded-lg px-3 font-medium transition-all ${
                        page === pageNum
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => updateParams({ page: Math.min(pagination.pages, page + 1) })}
                  disabled={page === pagination.pages}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Next page"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <div className="md:hidden">
        <TelegramChannelCta />
      </div>
      <ShopByBrandPrice />
      <NewsletterFooter />
      <NewsletterPopup />
    </div>
  );
}
