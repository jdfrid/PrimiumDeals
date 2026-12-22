import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteLogo from './SiteLogo';
import AffiliateDisclosure from './AffiliateDisclosure';
import { COLLECTION_PAGES, TELEGRAM_CHANNEL_URL } from '../data/collections';
import { FEATURED_EVERGREEN_PAGES } from '../data/evergreen';
import NewsletterSignup from './NewsletterSignup';
import { TELEGRAM_CTA_LABEL } from './TelegramChannelCta';
import api from '../services/api';

export default function SiteFooter() {
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    let cancelled = false;
    api.getPublicBrands()
      .then((rows) => {
        if (!cancelled) setBrands(Array.isArray(rows) ? rows.slice(0, 8) : []);
      })
      .catch(() => {
        if (!cancelled) setBrands([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <footer className="bg-gray-900 text-white">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <SiteLogo showLink={false} variant="dark" size="md" className="mb-4" />
            <p className="text-gray-400 text-sm leading-relaxed">
              We bring you the best deals on luxury brands from trusted retailers.
              All products are verified and ship worldwide.
            </p>
          </div>

          <div>
            <h3 className="font-bold mb-4">Links</h3>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li><Link to="/terms" className="inline-flex min-h-11 items-center hover:text-white transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="inline-flex min-h-11 items-center hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link to="/contact" className="inline-flex min-h-11 items-center hover:text-white transition-colors">Contact Us</Link></li>
              <li>
                <a href="/rss.xml" className="inline-flex min-h-11 items-center hover:text-white transition-colors">Live deals RSS</a>
              </li>
              <li>
                <a
                  href={TELEGRAM_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center hover:text-white transition-colors"
                >
                  {TELEGRAM_CTA_LABEL}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold mb-4">Collections</h3>
            <ul className="space-y-2 text-gray-400 text-sm">
              {COLLECTION_PAGES.map((page) => (
                <li key={page.slug}>
                  <Link to={page.path} className="inline-flex min-h-11 items-center hover:text-white transition-colors">{page.heading}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-bold mb-4">Popular Brands</h3>
            {brands.length === 0 ? (
              <p className="text-sm text-gray-500">Brand pages appear when active deals are listed.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {brands.map((brand) => (
                  <Link
                    key={brand.slug}
                    to={`/brand/${brand.slug}`}
                    className="inline-flex min-h-11 items-center px-3 py-1 bg-gray-800 rounded-full text-sm text-gray-300 hover:bg-gray-700 transition-colors"
                  >
                    {brand.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 max-w-xl">
          <NewsletterSignup source="site-footer" compact tone="dark" />
        </div>

        <div className="mt-8">
          <h3 className="font-bold mb-4">Shop by Brand & Price</h3>
          <div className="flex flex-wrap gap-2">
            {FEATURED_EVERGREEN_PAGES.map((page) => (
              <Link
                key={page.slug}
                to={page.path}
                className="inline-flex min-h-11 items-center px-3 py-1 bg-gray-800 rounded-full text-sm text-gray-300 hover:bg-gray-700 transition-colors"
              >
                {page.heading}
              </Link>
            ))}
          </div>
        </div>

        <div className="border-t border-gray-800 mt-8 pt-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <p className="text-gray-500 text-sm">© {new Date().getFullYear()} DealsLuxy. All rights reserved.</p>
          <AffiliateDisclosure className="text-gray-500 md:text-right" />
        </div>
      </div>
    </footer>
  );
}
