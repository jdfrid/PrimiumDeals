import NewsletterSignup from './NewsletterSignup';
import TelegramChannelCta from './TelegramChannelCta';

export default function StayInLoop({ newsletterSource = 'home' }) {
  return (
    <section className="border-t border-gray-100 bg-gray-50 py-8">
      <div className="mx-auto grid max-w-7xl gap-4 px-4 md:grid-cols-2">
        <TelegramChannelCta />
        <NewsletterSignup source={newsletterSource} compact />
      </div>
    </section>
  );
}
