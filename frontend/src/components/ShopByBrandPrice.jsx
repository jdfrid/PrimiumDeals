import { Link } from 'react-router-dom';
import { FEATURED_EVERGREEN_PAGES } from '../data/evergreen';

export default function ShopByBrandPrice({ heading = 'Shop by Brand & Price' }) {
  return (
    <section className="border-t border-gray-100 bg-white py-8">
      <div className="mx-auto max-w-7xl px-4">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">{heading}</h2>
        <div className="flex flex-wrap gap-2">
          {FEATURED_EVERGREEN_PAGES.map((page) => (
            <Link
              key={page.slug}
              to={page.path}
              className="inline-flex min-h-11 items-center rounded-full border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 hover:border-orange-200 hover:text-orange-700"
            >
              {page.heading}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
