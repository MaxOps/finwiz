import React, {useMemo, useState} from 'react';
import {ArrowDown, ArrowUp, ArrowUpDown, Download} from 'lucide-react';
import {formatChange, type FuturesContract} from '../data/futures';

type SortKey = 'name' | 'symbol' | 'category' | 'price' | 'change' | 'value';
type SortDir = 'asc' | 'desc';

interface ContractsTableProps {
  contracts: FuturesContract[];
  selectedSymbol: string | null;
  onSelectContract: (contract: FuturesContract) => void;
  onResetFilters: () => void;
}

export const ContractsTable: React.FC<ContractsTableProps> = ({
  contracts,
  selectedSymbol,
  onSelectContract,
  onResetFilters,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('value');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const sorted = useMemo(() => {
    return [...contracts].sort((a, b) => {
      const av = a[sortKey] ?? -Infinity;
      const bv = b[sortKey] ?? -Infinity;
      const cmp =
        typeof av === 'string' && typeof bv === 'string'
          ? av.localeCompare(bv)
          : Number(av) - Number(bv);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [contracts, sortKey, sortDir]);

  const maxAbsChange = useMemo(() => {
    const vals = contracts.map((c) => Math.abs(c.change));
    return Math.max(1, ...vals);
  }, [contracts]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'symbol' || key === 'category' ? 'asc' : 'desc');
    }
  };

  const handleDownloadCsv = () => {
    const headers = ['Contract', 'Symbol', 'Yahoo Symbol', 'Asset Class', 'Last Price', 'Daily Change (%)', 'Map Weight'];
    const rows = sorted.map((c) => [
      `"${c.name}"`,
      c.symbol,
      c.yahooSymbol,
      `"${c.category}"`,
      c.price !== undefined ? c.price.toFixed(2) : '',
      c.change.toFixed(2),
      String(c.value),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'finwiz-futures-snapshot.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 opacity-45" aria-hidden="true" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
    );
  };

  return (
    <section
      id="contracts-table"
      className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Contracts Ledger
          </h2>
          <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
            Showing {sorted.length} contracts · click a row to inspect
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={sorted.length === 0}
          className="inline-flex h-9 items-center gap-2 border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download CSV
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-slate-600 dark:text-slate-400">
          <span>No contracts match the active filter criteria.</span>
          <button
            type="button"
            onClick={onResetFilters}
            className="border border-slate-900 px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100 dark:border-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="max-h-[480px] overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-2.5" aria-sort={sortKey === 'name' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    Contract {renderSortIcon('name')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5" aria-sort={sortKey === 'symbol' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => handleSort('symbol')} className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    Symbol {renderSortIcon('symbol')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5" aria-sort={sortKey === 'category' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => handleSort('category')} className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    Asset Class {renderSortIcon('category')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 text-right" aria-sort={sortKey === 'price' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => handleSort('price')} className="ml-auto inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    Last Price {renderSortIcon('price')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 text-right" aria-sort={sortKey === 'change' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => handleSort('change')} className="ml-auto inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    Daily Change {renderSortIcon('change')}
                  </button>
                </th>
                <th scope="col" className="px-4 py-2.5 text-right" aria-sort={sortKey === 'value' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => handleSort('value')} className="ml-auto inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white">
                    Map Weight {renderSortIcon('value')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sorted.map((c) => {
                const isSelected = selectedSymbol === c.symbol;
                const barWidth = Math.min(100, (Math.abs(c.change) / maxAbsChange) * 100);
                return (
                  <tr
                    key={c.symbol}
                    onClick={() => onSelectContract(c)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-slate-800/90'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {c.name}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-slate-600 dark:text-slate-400">
                      {c.symbol}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                      {c.category}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-700 dark:text-slate-300">
                      {c.price !== undefined
                        ? c.price.toLocaleString('en-US', {maximumFractionDigits: 2})
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2.5">
                        <span className="hidden h-1.5 w-14 overflow-hidden bg-slate-100 sm:inline-block dark:bg-slate-800">
                          <span
                            className={`block h-full ${
                              c.change > 0
                                ? 'bg-emerald-600 dark:bg-emerald-500'
                                : c.change < 0
                                  ? 'bg-rose-600 dark:bg-rose-500'
                                  : 'bg-slate-400'
                            }`}
                            style={{width: `${barWidth}%`}}
                          />
                        </span>
                        <span
                          className={`font-mono-num w-16 text-right font-semibold ${
                            c.change > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : c.change < 0
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatChange(c.change)}
                        </span>
                      </div>
                    </td>
                    <td className="font-mono-num px-4 py-2.5 text-right text-slate-600 dark:text-slate-400">
                      {c.value}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
