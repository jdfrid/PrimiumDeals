import { AMAZON_ASSOCIATE_DISCLOSURE, SITE_AFFILIATE_DISCLOSURE } from '../utils/amazonLinks';

export default function AffiliateDisclosure({ className = '' }) {
  return (
    <div className={`text-xs text-gray-500 leading-relaxed ${className}`}>
      <p>{SITE_AFFILIATE_DISCLOSURE}</p>
      <p className="mt-1">{AMAZON_ASSOCIATE_DISCLOSURE}</p>
    </div>
  );
}
