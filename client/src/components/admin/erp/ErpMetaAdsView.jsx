import React, { useEffect, useMemo, useState } from 'react';
import { formatErpMoney, formatIST } from '../../../utils/erpHelpers';
import { SlimBarsChart, SmoothWaveChart } from './ErpSvgCharts';

const PRESET_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7d', label: 'Last 7 Days' },
  { id: 'last_30d', label: 'Last 30 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'maximum', label: 'Lifetime' }
];

function getPresetLabel(id) {
  return PRESET_OPTIONS.find((p) => p.id === id)?.label || 'Last 7 Days';
}

function getStatusPillClass(status) {
  switch (String(status || '').toUpperCase()) {
    case 'ACTIVE':
      return 'erp-badge erp-badge-success';
    case 'PAUSED':
    case 'CAMPAIGN_PAUSED':
      return 'erp-badge erp-badge-warning';
    case 'ARCHIVED':
    case 'DELETED':
      return 'erp-badge erp-badge-danger';
    default:
      return 'erp-badge erp-badge-accent';
  }
}

export function ErpMetaAdsView({
  metaConfig = {},
  metaData = null,
  metaPreset = 'last_7d',
  metaLoading = false,
  autoRefreshEnabled = true,
  websiteOrders = [],
  currency = '₹',
  token,
  onSelectPreset,
  onRefreshMeta,
  showToast
}) {
  const [adAccountId, setAdAccountId] = useState(metaConfig.ad_account_id || '');
  const [accessToken, setAccessToken] = useState('');
  const [pixelId, setPixelId] = useState(metaConfig.pixel_id || '');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [chartMetric, setChartMetric] = useState('spend');

  useEffect(() => {
    setAdAccountId(metaConfig.ad_account_id || '');
    setPixelId(metaConfig.pixel_id || '');
  }, [metaConfig.ad_account_id, metaConfig.pixel_id]);

  const adCurrency =
    metaData?.account?.currency === 'USD'
      ? '$'
      : metaData?.account?.currency === 'INR' || !metaData?.account?.currency
      ? currency || '₹'
      : `${metaData.account.currency} `;

  const today = metaData?.today || {
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    ctr: 0,
    cpc: 0,
    cpm: 0,
    purchases: 0,
    purchaseValue: 0,
    roas: 0,
    costPerPurchase: 0
  };
  const range = metaData?.range || today;
  const campaigns = Array.isArray(metaData?.campaigns) ? metaData.campaigns : [];
  const daily = Array.isArray(metaData?.daily) ? metaData.daily : [];

  const waveEntries = useMemo(
    () =>
      daily.map((d) => [
        d.label || d.date,
        chartMetric === 'clicks'
          ? Number(d.clicks || 0)
          : chartMetric === 'impressions'
          ? Number(d.impressions || 0)
          : chartMetric === 'purchases'
          ? Number(d.purchases || 0)
          : Number(d.spend || 0)
      ]),
    [daily, chartMetric]
  );

  const barEntries = useMemo(() => {
    if (campaigns.length > 0) {
      return campaigns
        .slice(0, 6)
        .map((c) => [c.name, chartMetric === 'clicks' ? Number(c.clicks || 0) : Number(c.spend || 0)]);
    }
    return daily.slice(-7).map((d) => [d.label || d.date, Number(d.clicks || 0)]);
  }, [campaigns, daily, chartMetric]);

  const websiteSalesInRange = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    let minMs = 0;
    let maxMs = Infinity;

    if (metaPreset === 'today') {
      minMs = startOfToday.getTime();
    } else if (metaPreset === 'yesterday') {
      minMs = startOfToday.getTime() - 86400000;
      maxMs = startOfToday.getTime();
    } else if (metaPreset === 'last_7d') {
      minMs = now - 7 * 86400000;
    } else if (metaPreset === 'last_14d') {
      minMs = now - 14 * 86400000;
    } else if (metaPreset === 'last_30d') {
      minMs = now - 30 * 86400000;
    } else if (metaPreset === 'this_month') {
      const m = new Date();
      m.setDate(1);
      m.setHours(0, 0, 0, 0);
      minMs = m.getTime();
    }

    const active = websiteOrders.filter((o) => {
      if (String(o.orderStatus || '').toLowerCase() === 'cancelled') return false;
      const t = new Date(o.date).getTime();
      return t >= minMs && t < maxMs;
    });
    return {
      count: active.length,
      revenue: active.reduce((s, o) => s + Number(o.grandTotal || 0), 0)
    };
  }, [websiteOrders, metaPreset]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!adAccountId.trim()) {
      showToast('Please enter your Meta Ad Account ID (act_...).');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/meta-ads/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ad_account_id: adAccountId.trim(),
          pixel_id: pixelId.trim(),
          ...(accessToken.trim() ? { access_token: accessToken.trim() } : {})
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save Meta Ads settings');
      setAccessToken('');
      showToast('Meta Ads settings saved! Syncing live insights...');
      await onRefreshMeta(metaPreset);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/admin/meta-ads/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ad_account_id: adAccountId.trim() || metaConfig.ad_account_id,
          ...(accessToken.trim() ? { access_token: accessToken.trim() } : {})
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Meta Ads connection failed');
      showToast(data.message || 'Connected cleanly to Meta Ads!');
      await onRefreshMeta(metaPreset);
    } catch (err) {
      showToast(err.message);
    } finally {
      setTesting(false);
    }
  };

  const handleClearToken = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/meta-ads/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ clear_token: true })
      });
      if (!res.ok) throw new Error('Could not disconnect Meta Ads token');
      setAccessToken('');
      showToast('Meta Ads access token cleared');
      await onRefreshMeta(metaPreset);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const funnelStages = useMemo(() => {
    const impr = Number(range.impressions || 0);
    const reach = Number(range.reach || 0);
    const clicks = Number(range.clicks || 0);
    const purchases = Number(range.purchases || 0);
    const base = Math.max(impr, reach, clicks, purchases, 1);
    return [
      {
        label: '1. Ad Views (Impressions)',
        value: impr.toLocaleString('en-IN'),
        pct: impr > 0 ? 100 : 0,
        sub: `CPM ${formatErpMoney(range.cpm || 0, adCurrency)}`,
        color: '#9CAF88'
      },
      {
        label: '2. Unique People Reached',
        value: reach.toLocaleString('en-IN'),
        pct: impr > 0 ? Math.min(100, Math.round((reach / base) * 100)) : 0,
        sub: impr > 0 ? `${((reach / Math.max(impr, 1)) * 100).toFixed(1)}% of views` : 'Awaiting Meta sync',
        color: '#6E855D'
      },
      {
        label: '3. Link Clicks & Traffic',
        value: clicks.toLocaleString('en-IN'),
        pct: impr > 0 ? Math.max(clicks > 0 ? 8 : 0, Math.min(100, Math.round((clicks / base) * 100))) : 0,
        sub: `CTR ${range.ctr || 0}% • CPC ${formatErpMoney(range.cpc || 0, adCurrency)}`,
        color: '#E8412C'
      },
      {
        label: '4. Website Purchases (Conversions)',
        value: String(purchases),
        pct: impr > 0 ? Math.max(purchases > 0 ? 6 : 0, Math.min(100, Math.round((purchases / base) * 100))) : 0,
        sub: `ROAS ${range.roas || 0}x • Tracked ${formatErpMoney(range.purchaseValue || 0, adCurrency)}`,
        color: '#C93320'
      }
    ];
  }, [range, adCurrency]);

  const maxCampaignSpend = useMemo(
    () => Math.max(1, ...campaigns.map((c) => Number(c.spend || 0))),
    [campaigns]
  );

  return (
    <div className="erp-view" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filter & Sync Toolbar */}
      <div className="erp-card">
        <div className="erp-sales-filter-bar">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>Meta Marketing Graphical Hub</strong>
              {metaData?.connected && !metaData?.error ? (
                <span className="erp-badge erp-badge-success">
                  ● Live · {metaData?.account?.name || metaData.ad_account_id}
                </span>
              ) : metaData?.error ? (
                <span className="erp-badge erp-badge-danger">API Error — Check Token</span>
              ) : (
                <span className="erp-badge erp-badge-warning">Not Connected Yet</span>
              )}
              {autoRefreshEnabled && (
                <span className="erp-badge erp-badge-accent">↻ Auto-Sync 5s</span>
              )}
              {metaData?.last_synced_at && (
                <span className="erp-hint">Synced: {formatIST(metaData.last_synced_at)}</span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="erp-preset-pills">
              {PRESET_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`erp-preset-pill ${metaPreset === p.id ? 'active' : ''}`}
                  onClick={() => onSelectPreset(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={metaLoading}
              className="erp-btn erp-btn-secondary erp-btn-sm"
              onClick={() => onRefreshMeta(metaPreset)}
            >
              {metaLoading ? 'Syncing...' : '↻ Refresh Live'}
            </button>
          </div>
        </div>

        {metaData?.error && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(232, 65, 44, 0.08)',
              border: '1px solid rgba(232, 65, 44, 0.35)',
              fontSize: 12.5,
              color: 'var(--danger)'
            }}
          >
            <strong>Meta API Error:</strong> {metaData.error}
          </div>
        )}
      </div>

      {/* Live Meta Ads KPI Cards (3x2 Desktop / 2x3 Tablet & Wide Mobile) */}
      <div className="erp-meta-kpis">
        <div className="erp-card erp-kpi-card">
          <div className="erp-kpi-label">Today&apos;s Ad Spend (आज का खर्चा)</div>
          <div className="erp-kpi-value" style={{ color: 'var(--accent)' }}>
            {formatErpMoney(today.spend, adCurrency)}
          </div>
          <div className="erp-hint">
            {today.impressions.toLocaleString('en-IN')} views • {today.clicks.toLocaleString('en-IN')} clicks
          </div>
        </div>

        <div className="erp-card erp-kpi-card">
          <div className="erp-kpi-label">{getPresetLabel(metaPreset)} Spend (कुल खर्चा)</div>
          <div className="erp-kpi-value">{formatErpMoney(range.spend, adCurrency)}</div>
          <div className="erp-hint">
            {metaData?.account?.lifetimeSpent > 0
              ? `Account Lifetime: ${formatErpMoney(metaData.account.lifetimeSpent, adCurrency)}`
              : 'Selected period total ad spend'}
          </div>
        </div>

        <div className="erp-card erp-kpi-card">
          <div className="erp-kpi-label">Ad Views / Impressions</div>
          <div className="erp-kpi-value">{range.impressions.toLocaleString('en-IN')}</div>
          <div className="erp-hint">
            Reach: {range.reach.toLocaleString('en-IN')} • CPM: {formatErpMoney(range.cpm, adCurrency)}
          </div>
        </div>

        <div className="erp-card erp-kpi-card">
          <div className="erp-kpi-label">Ad Clicks &amp; CTR</div>
          <div className="erp-kpi-value">{range.clicks.toLocaleString('en-IN')}</div>
          <div className="erp-hint">
            CTR: <strong>{range.ctr}%</strong> • CPC: <strong>{formatErpMoney(range.cpc, adCurrency)}</strong>
          </div>
        </div>

        <div className="erp-card erp-kpi-card">
          <div className="erp-kpi-label">Meta Purchases &amp; ROAS</div>
          <div className="erp-kpi-value">
            {range.purchases} ({range.roas}x)
          </div>
          <div className="erp-hint">
            Tracked Value: {formatErpMoney(range.purchaseValue, adCurrency)}
            {range.purchases > 0 ? ` • CPA: ${formatErpMoney(range.costPerPurchase, adCurrency)}` : ''}
          </div>
        </div>

        <div className="erp-card erp-kpi-card">
          <div className="erp-kpi-label">Store Sales ({getPresetLabel(metaPreset)})</div>
          <div className="erp-kpi-value">{formatErpMoney(websiteSalesInRange.revenue, currency)}</div>
          <div className="erp-hint">
            {websiteSalesInRange.count} website orders • Net vs Ad Spend:{' '}
            <strong>{formatErpMoney(websiteSalesInRange.revenue - range.spend, currency)}</strong>
          </div>
        </div>
      </div>

      {/* Daily Trend Charts + Graphical Ad Funnel */}
      <div className="erp-meta-charts-row">
        <div className="erp-card">
          <div className="erp-card-header" style={{ flexWrap: 'wrap' }}>
            <h3>Daily Meta Ads Graph ({getPresetLabel(metaPreset)})</h3>
            <div className="erp-preset-pills">
              {[
                { id: 'spend', label: 'Spend' },
                { id: 'impressions', label: 'Views' },
                { id: 'clicks', label: 'Clicks' },
                { id: 'purchases', label: 'Purchases' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`erp-preset-pill ${chartMetric === m.id ? 'active' : ''}`}
                  onClick={() => setChartMetric(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="erp-svg-chart-wrap">
            {waveEntries.length ? (
              <SmoothWaveChart entries={waveEntries} />
            ) : (
              <div className="erp-empty-state">
                {metaData?.connected
                  ? 'No daily Meta Ads activity recorded for this range yet.'
                  : 'Connect your Meta Ads account below to plot daily Spend, Views, Clicks & Purchases waves.'}
              </div>
            )}
          </div>
        </div>

        <div className="erp-card">
          <div className="erp-card-header">
            <h3>Ad Funnel &amp; Efficiency</h3>
            <span className="erp-ref-pill-tag">{metaData?.connected ? 'Live Funnel' : 'Ready'}</span>
          </div>
          <div className="erp-funnel-list">
            {funnelStages.map((stage) => (
              <div key={stage.label} className="erp-funnel-row">
                <div className="erp-funnel-head">
                  <strong>{stage.label}</strong>
                  <span style={{ fontWeight: 800 }}>{stage.value}</span>
                </div>
                <div className="erp-funnel-track">
                  <div
                    className="erp-funnel-fill"
                    style={{ width: `${stage.pct}%`, background: stage.color }}
                  />
                </div>
                <div className="erp-hint" style={{ fontSize: 11, marginTop: 4 }}>
                  {stage.sub}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Campaign Graphical Bars & Spend vs Store Revenue */}
      <div className="erp-dashboard-grid">
        <div className="erp-card">
          <div className="erp-card-header">
            <h3>{campaigns.length > 0 ? 'Campaign Spend Comparison' : 'Recent Daily Clicks Graph'}</h3>
            <span className="erp-ref-pill-tag">{metaData?.connected ? 'Meta API' : 'Pending'}</span>
          </div>
          <div className="erp-svg-chart-wrap">
            {barEntries.length ? (
              <SlimBarsChart entries={barEntries} />
            ) : (
              <div className="erp-empty-state">
                Campaign &amp; daily click bar graph appears here once connected.
              </div>
            )}
          </div>
        </div>

        <div className="erp-card">
          <div className="erp-card-header">
            <h3>Spend vs Store Sales Ratio ({getPresetLabel(metaPreset)})</h3>
            <span className="erp-badge erp-badge-accent">
              Net: {formatErpMoney(websiteSalesInRange.revenue - range.spend, currency)}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div className="erp-bar-item-head">
                <span>Website Store Revenue ({websiteSalesInRange.count} orders)</span>
                <strong>{formatErpMoney(websiteSalesInRange.revenue, currency)}</strong>
              </div>
              <div className="erp-bar-track" style={{ height: 12 }}>
                <div
                  className="erp-bar-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      websiteSalesInRange.revenue > 0
                        ? Math.round(
                            (websiteSalesInRange.revenue /
                              Math.max(websiteSalesInRange.revenue + range.spend, 1)) *
                              100
                          )
                        : 0
                    )}%`,
                    background: '#9CAF88'
                  }}
                />
              </div>
            </div>
            <div>
              <div className="erp-bar-item-head">
                <span>Meta Ad Spend ({getPresetLabel(metaPreset)})</span>
                <strong style={{ color: 'var(--accent)' }}>
                  {formatErpMoney(range.spend, adCurrency)}
                </strong>
              </div>
              <div className="erp-bar-track" style={{ height: 12 }}>
                <div
                  className="erp-bar-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      range.spend > 0
                        ? Math.round(
                            (range.spend /
                              Math.max(websiteSalesInRange.revenue + range.spend, 1)) *
                              100
                          )
                        : 0
                    )}%`,
                    background: '#E8412C'
                  }}
                />
              </div>
            </div>
            {campaigns.length > 0 && (
              <div style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                <div className="erp-hint" style={{ fontWeight: 600, marginBottom: 6 }}>
                  Top Campaigns Share
                </div>
                {campaigns.slice(0, 3).map((c) => (
                  <div key={c.id} style={{ marginBottom: 6 }}>
                    <div className="erp-bar-item-head">
                      <span className="truncate">{c.name}</span>
                      <strong>
                        {formatErpMoney(c.spend, adCurrency)} · {c.clicks} clicks
                      </strong>
                    </div>
                    <div className="erp-bar-track">
                      <div
                        className="erp-bar-fill"
                        style={{ width: `${Math.round((c.spend / maxCampaignSpend) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Campaign Performance Table */}
      <div className="erp-card">
        <div className="erp-card-header">
          <h3>Campaign Performance ({campaigns.length})</h3>
          <span className="erp-hint">{getPresetLabel(metaPreset)} • Spend, Views, Clicks &amp; ROAS</span>
        </div>
        <div className="erp-table-responsive">
          <table className="erp-data-table">
            <thead>
              <tr>
                <th>Campaign Name</th>
                <th>Status</th>
                <th>Daily Budget</th>
                <th>Spend</th>
                <th>Views (Impr.)</th>
                <th>Reach</th>
                <th>Clicks</th>
                <th>CTR</th>
                <th>CPC</th>
                <th>Purchases / ROAS</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length ? (
                campaigns.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      {c.objective && <div className="erp-hint">{c.objective}</div>}
                    </td>
                    <td>
                      <span className={getStatusPillClass(c.status)}>{c.status}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {c.dailyBudget > 0 ? `${formatErpMoney(c.dailyBudget, adCurrency)}/d` : '-'}
                    </td>
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatErpMoney(c.spend, adCurrency)}
                    </td>
                    <td>{c.impressions.toLocaleString('en-IN')}</td>
                    <td>{c.reach.toLocaleString('en-IN')}</td>
                    <td><strong>{c.clicks.toLocaleString('en-IN')}</strong></td>
                    <td>{c.ctr}%</td>
                    <td>{formatErpMoney(c.cpc, adCurrency)}</td>
                    <td>
                      {c.purchases > 0 ? (
                        <span>
                          <strong>{c.purchases}</strong> ({c.roas}x)
                        </span>
                      ) : (
                        <span className="erp-hint">—</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 28 }} className="erp-hint">
                    {metaData?.connected
                      ? 'No campaigns found for this Ad Account / date range.'
                      : 'Connect your Meta Ad Account below to load your live Facebook & Instagram campaigns.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Connect Meta Ads Account & Setup Guide */}
      <div className="erp-settings-grid">
        <form className="erp-card" onSubmit={handleSaveConfig}>
          <div className="erp-card-header">
            <h3>Connect Meta Ads Account</h3>
            {metaConfig.has_token && (
              <span className="erp-badge erp-badge-success">
                Token Saved ({metaConfig.token_preview})
              </span>
            )}
          </div>

          <div className="erp-form-group">
            <label>Meta Ad Account ID *</label>
            <input
              type="text"
              required
              value={adAccountId}
              onChange={(e) => setAdAccountId(e.target.value)}
              placeholder="e.g. act_123456789012345 (or just the digits)"
            />
          </div>

          <div className="erp-form-group">
            <label>
              Meta Marketing API Access Token{' '}
              {metaConfig.has_token ? '(Saved — leave blank to keep existing)' : '*'}
            </label>
            <input
              type="password"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder={metaConfig.has_token ? '•••••••• (leave blank to keep)' : 'Paste EAA... System User Token'}
            />
          </div>

          <div className="erp-form-group">
            <label>Meta Pixel ID (Optional — Tracks Store PageViews &amp; Purchases)</label>
            <input
              type="text"
              value={pixelId}
              onChange={(e) => setPixelId(e.target.value)}
              placeholder="e.g. 987654321098765"
            />
          </div>

          <div className="erp-btn-group" style={{ marginTop: 8 }}>
            <button type="submit" disabled={saving} className="erp-btn erp-btn-primary">
              {saving ? 'Saving...' : 'Save & Sync Live'}
            </button>
            <button
              type="button"
              disabled={testing}
              className="erp-btn erp-btn-secondary"
              onClick={handleTestConnection}
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
            {metaConfig.has_token && (
              <button
                type="button"
                disabled={saving}
                className="erp-btn erp-btn-ghost"
                onClick={handleClearToken}
              >
                Disconnect Token
              </button>
            )}
          </div>
        </form>

        <div className="erp-card">
          <div className="erp-card-header">
            <h3>How to Connect Your Meta Ads Account</h3>
            <span className="erp-badge erp-badge-accent">3-Minute Setup</span>
          </div>
          <ol
            style={{
              paddingLeft: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              fontSize: 13,
              lineHeight: 1.55,
              color: 'var(--text-main)'
            }}
          >
            <li>
              <strong>Ad Account ID Copy Karein:</strong> Meta Ads Manager kholein — URL mein ya top-left dropdown mein{' '}
              <code className="erp-mono">act_XXXXXXXXXX</code> (ya numeric ID) milega.
            </li>
            <li>
              <strong>Business Settings Kholein:</strong>{' '}
              <a
                href="https://business.facebook.com/settings/system-users"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--accent)', fontWeight: 700, textDecoration: 'underline' }}
              >
                business.facebook.com/settings/system-users
              </a>{' '}
              par jaayein → <strong>Add</strong> click karke ek <strong>Admin System User</strong> banayein (e.g.{' '}
              <em>UniversalFragrance-ERP</em>).
            </li>
            <li>
              <strong>Ad Account Assign Karein:</strong> System User par click karein → <strong>Assign Assets</strong> →{' '}
              <strong>Ad Accounts</strong> chunein aur apna Ad Account select karke permissions ON karein.
            </li>
            <li>
              <strong>Generate Token:</strong> <strong>Generate New Token</strong> dabayein → apni Meta App chunein (agar app nahi hai toh{' '}
              <code className="erp-mono">developers.facebook.com</code> par ek simple Business app banayein) → permissions mein{' '}
              <code className="erp-mono">ads_read</code> aur <code className="erp-mono">read_insights</code> tick karein →{' '}
              <code className="erp-mono">EAA...</code> token copy karke yahan paste kar dein.
            </li>
            <li>
              <strong>Pixel (Optional):</strong> Agar aapko website purchases ka live ROAS Meta mein track karna hai, toh Events Manager se{' '}
              <strong>Dataset / Pixel ID</strong> paste karein — website automatically Purchase events bhejne lagegi.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
