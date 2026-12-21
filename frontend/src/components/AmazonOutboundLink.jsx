import { AMAZON_LINK_REL, isDirectAmazonAssociateUrl } from '../utils/amazonLinks';
import { trackAmazonOutboundClick } from '../utils/analytics';

export default function AmazonOutboundLink({
  href,
  tag,
  children,
  className = '',
  label,
  brand,
  category,
  ...rest
}) {
  if (!href || !isDirectAmazonAssociateUrl(href, tag)) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel={AMAZON_LINK_REL}
      className={className}
      onClick={() => trackAmazonOutboundClick({ href, label, brand, category })}
      {...rest}
    >
      {children}
    </a>
  );
}
