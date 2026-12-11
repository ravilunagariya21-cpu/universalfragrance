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
          : Number(d.spend || 0)
      ]),
    [daily, chartMetric]
  );

  const barEntries = useMemo(
    () =>
      daily.slice(-7).map((d) => [
        d.label || d.date,
        Number(d.clicks || 0)
      ]),
    [daily]
  );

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

  return (
    <div className="erp-view" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filter & Sync Toolbar */}
      <div className="erp-card">
        <div className="erp-toolbar" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>Meta Marketing Performance</strong>
              {metaData?.connected && !metaData?.error ? (
                <span className="erp-badge erp-badge-success">
                  ● Live · {metaData?.account?.name || metaData.ad_account_id}
                </span>
              ) : metaData?.error ? (
                <span className="erp-badge erp-badge-danger">API Error — Check Token</span>
              ) : (
                <span className="erp-badge erp-badge-warning">Not Connected Yet</span>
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

      {/* Live Meta Ads KPI Cards */}
      <div className="erp-analytics-kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))' }}>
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

      {/* Daily Trend Charts */}
      <div className="erp-analytics-charts-row">
        <div className="erp-card">
          <div className="erp-card-header">
            <h3>
              Daily Meta Ads Trend ({getPresetLabel(metaPreset)})
            </h3>
            <div className="erp-preset-pills">
              {[
                { id: 'spend', label: 'Spend' },
                { id: 'impressions', label: 'Views' },
                { id: 'clicks', label: 'Clicks' }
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
                  : 'Connect your Meta Ads account below to see daily Spend, Views & Clicks charts.'}
              </div>
            )}
          </div>
        </div>

        <div className="erp-card">
          <div className="erp-card-header">
            <h3>Recent Daily Clicks</h3>
            <span className="erp-ref-pill-tag">{metaData?.connected ? 'Meta API' : 'Pending'}</span>
          </div>
          <div className="erp-svg-chart-wrap">
            {barEntries.length ? (
              <SlimBarsChart entries={barEntries} />
            ) : (
              <div className="erp-empty-state">Daily click breakdown appears here once connected.</div>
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
