import { useLayoutEffect, useState } from 'react';
import { decideSnapshot } from './seoSnapshotPolicy';

export { isListingPath } from './seoSnapshotPolicy';

const SNAPSHOT_ID = 'seo-snapshot';

let template = null;

function snapshotNode() {
  if (typeof document === 'undefined') return null;
  return document.getElementById(SNAPSHOT_ID);
}

export function countSnapshotDeals(node) {
  if (!node || typeof node.querySelectorAll !== 'function') return 0;
  const hrefs = new Set();
  node.querySelectorAll('a[href^="/deal/"]').forEach((anchor) => {
    const href = anchor.getAttribute('href');
    if (href) hrefs.add(href.split('?')[0]);
  });
  return hrefs.size;
}

function rememberSnapshot() {
  const node = snapshotNode();
  if (!node) return;
  template = node.cloneNode(true);
}

if (typeof document !== 'undefined') rememberSnapshot();

export function snapshotDealCount() {
  const live = countSnapshotDeals(snapshotNode());
  if (live > 0) return live;
  return countSnapshotDeals(template);
}

export function dismissSeoSnapshot() {
  snapshotNode()?.remove();
  template = null;
  const root = typeof document !== 'undefined' ? document.getElementById('root') : null;
  if (root) {
    root.hidden = false;
    root.removeAttribute('hidden');
  }
}

export function revealSeoSnapshot() {
  if (snapshotDealCount() < 1) return false;
  let node = snapshotNode();
  if (!node && template) {
    node = template.cloneNode(true);
    const root = document.getElementById('root');
    if (root?.parentNode) root.parentNode.insertBefore(node, root);
    else document.body.appendChild(node);
  }
  if (!node) return false;
  node.hidden = false;
  node.removeAttribute('hidden');
  const root = document.getElementById('root');
  if (root) root.hidden = true;
  return true;
}

/**
 * Hide the snapshot until React has rows. If the fetch fails, or the page is
 * empty while the snapshot listed deals, show the snapshot instead of a
 * not-found / zero-result shell.
 */
export function useSeoSnapshot({ loading, failed, clientCount, userFiltered = false }) {
  const [mode, setMode] = useState('wait');

  useLayoutEffect(() => {
    const decision = decideSnapshot({
      loading: Boolean(loading),
      failed: Boolean(failed),
      clientCount: Number(clientCount) || 0,
      snapshotDealCount: snapshotDealCount(),
      userFiltered: Boolean(userFiltered)
    });
    if (decision === 'reveal') {
      setMode(revealSeoSnapshot() ? 'reveal' : 'dismiss');
      return;
    }
    if (decision === 'dismiss') dismissSeoSnapshot();
    setMode(decision);
  }, [loading, failed, clientCount, userFiltered]);

  return mode;
}
