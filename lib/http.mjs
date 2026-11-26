/** Shared HTTP policy. No request content or credentials are logged. */
export const MAX_BODY_BYTES = 20_000;
export const SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
});

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export function sendJson(response, status, value, extraHeaders = {}) {
  response.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  response.end(JSON.stringify(value));
}

export async function readJson(request) {
  const declared = Number(request.headers?.['content-length']);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES)
    throw new HttpError(413, 'Request is too large.');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) {
      throw new HttpError(413, 'Request is too large.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Send valid JSON.');
  }
}

/** Fixed-window, per-server limiter; capacity bounds memory for anonymous use. */
export function createRateLimiter({
  limit = 8,
  windowMs = 60_000,
  capacity = 10_000,
  now = Date.now,
} = {}) {
  const buckets = new Map();
  let lastSweep = -Infinity;
  function sweep(time) {
    for (const [address, bucket] of buckets) if (time >= bucket.expiresAt) buckets.delete(address);
    lastSweep = time;
  }
  return function consume(key) {
    const time = now();
    if (time - lastSweep >= windowMs) sweep(time);
    let bucket = buckets.get(key);
    if (bucket && time >= bucket.expiresAt) {
      buckets.delete(key);
      bucket = undefined;
    }
    if (!bucket) {
      if (buckets.size >= capacity) sweep(time);
      if (buckets.size >= capacity) return false;
      bucket = { count: 0, expiresAt: time + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    return bucket.count <= limit;
  };
}

/** Release is idempotent, including disconnect and provider-error paths. */
export function createConcurrencyGate(limit = 2) {
  let active = 0;
  return () => {
    if (active >= limit)
      throw new HttpError(503, 'The AI service is busy. Please try again shortly.');
    active += 1;
    let released = false;
    return () => {
      if (!released) {
        active -= 1;
        released = true;
      }
    };
  };
}

export function validateRefinementRequest(request) {
  if (request.method !== 'POST') throw new HttpError(405, 'Use POST.');
  const mediaType = (request.headers['content-type'] || '').split(';')[0].trim();
  if (mediaType !== 'application/json') {
    throw new HttpError(415, 'Use application/json.');
  }
  const { origin, host } = request.headers;
  if (origin && origin !== `http://${host}` && origin !== `https://${host}`) {
    throw new HttpError(403, 'Cross-origin requests are not allowed.');
  }
}
