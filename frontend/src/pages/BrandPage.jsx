import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronRight, Tag, Clock, Shield, Star, TrendingDown, ShoppingBag, Search, Filter } from 'lucide-react';
import api from '../services/api';
import { hasDisplayedDiscount } from '../utils/dealDisplay';
import SourceBadge from '../components/SourceBadge';
import { allBrands, brandBySlug } from '../data/catalog';
import { trackOutboundDealClick } from '../utils/analytics';
import { useSeoSnapshot } from '../utils/seoSnapshot';

function DealCard({ deal, brandName }) {
  const showDiscount = hasDisplayedDiscount(deal);
  const savings = showDiscount ? deal.original_price - deal.current_price : 0;

  const handleClick = () => {
    trackOutboundDealClick({ ...deal, brand: brandName, category: deal.category_name });
  };

  return (
    <div className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col">
      <Link
        to={`/deal/${deal.id}`}
        onClick={handleClick}
        className="block flex flex-col flex-1 min-h-0"
      >
        <div className="relative aspect-square overflow-hidden bg-gray-50">
          <img
            src={deal.image_url || '/placeholder.jpg'}
            alt={deal.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          {showDiscount && (
            <div className="absolute top-2 start-2 bg-red-500 text-white px-2 py-1 rounded-lg text-sm font-bold shadow-lg">
              -{deal.discount_percent}%
            </div>
          )}
          <div className="absolute top-2 end-2 max-w-[46%]">
            <SourceBadge source={deal.source} merchantName={deal.seller_name} />
          </div>
        </div>
        <div className="p-4 flex flex-col flex-1">
          <h3 className="font-medium text-gray-800 text-sm line-clamp-2 mb-2">{deal.title}</h3>
          <div className="flex items-center justify-between mt-auto">
            <div>
              {showDiscount && (
                <span className="text-gray-400 text-sm line-through">${deal.original_price?.toFixed(0)}</span>
              )}
              <div className="text-xl font-bold text-gray-900">${deal.current_price?.toFixed(0)}</div>
            </div>
            {showDiscount && (
              <div className="text-green-600 text-sm font-medium bg-green-50 px-2 py-1 rounded">
                Save ${savings?.toFixed(0)}
              </div>
            )}
          </div>
        </div>
      </Link>
      <div className="px-4 pb-4">
        <Link
          to={`/deal/${deal.id}`}
          onClick={handleClick}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-500 text-white py-2.5 text-sm font-medium hover:from-orange-600 hover:to-red-600"
        >
          <ShoppingBag size={16} />
          View Deal
        </Link>
      </div>
    </div>
  );
}

export default function BrandPage() {
  const { brandSlug } = useParams();
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('featured');
  const [loadFailed, setLoadFailed] = useState(false);
  
  const brand = brandBySlug(brandSlug);
  const snapshotMode = useSeoSnapshot({
    loading: Boolean(brand) && loading,
    failed: loadFailed,
    clientCount: deals.length
  });
  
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
          <p className="text-xl text-white/90 mb-4">Verified prices on authentic {brand.name}</p>
          <p className="text-white/80 max-w-2xl">{brand.description}</p>
          
          <div className="flex items-center gap-4 mt-6 text-sm text-white/70">
            <div className="flex items-center gap-1">
              <Clock size={14} />
              <span>Updated: {lastUpdated}</span>
            </div>
            <div className="flex items-center gap-1">
              <Tag size={14} />
              <span>{deals.length} deals found</span>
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
          <div className="text-center py-20 bg-white rounded-xl">
            <div className="text-6xl mb-4">🔍</div>
            <h3 className="text-xl font-semibold mb-2 text-gray-800">No {brand.name} deals found</h3>
            <p className="text-gray-500 mb-4">Check back soon for new deals!</p>
            <Link 
              to="/"
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
            >
              Browse All Deals
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {deals.map(deal => <DealCard key={deal.id} deal={deal} brandName={brand.name} />)}
          </div>
        )}
      </div>
      
      {/* About Brand Section */}
      <div className="bg-white py-12">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">About {brand.name}</h2>
          <p className="text-gray-600 mb-6">{brand.longDescription}</p>
          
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
          {allBrands()
            .filter((entry) => entry.slug !== brandSlug)
            .slice(0, 8)
            .map((entry) => (
              <Link 
                key={entry.slug}
                to={`/brand/${entry.slug}`}
                className="bg-white rounded-xl p-4 text-center hover:shadow-lg transition-shadow border border-gray-100"
              >
                <span className="text-3xl mb-2 block">{entry.logo}</span>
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



