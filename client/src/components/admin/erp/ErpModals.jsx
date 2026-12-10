import React, { useEffect, useState } from 'react';
import { renderBarcodeSVG, renderQRSVG } from '../../../utils/barcodeQr';
import { computeCommercialGst, formatErpMoney, formatIST } from '../../../utils/erpHelpers';

export function ErpRestockModal({ skuItem, token, onClose, onSaved, showToast }) {
  const [type, setType] = useState('RESTOCK');
  const [qty, setQty] = useState(10);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  if (!skuItem) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/erp/restock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          variantId: skuItem.variantId,
          type,
          qty: Math.max(1, parseInt(String(qty || '1'), 10)),
          note: note.trim() || type
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update stock');
      showToast(`Updated ${skuItem.name} (${skuItem.size}) stock to ${data.newStock}`);
      onSaved();
      onClose();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="erp-modal-backdrop erp-no-print" onClick={onClose}>
      <div className="erp-modal erp-modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h3>Adjust / Restock</h3>
          <button type="button" className="erp-icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <form className="erp-modal-body" onSubmit={handleSubmit}>
          <p style={{ fontWeight: 600, marginBottom: 12 }}>
            {skuItem.name} ({skuItem.size} · {skuItem.sku}) — Current Stock: {skuItem.stock}
          </p>
          <div className="erp-form-group">
            <label>Adjustment Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="RESTOCK">Add Stock (Restock / New Batch)</option>
              <option value="ADJUSTMENT">Deduct Stock (Damage / Sample / Loss)</option>
            </select>
          </div>
          <div className="erp-form-group">
            <label>Quantity</label>
            <input
              type="number"
              min="1"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </div>
          <div className="erp-form-group">
            <label>Note / Batch</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. New supplier batch UF-26B"
            />
          </div>
          <div className="erp-modal-footer">
            <button type="button" className="erp-btn erp-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className="erp-btn erp-btn-primary">
              {saving ? 'Updating...' : 'Update Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ErpSkuEditModal({ skuItem, token, onClose, onSaved, showToast }) {
  const [form, setForm] = useState({
    sku: '',
    barcode: '',
    cost: 0,
    price: 0,
    stock: 0,
    lowThreshold: 10,
    batch: ''
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (skuItem) {
      setForm({
        sku: skuItem.sku || '',
        barcode: skuItem.barcode || '',
        cost: Number(skuItem.cost || 0),
        price: Number(skuItem.price || 0),
        stock: Number(skuItem.stock || 0),
        lowThreshold: Number(skuItem.lowThreshold ?? 10),
        batch: skuItem.batch || 'UF-26A'
      });
    }
  }, [skuItem]);

  if (!skuItem) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/erp/variant/${skuItem.variantId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...form,
          note: 'Updated from ERP SKU Manager'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update SKU');
      showToast(`Updated ${skuItem.name} (${skuItem.size})`);
      onSaved();
      onClose();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="erp-modal-backdrop erp-no-print" onClick={onClose}>
      <div className="erp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h3>
            Edit SKU — {skuItem.name} ({skuItem.size})
          </h3>
          <button type="button" className="erp-icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <form className="erp-modal-body" onSubmit={handleSubmit}>
          <div className="erp-form-row">
            <div className="erp-form-group">
              <label>SKU Code *</label>
              <input
                type="text"
                required
                value={form.sku}
                onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))}
              />
            </div>
            <div className="erp-form-group">
              <label>Barcode / QR Value *</label>
              <input
                type="text"
                required
                value={form.barcode}
                onChange={(e) => setForm((p) => ({ ...p, barcode: e.target.value }))}
              />
            </div>
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label>Cost Price</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.cost}
                onChange={(e) => setForm((p) => ({ ...p, cost: Number(e.target.value || 0) }))}
              />
            </div>
            <div className="erp-form-group">
              <label>Selling Price (Live Website)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: Number(e.target.value || 0) }))}
              />
            </div>
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label>Stock Qty</label>
              <input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => setForm((p) => ({ ...p, stock: parseInt(e.target.value || '0', 10) }))}
              />
            </div>
            <div className="erp-form-group">
              <label>Low Stock Alert ≤</label>
              <input
                type="number"
                min="0"
                value={form.lowThreshold}
                onChange={(e) =>
                  setForm((p) => ({ ...p, lowThreshold: parseInt(e.target.value || '10', 10) }))
                }
              />
            </div>
            <div className="erp-form-group">
              <label>Batch No.</label>
              <input
                type="text"
                value={form.batch}
                onChange={(e) => setForm((p) => ({ ...p, batch: e.target.value }))}
              />
            </div>
          </div>

          <div className="erp-modal-footer">
            <button type="button" className="erp-btn erp-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className="erp-btn erp-btn-primary">
              {saving ? 'Saving...' : 'Save SKU Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ErpPrintArea({ printJob, erpSettings = {} }) {
  if (!printJob) return null;
  const cur = erpSettings.currency || '₹';

  if (printJob.type === 'invoice' && printJob.invoice) {
    const inv = printJob.invoice;
    const subtotal = (inv.items || []).reduce((s, i) => s + Number(i.qty || 0) * Number(i.price || 0), 0);
    const gst = computeCommercialGst({
      subtotal: inv.subtotal ?? subtotal,
      discountPct: inv.discountPct || 0,
      discountAmount: inv.discountAmount > 0 ? inv.discountAmount : null,
      shipping: inv.shipping || 0,
      taxPct: inv.taxPct ?? 18,
      taxInclusive: inv.taxInclusive !== false
    });
    const taxableVal = inv.taxableAmount > 0 ? inv.taxableAmount : gst.taxableAmount;
    const cgstVal = inv.cgstAmount > 0 ? inv.cgstAmount : gst.cgstAmount;
    const sgstVal = inv.sgstAmount > 0 ? inv.sgstAmount : gst.sgstAmount;

    return (
      <div className="erp-print-only">
        <div className="erp-print-invoice">
          <div className="erp-print-inv-header">
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 700 }}>{erpSettings.bizName || 'Universal Fragrance'}</h2>
              <p>{erpSettings.bizAddress}</p>
              <p>
                {erpSettings.bizState ? `State: ${erpSettings.bizState} • ` : ''}
                Phone: {erpSettings.bizPhone}{' '}
                {erpSettings.bizTaxId ? `• GSTIN: ${erpSettings.bizTaxId}` : ''}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <h3 style={{ fontWeight: 700 }}>TAX INVOICE</h3>
              <p>
                <strong>{inv.invoiceNumber}</strong>
              </p>
              <p>Date: {formatIST(inv.date)}</p>
              <p>
                Channel: {inv.channel} {inv.orderRef ? `(${inv.orderRef})` : ''}
              </p>
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <strong>Billed To:</strong> {inv.customerName}{' '}
            {inv.customerPhone ? `• ${inv.customerPhone}` : ''}
            <br />
            {inv.customerAddress ? <span>{inv.customerAddress}</span> : null}
            {(inv.upiTransactionId || inv.paymentRef) && (
              <div style={{ marginTop: 4, fontSize: 12 }}>
                <strong>Payment Ref / UPI Txn ID:</strong>{' '}
                {inv.upiTransactionId || inv.paymentRef}
              </div>
            )}
          </div>

          <table className="erp-print-inv-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Fragrance</th>
                <th>SKU</th>
                <th>HSN</th>
                <th>Qty</th>
                <th>Unit Rate</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {(inv.items || []).map((i, idx) => (
                <tr key={idx}>
                  <td>{idx + 1}</td>
                  <td>{i.name}</td>
                  <td>{i.sku}</td>
                  <td>3303</td>
                  <td>{i.qty}</td>
                  <td>{formatErpMoney(i.price, cur)}</td>
                  <td>{formatErpMoney(i.qty * i.price, cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ maxWidth: 300, marginLeft: 'auto', fontSize: 13 }}>
            <div className="erp-summary-row">
              <span>Subtotal:</span>
              <span>{formatErpMoney(gst.subtotal, cur)}</span>
            </div>
            <div className="erp-summary-row">
              <span>Discount ({inv.discountPct || 0}%):</span>
              <span>-{formatErpMoney(gst.discountAmount, cur)}</span>
            </div>
            <div className="erp-summary-row">
              <span>Shipping / COD:</span>
              <span>{formatErpMoney(gst.shipping, cur)}</span>
            </div>
            <div className="erp-summary-row" style={{ borderTop: '1px solid #ddd', paddingTop: 4 }}>
              <span>Taxable Value:</span>
              <span>{formatErpMoney(taxableVal, cur)}</span>
            </div>
            <div className="erp-summary-row">
              <span>CGST ({gst.cgstPct}%):</span>
              <span>{formatErpMoney(cgstVal, cur)}</span>
            </div>
            <div className="erp-summary-row">
              <span>SGST ({gst.sgstPct}%):</span>
              <span>{formatErpMoney(sgstVal, cur)}</span>
            </div>
            <div
              className="erp-summary-row grand"
              style={{ color: '#111', borderTop: '2px solid #111', paddingTop: 6 }}
            >
              <span>Grand Total:</span>
              <span>{formatErpMoney(inv.grandTotal || gst.grandTotal, cur)}</span>
            </div>
          </div>

          <p style={{ marginTop: 28, fontSize: 11, color: '#555', textAlign: 'center' }}>
            Thank you for your fragrance order! Payment Mode: {inv.paymentMode}
            {inv.upiTransactionId ? ` • UPI Txn ID: ${inv.upiTransactionId}` : ''}
          </p>
        </div>
      </div>
    );
  }

  if (printJob.type === 'labels' && Array.isArray(printJob.items)) {
    const mode = printJob.mode || 'both';
    return (
      <div className="erp-print-only">
        <div className="erp-print-labels-sheet">
          {printJob.items.map((p) => {
            const qrSvg = mode === 'both' || mode === 'qr' ? renderQRSVG(p.barcode, 84) : '';
            const barSvg =
              mode === 'both' || mode === 'barcode'
                ? renderBarcodeSVG(p.barcode, { height: 34, barWidth: 1.3 })
                : '';
            return (
              <div key={p.variantId} className="erp-print-label-box">
                <h4>{p.name}</h4>
                <p>
                  {p.sku} • {p.size} • {formatErpMoney(p.price, cur)}
                </p>
                <div dangerouslySetInnerHTML={{ __html: qrSvg + barSvg }} />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}
