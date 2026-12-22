import { TELEGRAM_CHANNEL_URL } from '../data/collections';

export const TELEGRAM_CTA_LABEL = 'Get instant daily luxury deal alerts on Telegram';

export default function TelegramChannelCta({ variant = 'banner' }) {
  if (variant === 'subtle') {
    return (
      <p className="text-center text-sm text-gray-500 md:text-left">
        <a
          href={TELEGRAM_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sky-800 underline-offset-2 hover:underline"
        >
          {TELEGRAM_CTA_LABEL}
        </a>
      </p>
    );
  }

  if (variant === 'button' || variant === 'card') {
    return (
      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={
          variant === 'card'
            ? 'inline-flex min-h-11 items-center justify-center rounded-full bg-sky-700 px-5 py-2 text-sm font-medium text-white hover:bg-sky-800'
            : 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-800 hover:bg-sky-100'
        }
      >
        {TELEGRAM_CTA_LABEL}
      </a>
    );
  }

  return (
    <aside className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-wide text-sky-800">Telegram</p>
      <h2 className="mt-1 text-lg font-semibold text-gray-900">{TELEGRAM_CTA_LABEL}</h2>
      <p className="mt-2 text-sm text-gray-600">Free daily alerts from the Dealsluxy channel. No account required.</p>
      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-11 items-center rounded-full bg-sky-700 px-5 py-2 text-sm font-medium text-white hover:bg-sky-800"
      >
        Join on Telegram
      </a>
    </aside>
  );
}
