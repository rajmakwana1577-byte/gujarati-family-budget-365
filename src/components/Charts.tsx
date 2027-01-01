import React, { useState } from 'react';
import { formatINR, formatINRCompact } from '../utils/format';

export interface DonutDatum {
  category: string;
  amount: number;
  color: string;
  percent: number;
}

export const CategoryDonutChart: React.FC<{
  data: DonutDatum[];
  total: number;
  hideBalance: boolean;
}> = ({ data, total, hideBalance }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const size = 152;
  const stroke = 22;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  if (data.length === 0 || total <= 0) {
    return (
      <div className="empty-state" style={{ padding: '18px 14px' }}>
        <div className="empty-state-title">આ મહિને હજુ ખર્ચ નોંધાયો નથી</div>
        <div style={{ fontSize: 12 }}>ખર્ચ ઉમેરતાં જ કેટેગરી મુજબ ચાર્ટ દેખાશે.</div>
      </div>
    );
  }

  let offsetAcc = 0;
  const visible = data.slice(0, 6);
  const activeItem = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className="donut-wrap">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ flexShrink: 0 }}
        role="img"
        aria-label="ખર્ચ કેટેગરી ડોનટ ચાર્ટ"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--bg-surface-elevated)"
          strokeWidth={stroke}
        />
        {data.map((slice, idx) => {
          const frac = slice.amount / total;
          const dash = Math.max(0, frac * circ - 1.5);
          const curOffset = -offsetAcc * circ;
          offsetAcc += frac;
          const isActive = activeIdx === idx;
          return (
            <circle
              key={slice.category}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={slice.color}
              strokeWidth={isActive ? stroke + 4 : stroke}
              strokeDasharray={`${dash} ${circ}`}
              strokeDashoffset={curOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ cursor: 'pointer', transition: 'stroke-width 180ms ease' }}
              onClick={() => setActiveIdx(isActive ? null : idx)}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
            />
          );
        })}
        <text
          x={size / 2}
          y={size / 2 - 7}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="10.5"
          fontWeight="600"
        >
          {activeItem ? activeItem.category.slice(0, 12) : 'કુલ ખર્ચ'}
        </text>
        <text
          x={size / 2}
          y={size / 2 + 12}
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize="13.5"
          fontWeight="700"
          className="num"
        >
          {formatINRCompact(activeItem ? activeItem.amount : total, hideBalance)}
        </text>
      </svg>

      <div className="chart-legend">
        {visible.map((item, idx) => (
          <button
            key={item.category}
            type="button"
            className="chart-legend-item"
            style={{
              textAlign: 'left',
              padding: '3px 4px',
              borderRadius: 6,
              backgroundColor: activeIdx === idx ? 'var(--bg-surface-soft)' : 'transparent',
            }}
            onClick={() => setActiveIdx(activeIdx === idx ? null : idx)}
          >
            <span className="legend-left">
              <span className="legend-dot" style={{ backgroundColor: item.color }} />
              <span className="legend-name">{item.category}</span>
            </span>
            <span className="num" style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 11.5 }}>
              {formatINR(item.amount, hideBalance)}
            </span>
          </button>
        ))}
        {data.length > 6 && (
          <div style={{ fontSize: 11, color: 'var(--text-muted)', paddingLeft: 4 }}>
            + અન્ય {data.length - 6} કેટેગરી
          </div>
        )}
      </div>
    </div>
  );
};

export interface BarDatum {
  label: string;
  income: number;
  expense: number;
}

export const IncomeExpenseBarChart: React.FC<{
  data: BarDatum[];
  hideBalance: boolean;
}> = ({ data, hideBalance }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const hasAny = data.some((d) => d.income > 0 || d.expense > 0);

  if (!hasAny) {
    return (
      <div className="empty-state" style={{ padding: '18px 14px' }}>
        <div className="empty-state-title">સરખામણી માટે ડેટા નથી</div>
        <div style={{ fontSize: 12 }}>આવક અને ખર્ચ નોંધતાં જ ચાર્ટ અપડેટ થશે.</div>
      </div>
    );
  }

  const W = 340;
  const H = 170;
  const padL = 8;
  const padR = 8;
  const padT = 14;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const groupW = plotW / data.length;
  const barW = Math.min(18, Math.max(5, groupW * 0.34));

  const sel = selected !== null ? data[selected] : null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 12, fontSize: 11.5, color: 'var(--text-secondary)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span className="legend-dot" style={{ backgroundColor: '#159C79' }} />
            આવક
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span className="legend-dot" style={{ backgroundColor: '#D65D72' }} />
            ખર્ચ
          </span>
        </div>
        {sel && (
          <div style={{ fontSize: 11.5, color: 'var(--champagne-gold)', fontWeight: 600 }} className="num">
            {sel.label}: +{formatINRCompact(sel.income, hideBalance)} / −{formatINRCompact(sel.expense, hideBalance)}
          </div>
        )}
      </div>

      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="આવક વિરુદ્ધ ખર્ચ ચાર્ટ">
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH - t * plotH;
          return (
            <line
              key={t}
              x1={padL}
              x2={W - padR}
              y1={y}
              y2={y}
              stroke="var(--border-neutral)"
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
          );
        })}
        {data.map((d, i) => {
          const cx = padL + i * groupW + groupW / 2;
          const incH = (d.income / maxVal) * plotH;
          const expH = (d.expense / maxVal) * plotH;
          const isSel = selected === i;
          return (
            <g
              key={d.label}
              style={{ cursor: 'pointer' }}
              onClick={() => setSelected(isSel ? null : i)}
              onMouseEnter={() => setSelected(i)}
              onMouseLeave={() => setSelected(null)}
            >
              {isSel && (
                <rect
                  x={padL + i * groupW + 1}
                  y={padT - 4}
                  width={groupW - 2}
                  height={plotH + 4}
                  rx={6}
                  fill="var(--gold-bg)"
                />
              )}
              <rect
                x={cx - barW - 1.5}
                y={padT + plotH - incH}
                width={barW}
                height={Math.max(incH, d.income > 0 ? 2 : 0)}
                rx={3}
                fill="#159C79"
              />
              <rect
                x={cx + 1.5}
                y={padT + plotH - expH}
                width={barW}
                height={Math.max(expH, d.expense > 0 ? 2 : 0)}
                rx={3}
                fill="#D65D72"
              />
              <text
                x={cx}
                y={H - 8}
                textAnchor="middle"
                fill={isSel ? 'var(--champagne-gold)' : 'var(--text-muted)'}
                fontSize={data.length > 6 ? '8.5' : '10'}
                fontWeight={isSel ? '700' : '500'}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export interface TrendDatum {
  label: string;
  savings: number;
}

export const SavingsTrendChart: React.FC<{
  data: TrendDatum[];
  hideBalance: boolean;
}> = ({ data, hideBalance }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const hasAny = data.some((d) => d.savings !== 0);

  if (!hasAny) {
    return (
      <div className="empty-state" style={{ padding: '18px 14px' }}>
        <div className="empty-state-title">વાર્ષિક બચત ટ્રેન્ડ</div>
        <div style={{ fontSize: 12 }}>મહિના મુજબ આવક અને ખર્ચ નોંધતાં બચત રેખા દેખાશે.</div>
      </div>
    );
  }

  const W = 340;
  const H = 165;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vals = data.map((d) => d.savings);
  const minV = Math.min(0, ...vals);
  const maxV = Math.max(1, ...vals);
  const range = maxV - minV || 1;

  const pts = data.map((d, i) => ({
    x: padL + (i / Math.max(1, data.length - 1)) * plotW,
    y: padT + plotH - ((d.savings - minV) / range) * plotH,
    ...d,
  }));

  const zeroY = padT + plotH - ((0 - minV) / range) * plotH;
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${zeroY.toFixed(1)} L${pts[0].x.toFixed(1)},${zeroY.toFixed(1)} Z`;

  const active = hoverIdx !== null ? pts[hoverIdx] : null;

  return (
    <div>
      {active && (
        <div style={{ fontSize: 12, fontWeight: 700, color: active.savings >= 0 ? 'var(--emerald-green)' : 'var(--expense-rose)', marginBottom: 4 }} className="num">
          {active.label}: {formatINR(active.savings, hideBalance)}
        </div>
      )}
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="વાર્ષિક બચત ટ્રેન્ડ ચાર્ટ">
        <defs>
          <linearGradient id="savingsGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C9A66B" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#C9A66B" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={padL} x2={W - padR} y1={zeroY} y2={zeroY} stroke="var(--border-neutral)" strokeDasharray="3 3" />
        <path d={areaPath} fill="url(#savingsGrad)" />
        <path d={linePath} fill="none" stroke="#C9A66B" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, idx) => (
          <g
            key={p.label}
            style={{ cursor: 'pointer' }}
            onClick={() => setHoverIdx(hoverIdx === idx ? null : idx)}
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <circle cx={p.x} cy={p.y} r={hoverIdx === idx ? 5.5 : 3.2} fill={p.savings >= 0 ? '#159C79' : '#D65D72'} stroke="#101C30" strokeWidth="1.4" />
            <text
              x={p.x}
              y={H - 8}
              textAnchor="middle"
              fill={hoverIdx === idx ? 'var(--champagne-gold)' : 'var(--text-muted)'}
              fontSize="8.5"
              fontWeight={hoverIdx === idx ? '700' : '500'}
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
