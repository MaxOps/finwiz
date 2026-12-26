import express from 'express';
import type {Request, Response} from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

const YAHOO_ORIGIN = 'https://query1.finance.yahoo.com';
const SYMBOL_PATTERN = /^[A-Za-z0-9^=._-]{1,32}$/;
const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;
const ALLOWED_RANGES = new Set(['5d', '1mo', '3mo']);

interface CacheEntry {
  body: string;
  expiresAt: number;
}

const quoteCache = new Map<string, CacheEntry>();

function setCachedQuote(key: string, body: string): void {
  if (quoteCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = quoteCache.keys().next().value;
    if (oldestKey !== undefined) {
      quoteCache.delete(oldestKey);
    }
  }
  quoteCache.set(key, {
    body,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

async function handleYahooChart(req: Request, res: Response): Promise<void> {
  const symbol = typeof req.query.symbol === 'string' ? req.query.symbol : '';
  const rangeParam = typeof req.query.range === 'string' ? req.query.range : '5d';
  const range = ALLOWED_RANGES.has(rangeParam) ? rangeParam : '5d';

  if (!SYMBOL_PATTERN.test(symbol)) {
    res.status(400).setHeader('X-Content-Type-Options', 'nosniff').json({
      error: 'Invalid Yahoo Finance symbol',
    });
    return;
  }

  const cacheKey = `${symbol}:${range}`;
  const cached = quoteCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res
      .status(200)
      .setHeader('Content-Type', 'application/json; charset=utf-8')
      .setHeader('X-Content-Type-Options', 'nosniff')
      .setHeader('Cache-Control', 'no-store')
      .send(cached.body);
    return;
  }

  try {
    const upstreamUrl = new URL(
      `/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d&events=history`,
      YAHOO_ORIGIN,
    );
    if (upstreamUrl.origin !== YAHOO_ORIGIN) {
      res.status(400).setHeader('X-Content-Type-Options', 'nosniff').json({
        error: 'Invalid upstream target',
      });
      return;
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
      setCachedQuote(cacheKey, body);
    }

    res
      .status(upstream.status)
      .setHeader('Content-Type', 'application/json; charset=utf-8')
      .setHeader('X-Content-Type-Options', 'nosniff')
      .setHeader('Cache-Control', 'no-store')
      .send(body);
  } catch {
    res
      .status(502)
      .setHeader('X-Content-Type-Options', 'nosniff')
      .json({error: 'Yahoo Finance upstream request failed'});
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/yahoo/chart', (req, res) => {
    void handleYahooChart(req, res);
  });

  app.use('/api', (_req, res) => {
    res.status(404).setHeader('X-Content-Type-Options', 'nosniff').json({error: 'Not found'});
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.method !== 'GET' || !fs.existsSync(indexHtml)) {
          next();
          return;
        }
        res.sendFile(indexHtml);
      });
    }
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`FinWIZ server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
