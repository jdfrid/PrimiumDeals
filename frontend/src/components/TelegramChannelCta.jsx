import { TELEGRAM_CHANNEL_URL } from '../data/collections';

export default function TelegramChannelCta({ variant = 'banner' }) {
  if (variant === 'button') {
    return (
      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-800 hover:bg-sky-100"
      >
        Join our Telegram Deals Channel
      </a>
    );
  }

  return (
    <aside className="border-y border-sky-100 bg-sky-50">
      <div className="container mx-auto flex flex-col items-start justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-gray-900">Join our Telegram Deals Channel</p>
          <p className="text-sm text-gray-600">Daily luxury deal alerts from DealsLuxy, posted to @dealsluxy_deals.</p>
        </div>
        <a
          href={TELEGRAM_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center rounded-full bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
        >
          Open Telegram
        </a>
      </div>
    </aside>
  );
}
