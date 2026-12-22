import { useState } from 'react';
import { Check, Loader, Mail } from 'lucide-react';
import api from '../services/api';
import { trackSignUp } from '../utils/analytics';

export const NEWSLETTER_HEADING = 'Get the Top 5 Luxury Deals Every Week — Free';

export default function NewsletterSignup({ source = 'card', compact = false, tone = 'light' }) {
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const dark = tone === 'dark';

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await api.request('/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email, source, website })
      });
      if (response.success) {
        setSuccess(response.alreadySubscribed ? "You're already subscribed" : (response.message || 'You are subscribed.'));
        setEmail('');
        trackSignUp(source);
      }
    } catch (err) {
      setError(err.message || 'Failed to subscribe. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      className={
        dark
          ? 'rounded-2xl border border-white/10 bg-white/5 p-5'
          : 'rounded-2xl border border-amber-100 bg-white p-5 shadow-sm'
      }
    >
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${dark ? 'bg-orange-500/20 text-orange-300' : 'bg-orange-50 text-orange-700'}`}>
          <Mail size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className={`text-lg font-semibold ${dark ? 'text-white' : 'text-gray-900'}`}>{NEWSLETTER_HEADING}</h2>
          <p className={`mt-1 text-sm ${dark ? 'text-gray-300' : 'text-gray-600'}`}>
            100% free. One email per week. Unsubscribe anytime.
          </p>
        </div>
      </div>

      {success ? (
        <p className={`mt-4 flex items-center gap-2 text-sm ${dark ? 'text-green-300' : 'text-green-700'}`}>
          <Check size={16} />
          {success}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className={`mt-4 ${compact ? 'flex flex-col gap-2 sm:flex-row' : 'space-y-3'}`}>
          <label className="sr-only" htmlFor={`newsletter-email-${source}`}>Email</label>
          <input
            id={`newsletter-email-${source}`}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email"
            autoComplete="email"
            className={
              dark
                ? 'min-h-11 flex-1 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-white placeholder-gray-400 outline-none focus:border-orange-400'
                : 'min-h-11 flex-1 rounded-lg border border-gray-200 bg-white px-4 py-2 text-gray-900 outline-none focus:border-orange-400'
            }
            disabled={loading}
          />
          <input
            type="text"
            name="website"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-gradient-to-r from-orange-500 to-red-500 px-5 py-2 text-sm font-medium text-white hover:from-orange-600 hover:to-red-600 disabled:opacity-50"
          >
            {loading ? <Loader size={16} className="animate-spin" /> : 'Subscribe free'}
          </button>
        </form>
      )}

      {error ? <p className={`mt-2 text-sm ${dark ? 'text-red-300' : 'text-red-600'}`}>{error}</p> : null}
    </section>
  );
}
