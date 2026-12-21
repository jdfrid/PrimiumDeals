import { useEffect, useState } from 'react';
import api from '../services/api';
import { DEFAULT_AMAZON_ASSOCIATE_TAG } from '../utils/amazonLinks';

/**
 * Public associate tag for outbound Amazon links.
 * Starts with the default store ID so first paint can render links,
 * then honors /api/public/config (including an explicit empty disable).
 */
export function useAmazonAssociateTag() {
  const [tag, setTag] = useState(DEFAULT_AMAZON_ASSOCIATE_TAG);

  useEffect(() => {
    let cancelled = false;
    api.getPublicConfig()
      .then((config) => {
        if (cancelled || !config || !Object.prototype.hasOwnProperty.call(config, 'amazonAssociateTag')) return;
        setTag(config.amazonAssociateTag || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return tag;
}
