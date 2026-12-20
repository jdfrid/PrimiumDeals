import { useState } from 'react';
import { X } from 'lucide-react';
import { TELEGRAM_CHANNEL_URL } from '../data/collections';

const DISMISS_KEY = 'dealsluxy_telegram_dismissed';

export default function TelegramChannelCta({ variant = 'banner' }) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (variant === 'button') {
    return (
      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-800 hover:bg-sky-100"
      >
        Join our Telegram Deals Channel
      </a>
    );
  }

  if (dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* private mode */
    }
  };

  return (
    <aside className="border-y border-sky-100 bg-sky-50">
      <div className="container mx-auto flex items-center justify-between gap-3 px-4 py-2 sm:py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-gray-900 sm:text-base">Join our Telegram Deals Channel</p>
          <p className="hidden text-sm text-gray-600 sm:block">Daily luxury deal alerts from DealsLuxy, posted to @dealsluxy_deals.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={TELEGRAM_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-full bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            Open Telegram
          </a>
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-500 hover:bg-sky-100 hover:text-gray-800"
            aria-label="Dismiss Telegram banner"
          >
            <X size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}
