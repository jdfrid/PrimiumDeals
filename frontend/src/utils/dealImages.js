const PLACEHOLDER = '/placeholder.jpg';

function safeUrl(url) {
  const text = String(url || '').trim();
  if (!/^https?:\/\//i.test(text)) return '';
  return text;
}

function ebayThumb(url) {
  return url.replace(/\/s-l(\d+)(\.[a-z0-9]+)(?=$|[?#])/i, (match, size, ext) => {
    const pixels = Number(size);
    if (!Number.isFinite(pixels) || pixels <= 500) return match;
    return `/s-l500${ext}`;
  });
}

function shopifyThumb(url) {
  try {
    const parsed = new URL(url);
    if (!/(^|\.)cdn\.shopify\.com$/i.test(parsed.hostname) && !/(^|\.)shopify\.com$/i.test(parsed.hostname)) {
      return url;
    }
    if (!parsed.searchParams.has('width')) parsed.searchParams.set('width', '480');
    return parsed.toString();
  } catch {
    return url;
  }
}

function aliexpressThumb(url) {
  if (/_\d+x\d+\.(?:jpg|jpeg|png|webp)(?:$|[?#])/i.test(url)) return url;
  if (/\.(?:jpg|jpeg|png|webp)(?:$|[?#])/i.test(url)) {
    return url.replace(/\.(jpg|jpeg|png|webp)(?=$|[?#])/i, '.$1_480x480.$1');
  }
  return url;
}

/** Grid thumbnail from a seller CDN. Falls back to the original URL if the pattern is unknown. */
export function dealThumbUrl(url) {
  const original = safeUrl(url);
  if (!original) return PLACEHOLDER;
  try {
    const host = new URL(original).hostname.toLowerCase();
    if (host === 'i.ebayimg.com' || host.endsWith('.ebayimg.com')) return ebayThumb(original);
    if (host === 'cdn.shopify.com' || host.endsWith('.shopify.com')) return shopifyThumb(original);
    if (host.includes('aliexpress-media.com') || host.includes('alicdn.com')) return aliexpressThumb(original);
    return original;
  } catch {
    return original;
  }
}

export function dealFullImageUrl(url) {
  return safeUrl(url) || PLACEHOLDER;
}

export function dealImageAttrs({ url, priority = false, thumb = true } = {}) {
  const src = thumb ? dealThumbUrl(url) : dealFullImageUrl(url);
  return {
    src,
    width: 480,
    height: 480,
    loading: priority ? 'eager' : 'lazy',
    decoding: 'async',
    fetchPriority: priority ? 'high' : 'auto'
  };
}
