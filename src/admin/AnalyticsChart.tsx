import React, { useState } from 'react';
import { TimeSeriesPoint } from '../analytics/types';

interface AnalyticsChartProps {
  data: TimeSeriesPoint[];
}

export const AnalyticsChart: React.FC<AnalyticsChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
        No activity recorded in this time range yet.
      </div>
    );
  }

  const width = 680;
  const height = 190;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    4,
    ...data.map((d) => Math.max(d.pageViews, d.events, d.sessions))
  );

  const xAt = (idx: number) =>
    data.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (data.length - 1)) * plotW;

  const yAt = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const linePath = (getter: (d: TimeSeriesPoint) => number) =>
    data
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(getter(d)).toFixed(1)}`)
      .join(' ');

  const areaPath = (getter: (d: TimeSeriesPoint) => number) => {
    const line = linePath(getter);
    const lastX = xAt(data.length - 1).toFixed(1);
    const firstX = xAt(0).toFixed(1);
    const baseY = (padTop + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const yTicks = [0, Math.round(maxVal / 2), maxVal];
  const xLabelStep = Math.max(1, Math.ceil(data.length / 6));
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative">
      <div className="mb-2 flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
            Page Views
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
            Product Events
          </span>
        </div>
        {hovered ? (
          <div className="font-mono text-[11px] font-semibold text-slate-700">
            {hovered.label}: {hovered.pageViews} views · {hovered.sessions} sessions · {hovered.events} events
          </div>
        ) : (
          <div className="text-slate-400">Hover chart to inspect daily metrics</div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-48 w-full overflow-visible"
        role="img"
        aria-label="Daily page views and product events chart"
      >
        <defs>
          <linearGradient id="fresumeViewsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Area & lines */}
        <path d={areaPath((d) => d.pageViews)} fill="url(#fresumeViewsFill)" />
        <path
          d={linePath((d) => d.events)}
          fill="none"
          stroke="#0ea5e9"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d={linePath((d) => d.pageViews)}
          fill="none"
          stroke="#0d9488"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Interactive points & X labels */}
        {data.map((d, i) => {
          const x = xAt(i);
          const yViews = yAt(d.pageViews);
          const isHovered = hoveredIdx === i;
          return (
            <g
              key={d.date}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={x - plotW / Math.max(2, data.length * 2)}
                y={padTop}
                width={plotW / Math.max(1, data.length)}
                height={plotH}
                fill="transparent"
              />
              {isHovered && (
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={padTop + plotH}
                  stroke="#94a3b8"
                  strokeDasharray="2 2"
                />
              )}
              <circle
                cx={x}
                cy={yViews}
                r={isHovered ? 4.5 : 2.5}
                fill="#0d9488"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              {(i % xLabelStep === 0 || i === data.length - 1) && (
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px]"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
