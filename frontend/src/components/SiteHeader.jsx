import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Flame, Search, X } from 'lucide-react';
import SiteLogo from './SiteLogo';
import api from '../services/api';

export default function SiteHeader({ catalogTotal = null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const urlQuery = location.pathname === '/' ? (params.get('q') || '') : '';
  const [searchTerm, setSearchTerm] = useState(urlQuery);
  const [total, setTotal] = useState(catalogTotal);

  useEffect(() => {
    setSearchTerm(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    if (catalogTotal != null) {
      setTotal(catalogTotal);
      return undefined;
    }
    let cancelled = false;
    api.getPublicDeals({ limit: 1, page: 1, sort: 'featured' })
      .then((data) => {
        if (!cancelled) setTotal(data.catalogTotal || data.pagination?.total || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [catalogTotal]);

  const applySearch = (value) => {
    const next = new URLSearchParams(location.pathname === '/' ? params : undefined);
    if (value) next.set('q', value);
    else next.delete('q');
    next.delete('page');
    const query = next.toString();
    navigate(query ? `/?${query}` : '/');
  };

  useEffect(() => {
    if (searchTerm === urlQuery) return undefined;
    const timer = setTimeout(() => applySearch(searchTerm.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const onSubmit = (event) => {
    event.preventDefault();
    applySearch(searchTerm.trim());
  };

  return (
    <>
      <div className="bg-gray-900 text-white text-xs">
        <div className="container mx-auto px-4 flex items-center justify-between gap-3 py-1.5 min-h-8">
          <div className="flex min-w-0 items-center gap-2">
            <Flame size={14} className="shrink-0 text-orange-400" />
            <span className="truncate">Hot luxury deals with worldwide shipping</span>
          </div>
          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <Link to="/terms" className="inline-flex min-h-8 items-center hover:text-orange-400 transition-colors">Terms</Link>
            <Link to="/privacy" className="inline-flex min-h-8 items-center hover:text-orange-400 transition-colors">Privacy</Link>
            <Link to="/contact" className="inline-flex min-h-8 items-center hover:text-orange-400 transition-colors">Contact</Link>
          </div>
        </div>
      </div>

      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between gap-3 py-2 md:py-4">
            <SiteLogo variant="light" size="lg" />

            <form onSubmit={onSubmit} className="relative hidden flex-1 max-w-xl mx-4 md:block">
              <input
                type="text"
                placeholder="Search deals..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoComplete="off"
                className="w-full min-h-11 px-4 py-3 pl-12 pr-12 rounded-xl border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
              />
              <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    applySearch('');
                  }}
                  className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-gray-400 hover:text-gray-700"
                  aria-label="Clear search"
                >
                  <X size={18} />
                </button>
              ) : null}
            </form>

            <div className="flex items-center gap-4 text-center">
              <div>
                <div className="text-lg md:text-2xl font-bold text-orange-500">{total ? `${total}+` : '—'}</div>
                <div className="text-[10px] md:text-xs text-gray-500">Active Deals</div>
              </div>
              <div className="w-px h-10 bg-gray-200 hidden md:block" />
              <div className="hidden md:block">
                <div className="text-2xl font-bold text-green-500">Verified</div>
                <div className="text-xs text-gray-500">Markdowns</div>
              </div>
            </div>
          </div>

          <form onSubmit={onSubmit} className="relative md:hidden pb-2">
            <input
              type="text"
              placeholder="Search deals..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoComplete="off"
              className="w-full min-h-11 px-4 py-2.5 pl-11 pr-11 rounded-xl border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
            />
            <Search size={18} className="absolute left-3.5 top-[1.15rem] -translate-y-1/2 text-gray-400" />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  applySearch('');
                }}
                className="absolute right-1 top-0 flex h-11 w-11 items-center justify-center text-gray-400 hover:text-gray-700"
                aria-label="Clear search"
              >
                <X size={18} />
              </button>
            ) : null}
          </form>
        </div>
      </header>
    </>
  );
}
