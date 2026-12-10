import React, { useEffect, useState } from 'react';
import { getISTParts } from '../../../utils/erpHelpers';
import { SettingsTab } from '../SettingsTab';

const BRAND_PALETTE = [
  { name: 'Sage', hex: '#9CAF88', role: 'Primary Botanical & Sidebar' },
  { name: 'Off-White', hex: '#F7F5EF', role: 'Surface Canvas & Cards' },
  { name: 'Tomato Red', hex: '#E8412C', role: 'Primary Action & Alerts' }
];

export function ErpBackupSettingsView({
  erpSettings = {},
  skus = [],
  invoices = [],
  logs = [],
  globalSettings,
  erpTheme = 'sage-light',
  onChangeTheme,
  token,
  onRefresh,
  showToast
}) {
  const [form, setForm] = useState({
    bizName: erpSettings.bizName || 'Universal Fragrance',
    bizAddress: erpSettings.bizAddress || '',
    bizState: erpSettings.bizState || '',
    bizPhone: erpSettings.bizPhone || '',
    bizTaxId: erpSettings.bizTaxId || '',
    currency: erpSettings.currency || '₹',
    defaultTax: erpSettings.defaultTax ?? 18
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      bizName: erpSettings.bizName || 'Universal Fragrance',
      bizAddress: erpSettings.bizAddress || '',
      bizState: erpSettings.bizState || '',
      bizPhone: erpSettings.bizPhone || '',
      bizTaxId: erpSettings.bizTaxId || '',
      currency: erpSettings.currency || '₹',
      defaultTax: erpSettings.defaultTax ?? 18
    });
  }, [erpSettings]);

  const handleSaveErp = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/erp/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error('Failed to save business invoice profile');
      showToast('Business & GST invoice settings saved to Supabase');
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const downloadBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: 'Universal Fragrance Supabase ERP',
      erpSettings: form,
      skus,
      invoices,
      logs
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `universal-fragrance-erp-backup-${getISTParts(new Date()).dateKey}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('JSON backup downloaded');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="erp-view">
        <div className="erp-settings-grid">
          <form className="erp-card" onSubmit={handleSaveErp}>
            <div className="erp-card-header">
              <h3>Business &amp; Tax Invoice Profile</h3>
            </div>
            <div className="erp-form-group">
              <label>Business / Brand Name</label>
              <input
                type="text"
                value={form.bizName}
                onChange={(e) => setForm((p) => ({ ...p, bizName: e.target.value }))}
              />
            </div>
            <div className="erp-form-group">
              <label>Address</label>
              <input
                type="text"
                value={form.bizAddress}
                onChange={(e) => setForm((p) => ({ ...p, bizAddress: e.target.value }))}
              />
            </div>
            <div className="erp-form-row">
              <div className="erp-form-group">
                <label>Business State</label>
                <input
                  type="text"
                  value={form.bizState}
                  onChange={(e) => setForm((p) => ({ ...p, bizState: e.target.value }))}
                  placeholder="e.g. Gujarat"
                />
              </div>
              <div className="erp-form-group">
                <label>Phone</label>
                <input
                  type="text"
                  value={form.bizPhone}
                  onChange={(e) => setForm((p) => ({ ...p, bizPhone: e.target.value }))}
                />
              </div>
            </div>
            <div className="erp-form-group">
              <label>GSTIN / Tax ID</label>
              <input
                type="text"
                value={form.bizTaxId}
                onChange={(e) => setForm((p) => ({ ...p, bizTaxId: e.target.value }))}
                placeholder="24XXXXXXXXXX1Z5 (add your commercial GSTIN anytime)"
              />
            </div>
            <div className="erp-form-row">
              <div className="erp-form-group">
                <label>Currency Symbol</label>
                <input
                  type="text"
                  maxLength={5}
                  value={form.currency}
                  onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                />
              </div>
              <div className="erp-form-group">
                <label>Commercial GST % (9% CGST + 9% SGST)</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={form.defaultTax}
                  onChange={(e) => setForm((p) => ({ ...p, defaultTax: Number(e.target.value || 0) }))}
                />
              </div>
            </div>
            <button type="submit" disabled={saving} className="erp-btn erp-btn-primary">
              {saving ? 'Saving...' : 'Save Business Profile'}
            </button>
          </form>

          <div className="erp-card">
            <div className="erp-card-header">
              <h3>Supabase Cloud Sync &amp; Backup</h3>
            </div>
            <p className="erp-hint" style={{ marginBottom: 16 }}>
              All {skus.length} website fragrance SKUs, website orders, marketplace dispatches, invoices, and stock logs are safely stored in your Supabase Postgres database. Export a full JSON snapshot anytime.
            </p>
            <div className="erp-stack-btns">
              <button type="button" className="erp-btn erp-btn-secondary" onClick={downloadBackup}>
                Download Full JSON Snapshot
              </button>
            </div>

            <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
                <h4 style={{ fontSize: 13.5, fontWeight: 700 }}>Admin Color Chart &amp; Mode</h4>
                {onChangeTheme && (
                  <div className="erp-preset-pills">
                    <button
                      type="button"
                      className={`erp-preset-pill ${erpTheme === 'sage-light' ? 'active' : ''}`}
                      onClick={() => onChangeTheme('sage-light')}
                    >
                      ☀ Light Mode
                    </button>
                    <button
                      type="button"
                      className={`erp-preset-pill ${erpTheme === 'sage-dark' ? 'active' : ''}`}
                      onClick={() => onChangeTheme('sage-dark')}
                    >
                      ☾ Dark Mode
                    </button>
                  </div>
                )}
              </div>
              <div className="erp-color-chart-grid">
                {BRAND_PALETTE.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    className="erp-color-swatch-card"
                    onClick={() => {
                      navigator.clipboard?.writeText(swatch.hex);
                      showToast(`Copied ${swatch.name} (${swatch.hex})`);
                    }}
                    title={`Click to copy ${swatch.hex}`}
                  >
                    <div className="erp-color-block" style={{ background: swatch.hex }} />
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{swatch.name}</div>
                    <div className="erp-mono erp-hint" style={{ marginTop: 2 }}>{swatch.hex}</div>
                    <div className="erp-hint" style={{ fontSize: 11, marginTop: 2 }}>{swatch.role}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Storefront Payment (Razorpay / COD), Shipping, Announcement & QR Settings */}
      <div className="erp-legacy-card">
        <div style={{ marginBottom: 14, paddingBottom: 10, borderBottom: '1px solid #D5DEC9' }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1E261B' }}>
            Website Storefront, Razorpay, COD &amp; Combo Box Settings
          </h3>
        </div>
        <SettingsTab
          settings={globalSettings}
          token={token}
          onRefresh={onRefresh}
          showToast={showToast}
        />
      </div>
    </div>
  );
}
