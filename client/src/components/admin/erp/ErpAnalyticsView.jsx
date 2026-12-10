import React, { useMemo, useRef, useState } from 'react';
import {
  ALL_PLATFORMS,
  PLATFORM_COLORS,
  formatErpMoney,
  formatIST,
  getCombinedSalesRecords,
  getISTParts
} from '../../../utils/erpHelpers';
import { CapsulePlatformBarsChart, ChannelDonutChart } from './ErpSvgCharts';

export function ErpAnalyticsView({ invoices = [], websiteOrders = [], currency = '₹' }) {
  const [rangeMode, setRangeMode] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [platformMode, setPlatformMode] = useState('all');
  const [trendMetric, setTrendMetric] = useState('orders');
  const [breakdownDate, setBreakdownDate] = useState('');
  const [breakdownPlatform, setBreakdownPlatform] = useState('all');

  const breakdownRef = useRef(null);
  const topProdRef = useRef(null);
  const channelChartRef = useRef(null);

  const allRecords = useMemo(
    () => getCombinedSalesRecords(invoices, websiteOrders),
    [invoices, websiteOrders]
  );

  const { list, dateFiltered, label } = useMemo(() => {
    const now = Date.now();
    let startMs = 0;
    let endMs = Infinity;
    let rangeLbl = 'All Time';

    if (rangeMode === '24h') {
      startMs = now - 86400000;
      rangeLbl = 'Last 24 Hours';
    } else if (rangeMode === '7d') {
      startMs = now - 86400000 * 7;
      rangeLbl = 'Last 7 Days';
    } else if (rangeMode === '30d') {
      startMs = now - 86400000 * 30;
      rangeLbl = 'Last 30 Days';
    } else if (rangeMode === '90d') {
      startMs = now - 86400000 * 90;
      rangeLbl = 'Last 90 Days';
    } else if (rangeMode === 'custom') {
      if (fromDate) startMs = new Date(`${fromDate}T00:00:00+05:30`).getTime();
      if (toDate) endMs = new Date(`${toDate}T23:59:59+05:30`).getTime();
      rangeLbl = `${fromDate || 'Start'} → ${toDate || 'Now'}`;
    }

    const df = allRecords.filter((rec) => {
      const ts = new Date(rec.date).getTime();
      return ts >= startMs && ts <= endMs;
    });
    const finalList =
      platformMode === 'all' ? df : df.filter((rec) => rec.channel === platformMode);
    return { list: finalList, dateFiltered: df, label: rangeLbl };
  }, [allRecords, rangeMode, fromDate, toDate, platformMode]);

  const totalRev = useMemo(
    () => list.reduce((s, inv) => s + Number(inv.grandTotal || 0), 0),
    [list]
  );
  const totalUnits = useMemo(
    () =>
      list.reduce(
        (s, inv) => s + (inv.items || []).reduce((u, it) => u + Number(it.qty || 0), 0),
        0
      ),
    [list]
  );
  const avgOrder = list.length ? totalRev / list.length : 0;

  const platformStats = useMemo(() => {
    const activePlatforms = platformMode === 'all' ? ALL_PLATFORMS : [platformMode];
    const totalAll = dateFiltered.reduce((s, r) => s + Number(r.grandTotal || 0), 0) || 1;
    return activePlatforms.map((plat) => {
      const recs = dateFiltered.filter((r) => r.channel === plat);
      const rev = recs.reduce((s, r) => s + Number(r.grandTotal || 0), 0);
      const units = recs.reduce(
        (s, r) => s + (r.items || []).reduce((u, it) => u + Number(it.qty || 0), 0),
        0
      );
      return {
        plat,
        color: PLATFORM_COLORS[plat] || '#10b981',
        orders: recs.length,
        rev,
        share: (rev / totalAll) * 100,
        units,
        aov: recs.length ? rev / recs.length : 0
      };
    });
  }, [dateFiltered, platformMode]);

  const topProducts = useMemo(() => {
    const prodMap = {};
    list.forEach((inv) => {
      (inv.items || []).forEach((it) => {
        prodMap[it.name] = (prodMap[it.name] || 0) + Number(it.qty || 0);
      });
    });
    return Object.entries(prodMap).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [list]);

  const breakdownRows = useMemo(() => {
    return list.filter((rec) => {
      if (breakdownDate && getISTParts(rec.date).dateKey !== breakdownDate) return false;
      if (breakdownPlatform !== 'all' && rec.channel !== breakdownPlatform) return false;
      return true;
    });
  }, [list, breakdownDate, breakdownPlatform]);

  const platBadge = platformMode === 'all' ? 'All Platforms' : platformMode;
  const maxTopQ = topProducts.length ? Math.max(1, ...topProducts.map((t) => t[1])) : 1;

  return (
    <div className="erp-view">
      <div className="erp-toolbar erp-card erp-sales-filter-bar">
        <div className="erp-preset-pills">
          {[
            ['24h', 'Last 24h'],
            ['7d', '1 Week'],
            ['30d', '30 Days'],
            ['90d', '90 Days'],
            ['all', 'All Time']
          ].map(([key, txt]) => (
            <button
              key={key}
              type="button"
              className={`erp-preset-pill ${rangeMode === key ? 'active' : ''}`}
              onClick={() => setRangeMode(key)}
            >
              {txt}
            </button>
          ))}
        </div>
        <div className="erp-date-range-inputs">
          <select
            value={platformMode}
            onChange={(e) => setPlatformMode(e.target.value)}
            style={{ width: 'auto', minWidth: 155 }}
          >
            <option value="all">All Platforms</option>
            {ALL_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <label>
            From <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </label>
          <label>
            To <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </label>
          <button
            type="button"
            className="erp-btn erp-btn-secondary erp-btn-sm"
            onClick={() => setRangeMode('custom')}
          >
            Apply
          </button>
        </div>
      </div>

      <div className="erp-kpi-grid">
        <div
          className="erp-kpi-card clickable"
          onClick={() => breakdownRef.current?.scrollIntoView({ behavior: 'smooth' })}
        >
          <div className="erp-kpi-label">Period Revenue</div>
          <div className="erp-kpi-value">{formatErpMoney(totalRev, currency)}</div>
          <div className="erp-kpi-sub">
            {label} • {platBadge}
          </div>
        </div>
        <div
          className="erp-kpi-card clickable"
          onClick={() => breakdownRef.current?.scrollIntoView({ behavior: 'smooth' })}
        >
          <div className="erp-kpi-label">Orders / Dispatches</div>
          <div className="erp-kpi-value">{list.length}</div>
          <div className="erp-kpi-sub">Website + Invoices + Pack &amp; Scan →</div>
        </div>
        <div
          className="erp-kpi-card clickable"
          onClick={() => topProdRef.current?.scrollIntoView({ behavior: 'smooth' })}
        >
          <div className="erp-kpi-label">Bottles / Units Sold</div>
          <div className="erp-kpi-value">{totalUnits}</div>
          <div className="erp-kpi-sub">Total units dispatched →</div>
        </div>
        <div
          className="erp-kpi-card clickable"
          onClick={() => channelChartRef.current?.scrollIntoView({ behavior: 'smooth' })}
        >
          <div className="erp-kpi-label">Avg Order Value</div>
          <div className="erp-kpi-value">{formatErpMoney(avgOrder, currency)}</div>
          <div className="erp-kpi-sub">Per order average →</div>
        </div>
      </div>

      <div className="erp-dashboard-grid">
        <div className="erp-card erp-chart-card-wide">
          <div className="erp-card-header">
            <h3>All Platforms Trend</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div className="erp-preset-pills">
                {[
                  ['orders', 'Orders'],
                  ['revenue', 'Revenue'],
                  ['units', 'Units']
                ].map(([mKey, mLbl]) => (
                  <button
                    key={mKey}
                    type="button"
                    className={`erp-preset-pill ${trendMetric === mKey ? 'active' : ''}`}
                    onClick={() => setTrendMetric(mKey)}
                  >
                    {mLbl}
                  </button>
                ))}
              </div>
              <span className="erp-badge erp-badge-accent">
                {label} • {platBadge}
              </span>
            </div>
          </div>

          <div className="erp-svg-chart-wrap" style={{ marginBottom: 14 }}>
            <CapsulePlatformBarsChart
              records={list}
              visibleStats={platformStats}
              metric={trendMetric}
              currency={currency}
            />
          </div>

          <div className="erp-table-responsive">
            <table className="erp-data-table">
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Revenue</th>
                  <th>Share</th>
                  <th>Orders</th>
                  <th>Units Sold</th>
                  <th>Avg Order Value</th>
                </tr>
              </thead>
              <tbody>
                {[...platformStats]
                  .sort((a, b) => b.rev - a.rev)
                  .map((s) => (
                    <tr key={s.plat}>
                      <td>
                        <span className="erp-legend-dot" style={{ background: s.color }} />
                        <strong>{s.plat}</strong>
                      </td>
                      <td>
                        <strong>{formatErpMoney(s.rev, currency)}</strong>
                      </td>
                      <td>{s.share.toFixed(1)}%</td>
                      <td>{s.orders}</td>
                      <td>{s.units}</td>
                      <td>{formatErpMoney(s.aov, currency)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="erp-card" ref={channelChartRef}>
          <div className="erp-card-header">
            <h3>Sales by Channel</h3>
          </div>
          <div className="erp-svg-chart-wrap">
            <ChannelDonutChart records={list} currency={currency} />
          </div>
        </div>

        <div className="erp-card" ref={topProdRef}>
          <div className="erp-card-header">
            <h3>Top Selling Fragrances</h3>
          </div>
          <div className="erp-channel-bars">
            {topProducts.length ? (
              topProducts.map(([name, qty]) => (
                <div key={name}>
                  <div className="erp-bar-item-head">
                    <span>{name}</span>
                    <strong>{qty} sold</strong>
                  </div>
                  <div className="erp-bar-track">
                    <div
                      className="erp-bar-fill"
                      style={{ width: `${Math.round((qty / maxTopQ) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="erp-empty-state">No products sold in this range.</div>
            )}
          </div>
        </div>

        <div className="erp-card erp-chart-card-wide" ref={breakdownRef}>
          <div className="erp-card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3>Synced Website Orders, Invoices &amp; Pack Dispatches</h3>
              <span className="erp-hint">{breakdownRows.length} records</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="date"
                value={breakdownDate}
                onChange={(e) => setBreakdownDate(e.target.value)}
                style={{ width: 'auto' }}
              />
              <select
                value={breakdownPlatform}
                onChange={(e) => setBreakdownPlatform(e.target.value)}
                style={{ width: 'auto', minWidth: 155 }}
              >
                <option value="all">All Platforms</option>
                {ALL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="erp-btn erp-btn-ghost erp-btn-sm"
                onClick={() => {
                  setBreakdownDate('');
                  setBreakdownPlatform('all');
                }}
              >
                Reset
              </button>
            </div>
          </div>

          <div className="erp-table-responsive">
            <table className="erp-data-table">
              <thead>
                <tr>
                  <th>Time (IST)</th>
                  <th>Source</th>
                  <th>Channel / Ref</th>
                  <th>Items</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {breakdownRows.length ? (
                  breakdownRows.map((rec, idx) => (
                    <tr key={`${rec.id}-${idx}`}>
                      <td className="erp-hint">{formatIST(rec.date)}</td>
                      <td>
                        <span
                          className={`erp-badge ${
                            rec.source === 'Pack & Scan'
                              ? 'erp-badge-success'
                              : 'erp-badge-accent'
                          }`}
                        >
                          {rec.source}
                        </span>
                      </td>
                      <td>
                        <strong>{rec.channel}</strong>{' '}
                        {rec.orderRef ? <span className="erp-mono erp-hint">({rec.orderRef})</span> : null}
                      </td>
                      <td>{(rec.items || []).map((i) => `${i.name} ×${i.qty}`).join(', ')}</td>
                      <td>
                        <strong>{formatErpMoney(rec.grandTotal, currency)}</strong>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5}>
                      <div className="erp-empty-state">No orders or dispatches match this filter.</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
