import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-gray-900">Page not found</h1>
      <p className="mt-3 text-gray-600">This page is not on DealsLuxy.</p>
      <Link to="/" className="mt-4 inline-block text-orange-600">Back to deals</Link>
    </div>
  );
}
