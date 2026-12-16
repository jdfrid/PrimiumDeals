const LABELS = {
  aliexpress: 'AliExpress',
  banggood: 'Banggood',
  ebay: 'eBay'
};

const STYLES = {
  aliexpress: 'bg-red-600',
  banggood: 'bg-orange-500',
  ebay: 'bg-blue-600'
};

export default function SourceBadge({ source, className = '' }) {
  const key = String(source || 'ebay').toLowerCase();
  const label = LABELS[key] || 'eBay';
  const tone = STYLES[key] || STYLES.ebay;
  return (
    <span
      className={`inline-flex max-w-full items-center truncate rounded px-1.5 py-0.5 text-[10px] sm:text-xs font-semibold leading-tight text-white shadow ${tone} ${className}`}
      aria-label={`Sold on ${label}`}
      title={`Sold on ${label}`}
    >
      {label}
    </span>
  );
}
