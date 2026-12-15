import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as d3 from 'd3';
import {formatChange, HEATMAP_COLOR_SCALE, type FuturesContract} from '../data/futures';

export type MapLayoutMode = 'treemap' | 'pack' | 'dendrogram';

interface FuturesMapCanvasProps {
  contracts: FuturesContract[];
  layout: MapLayoutMode;
  selectedSymbol: string | null;
  onSelectContract: (contract: FuturesContract) => void;
}

interface HierarchyNodeData {
  name: string;
  contract?: FuturesContract;
  value?: number;
  children?: HierarchyNodeData[];
}

interface TooltipState {
  contract: FuturesContract;
  x: number;
  y: number;
}

export const FuturesMapCanvas: React.FC<FuturesMapCanvasProps> = ({
  contracts,
  layout,
  selectedSymbol,
  onSelectContract,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{width: number; height: number}>({width: 960, height: 520});
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h =
        layout === 'dendrogram'
          ? Math.max(540, contracts.length * 16 + 48)
          : w < 640
            ? 420
            : 520;
      setSize((prev) => (prev.width === w && prev.height === h ? prev : {width: w, height: h}));
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, contracts.length]);

  const hierarchyData = useMemo<HierarchyNodeData>(() => {
    const grouped = d3.groups(contracts, (d) => d.category);
    return {
      name: 'Futures',
      children: grouped.map(([catName, items]) => ({
        name: catName,
        children: items.map((item) => ({
          name: item.name,
          contract: item,
          value: item.value,
        })),
      })),
    };
  }, [contracts]);

  const treemapLayout = useMemo(() => {
    if (layout !== 'treemap' || contracts.length === 0) return null;
    const root = d3
      .hierarchy<HierarchyNodeData>(hierarchyData)
      .sum((d) => d.value ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    return d3
      .treemap<HierarchyNodeData>()
      .size([size.width, size.height])
      .paddingOuter(4)
      .paddingTop(22)
      .paddingInner(3)
      .round(true)(root);
  }, [hierarchyData, layout, size.width, size.height, contracts.length]);

  const packLayout = useMemo(() => {
    if (layout !== 'pack' || contracts.length === 0) return null;
    const root = d3
      .hierarchy<HierarchyNodeData>(hierarchyData)
      .sum((d) => d.value ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    return d3
      .pack<HierarchyNodeData>()
      .size([size.width - 8, size.height - 8])
      .padding(4)(root);
  }, [hierarchyData, layout, size.width, size.height, contracts.length]);

  const dendrogramLayout = useMemo(() => {
    if (layout !== 'dendrogram' || contracts.length === 0) return null;
    const root = d3
      .hierarchy<HierarchyNodeData>(hierarchyData)
      .sum((d) => d.value ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    const margin = {top: 20, right: 200, bottom: 20, left: 68};
    const innerW = Math.max(160, size.width - margin.left - margin.right);
    const innerH = Math.max(240, size.height - margin.top - margin.bottom);

    const clustered = d3.cluster<HierarchyNodeData>().size([innerH, innerW])(root);
    return {root: clustered, margin};
  }, [hierarchyData, layout, size.width, size.height, contracts.length]);

  const handleMoveTooltip = (contract: FuturesContract, e: React.MouseEvent | React.FocusEvent) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    let x = 16;
    let y = 16;
    if ('clientX' in e) {
      x = e.clientX - rect.left + 14;
      y = e.clientY - rect.top + 14;
    } else {
      const targetRect = (e.currentTarget as Element).getBoundingClientRect();
      x = targetRect.left - rect.left + targetRect.width / 2;
      y = targetRect.top - rect.top + targetRect.height / 2;
    }

    const clampedX = Math.max(8, Math.min(x, rect.width - 236));
    const clampedY = Math.max(8, Math.min(y, rect.height - 104));
    setTooltip({contract, x: clampedX, y: clampedY});
  };

  if (contracts.length === 0) {
    return (
      <div
        ref={containerRef}
        className="flex min-h-[380px] items-center justify-center border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">No matching contracts</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Adjust your search query or clear the active asset class filter.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900"
    >
      {layout === 'treemap' && treemapLayout && (
        <svg
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="block w-full select-none"
          role="img"
          aria-label="Futures treemap sized by relative weight and colored by daily performance"
        >
          {(treemapLayout.children ?? []).map((group) => (
            <text
              key={group.data.name}
              x={group.x0 + 5}
              y={group.y0 + 15}
              className="fill-slate-600 text-[10px] font-semibold tracking-wider uppercase dark:fill-slate-400"
              style={{fontFamily: 'var(--font-mono)'}}
            >
              {group.data.name}
            </text>
          ))}

          {treemapLayout.leaves().map((leaf) => {
            const contract = leaf.data.contract;
            if (!contract) return null;
            const w = Math.max(0, leaf.x1 - leaf.x0);
            const h = Math.max(0, leaf.y1 - leaf.y0);
            const isSelected = selectedSymbol === contract.symbol;

            const name = contract.name;
            const label = name.length > 13 && w < 96 ? contract.symbol : name;
            const pct = formatChange(contract.change);
            const chars = Math.max(label.length, pct.length * 0.9);
            const fs = Math.min((w - 10) / (chars * 0.62), h * 0.3, 30);
            const showLabel = fs >= 8.5 && w >= 28 && h >= 20;
            const labelY = 6 + fs * 0.85;
            const showPct = showLabel && h > labelY + fs * 1.15;

            return (
              <g
                key={contract.symbol}
                transform={`translate(${leaf.x0},${leaf.y0})`}
                className="cursor-pointer focus:outline-none"
                tabIndex={0}
                role="button"
                aria-label={`${contract.name} (${contract.symbol}), ${pct}`}
                onClick={() => onSelectContract(contract)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectContract(contract);
                  }
                }}
                onMouseMove={(e) => handleMoveTooltip(contract, e)}
                onMouseLeave={() => setTooltip(null)}
                onFocus={(e) => handleMoveTooltip(contract, e)}
                onBlur={() => setTooltip(null)}
              >
                <rect
                  width={w}
                  height={h}
                  rx={3}
                  fill={HEATMAP_COLOR_SCALE(contract.change)}
                  stroke={isSelected ? '#ffffff' : 'transparent'}
                  strokeWidth={isSelected ? 2 : 0}
                  className="transition-[filter] duration-150 hover:brightness-110"
                />
                {showLabel && (
                  <text
                    x={6}
                    y={labelY}
                    fill="#ffffff"
                    fontWeight={600}
                    style={{
                      fontSize: `${fs}px`,
                      pointerEvents: 'none',
                      textShadow: '0 1px 2px rgba(0,0,0,0.45)',
                    }}
                  >
                    {label}
                  </text>
                )}
                {showPct && (
                  <text
                    x={6}
                    y={labelY + fs * 0.95}
                    fill="#ffffff"
                    className="tabular-nums"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: `${Math.max(9.5, fs * 0.64)}px`,
                      fontWeight: 500,
                      pointerEvents: 'none',
                      textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                    }}
                  >
                    {pct}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {layout === 'pack' && packLayout && (
        <svg
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="block w-full select-none"
          role="img"
          aria-label="Futures circle pack visualization sized by relative weight"
        >
          {packLayout
            .descendants()
            .slice(1)
            .map((node, idx) => {
              const contract = node.data.contract;
              const isLeaf = !node.children && Boolean(contract);
              const isSelected = isLeaf && contract && selectedSymbol === contract.symbol;

              if (!isLeaf || !contract) {
                return (
                  <g key={`group-${node.data.name}-${idx}`} transform={`translate(${node.x + 4},${node.y + 4})`}>
                    <circle
                      r={node.r}
                      fill="transparent"
                      className="stroke-slate-300 dark:stroke-slate-700"
                      strokeWidth={1.25}
                      strokeDasharray="3 3"
                    />
                  </g>
                );
              }

              return (
                <g
                  key={contract.symbol}
                  transform={`translate(${node.x + 4},${node.y + 4})`}
                  className="cursor-pointer focus:outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`${contract.name} (${contract.symbol}), ${formatChange(contract.change)}`}
                  onClick={() => onSelectContract(contract)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectContract(contract);
                    }
                  }}
                  onMouseMove={(e) => handleMoveTooltip(contract, e)}
                  onMouseLeave={() => setTooltip(null)}
                  onFocus={(e) => handleMoveTooltip(contract, e)}
                  onBlur={() => setTooltip(null)}
                >
                  <circle
                    r={node.r}
                    fill={HEATMAP_COLOR_SCALE(contract.change)}
                    stroke={isSelected ? '#ffffff' : 'rgba(15,23,42,0.18)'}
                    strokeWidth={isSelected ? 2.5 : 1}
                    className="transition-[filter] duration-150 hover:brightness-110"
                  />
                  {node.r > 18 && (
                    <>
                      <text
                        textAnchor="middle"
                        dy={node.r > 30 ? '-0.15em' : '0.35em'}
                        fill="#ffffff"
                        fontWeight={600}
                        style={{
                          fontSize: `${Math.min(13, Math.max(9, node.r / 3.2))}px`,
                          pointerEvents: 'none',
                          textShadow: '0 1px 2px rgba(0,0,0,0.45)',
                        }}
                      >
                        {contract.symbol}
                      </text>
                      {node.r > 30 && (
                        <text
                          textAnchor="middle"
                          dy="1.15em"
                          fill="#ffffff"
                          className="tabular-nums"
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: `${Math.min(10.5, Math.max(8, node.r / 4))}px`,
                            pointerEvents: 'none',
                            textShadow: '0 1px 2px rgba(0,0,0,0.45)',
                          }}
                        >
                          {formatChange(contract.change)}
                        </text>
                      )}
                    </>
                  )}
                </g>
              );
            })}
        </svg>
      )}

      {layout === 'dendrogram' && dendrogramLayout && (
        <svg
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="block w-full select-none"
          role="img"
          aria-label="Futures asset class dendrogram"
        >
          <g transform={`translate(${dendrogramLayout.margin.left},${dendrogramLayout.margin.top})`}>
            {dendrogramLayout.root.links().map((link, idx) => (
              <path
                key={`link-${idx}`}
                fill="none"
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth={1.25}
                d={`M${link.source.y},${link.source.x} C${(link.source.y + link.target.y) / 2},${link.source.x} ${(link.source.y + link.target.y) / 2},${link.target.x} ${link.target.y},${link.target.x}`}
              />
            ))}

            {dendrogramLayout.root.descendants().map((node, idx) => {
              const contract = node.data.contract;
              const isLeaf = !node.children && Boolean(contract);
              const isSelected = isLeaf && contract && selectedSymbol === contract.symbol;

              return (
                <g
                  key={`node-${node.data.name}-${idx}`}
                  transform={`translate(${node.y},${node.x})`}
                  className={isLeaf ? 'cursor-pointer focus:outline-none' : undefined}
                  tabIndex={isLeaf ? 0 : undefined}
                  role={isLeaf ? 'button' : undefined}
                  aria-label={
                    isLeaf && contract
                      ? `${contract.name} (${contract.symbol}), ${formatChange(contract.change)}`
                      : undefined
                  }
                  onClick={() => {
                    if (contract) onSelectContract(contract);
                  }}
                  onKeyDown={(e) => {
                    if (contract && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectContract(contract);
                    }
                  }}
                  onMouseMove={(e) => {
                    if (contract) handleMoveTooltip(contract, e);
                  }}
                  onMouseLeave={() => setTooltip(null)}
                >
                  <circle
                    r={isLeaf ? (isSelected ? 6.5 : 5) : 4}
                    fill={isLeaf && contract ? HEATMAP_COLOR_SCALE(contract.change) : '#64748b'}
                    className="stroke-white dark:stroke-slate-900"
                    strokeWidth={1.5}
                  />
                  <text
                    dy="0.32em"
                    x={node.children ? -8 : 10}
                    textAnchor={node.children ? 'end' : 'start'}
                    className={
                      node.children
                        ? 'fill-slate-600 text-[11px] font-semibold dark:fill-slate-400'
                        : 'fill-slate-900 text-[12px] font-medium dark:fill-slate-100'
                    }
                  >
                    {node.children
                      ? node.data.name
                      : contract
                        ? `${contract.name} (${contract.symbol})`
                        : node.data.name}
                  </text>
                  {isLeaf && contract && (
                    <text
                      dy="0.32em"
                      x={190}
                      textAnchor="end"
                      className="tabular-nums text-[11px] font-semibold"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fill:
                          contract.change > 0
                            ? '#16a34a'
                            : contract.change < 0
                              ? '#dc2626'
                              : '#64748b',
                      }}
                    >
                      {formatChange(contract.change)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      )}

      {tooltip && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute z-20 w-[228px] border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 shadow-lg dark:border-slate-600 dark:bg-slate-950"
          style={{left: tooltip.x, top: tooltip.y}}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold">{tooltip.contract.name}</span>
            <span className="font-mono-num text-[11px] text-slate-400">{tooltip.contract.symbol}</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span
              className={`font-mono-num text-sm font-semibold ${
                tooltip.contract.change > 0
                  ? 'text-emerald-400'
                  : tooltip.contract.change < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
              }`}
            >
              {formatChange(tooltip.contract.change)}
            </span>
            {tooltip.contract.price !== undefined && (
              <span className="font-mono-num text-[11px] text-slate-300">
                {tooltip.contract.price.toLocaleString('en-US', {maximumFractionDigits: 2})}
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {tooltip.contract.category} · Weight {tooltip.contract.value}
          </div>
        </div>
      )}
    </div>
  );
};
