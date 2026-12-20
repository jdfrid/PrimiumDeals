import { dealImageAttrs } from '../utils/dealImages';

export default function DealImage({
  url,
  alt,
  priority = false,
  thumb = true,
  className = 'w-full h-full object-cover'
}) {
  const attrs = dealImageAttrs({ url, priority, thumb });
  return (
    <img
      src={attrs.src}
      alt={alt || ''}
      width={attrs.width}
      height={attrs.height}
      loading={attrs.loading}
      decoding={attrs.decoding}
      fetchPriority={attrs.fetchPriority}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}
