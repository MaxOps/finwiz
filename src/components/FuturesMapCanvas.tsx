import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as d3 from 'd3';
import {Minus, Plus, RotateCcw} from 'lucide-react';
import {formatChange, HEATMAP_COLOR_SCALE, type FuturesContract} from '../data/futures';

export type MapLayoutMode = 'treemap' | 'pack' | 'dendrogram';

interface FuturesMapCanvasProps {
  contracts: FuturesContract[];
  layout: MapLayoutMode;
  selectedSymbol: string | null;
  onSelectContract: (contract: FuturesContract) => void;
  header?: React.ReactNode;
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

const PACK_MIN_ZOOM = 0.65;
const PACK_MAX_ZOOM = 8;

export const FuturesMapCanvas: React.FC<FuturesMapCanvasProps> = ({
  contracts,
  layout,
  selectedSymbol,
  onSelectContract,
  header,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const packSvgRef = useRef<SVGSVGElement | null>(null);
  const packZoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [packTransform, setPackTransform] = useState<d3.ZoomTransform>(() => d3.zoomIdentity);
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

  useEffect(() => {
    if (layout !== 'pack') {
      packZoomRef.current = null;
      return;
    }
    const svgEl = packSvgRef.current;
    if (!svgEl) return;

    const zoomBehavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([PACK_MIN_ZOOM, PACK_MAX_ZOOM])
      .translateExtent([
        [-size.width * 0.5, -size.height * 0.5],
        [size.width * 1.5, size.height * 1.5],
      ])
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        setPackTransform(event.transform);
        setTooltip(null);
      });

    const selection = d3.select(svgEl);
    selection.call(zoomBehavior);
    selection.call(zoomBehavior.transform, d3.zoomIdentity);
    packZoomRef.current = zoomBehavior;
    setPackTransform(d3.zoomIdentity);

    return () => {
      selection.on('.zoom', null);
    };
  }, [layout, size.width, size.height, contracts.length]);

  const handlePackZoomBy = (factor: number) => {
    const svgEl = packSvgRef.current;
    const zoomBehavior = packZoomRef.current;
    if (!svgEl || !zoomBehavior) return;
    d3.select(svgEl)
      .transition()
      .duration(180)
      .call(zoomBehavior.scaleBy, factor, [size.width / 2, size.height / 2]);
  };

  const handlePackZoomReset = () => {
    const svgEl = packSvgRef.current;
    const zoomBehavior = packZoomRef.current;
    if (!svgEl || !zoomBehavior) return;
    d3.select(svgEl)
      .transition()
      .duration(220)
      .call(zoomBehavior.transform, d3.zoomIdentity);
  };

  const handlePackFocusNode = (nodeX: number, nodeY: number, nodeR: number) => {
    const svgEl = packSvgRef.current;
    const zoomBehavior = packZoomRef.current;
    if (!svgEl || !zoomBehavior) return;

    const diameter = Math.max(1, nodeR * 2.25);
    const targetScale = Math.max(
      PACK_MIN_ZOOM,
      Math.min(PACK_MAX_ZOOM, Math.min(size.width, size.height) / diameter),
    );
    const cx = nodeX + 4;
    const cy = nodeY + 4;
    const nextTransform = d3.zoomIdentity
      .translate(size.width / 2, size.height / 2)
      .scale(targetScale)
      .translate(-cx, -cy);

    d3.select(svgEl)
      .transition()
      .duration(280)
      .call(zoomBehavior.transform, nextTransform);
  };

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
        className="flex min-h-[380px] flex-col border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900"
      >
        {header && (
          <div className="border-b border-slate-100 px-1.5 pt-1 pb-2 dark:border-slate-800">
            {header}
          </div>
        )}
        <div className="flex flex-1 items-center justify-center p-8 text-center">
          <div>
            <p className="text-sm font-regular text-slate-900 dark:text-slate-100">No matching contracts</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Adjust your search query or clear the active asset class filter.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900"
    >
      {header && (
        <div className="mb-1 border-b border-slate-100 px-1.5 pt-1 pb-2 dark:border-slate-800">
          {header}
        </div>
      )}
      {layout === 'treemap' && treemapLayout && (
        <svg
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="block w-full overflow-visible select-none"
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

          {treemapLayout
            .leaves()
            .sort((a, b) => {
              const aSel = a.data.contract?.symbol === selectedSymbol ? 1 : 0;
              const bSel = b.data.contract?.symbol === selectedSymbol ? 1 : 0;
              return aSel - bSel;
            })
            .map((leaf) => {
            const contract = leaf.data.contract;
            if (!contract) return null;
            const w = Math.max(0, leaf.x1 - leaf.x0);
            const h = Math.max(0, leaf.y1 - leaf.y0);
            const isSelected = selectedSymbol === contract.symbol;
            const tileColor = HEATMAP_COLOR_SCALE(contract.change);
            const brightGlow = d3.rgb(d3.interpolateRgb(tileColor, '#ffffff')(0.25));
            const glowOuter = `rgba(${brightGlow.r}, ${brightGlow.g}, ${brightGlow.b}, 0.55)`;
            const glowInner = `rgba(${brightGlow.r}, ${brightGlow.g}, ${brightGlow.b}, 0.35)`;

            const name = contract.name;
            const label = name.length > 13 && w < 96 ? contract.symbol : name;
            const pct = formatChange(contract.change);
            const chars = Math.max(label.length, pct.length * 0.9);
            const fs = Math.min((w - 10) / (chars * 0.62), h * 0.3, 30);
            const pctFs = Math.max(9.5, fs * 0.64);
            const showLabel = fs >= 8.5 && w >= 28 && h >= 20;
            const padY = h < 34 ? 3 : 6;
            const padX = h < 34 ? 5 : 6;
            const showPct = showLabel && h >= padY * 2 + fs * 1.15 + pctFs * 1.15;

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
                <g
                  style={
                    isSelected
                      ? {filter: `drop-shadow(0 0 8px ${glowOuter}) drop-shadow(0 0 3px ${glowInner})`}
                      : undefined
                  }
                >
                  <rect
                    width={w}
                    height={h}
                    rx={0}
                    fill={tileColor}
                    strokeWidth={0}
                    className={`transition-all duration-150 hover:brightness-110 ${
                      isSelected ? 'opacity-100' : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                </g>
                {showLabel && (
                  <foreignObject width={w} height={h} style={{pointerEvents: 'none'}}>
                    <div
                      className="flex h-full w-full flex-col justify-between overflow-hidden"
                      style={{padding: `${padY}px ${padX}px`, pointerEvents: 'none'}}
                    >
                      <span
                        className="truncate font-regular leading-[1.15] text-white"
                        style={{fontSize: `${fs}px`}}
                      >
                        {label}
                      </span>
                      {showPct && (
                        <span
                          className="truncate font-regular leading-[1.15] text-white tabular-nums"
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: `${pctFs}px`,
                            opacity: 0.6,
                          }}
                        >
                          {pct}
                        </span>
                      )}
                    </div>
                  </foreignObject>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {layout === 'pack' && packLayout && (
        <div className="relative">
          {/* Circle Pack Zoom Controls */}
          <div
            role="group"
            aria-label="Circle pack zoom controls"
            className="absolute top-2 right-2 z-10 inline-flex items-center border border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95"
          >
            <button
              type="button"
              onClick={() => handlePackZoomBy(1 / 1.35)}
              disabled={packTransform.k <= PACK_MIN_ZOOM + 0.02}
              aria-label="Zoom out circle pack"
              title="Zoom out"
              className="inline-flex h-8 w-8 items-center justify-center text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span
              className="font-mono-num border-x border-slate-200 px-2 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              aria-live="polite"
            >
              {Math.round(packTransform.k * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handlePackZoomBy(1.35)}
              disabled={packTransform.k >= PACK_MAX_ZOOM - 0.05}
              aria-label="Zoom in circle pack"
              title="Zoom in"
              className="inline-flex h-8 w-8 items-center justify-center text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handlePackZoomReset}
              disabled={
                Math.abs(packTransform.k - 1) < 0.02 &&
                Math.abs(packTransform.x) < 1 &&
                Math.abs(packTransform.y) < 1
              }
              aria-label="Reset circle pack zoom"
              title="Reset zoom"
              className="inline-flex h-8 w-8 items-center justify-center border-l border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <svg
            ref={packSvgRef}
            width={size.width}
            height={size.height}
            viewBox={`0 0 ${size.width} ${size.height}`}
            className="block w-full cursor-grab touch-none select-none active:cursor-grabbing"
            role="img"
            aria-label="Futures circle pack visualization sized by relative weight. Scroll or use zoom buttons to zoom, drag to pan."
          >
            <g transform={packTransform.toString()}>
              {packLayout
                .descendants()
                .slice(1)
                .map((node, idx) => {
                  const contract = node.data.contract;
                  const isLeaf = !node.children && Boolean(contract);
                  const isSelected = isLeaf && contract && selectedSymbol === contract.symbol;
                  const screenRadius = node.r * packTransform.k;

                  if (!isLeaf || !contract) {
                    return (
                      <g
                        key={`group-${node.data.name}-${idx}`}
                        transform={`translate(${node.x + 4},${node.y + 4})`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePackFocusNode(node.x, node.y, node.r);
                        }}
                      >
                        <circle
                          r={node.r}
                          fill="transparent"
                          className="stroke-slate-300 transition-colors hover:stroke-slate-500 dark:stroke-slate-700 dark:hover:stroke-slate-500"
                          strokeWidth={1.25 / packTransform.k}
                          strokeDasharray={`${3 / packTransform.k} ${3 / packTransform.k}`}
                        />
                        {screenRadius > 42 && (
                          <text
                            y={-node.r + 12 / packTransform.k}
                            textAnchor="middle"
                            className="fill-slate-500 font-semibold tracking-wider uppercase dark:fill-slate-400"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: `${Math.min(11, 10 / packTransform.k)}px`,
                              pointerEvents: 'none',
                            }}
                          >
                            {node.data.name}
                          </text>
                        )}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectContract(contract);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handlePackFocusNode(node.x, node.y, node.r);
                      }}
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
                        strokeWidth={(isSelected ? 2.5 : 1) / packTransform.k}
                        className={`transition-[filter] duration-150 hover:brightness-110 ${
                          isSelected
                            ? 'stroke-slate-950 dark:stroke-white'
                            : 'stroke-slate-900/20 dark:stroke-white/20'
                        }`}
                      />
                      {screenRadius > 18 && (
                        <>
                          <text
                            textAnchor="middle"
                            dy={screenRadius > 30 ? '-0.15em' : '0.35em'}
                            fill="#ffffff"
                            fontWeight={400}
                            style={{
                              fontSize: `${Math.min(14 / packTransform.k, Math.max(9 / packTransform.k, node.r / 3.2))}px`,
                              pointerEvents: 'none',
                            }}
                          >
                            {screenRadius > 48 && contract.name.length <= 16
                              ? contract.name
                              : contract.symbol}
                          </text>
                          {screenRadius > 30 && (
                            <text
                              textAnchor="middle"
                              dy="1.15em"
                              fill="#ffffff"
                              className="tabular-nums"
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: `${Math.min(11 / packTransform.k, Math.max(8 / packTransform.k, node.r / 4))}px`,
                                pointerEvents: 'none',
                                opacity: 0.8,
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
            </g>
          </svg>
        </div>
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
                    className={
                      isSelected
                        ? 'stroke-slate-950 dark:stroke-white'
                        : 'stroke-white dark:stroke-slate-900'
                    }
                    strokeWidth={isSelected ? 2 : 1.5}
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
