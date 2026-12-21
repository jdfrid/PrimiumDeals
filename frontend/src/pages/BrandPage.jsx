import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronRight, Tag, Clock, ShoppingBag, Filter } from 'lucide-react';
import api from '../services/api';
import { allBrands, brandBySlug } from '../data/catalog';
import { useSeoSnapshot } from '../utils/seoSnapshot';
import DealCard from '../components/DealCard';
import AmazonDealCta from '../components/AmazonDealCta';

export default function BrandPage() {
  const { brandSlug } = useParams();
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('featured');
  const [loadFailed, setLoadFailed] = useState(false);
  const [activeBrands, setActiveBrands] = useState([]);
  const [relatedDeals, setRelatedDeals] = useState([]);
  const [totalDeals, setTotalDeals] = useState(0);
  
  const brand = brandBySlug(brandSlug);
  const snapshotMode = useSeoSnapshot({
    loading: Boolean(brand) && loading,
    failed: loadFailed,
    clientCount: deals.length
  });
  
  useEffect(() => {
    api.getPublicBrands()
      .then((rows) => setActiveBrands(Array.isArray(rows) ? rows : []))
      .catch(() => setActiveBrands([]));
  }, []);

  useEffect(() => {
    if (brand) {
      loadDeals();
      
      // Update page title
      document.title = `${brand.name} Sale | Dealsluxy`;
      
      // GA4: Track brand page view
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'view_brand_page', {
          brand_name: brand.name,
          page_path: `/brand/${brandSlug}`
        });
      }
    }
  }, [brandSlug, sortBy]);
  
  const loadDeals = async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      // Search for brand name in deals
      const params = { 
        limit: 40, 
        sort: sortBy,
        brand: brand.name
      };
      const data = await api.getPublicDeals(params);
      setDeals(data.deals || []);
      setTotalDeals(data.pagination?.total || (data.deals || []).length);
      if (!(data.deals || []).length) {
        const fallback = await api.getPublicDeals({ limit: 8, sort: 'featured' });
        setRelatedDeals(fallback.deals || []);
      } else {
        setRelatedDeals([]);
      }
    } catch (error) {
      console.error('Failed to load deals:', error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };
  
  if (snapshotMode === 'reveal') return null;

  if (!brand) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Brand Not Found</h1>
          <Link to="/" className="text-blue-600 hover:underline">Return to Home</Link>
        </div>
      </div>
    );
  }
  
  const lastUpdated = new Date().toLocaleDateString('en-US', { 
    year: 'numeric', month: 'long', day: 'numeric' 
  });
  
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className={`bg-gradient-to-r ${brand.color} text-white py-16`}>
        <div className="max-w-7xl mx-auto px-4">
          <nav className="flex items-center gap-2 text-white/80 text-sm mb-6">
            <Link to="/" className="hover:text-white">Home</Link>
            <ChevronRight size={14} />
            <Link to="/designer-sale" className="hover:text-white">Brands</Link>
            <ChevronRight size={14} />
            <span className="text-white">{brand.name}</span>
          </nav>
          
          <div className="flex items-center gap-4 mb-4">
            <span className="text-5xl">{brand.logo}</span>
            <h1 className="text-4xl md:text-5xl font-bold">{brand.name} Sale</h1>
          </div>
          <p className="text-xl text-white/90 mb-4">
            {totalDeals > 0 ? `Current ${brand.name} listings from marketplace sellers` : `No current ${brand.name} deals`}
          </p>
          <p className="text-white/80 max-w-2xl">
            {totalDeals > 0
              ? brand.description
              : `${brand.name} is on our allow-list, but there are no active listings right now. Browse brands that currently have deals.`}
          </p>
          
          <div className="mt-6 max-w-3xl">
            <AmazonDealCta brandName={brand.name} tone="dark" />
          </div>

          <div className="flex items-center gap-4 mt-6 text-sm text-white/70">
            <div className="flex items-center gap-1">
              <Clock size={14} />
              <span>Updated: {lastUpdated}</span>
            </div>
            <div className="flex items-center gap-1">
              <Tag size={14} />
              <span>{totalDeals > 0 ? `${totalDeals} deals found` : 'No current deals'}</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Filters */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">{brand.name} Deals</h2>
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-gray-400" />
              <select 
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="discount">Biggest Discount</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      
      {/* Deals Grid */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl p-4 animate-pulse">
                <div className="aspect-square bg-gray-200 rounded-lg mb-4"></div>
                <div className="h-4 bg-gray-200 rounded mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-2/3"></div>
              </div>
            ))}
          </div>
        ) : deals.length === 0 ? (
          <div className="rounded-xl bg-white px-4 py-12 text-center">
            <div className="text-6xl mb-4">🔍</div>
            <h3 className="text-xl font-semibold mb-2 text-gray-800">No current {brand.name} deals</h3>
            <p className="text-gray-500 mb-6">This brand has no active listings right now. Browse brands that currently have deals, or see the latest catalog.</p>
            {activeBrands.length > 0 && (
              <div className="mb-6 flex flex-wrap justify-center gap-2">
                {activeBrands.slice(0, 10).map((entry) => (
                  <Link
                    key={entry.slug}
                    to={`/brand/${entry.slug}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 hover:border-orange-200 hover:text-orange-700"
                  >
                    {entry.name}
                  </Link>
                ))}
              </div>
            )}
            <Link 
              to="/"
              className="inline-flex min-h-11 items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
            >
              Browse All Deals
            </Link>
            {relatedDeals.length > 0 && (
              <div className="mt-10 text-left">
                <h3 className="mb-4 text-lg font-semibold text-gray-800">Related deals</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {relatedDeals.map((deal, index) => <DealCard key={deal.id} deal={deal} priority={index < 2} />)}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {deals.map((deal, index) => <DealCard key={deal.id} deal={deal} priority={index < 4} listName={`${brand.name} deals`} />)}
          </div>
        )}
      </div>
      
      {/* About Brand Section */}
      <div className="bg-white py-12">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">About {brand.name}</h2>
          <p className="text-gray-600 mb-6">
            {totalDeals > 0
              ? brand.longDescription
              : `${brand.name} pages stay available for search, but we only list active deals. Check the brands below for current inventory.`}
          </p>
          
          <h3 className="font-semibold text-gray-800 mb-3">Popular {brand.name} Items:</h3>
          <div className="flex flex-wrap gap-2 mb-8">
            {brand.keywords.map((keyword, i) => (
              <span key={i} className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm">
                {keyword}
              </span>
            ))}
          </div>
          
          <div className="flex items-center gap-4">
            <Link 
              to="/"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-orange-500 to-red-500 text-white px-6 py-3 rounded-full font-medium hover:from-orange-600 hover:to-red-600"
            >
              <ShoppingBag size={18} />
              View All Deals
            </Link>
            <Link 
              to="/designer-sale"
              className="inline-flex items-center gap-2 border border-gray-300 text-gray-700 px-6 py-3 rounded-full font-medium hover:bg-gray-50"
            >
              Browse All Brands
            </Link>
          </div>
        </div>
      </div>
      
      {/* Related Brands */}
      <div className="max-w-7xl mx-auto px-4 py-12">
        <h2 className="text-xl font-bold text-gray-800 mb-6">Explore Other Luxury Brands</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {(activeBrands.length ? activeBrands : allBrands())
            .filter((entry) => entry.slug !== brandSlug)
            .slice(0, 8)
            .map((entry) => (
              <Link 
                key={entry.slug}
                to={`/brand/${entry.slug}`}
                className="bg-white rounded-xl p-4 text-center hover:shadow-lg transition-shadow border border-gray-100"
              >
                <span className="text-3xl mb-2 block">{entry.logo || brandBySlug(entry.slug)?.logo || '✦'}</span>
                <span className="font-medium text-gray-800">{entry.name}</span>
              </Link>
            ))}
        </div>
      </div>
      
      {/* Schema.org Brand */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Brand",
        "name": brand.name,
        "description": brand.description,
        "url": `https://dealsluxy.com/brand/${brandSlug}`
      })}} />
      
      {/* Schema.org BreadcrumbList */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://dealsluxy.com" },
          { "@type": "ListItem", "position": 2, "name": "Brands", "item": "https://dealsluxy.com/designer-sale" },
          { "@type": "ListItem", "position": 3, "name": brand.name, "item": `https://dealsluxy.com/brand/${brandSlug}` }
        ]
      })}} />
    </div>
  );
}

// Export brands list for sitemap
export { allBrands as BRANDS };



