/**
 * Public read JSON must stay crawlable. Drop X-Robots-Tag when it says noindex.
 * Write requests (contact) are unchanged.
 */
export function publicApiRobotsGuard(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  const originalSetHeader = res.setHeader;
  res.setHeader = function setHeader(name, value) {
    if (isNoindexRobotsTag(name, value)) return res;
    return originalSetHeader.apply(this, arguments);
  };

  const originalWriteHead = res.writeHead;
  res.writeHead = function writeHead(statusCode, statusMessage, headers) {
    stripNoindexHeader(res);
    stripNoindexFromMap(statusMessage);
    stripNoindexFromMap(headers);
    return originalWriteHead.apply(this, arguments);
  };

  next();
}

function isNoindexRobotsTag(name, value) {
  return String(name).toLowerCase() === 'x-robots-tag' && /noindex/i.test(String(value));
}

function stripNoindexHeader(res) {
  const tag = res.getHeader('X-Robots-Tag');
  if (tag && /noindex/i.test(String(tag))) res.removeHeader('X-Robots-Tag');
}

function stripNoindexFromMap(headers) {
  if (!headers || typeof headers !== 'object' || Array.isArray(headers)) return;
  for (const key of Object.keys(headers)) {
    if (isNoindexRobotsTag(key, headers[key])) delete headers[key];
  }
}
