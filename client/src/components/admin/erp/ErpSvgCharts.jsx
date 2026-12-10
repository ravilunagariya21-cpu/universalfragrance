import React from 'react';
import { ALL_PLATFORMS, PLATFORM_COLORS, formatErpMoney, getISTParts } from '../../../utils/erpHelpers';

function buildSmoothPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function SmoothWaveChart({ entries }) {
  if (!entries.length) {
    return <div className="erp-empty-state">No sales data to plot yet.</div>;
  }

  const padded =
    entries.length === 1
      ? [
          ['Start', entries[0][1] * 0.45],
          ['Prev', entries[0][1] * 0.72],
          entries[0],
          ['Proj', entries[0][1] * 0.88]
        ]
      : entries;

  const W = 680;
  const H = 200;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(1, ...padded.map((e) => e[1])) * 1.15;

  const pts1 = padded.map(([, val], i) => ({
    x: padL + (i / Math.max(1, padded.length - 1)) * plotW,
    y: padT + plotH - (val / maxVal) * plotH
  }));
  const avg = padded.reduce((s, e) => s + e[1], 0) / padded.length;
  const pts2 = padded.map(([, val], i) => {
    const smoothVal = val * 0.55 + avg * 0.45 + Math.sin(i * 1.3) * (avg * 0.14);
    return {
      x: padL + (i / Math.max(1, padded.length - 1)) * plotW,
      y: padT + plotH - (Math.max(0, smoothVal) / maxVal) * plotH
    };
  });

  const path1 = buildSmoothPath(pts1);
  const path2 = buildSmoothPath(pts2);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenue Wave Chart">
      <defs>
        <linearGradient id="erpWaveAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9CAF88" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#9CAF88" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => {
        const y = Number((padT + plotH - f * plotH).toFixed(1));
        return (
          <line
            key={f}
            x1={padL}
            y1={y}
            x2={W - padR}
            y2={y}
            stroke="var(--border)"
            strokeDasharray="3 4"
          />
        );
      })}
      <text x={padL - 8} y={padT + 8} textAnchor="end" fontSize="10" fill="var(--text-muted)">
        {Math.round(maxVal)}
      </text>
      <text x={padL - 8} y={padT + plotH} textAnchor="end" fontSize="10" fill="var(--text-muted)">
        0
      </text>
      <path
        d={`${path1} L ${pts1[pts1.length - 1].x.toFixed(1)} ${padT + plotH} L ${pts1[0].x.toFixed(1)} ${padT + plotH} Z`}
        fill="url(#erpWaveAreaGrad)"
      />
      <path d={path2} fill="none" stroke="#9CAF88" strokeWidth="2.6" strokeLinecap="round" />
      <path d={path1} fill="none" stroke="var(--accent)" strokeWidth="2.8" strokeLinecap="round" />
      {pts1.map((p, idx) => (
        <circle
          key={idx}
          cx={p.x.toFixed(1)}
          cy={p.y.toFixed(1)}
          r="3.5"
          fill="var(--bg-card)"
          stroke="var(--accent)"
          strokeWidth="2"
        />
      ))}
      {padded.map(([lbl], i) => {
        const x = (padL + (i / Math.max(1, padded.length - 1)) * plotW).toFixed(1);
        return (
          <text key={`${lbl}-${i}`} x={x} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
            {lbl}
          </text>
        );
      })}
    </svg>
  );
}

export function SlimBarsChart({ entries }) {
  if (!entries.length) {
    return <div className="erp-empty-state">No activity data.</div>;
  }
  const W = 320;
  const H = 175;
  const padL = 36;
  const padR = 12;
  const padT = 14;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(1, ...entries.map((e) => e[1]));
  const step = plotW / entries.length;
  const barW = 12;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Activity Bar Chart">
      <defs>
        <linearGradient id="erpSlimBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8412C" />
          <stop offset="100%" stopColor="#9CAF88" />
        </linearGradient>
      </defs>
      <text x={padL - 6} y={padT + 8} textAnchor="end" fontSize="10" fill="var(--text-muted)">
        {Math.round(maxVal)}
      </text>
      <text x={padL - 6} y={padT + plotH} textAnchor="end" fontSize="10" fill="var(--text-muted)">
        0
      </text>
      {entries.map(([lbl, val], i) => {
        const cx = padL + step * i + step / 2;
        const barH = Math.max(6, (val / maxVal) * plotH);
        const y = padT + plotH - barH;
        const shortLbl = String(lbl).split(' ')[0].slice(0, 7);
        return (
          <g key={`${lbl}-${i}`}>
            <rect
              x={(cx - barW / 2).toFixed(1)}
              y={padT}
              width={barW}
              height={plotH}
              rx="6"
              fill="var(--bg-elevated)"
            />
            <rect
              x={(cx - barW / 2).toFixed(1)}
              y={y.toFixed(1)}
              width={barW}
              height={barH.toFixed(1)}
              rx="6"
              fill="url(#erpSlimBarGrad)"
            />
            <text x={cx.toFixed(1)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
              {shortLbl}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function ChannelDonutChart({ records, currency = '₹' }) {
  if (!records.length) {
    return <div className="erp-empty-state">No channel data in this range.</div>;
  }

  const chanMap = {};
  records.forEach((rec) => {
    chanMap[rec.channel] = (chanMap[rec.channel] || 0) + Number(rec.grandTotal || 0);
  });
  const entries = Object.entries(chanMap).sort((a, b) => b[1] - a[1]);
  const topEntries = entries.slice(0, 5);
  const total = entries.reduce((s, e) => s + e[1], 0) || 1;
  const palette = ['#8b5cf6', '#10b981', '#3b82f6', '#f59e0b', '#ec4899'];

  const cx = 75;
  const cy = 75;
  const maxR = 62;
  const stepR = topEntries.length > 3 ? 10.5 : 14;
  const ringW = topEntries.length > 3 ? 7.5 : 10;

  return (
    <div className="erp-donut-layout">
      <svg viewBox="0 0 150 150" style={{ width: 150, height: 150, flexShrink: 0 }} role="img" aria-label="Channel Rings">
        {topEntries.map(([ch, val], idx) => {
          const color = PLATFORM_COLORS[ch] || palette[idx % palette.length];
          const r = maxR - idx * stepR;
          const circ = 2 * Math.PI * r;
          const frac = val / total;
          const dash = Math.max(4, frac * circ);
          return (
            <g key={ch}>
              <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--bg-elevated)" strokeWidth={ringW} />
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={ringW}
                strokeLinecap="round"
                strokeDasharray={`${dash.toFixed(2)} ${circ.toFixed(2)}`}
                transform={`rotate(-90 ${cx} ${cy})`}
              />
            </g>
          );
        })}
      </svg>
      <div className="erp-donut-legend">
        {topEntries.map(([ch, val], idx) => {
          const color = PLATFORM_COLORS[ch] || palette[idx % palette.length];
          const frac = val / total;
          return (
            <div key={ch} className="erp-legend-row">
              <span>
                <span className="erp-legend-dot" style={{ background: color }} />
                {ch}
              </span>
              <strong>
                {Math.round(frac * 100)}% ({formatErpMoney(val, currency)})
              </strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CapsulePlatformBarsChart({ records, visibleStats, metric = 'orders', currency = '₹' }) {
  if (!visibleStats.length) {
    return <div className="erp-empty-state">Select a platform to compare.</div>;
  }

  const sorted = [...visibleStats].sort((a, b) => {
    const va = metric === 'orders' ? a.orders : metric === 'units' ? a.units : a.rev;
    const vb = metric === 'orders' ? b.orders : metric === 'units' ? b.units : b.rev;
    return vb - va;
  });

  const maxVal = Math.max(
    1,
    ...sorted.map((s) => (metric === 'orders' ? s.orders : metric === 'units' ? s.units : s.rev))
  );

  const rowH = 34;
  const padT = 10;
  const padB = 34;
  const W = 720;
  const H = padT + sorted.length * rowH + padB;
  const leftW = 92;
  const rightW = 148;
  const barX = leftW + 12;
  const barMaxW = W - leftW - rightW - 24;

  const dateSet = new Set();
  records.forEach((r) => dateSet.add(getISTParts(r.date).dateKey));
  const dates = [...dateSet].sort();
  const bottomDates = (dates.length ? dates : [getISTParts(new Date()).dateKey]).slice(-6);
  const axisY = padT + sorted.length * rowH + 14;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Platform Capsule Bar Chart">
      {sorted.map((s, i) => {
        const val = metric === 'orders' ? s.orders : metric === 'units' ? s.units : s.rev;
        const labelLeft =
          metric === 'orders'
            ? `${s.orders} ${s.orders === 1 ? 'order' : 'orders'}`
            : metric === 'units'
            ? `${s.units} btl`
            : formatErpMoney(s.rev, currency);
        const yCenter = padT + i * rowH + rowH / 2;
        const trackH = 20;
        const trackY = yCenter - trackH / 2;
        const fillH = 14;
        const fillY = yCenter - fillH / 2;
        const fillW = val > 0 ? Math.max(16, (val / maxVal) * (barMaxW - 8)) : 0;

        return (
          <g key={s.plat}>
            <text x={leftW} y={yCenter + 4} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--text)">
              {labelLeft}
            </text>
            <rect
              x={barX}
              y={trackY}
              width={barMaxW}
              height={trackH}
              rx={trackH / 2}
              fill="var(--bg-input)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            {fillW > 0 && (
              <rect
                x={barX + 4}
                y={fillY}
                width={fillW.toFixed(1)}
                height={fillH}
                rx={fillH / 2}
                fill={s.color || PLATFORM_COLORS[s.plat] || '#10b981'}
              />
            )}
            <text x={barX + barMaxW + 14} y={yCenter + 4} textAnchor="start" fontSize="12" fontWeight="600" fill="var(--text)">
              {s.plat}
            </text>
          </g>
        );
      })}
      <line x1={barX} y1={axisY - 4} x2={barX + barMaxW} y2={axisY - 4} stroke="var(--border)" strokeDasharray="3 4" />
      {bottomDates.map((d, idx, arr) => {
        const x = arr.length === 1 ? barX + barMaxW / 2 : barX + (idx / (arr.length - 1)) * barMaxW;
        return (
          <text key={d} x={x.toFixed(1)} y={axisY + 12} textAnchor="middle" fontSize="11" fill="var(--text-muted)">
            {d} (IST)
          </text>
        );
      })}
    </svg>
  );
}

export { ALL_PLATFORMS, PLATFORM_COLORS };
