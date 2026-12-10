import React, { useMemo, useState } from 'react';
import { renderBarcodeSVG, renderQRSVG } from '../../../utils/barcodeQr';
import { formatErpMoney } from '../../../utils/erpHelpers';

export function ErpLabelsView({
  skus = [],
  currency = '₹',
  selectedIds,
  setSelectedIds,
  onPrintLabels,
  showToast
}) {
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('both');

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skus.filter(
      (p) => !q || `${p.name} ${p.sku} ${p.barcode} ${p.size}`.toLowerCase().includes(q)
    );
  }, [skus, search]);

  const toggle = (variantId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) next.delete(variantId);
      else next.add(variantId);
      return next;
    });
  };

  const handlePrint = () => {
    const chosen = skus.filter((p) => selectedIds.has(p.variantId));
    if (!chosen.length) {
      showToast('Select at least one fragrance SKU label to print.');
      return;
    }
    onPrintLabels(chosen, mode);
  };

  return (
    <div className="erp-view">
      <div className="erp-toolbar erp-card">
        <div className="erp-toolbar-row">
          <input
            type="search"
            className="erp-input-grow"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter perfumes by name, SKU, or barcode for label printing..."
          />
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="both">QR Code + Barcode</option>
            <option value="qr">QR Code Only</option>
            <option value="barcode">Barcode Only</option>
          </select>
          <button
            type="button"
            className="erp-btn erp-btn-secondary"
            onClick={() => setSelectedIds(new Set(visible.map((p) => p.variantId)))}
          >
            Select All Visible
          </button>
          <button
            type="button"
            className="erp-btn erp-btn-ghost"
            onClick={() => setSelectedIds(new Set())}
          >
            Clear Selection
          </button>
          <button type="button" className="erp-btn erp-btn-primary" onClick={handlePrint}>
            Print Selected Labels ({selectedIds.size})
          </button>
        </div>
      </div>

      <div className="erp-labels-preview-grid">
        {visible.map((p) => {
          const isSel = selectedIds.has(p.variantId);
          const qrSvg = mode === 'both' || mode === 'qr' ? renderQRSVG(p.barcode, 92) : '';
          const barSvg =
            mode === 'both' || mode === 'barcode'
              ? renderBarcodeSVG(p.barcode, { height: 38, barWidth: 1.45 })
              : '';
          return (
            <div
              key={p.variantId}
              className={`erp-label-card ${isSel ? 'selected' : ''}`}
              onClick={() => toggle(p.variantId)}
            >
              <div className="erp-label-card-head">
                <div>
                  <strong>{p.name}</strong>
                  <div className="erp-hint">
                    {p.size} • {formatErpMoney(p.price, currency)} • Stock: {p.stock}
                  </div>
                </div>
                <span className={`erp-badge ${isSel ? 'erp-badge-accent' : ''}`}>
                  {isSel ? 'Selected' : p.sku}
                </span>
              </div>
              <div
                className="erp-label-codes"
                dangerouslySetInnerHTML={{ __html: qrSvg + barSvg }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
