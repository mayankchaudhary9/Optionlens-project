"use client";

import { useId, useMemo, useState, type MouseEvent } from "react";
import type { PayoffCurvePoint } from "@/types/strategy.types";

interface PayoffChartProps {
  title: string;
  subtitle: string;
  points: PayoffCurvePoint[];
  spotPrice: number;
  breakevens?: number[];
  lineColor?: string;
}

const WIDTH = 720;
const HEIGHT = 320;
const PAD_LEFT = 74;
const PAD_RIGHT = 24;
const PAD_TOP = 28;
const PAD_BOTTOM = 42;
const PLOT_WIDTH = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = HEIGHT - PAD_TOP - PAD_BOTTOM;

function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 100000) {
    return `${sign}${(abs / 100000).toFixed(2)}L`;
  }
  if (abs >= 1000) {
    return `${sign}${(abs / 1000).toFixed(1)}k`;
  }
  return `${sign}${abs.toFixed(0)}`;
}

function formatPnlExact(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PayoffChart({
  title,
  subtitle,
  points,
  spotPrice,
  breakevens = [],
  lineColor = "#34d399",
}: PayoffChartProps) {
  const clipPrefix = useId().replace(/:/g, "");
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const geometry = useMemo(() => {
    if (points.length === 0) {
      return null;
    }

    const minX = points[0].underlyingPrice;
    const maxX = points[points.length - 1].underlyingPrice;
    const xSpan = Math.max(maxX - minX, 1);

    let minY = 0;
    let maxY = 0;
    for (const pt of points) {
      if (pt.pnl < minY) minY = pt.pnl;
      if (pt.pnl > maxY) maxY = pt.pnl;
    }

    const rawYSpan = maxY - minY;
    const yPad = rawYSpan > 0 ? rawYSpan * 0.14 : 100;
    const yMin = minY - yPad;
    const yMax = maxY + yPad;
    const ySpan = Math.max(yMax - yMin, 1);

    const toSvgX = (price: number) =>
      PAD_LEFT + ((price - minX) / xSpan) * PLOT_WIDTH;
    const toSvgY = (pnl: number) =>
      PAD_TOP + PLOT_HEIGHT - ((pnl - yMin) / ySpan) * PLOT_HEIGHT;

    const svgPoints = points.map((pt) => ({
      ...pt,
      x: toSvgX(pt.underlyingPrice),
      y: toSvgY(pt.pnl),
    }));

    const linePath = svgPoints
      .map(
        (pt, idx) =>
          `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`,
      )
      .join(" ");

    const zeroY = toSvgY(0);
    const areaPath = `${linePath} L ${svgPoints[svgPoints.length - 1].x.toFixed(2)} ${zeroY.toFixed(2)} L ${svgPoints[0].x.toFixed(2)} ${zeroY.toFixed(2)} Z`;

    const yTicks = Array.from({ length: 5 }, (_, i) => {
      const value = yMin + (ySpan * i) / 4;
      return { value, y: toSvgY(value) };
    });

    const xTicks = Array.from({ length: 5 }, (_, i) => {
      const value = minX + (xSpan * i) / 4;
      return { value, x: toSvgX(value) };
    });

    return {
      minX,
      maxX,
      yMin,
      yMax,
      zeroY,
      toSvgX,
      toSvgY,
      svgPoints,
      linePath,
      areaPath,
      yTicks,
      xTicks,
    };
  }, [points]);

  if (!geometry) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-sm text-slate-400">
        No curve data available for {title}.
      </div>
    );
  }

  function handleMouseMove(event: MouseEvent<SVGSVGElement>) {
    if (!geometry) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / rect.width) * WIDTH;
    let closestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < geometry.svgPoints.length; i++) {
      const dist = Math.abs(geometry.svgPoints[i].x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closestIdx = i;
      }
    }
    setHoverIndex(closestIdx);
  }

  const activePoint =
    hoverIndex !== null ? geometry.svgPoints[hoverIndex] : null;
  const spotX = geometry.toSvgX(spotPrice);
  const showSpot = spotPrice >= geometry.minX && spotPrice <= geometry.maxX;

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>

        <div className="min-h-[38px] text-right font-mono text-xs">
          {activePoint ? (
            <div className="rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5">
              <span className="text-slate-400">Price: </span>
              <span className="font-semibold text-white">
                {activePoint.underlyingPrice.toLocaleString("en-IN")}
              </span>
              <span className="mx-2 text-slate-600">|</span>
              <span className="text-slate-400">P&amp;L: </span>
              <span
                className={`font-semibold ${
                  activePoint.pnl >= 0 ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {formatPnlExact(activePoint.pnl)}
              </span>
            </div>
          ) : (
            <span className="text-slate-500">Hover chart to inspect P&amp;L</span>
          )}
        </div>
      </div>

      <div className="mt-4">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full select-none overflow-visible"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
          role="img"
          aria-label={title}
        >
          <defs>
            <clipPath id={`${clipPrefix}-above`}>
              <rect
                x={PAD_LEFT}
                y={PAD_TOP}
                width={PLOT_WIDTH}
                height={Math.max(0, geometry.zeroY - PAD_TOP)}
              />
            </clipPath>
            <clipPath id={`${clipPrefix}-below`}>
              <rect
                x={PAD_LEFT}
                y={geometry.zeroY}
                width={PLOT_WIDTH}
                height={Math.max(0, PAD_TOP + PLOT_HEIGHT - geometry.zeroY)}
              />
            </clipPath>
          </defs>

          {/* Horizontal grid & Y-axis ticks */}
          {geometry.yTicks.map((tick, idx) => (
            <g key={`y-${idx}`}>
              <line
                x1={PAD_LEFT}
                y1={tick.y}
                x2={PAD_LEFT + PLOT_WIDTH}
                y2={tick.y}
                stroke="#1e293b"
                strokeDasharray="3 3"
              />
              <text
                x={PAD_LEFT - 10}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[11px]"
              >
                {formatCompactCurrency(tick.value)}
              </text>
            </g>
          ))}

          {/* X-axis ticks */}
          {geometry.xTicks.map((tick, idx) => (
            <g key={`x-${idx}`}>
              <line
                x1={tick.x}
                y1={PAD_TOP}
                x2={tick.x}
                y2={PAD_TOP + PLOT_HEIGHT}
                stroke="#1e293b"
                strokeDasharray="3 3"
              />
              <text
                x={tick.x}
                y={PAD_TOP + PLOT_HEIGHT + 20}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[11px]"
              >
                {Math.round(tick.value).toLocaleString("en-IN")}
              </text>
            </g>
          ))}

          {/* Profit & Loss shaded areas */}
          <path
            d={geometry.areaPath}
            fill="#10b981"
            fillOpacity={0.18}
            clipPath={`url(#${clipPrefix}-above)`}
          />
          <path
            d={geometry.areaPath}
            fill="#f43f5e"
            fillOpacity={0.18}
            clipPath={`url(#${clipPrefix}-below)`}
          />

          {/* Zero P&L Reference Line */}
          <line
            x1={PAD_LEFT}
            y1={geometry.zeroY}
            x2={PAD_LEFT + PLOT_WIDTH}
            y2={geometry.zeroY}
            stroke="#64748b"
            strokeWidth="1.25"
            strokeDasharray="5 4"
          />
          <text
            x={PAD_LEFT + 6}
            y={geometry.zeroY - 5}
            className="fill-slate-400 font-mono text-[10px]"
          >
            0 P&amp;L
          </text>

          {/* Spot / ATM Price Marker */}
          {showSpot ? (
            <g>
              <line
                x1={spotX}
                y1={PAD_TOP}
                x2={spotX}
                y2={PAD_TOP + PLOT_HEIGHT}
                stroke="#fbbf24"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <text
                x={spotX}
                y={PAD_TOP - 8}
                textAnchor="middle"
                className="fill-amber-300 font-mono text-[10px] font-semibold"
              >
                Spot {spotPrice}
              </text>
            </g>
          ) : null}

          {/* Breakeven Markers */}
          {breakevens
            .filter((be) => be >= geometry.minX && be <= geometry.maxX)
            .map((be, idx) => {
              const bx = geometry.toSvgX(be);
              return (
                <g key={`be-${idx}`}>
                  <line
                    x1={bx}
                    y1={PAD_TOP}
                    x2={bx}
                    y2={PAD_TOP + PLOT_HEIGHT}
                    stroke="#38bdf8"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                  <circle
                    cx={bx}
                    cy={geometry.zeroY}
                    r={4}
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                  <text
                    x={bx}
                    y={PAD_TOP + PLOT_HEIGHT + 34}
                    textAnchor="middle"
                    className="fill-sky-300 font-mono text-[10px]"
                  >
                    BE {be}
                  </text>
                </g>
              );
            })}

          {/* Payoff Curve Line */}
          <path
            d={geometry.linePath}
            fill="none"
            stroke={lineColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Hover Crosshair */}
          {activePoint ? (
            <g>
              <line
                x1={activePoint.x}
                y1={PAD_TOP}
                x2={activePoint.x}
                y2={PAD_TOP + PLOT_HEIGHT}
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={5}
                fill={activePoint.pnl >= 0 ? "#34d399" : "#fb7185"}
                stroke="#020617"
                strokeWidth="2"
              />
            </g>
          ) : null}
        </svg>
      </div>
    </div>
  );
}
