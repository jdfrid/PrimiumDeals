import NewsletterSignup from './NewsletterSignup';

export default function NewsletterFooter() {
  return (
    <div className="bg-gray-950 py-10 text-white">
      <div className="mx-auto max-w-3xl px-4">
        <NewsletterSignup source="footer" tone="dark" />
      </div>
    </div>
  );
}
