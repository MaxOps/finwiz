import type {FuturesContract} from '../data/futures';

export interface LiveQuotesResult {
  changes: Record<string, number>;
  prices: Record<string, number>;
  asOf: number | null;
  failedSymbols: string[];
  successCount: number;
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketChangePercent?: number | null;
        regularMarketPrice?: number | null;
        chartPreviousClose?: number | null;
        previousClose?: number | null;
        regularMarketTime?: number | null;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          close?: Array<number | null>;
        }>;
      };
    }>;
  };
}

async function fetchSingleQuote(yahooSymbol: string): Promise<{change: number; price?: number; asOf: number}> {
  const response = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(yahooSymbol)}`, {
    headers: {Accept: 'application/json'},
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`${yahooSymbol}: HTTP ${response.status}`);
  }
  const payload = (await response.json()) as YahooChartResponse;
  const result = payload.chart?.result?.[0];
  if (!result) {
    throw new Error(`${yahooSymbol}: empty chart payload`);
  }

  const meta = result.meta ?? {};
  let pct =
    meta.regularMarketChangePercent === null || meta.regularMarketChangePercent === undefined
      ? Number.NaN
      : Number(meta.regularMarketChangePercent);

  if (!Number.isFinite(pct)) {
    const closes = (result.indicators?.quote?.[0]?.close ?? []).filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v),
    );
    if (closes.length >= 2) {
      pct = (closes[closes.length - 1] / closes[closes.length - 2] - 1) * 100;
    } else {
      const last = Number(meta.regularMarketPrice);
      const prev = Number(meta.chartPreviousClose ?? meta.previousClose);
      if (Number.isFinite(last) && Number.isFinite(prev) && prev !== 0) {
        pct = (last / prev - 1) * 100;
      }
    }
  }

  if (!Number.isFinite(pct)) {
    throw new Error(`${yahooSymbol}: missing daily percent change`);
  }

  const price =
    typeof meta.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice)
      ? meta.regularMarketPrice
      : undefined;

  const tsSec = Number(meta.regularMarketTime || result.timestamp?.[result.timestamp.length - 1] || 0);
  const asOf = tsSec > 0 ? tsSec * 1000 : Date.now();

  return {
    change: Number(pct.toFixed(2)),
    price,
    asOf,
  };
}

export async function fetchAllFuturesQuotes(contracts: FuturesContract[]): Promise<LiveQuotesResult> {
  const changes: Record<string, number> = {};
  const prices: Record<string, number> = {};
  const failedSymbols: string[] = [];
  let newestAsOf = 0;
  let successCount = 0;

  const batchSize = 8;
  for (let i = 0; i < contracts.length; i += batchSize) {
    const slice = contracts.slice(i, i + batchSize);
    const settled = await Promise.allSettled(
      slice.map(async (c) => {
        const quote = await fetchSingleQuote(c.yahooSymbol);
        return {symbol: c.symbol, ...quote};
      }),
    );

    settled.forEach((entry, idx) => {
      const sym = slice[idx].symbol;
      if (entry.status === 'fulfilled') {
        changes[sym] = entry.value.change;
        if (entry.value.price !== undefined) {
          prices[sym] = entry.value.price;
        }
        newestAsOf = Math.max(newestAsOf, entry.value.asOf);
        successCount += 1;
      } else {
        failedSymbols.push(sym);
      }
    });
  }

  return {
    changes,
    prices,
    asOf: newestAsOf > 0 ? newestAsOf : null,
    failedSymbols,
    successCount,
  };
}
