const YAHOO_ORIGIN = 'https://query1.finance.yahoo.com';
const SYMBOL_PATTERN = /^[A-Za-z0-9^=._-]{1,32}$/;
const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;

interface CacheEntry {
  body: string;
  expiresAt: number;
}

const quoteCache = new Map<string, CacheEntry>();

function setCachedQuote(symbol: string, body: string): void {
  if (quoteCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = quoteCache.keys().next().value;
    if (oldestKey !== undefined) {
      quoteCache.delete(oldestKey);
    }
  }
  quoteCache.set(symbol, {
    body,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function jsonResponse(body: string, status: number, cacheControl: string): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': cacheControl,
    },
  });
}

export async function onRequestGet(context: {request: Request}): Promise<Response> {
  const url = new URL(context.request.url);
  const symbol = url.searchParams.get('symbol') ?? '';

  if (!SYMBOL_PATTERN.test(symbol)) {
    return jsonResponse(JSON.stringify({error: 'Invalid Yahoo Finance symbol'}), 400, 'no-store');
  }

  const cached = quoteCache.get(symbol);
  if (cached && cached.expiresAt > Date.now()) {
    return jsonResponse(cached.body, 200, 'public, max-age=30, s-maxage=60');
  }

  try {
    const upstreamUrl = new URL(
      `/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d&events=history`,
      YAHOO_ORIGIN,
    );
    if (upstreamUrl.origin !== YAHOO_ORIGIN) {
      return jsonResponse(JSON.stringify({error: 'Invalid upstream target'}), 400, 'no-store');
    }

    const upstream = await fetch(upstreamUrl, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 FinWIZ Market Dashboard',
      },
      signal: AbortSignal.timeout(12_000),
    });

    const body = await upstream.text();
    if (upstream.ok) {
      setCachedQuote(symbol, body);
      return jsonResponse(body, upstream.status, 'public, max-age=30, s-maxage=60');
    }

    return jsonResponse(body, upstream.status, 'no-store');
  } catch {
    return jsonResponse(
      JSON.stringify({error: 'Yahoo Finance upstream request failed'}),
      502,
      'no-store',
    );
  }
}
