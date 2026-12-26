import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ArrowUpRight, ChevronDown, Moon, RefreshCw, RotateCcw, Search, Shuffle, Sun, X} from 'lucide-react';
import * as d3 from 'd3';
import {CategorySidebar} from './components/CategorySidebar';
import {ContractsTable} from './components/ContractsTable';
import {FuturesMapCanvas, type MapLayoutMode} from './components/FuturesMapCanvas';
import {
  flattenFutures,
  formatChange,
  INITIAL_FUTURES_CATEGORIES,
  type FuturesContract,
} from './data/futures';
import {fetchAllFuturesQuotes, type QuotePeriod} from './services/yahooQuotes';

const THEME_STORAGE_KEY = 'finwiz.theme.v1';
const AUTO_REFRESH_MS = 5 * 60 * 1000;

type DirectionFilter = 'all' | 'advancing' | 'declining' | 'unchanged';

const DIRECTION_LABELS: Record<Exclude<DirectionFilter, 'all'>, string> = {
  advancing: 'Advancing',
  declining: 'Declining',
  unchanged: 'Unchanged',
};

export default function App() {
  const [contracts, setContracts] = useState<FuturesContract[]>(() => flattenFutures());
  const [layout, setLayout] = useState<MapLayoutMode>('treemap');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>('ES');

  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [quoteSource, setQuoteSource] = useState<'loading' | 'live' | 'fallback' | 'simulated'>('loading');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [failedCount, setFailedCount] = useState<number>(0);
  const [activePeriod, setActivePeriod] = useState<QuotePeriod>('1d');

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
  );
  const [showHeader, setShowHeader] = useState<boolean>(true);
  const lastScrollYRef = useRef<number>(0);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollYRef.current;

      if (currentY <= 16) {
        setShowHeader(true);
        lastScrollYRef.current = currentY;
        return;
      }

      if (delta > 6 && currentY > 56) {
        setShowHeader(false);
        lastScrollYRef.current = currentY;
      } else if (delta < -6) {
        setShowHeader(true);
        lastScrollYRef.current = currentY;
      }
    };

    window.addEventListener('scroll', handleScroll, {passive: true});
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      // Ignore storage failures 
    }
  };

  const loadLiveQuotes = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const base = flattenFutures();
      const [resDay, resWeek, resMonth] = await Promise.all([
        fetchAllFuturesQuotes(base, '1d'),
        fetchAllFuturesQuotes(base, '1w'),
        fetchAllFuturesQuotes(base, '1m'),
      ]);
      if (resDay.successCount > 0) {
        setContracts((prev) =>
          prev.map((item) => ({
            ...item,
            change:
              resDay.changes[item.symbol] !== undefined ? resDay.changes[item.symbol] : item.change,
            weekChange:
              resWeek.changes[item.symbol] !== undefined ? resWeek.changes[item.symbol] : item.weekChange,
            monthChange:
              resMonth.changes[item.symbol] !== undefined ? resMonth.changes[item.symbol] : item.monthChange,
            price: resDay.prices[item.symbol] !== undefined ? resDay.prices[item.symbol] : item.price,
          })),
        );
        setLastUpdatedAt(resDay.asOf ?? Date.now());
        setFailedCount(resDay.failedSymbols.length);
        setQuoteSource('live');
      } else {
        setQuoteSource('fallback');
        setFailedCount(base.length);
      }
    } catch {
      setQuoteSource('fallback');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveQuotes();
    const timer = window.setInterval(() => {
      void loadLiveQuotes();
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadLiveQuotes]);

  const handleSimulateMove = () => {
    setContracts((prev) =>
      prev.map((item) => ({
        ...item,
        change: Number(((Math.random() - 0.46) * 6).toFixed(2)),
      })),
    );
    setQuoteSource('simulated');
    setLastUpdatedAt(Date.now());
  };

  const handleBackToAll = () => {
    setActiveCategory('All');
    setDirectionFilter('all');
  };

  const handleResetFilters = () => {
    handleBackToAll();
    setSearchQuery('');
  };

  const handleResetAll = () => {
    handleResetFilters();
    setContracts(flattenFutures());
    void loadLiveQuotes();
  };

  const toggleDirectionFilter = (next: Exclude<DirectionFilter, 'all'>) => {
    if (directionFilter === next) {
      setDirectionFilter('all');
      return;
    }
    setActiveCategory('All');
    setSearchQuery('');
    setSelectedSymbol(null);
    setDirectionFilter(next);
  };

  const baseFilteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contracts.filter((c) => {
      const matchesCat = activeCategory === 'All' || c.category === activeCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [contracts, activeCategory, searchQuery]);

  const filteredContracts = useMemo(() => {
    if (directionFilter === 'advancing') {
      return baseFilteredContracts.filter((c) => c.change > 0);
    }
    if (directionFilter === 'declining') {
      return baseFilteredContracts.filter((c) => c.change < 0);
    }
    if (directionFilter === 'unchanged') {
      return baseFilteredContracts.filter((c) => c.change === 0);
    }
    return baseFilteredContracts;
  }, [baseFilteredContracts, directionFilter]);

  // Remap `change` to the active period so the map and table always read from `.change`
  const periodContracts = useMemo(
    () =>
      filteredContracts.map((c) => ({
        ...c,
        change:
          activePeriod === '1w' && c.weekChange !== undefined
            ? c.weekChange
            : activePeriod === '1m' && c.monthChange !== undefined
              ? c.monthChange
              : c.change,
      })),
    [filteredContracts, activePeriod],
  );

  const breadth = useMemo(() => {
    const up = baseFilteredContracts.filter((c) => c.change > 0).length;
    const down = baseFilteredContracts.filter((c) => c.change < 0).length;
    const flat = baseFilteredContracts.length - up - down;
    const avg = baseFilteredContracts.length ? (d3.mean(baseFilteredContracts, (c) => c.change) ?? 0) : 0;
    const totalWeight = d3.sum(filteredContracts, (c) => c.value);
    return {up, down, flat, avg, totalWeight};
  }, [baseFilteredContracts, filteredContracts]);

  const categorySummaries = useMemo(() => {
    const allMean = d3.mean(contracts, (c) => c.change) ?? 0;
    const list = [
      {
        name: 'All',
        count: contracts.length,
        meanChange: allMean,
      },
      ...INITIAL_FUTURES_CATEGORIES.map((cat) => {
        const items = contracts.filter((c) => c.category === cat.name);
        return {
          name: cat.name,
          count: items.length,
          meanChange: d3.mean(items, (c) => c.change) ?? 0,
        };
      }),
    ];
    return list;
  }, [contracts]);

  const selectedContract = useMemo(() => {
    if (!selectedSymbol) return null;
    return contracts.find((c) => c.symbol === selectedSymbol) ?? null;
  }, [contracts, selectedSymbol]);

  const visibleSelectedContract =
    selectedContract && filteredContracts.some((c) => c.symbol === selectedContract.symbol)
      ? selectedContract
      : null;
  const directionLabel = directionFilter === 'all' ? null : DIRECTION_LABELS[directionFilter];
  const breadcrumbAssetClass =
    activeCategory !== 'All' ? activeCategory : visibleSelectedContract?.category ?? null;
  const breadcrumbGroupLabel = directionLabel
    ? activeCategory !== 'All'
      ? `${activeCategory} · ${directionLabel}`
      : directionLabel
    : breadcrumbAssetClass;
  const isFilteredView = activeCategory !== 'All' || directionFilter !== 'all';

  const PERIOD_LABEL: Record<QuotePeriod, string> = {
    '1d': '1-Day',
    '1w': '1-Week',
    '1m': '1-Month',
  };

  const statusLine = useMemo(() => {
    if (quoteSource === 'loading') return 'Connecting to Yahoo Finance quotes…';
    if (quoteSource === 'simulated') {
      return `Simulated session · updated ${
        lastUpdatedAt ? new Date(lastUpdatedAt).toLocaleTimeString() : 'just now'
      }`;
    }
    if (quoteSource === 'fallback') {
      return 'Showing reference baseline quotes · Yahoo Finance unreachable';
    }
    const stamp = lastUpdatedAt ? new Date(lastUpdatedAt).toLocaleTimeString() : '';
    const partial =
      failedCount > 0 ? ` · ${failedCount} symbols on reference values` : '';
    return `Yahoo Finance ${PERIOD_LABEL[activePeriod].toLowerCase()} change · updated ${stamp}${partial}`;
  }, [quoteSource, lastUpdatedAt, failedCount, activePeriod]);

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100">
      {/* Top Navigation Bar (auto-hides on scroll down, reveals on scroll up) */}
      <header
        onFocusCapture={() => setShowHeader(true)}
        className={`sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm transition-transform duration-200 ease-out motion-reduce:transition-none dark:border-slate-800 dark:bg-slate-950/95 ${
          showHeader ? 'translate-y-0' : '-translate-y-full pointer-events-none'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#market-map"
            className="text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 dark:text-white"
          >
            FinWIZ
          </a>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={handleSimulateMove}
              title="Generate simulated market move for testing"
              aria-label="Simulate market move"
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void loadLiveQuotes()}
              disabled={isRefreshing}
              title={isRefreshing ? 'Refreshing quotes…' : 'Refresh quotes'}
              aria-label={isRefreshing ? 'Refreshing quotes' : 'Refresh quotes'}
              className="inline-flex h-9 w-9 items-center justify-center bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:opacity-60 shrink-0 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Page Heading + Unboxed Metadata */}
        <section id="market-map" className="mb-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
                Global Futures Market Map
              </h1>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                <span>56 contracts</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>7 asset classes</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="font-mono-num">{statusLine}</span>
              </p>
            </div>
          </div>
        </section>

        {/* Main 12-Column Breadth + Map + Inspector Grid */}
        <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-9">
            {/* 4-Column Market Breadth Strip */}
            <div
              aria-label="Market breadth summary"
              className="grid grid-cols-2 border border-slate-200 bg-white sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                aria-pressed={directionFilter === 'advancing'}
                onClick={() => toggleDirectionFilter('advancing')}
                className={`group relative cursor-pointer border-r border-b border-slate-200 p-3 text-left transition-colors sm:border-b-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 dark:border-slate-800 ${
                  directionFilter === 'advancing'
                    ? 'bg-emerald-50/80 shadow-[inset_0_-1px_0_0_#059669] dark:bg-emerald-950/35 dark:shadow-[inset_0_-1px_0_0_#34d399]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {directionFilter === 'advancing' ? (
                  <X
                    className="absolute top-2.5 right-2.5 h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowUpRight
                    className="absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-500 dark:text-slate-600 dark:group-hover:text-slate-300"
                    aria-hidden="true"
                  />
                )}
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Advancing</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono-num text-xl font-medium">
                    {breadth.up}
                  </span>
                  <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                    {baseFilteredContracts.length
                      ? `${Math.round((breadth.up / baseFilteredContracts.length) * 100)}%`
                      : '0%'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={directionFilter === 'declining'}
                onClick={() => toggleDirectionFilter('declining')}
                className={`group relative cursor-pointer border-b border-slate-200 p-3 text-left transition-colors sm:border-r sm:border-b-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose-600 dark:border-slate-800 ${
                  directionFilter === 'declining'
                    ? 'bg-rose-50/80 shadow-[inset_0_-1px_0_0_#e11d48] dark:bg-rose-950/35 dark:shadow-[inset_0_-1px_0_0_#fb7185]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {directionFilter === 'declining' ? (
                  <X
                    className="absolute top-2.5 right-2.5 h-3.5 w-3.5 text-rose-600 dark:text-rose-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowUpRight
                    className="absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-500 dark:text-slate-600 dark:group-hover:text-slate-300"
                    aria-hidden="true"
                  />
                )}
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Declining</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono-num text-xl font-semibold text-rose-700 dark:text-rose-400">
                    {breadth.down}
                  </span>
                  <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                    {baseFilteredContracts.length
                      ? `${Math.round((breadth.down / baseFilteredContracts.length) * 100)}%`
                      : '0%'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={directionFilter === 'unchanged'}
                onClick={() => toggleDirectionFilter('unchanged')}
                className={`group relative cursor-pointer border-r border-slate-200 p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-500 dark:border-slate-800 ${
                  directionFilter === 'unchanged'
                    ? 'bg-slate-100 shadow-[inset_0_-1px_0_0_#475569] dark:bg-slate-800/80 dark:shadow-[inset_0_-1px_0_0_#94a3b8]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {directionFilter === 'unchanged' ? (
                  <X
                    className="absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-600 dark:text-slate-300"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowUpRight
                    className="absolute top-2.5 right-2.5 h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-500 dark:text-slate-600 dark:group-hover:text-slate-300"
                    aria-hidden="true"
                  />
                )}
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Unchanged</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono-num text-xl font-semibold text-slate-800 dark:text-slate-200">
                    {breadth.flat}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Flat</span>
                </div>
              </button>

              <div className="p-3">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Move</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className={`font-mono-num text-xl font-semibold ${
                      breadth.avg > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : breadth.avg < 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {formatChange(breadth.avg)}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {activeCategory === 'All' ? 'All classes' : activeCategory}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <FuturesMapCanvas
                contracts={periodContracts}
                layout={layout}
                selectedSymbol={selectedSymbol}
                onSelectContract={(c) => setSelectedSymbol(c.symbol)}
                header={
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <nav
                      aria-label="Map breadcrumb"
                      className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
                    >
                      <button
                        type="button"
                        onClick={handleBackToAll}
                        aria-current={!breadcrumbGroupLabel && !visibleSelectedContract ? 'page' : undefined}
                        className={`inline-flex items-center gap-1 transition-colors hover:text-slate-950 hover:underline hover:underline-offset-2 dark:hover:text-white ${
                          !breadcrumbGroupLabel && !visibleSelectedContract
                            ? 'font-semibold text-slate-900 dark:text-slate-100'
                            : ''
                        }`}
                      >
                        {isFilteredView && <span aria-hidden="true">←</span>}
                        {isFilteredView ? 'Back to All Assets' : 'All Assets'}
                      </button>

                      {breadcrumbGroupLabel && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                            /
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (!directionLabel && breadcrumbAssetClass) {
                                setActiveCategory(breadcrumbAssetClass);
                              }
                            }}
                            aria-current={!visibleSelectedContract ? 'page' : undefined}
                            className={`transition-colors hover:text-slate-950 hover:underline hover:underline-offset-2 dark:hover:text-white ${
                              !visibleSelectedContract
                                ? 'font-semibold text-slate-900 dark:text-slate-100'
                                : ''
                            }`}
                          >
                            {breadcrumbGroupLabel}
                          </button>
                        </>
                      )}

                      {visibleSelectedContract && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                            /
                          </span>
                          <span
                            aria-current="page"
                            className="font-semibold text-slate-900 dark:text-slate-100"
                          >
                            {visibleSelectedContract.name}
                          </span>
                        </>
                      )}
                    </nav>

                    <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white p-0.5 text-xs font-medium dark:border-slate-800 dark:bg-slate-900">
                      {(['1d', '1w', '1m'] as QuotePeriod[]).map((p) => (
                        <button
                          key={p}
                          type="button"
                          aria-pressed={activePeriod === p}
                          onClick={() => setActivePeriod(p)}
                          className={`rounded px-2.5 py-1 transition-colors ${
                            activePeriod === p
                              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                          }`}
                        >
                          {p === '1d' ? '1D' : p === '1w' ? '1W' : '1M'}
                        </button>
                      ))}
                    </div>
                  </div>
                }
              />

            {/* Diverging Color Scale Legend */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">{PERIOD_LABEL[activePeriod]} Change</span>
                <div className="flex items-center gap-0.5" aria-hidden="true">
                  <span className="h-2.5 w-5 bg-[#8c1d18]" />
                  <span className="h-2.5 w-5 bg-[#b92b27]" />
                  <span className="h-2.5 w-5 bg-[#c9564e]" />
                  <span className="h-2.5 w-5 bg-[#475569]" />
                  <span className="h-2.5 w-5 bg-[#3f7d58]" />
                  <span className="h-2.5 w-5 bg-[#256c44]" />
                  <span className="h-2.5 w-5 bg-[#14532d]" />
                </div>
                <span className="font-mono-num">−3.0% to +3.0%</span>
              </div>
              <div className="relative inline-flex items-center">
                <select
                  value={layout}
                  onChange={(e) => setLayout(e.target.value as MapLayoutMode)}
                  aria-label="Visualization layout"
                  className="h-8 cursor-pointer appearance-none border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:border-slate-900 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:border-slate-400"
                >
                  <option value="treemap">Treemap</option>
                  <option value="pack">Circle Pack</option>
                  <option value="dendrogram">Dendrogram</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
              </div>
            </div>
            </div>
          </div>

          <div id="asset-classes" className="flex flex-col gap-5 lg:col-span-3">
            <div className="flex items-center gap-2">
              <div className="relative w-full">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contract or symbol…"
                  aria-label="Search futures contracts"
                  className="h-[38px] w-full border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-400"
                />
              </div>

              {(activeCategory !== 'All' ||
                directionFilter !== 'all' ||
                searchQuery !== '' ||
                quoteSource === 'simulated') && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex h-[38px] items-center gap-1.5 border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>

            <CategorySidebar
              categories={categorySummaries}
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              selectedContract={selectedContract}
              totalWeight={breadth.totalWeight}
            />
          </div>
        </section>

        {/* Full-Width Searchable & Sortable Contracts Table */}
        <div className="mt-8">
          <ContractsTable
            contracts={periodContracts}
            selectedSymbol={selectedSymbol}
            onSelectContract={(c) => setSelectedSymbol(c.symbol)}
            onResetFilters={handleResetFilters}
          />
        </div>
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8 dark:text-slate-400">
          <span>FinWIZ Global Futures Map</span>
          <span>Relative weights are illustrative · Market quotes sourced via Yahoo Finance</span>
        </div>
      </footer>
    </div>
  );
}
