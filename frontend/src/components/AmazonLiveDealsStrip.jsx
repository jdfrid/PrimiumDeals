import { ExternalLink } from 'lucide-react';
import AmazonOutboundLink from './AmazonOutboundLink';
import { useAmazonAssociateTag } from '../hooks/useAmazonAssociateTag';
import {
  AMAZON_ASSOCIATE_DISCLOSURE,
  AMAZON_STRIP_CHIPS,
  amazonSearchUrl,
  amazonTodaysDealsUrl
} from '../utils/amazonLinks';

export default function AmazonLiveDealsStrip() {
  const tag = useAmazonAssociateTag();
  if (!tag) return null;

  const dealsUrl = amazonTodaysDealsUrl(tag);

  return (
    <section
      className="border-y border-amber-200/80 bg-stone-950 text-white"
      aria-labelledby="amazon-live-deals-heading"
    >
      <div className="container mx-auto px-4 py-2.5 md:py-3">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
          <AmazonOutboundLink
            href={dealsUrl}
            tag={tag}
            label="Compare live luxury deals on Amazon"
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-amber-400 px-3 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-300 md:min-h-11 md:w-auto md:shrink-0 md:px-4"
          >
            <span id="amazon-live-deals-heading">
              Compare live luxury deals on Amazon
            </span>
            <ExternalLink size={14} aria-hidden="true" />
          </AmazonOutboundLink>

          <div
            className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto scrollbar-hide md:flex-wrap md:overflow-visible"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {AMAZON_STRIP_CHIPS.map((chip) => (
              <AmazonOutboundLink
                key={chip.id}
                href={amazonSearchUrl(chip.query, tag)}
                tag={tag}
                brand={chip.kind === 'brand' ? chip.label : undefined}
                category={chip.kind === 'category' ? chip.label : undefined}
                label={`Compare ${chip.label} on Amazon`}
                className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-stone-100 hover:border-amber-300 hover:text-amber-200 md:min-h-11 md:px-3 md:text-sm"
              >
                {chip.label}
              </AmazonOutboundLink>
            ))}
          </div>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-stone-400">
          {AMAZON_ASSOCIATE_DISCLOSURE}
        </p>
      </div>
    </section>
  );
}
