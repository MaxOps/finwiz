import React from 'react';
import {formatChange, type FuturesContract} from '../data/futures';

interface CategorySummary {
  name: string;
  count: number;
  meanChange: number;
}

interface CategorySidebarProps {
  categories: CategorySummary[];
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
  selectedContract: FuturesContract | null;
  totalWeight: number;
}

export const CategorySidebar: React.FC<CategorySidebarProps> = ({
  categories,
  activeCategory,
  onSelectCategory,
  selectedContract,
  totalWeight,
}) => {
  const directionLabel = (change: number) => {
    if (change > 0) return 'Gain';
    if (change < 0) return 'Loss';
    return 'Flat';
  };

  return (
    <aside className="flex flex-col gap-5">
      {/* Contract Inspector */}
      <section className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-800">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Contract Inspector
          </h2>
          {selectedContract && (
            <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
              {selectedContract.yahooSymbol}
            </span>
          )}
        </div>

        {selectedContract ? (
          <div className="mt-3.5 space-y-3">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {selectedContract.name}
                </h3>
                <span className="font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {selectedContract.symbol}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {selectedContract.category}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Daily Change</div>
                <div
                  className={`font-mono-num mt-0.5 text-xl font-semibold ${
                    selectedContract.change > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : selectedContract.change < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {formatChange(selectedContract.change)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {directionLabel(selectedContract.change)}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedContract.price !== undefined ? 'Last Price' : 'Map Weight'}
                </div>
                <div className="font-mono-num mt-0.5 text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {selectedContract.price !== undefined
                    ? selectedContract.price.toLocaleString('en-US', {maximumFractionDigits: 2})
                    : selectedContract.value}
                </div>
                <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                  {totalWeight > 0
                    ? `${((selectedContract.value / totalWeight) * 100).toFixed(1)}% map share`
                    : `Weight ${selectedContract.value}`}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Select any tile, bubble, or table row to inspect contract performance and map weight.
          </p>
        )}
      </section>

      {/* Asset Class Filter List */}
      <section className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-800">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Asset Classes
          </h2>
          {activeCategory !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectCategory('All')}
              className="text-xs font-medium text-slate-700 underline underline-offset-2 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              Show all
            </button>
          )}
        </div>

        <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
          {categories.map((cat) => {
            const isActive = activeCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectCategory(cat.name)}
                className={`flex w-full items-center justify-between py-2.5 px-2 text-left text-xs transition-colors ${
                  isActive
                    ? 'bg-slate-900 font-semibold text-white dark:bg-slate-100 dark:text-slate-950'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span className="font-mono-num ml-2 flex shrink-0 items-center gap-2.5">
                  <span className={isActive ? 'opacity-75' : 'text-slate-400 dark:text-slate-500'}>
                    {cat.count}
                  </span>
                  <span
                    className={
                      isActive
                        ? ''
                        : cat.meanChange > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : cat.meanChange < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-500'
                    }
                  >
                    {formatChange(cat.meanChange)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
};
