import React, { useEffect, useMemo, useState } from 'react';
import {
  computeCommercialGst,
  findSkuByCode,
  formatErpMoney,
  formatIST
} from '../../../utils/erpHelpers';

export function ErpInvoicesView({
  skus = [],
  invoices = [],
  websiteOrders = [],
  erpSettings = {},
  token,
  draftSeed,
  onClearDraftSeed,
  onPrintInvoice,
  onRefresh,
  showToast
}) {
  const currency = erpSettings.currency || '₹';
  const [channel, setChannel] = useState('Offline Store');
  const [orderRef, setOrderRef] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI / QR');
  const [upiTransactionId, setUpiTransactionId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [searchCode, setSearchCode] = useState('');
  const [items, setItems] = useState([]);
  const [discountPct, setDiscountPct] = useState(0);
  const [discountAmountOverride, setDiscountAmountOverride] = useState(null);
  const [taxPct, setTaxPct] = useState(erpSettings.defaultTax ?? 18);
  const [taxInclusive, setTaxInclusive] = useState(true);
  const [shipping, setShipping] = useState(0);
  const [deductStock, setDeductStock] = useState(true);
  const [linkedDispatchIds, setLinkedDispatchIds] = useState([]);
  const [websiteOrderId, setWebsiteOrderId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [invSearch, setInvSearch] = useState('');
  const [invChannelFilter, setInvChannelFilter] = useState('all');

  useEffect(() => {
    if (draftSeed) {
      setChannel(draftSeed.channel || 'Offline Store');
      setOrderRef(draftSeed.orderRef || '');
      setPaymentMode(draftSeed.paymentMode || 'UPI / QR');
      setUpiTransactionId(draftSeed.upiTransactionId || '');
      setCustomerName(draftSeed.customerName || '');
      setCustomerPhone(draftSeed.customerPhone || '');
      setCustomerAddress(draftSeed.customerAddress || '');
      setItems(draftSeed.items || []);
      setDiscountPct(draftSeed.discountPct || 0);
      setDiscountAmountOverride(null);
      setTaxPct(draftSeed.taxPct ?? erpSettings.defaultTax ?? 18);
      setTaxInclusive(draftSeed.taxInclusive !== undefined ? draftSeed.taxInclusive : true);
      setDeductStock(draftSeed.deductStock !== undefined ? draftSeed.deductStock : true);
      setLinkedDispatchIds(draftSeed.linkedDispatchIds || []);
      setWebsiteOrderId(draftSeed.websiteOrderId || null);
      onClearDraftSeed();
    }
  }, [draftSeed, erpSettings.defaultTax, onClearDraftSeed]);

  const savedInvoices = useMemo(
    () => invoices.filter((r) => r.recordType === 'invoice'),
    [invoices]
  );

  const filteredInvoices = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return savedInvoices.filter((inv) => {
      if (invChannelFilter === 'website' && inv.channel !== 'Website (Live)') return false;
      if (invChannelFilter === 'offline' && inv.channel !== 'Offline Store') return false;
      if (
        invChannelFilter === 'marketplace' &&
        ['Website (Live)', 'Offline Store'].includes(inv.channel)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(inv.invoiceNumber || '').toLowerCase().includes(q) ||
        String(inv.orderRef || '').toLowerCase().includes(q) ||
        String(inv.customerName || '').toLowerCase().includes(q) ||
        String(inv.customerPhone || '').toLowerCase().includes(q) ||
        String(inv.upiTransactionId || '').toLowerCase().includes(q) ||
        String(inv.paymentRef || '').toLowerCase().includes(q)
      );
    });
  }, [savedInvoices, invSearch, invChannelFilter]);

  const addItemByCodeOrSku = (raw) => {
    const prod = findSkuByCode(skus, raw);
    if (!prod) {
      showToast(`Fragrance SKU not found for: ${raw}`);
      return false;
    }
    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === prod.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === prod.variantId ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.productId,
          variantId: prod.variantId,
          sku: prod.sku,
          name: `${prod.name} (${prod.size})`,
          qty: 1,
          price: Number(prod.price || 0)
        }
      ];
    });
    return true;
  };

  const handleImportWebsiteOrder = (orderIdStr) => {
    if (!orderIdStr) return;
    const wo = websiteOrders.find((o) => String(o.websiteOrderId) === String(orderIdStr));
    if (!wo) return;
    setChannel('Website (Live)');
    setOrderRef(wo.orderNumber);
    setPaymentMode(wo.paymentMode || 'Razorpay · UPI');
    setUpiTransactionId(wo.upiTransactionId || wo.paymentId || '');
    setCustomerName(wo.customerName || '');
    setCustomerPhone(wo.customerPhone || '');
    setCustomerAddress(wo.customerAddress || '');
    setItems(wo.items || []);
    setShipping(Number(wo.shipping || 0));
    const sub = Number(wo.subtotal || 0);
    const discAmt = Number(wo.discount || 0);
    setDiscountAmountOverride(discAmt > 0 ? discAmt : null);
    setDiscountPct(sub > 0 && discAmt > 0 ? Number(((discAmt / sub) * 100).toFixed(2)) : 0);
    setTaxPct(erpSettings.defaultTax ?? 18);
    setTaxInclusive(true);
    setDeductStock(false); // Stock already deducted at website checkout
    setWebsiteOrderId(wo.websiteOrderId);
    showToast(`Loaded Website Order ${wo.orderNumber} with 18% GST (9% CGST + 9% SGST)`);
  };

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + Number(i.qty || 0) * Number(i.price || 0), 0);
    const gst = computeCommercialGst({
      subtotal,
      discountPct,
      discountAmount: discountAmountOverride,
      shipping,
      taxPct,
      taxInclusive
    });
    const disc = subtotal > 0 ? Number(((gst.discountAmount / subtotal) * 100).toFixed(2)) : 0;
    return {
      ...gst,
      disc,
      ship: gst.shipping
    };
  }, [items, discountPct, discountAmountOverride, taxPct, taxInclusive, shipping]);

  const handleSave = async (andPrint = false) => {
    if (!items.length) {
      showToast('Add at least one fragrance to the invoice.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/erp/invoices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          channel,
          orderRef: orderRef.trim(),
          paymentMode,
          upiTransactionId: upiTransactionId.trim(),
          paymentRef: upiTransactionId.trim(),
          customerName: customerName.trim() || 'Walk-in Customer',
          customerPhone: customerPhone.trim(),
          customerAddress: customerAddress.trim(),
          items,
          discountPct: totals.disc,
          discountAmount: totals.discountAmount,
          taxPct: totals.taxPct,
          taxInclusive,
          shipping: totals.ship,
          deductStock,
          linkedDispatchIds,
          websiteOrderId
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save invoice');

      showToast(`Saved ${data.invoice.invoiceNumber} (${formatErpMoney(data.invoice.grandTotal, currency)})`);
      setItems([]);
      setOrderRef('');
      setUpiTransactionId('');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setDiscountPct(0);
      setDiscountAmountOverride(null);
      setTaxPct(erpSettings.defaultTax ?? 18);
      setTaxInclusive(true);
      setShipping(0);
      setDeductStock(true);
      setLinkedDispatchIds([]);
      setWebsiteOrderId(null);
      await onRefresh();

      if (andPrint) {
        onPrintInvoice(data.invoice);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`/api/admin/erp/invoices/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Could not delete invoice');
      showToast('Invoice deleted');
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    }
  };

  return (
    <div className="erp-view">
      <div className="erp-invoice-workspace">
        <div className="erp-card">
          <div className="erp-card-header">
            <h3>Invoice Generator (Offline, Website &amp; Marketplace)</h3>
            <span className="erp-badge erp-badge-accent">
              INV-{erpSettings.nextInvoiceSeq || 1001}
            </span>
          </div>

          <div className="erp-form-group">
            <label>Quick Import from Live Website Order (Optional)</label>
            <select
              defaultValue=""
              onChange={(e) => {
                handleImportWebsiteOrder(e.target.value);
                e.target.value = '';
              }}
            >
              <option value="">-- Select a Website Order to prefill invoice --</option>
              {websiteOrders.slice(0, 30).map((wo) => (
                <option key={wo.websiteOrderId} value={wo.websiteOrderId}>
                  {wo.orderNumber} • {wo.customerName} • {formatErpMoney(wo.grandTotal, currency)} ({wo.orderStatus})
                </option>
              ))}
            </select>
          </div>

          <div className="erp-form-grid-3">
            <div className="erp-form-group">
              <label>Sale Channel</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="Offline Store">Offline Store</option>
                <option value="Amazon">Amazon</option>
                <option value="Flipkart">Flipkart</option>
                <option value="Meesho">Meesho</option>
                <option value="Myntra">Myntra</option>
                <option value="Website (Live)">Website (Live)</option>
                <option value="WhatsApp / Direct">WhatsApp / Wholesale</option>
              </select>
            </div>
            <div className="erp-form-group">
              <label>Order / Marketplace Ref ID</label>
              <input
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="Optional for offline"
              />
            </div>
            <div className="erp-form-group">
              <label>Payment Mode</label>
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                <option value="Razorpay · UPI">Razorpay · UPI</option>
                <option value="Razorpay · Card">Razorpay · Card</option>
                <option value="Razorpay">Razorpay (Online)</option>
                <option value="UPI / QR">UPI / QR</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Marketplace Prepaid">Marketplace Prepaid</option>
                <option value="COD">Cash on Delivery (COD)</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div className="erp-form-grid-3">
            <div className="erp-form-group">
              <label>UPI Transaction / Payment Ref ID</label>
              <input
                type="text"
                value={upiTransactionId}
                onChange={(e) => setUpiTransactionId(e.target.value)}
                placeholder="e.g. UPI RRN / Razorpay Pay ID"
              />
            </div>
            <div className="erp-form-group">
              <label>Commercial GST Calculation</label>
              <select
                value={taxInclusive ? 'inclusive' : 'exclusive'}
                onChange={(e) => setTaxInclusive(e.target.value === 'inclusive')}
              >
                <option value="inclusive">GST Inclusive (MRP includes 9% CGST + 9% SGST)</option>
                <option value="exclusive">GST Exclusive (Add 9% CGST + 9% SGST extra)</option>
              </select>
            </div>
            <div className="erp-form-group">
              <label>Address / Customer GSTIN</label>
              <input
                type="text"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Full address, City, State, PIN"
              />
            </div>
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label>Customer / Buyer Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
              />
            </div>
            <div className="erp-form-group">
              <label>Phone / Contact</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+91 / Mobile"
              />
            </div>
          </div>

          <div className="erp-inv-add-bar">
            <input
              type="text"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (addItemByCodeOrSku(searchCode)) setSearchCode('');
                }
              }}
              placeholder="Scan barcode/SKU or type SKU (e.g. UF-PER-SER-50)..."
              list="erpSkuDatalist"
              autoComplete="off"
            />
            <datalist id="erpSkuDatalist">
              {skus.map((p) => (
                <option key={p.variantId} value={p.sku}>
                  {p.name} ({p.size}) — {formatErpMoney(p.price, currency)} [Stock: {p.stock}]
                </option>
              ))}
            </datalist>
            <button
              type="button"
              className="erp-btn erp-btn-secondary"
              onClick={() => {
                if (addItemByCodeOrSku(searchCode)) setSearchCode('');
              }}
            >
              + Add Line
            </button>
          </div>

          <div className="erp-table-responsive">
            <table className="erp-data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th style={{ width: 90 }}>Qty</th>
                  <th style={{ width: 110 }}>Unit Price</th>
                  <th style={{ width: 100 }}>Total</th>
                  <th style={{ width: 44 }} />
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const prod = skus.find((p) => p.variantId === item.variantId);
                  return (
                    <tr key={`${item.variantId}-${idx}`}>
                      <td>
                        <strong>{item.name}</strong>
                        <div className="erp-mono erp-hint">
                          {item.sku || 'CUSTOM'} • Avail: <strong>{prod ? prod.stock : '-'}</strong>
                        </div>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          style={{ minWidth: 68 }}
                          value={item.qty}
                          onChange={(e) => {
                            const val = Math.max(1, parseInt(e.target.value || '1', 10));
                            setItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, qty: val } : x))
                            );
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          style={{ minWidth: 94 }}
                          value={item.price}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value || 0));
                            setItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, price: val } : x))
                            );
                          }}
                        />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong>{formatErpMoney(item.qty * item.price, currency)}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="erp-icon-btn"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
                <tr>
                  <td colSpan={5}>
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) addItemByCodeOrSku(e.target.value);
                      }}
                    >
                      <option value="">+ Select fragrance SKU to add line...</option>
                      {skus.map((p) => (
                        <option key={p.variantId} value={p.sku}>
                          {p.name} ({p.size}) — {formatErpMoney(p.price, currency)} [Stock: {p.stock}]
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="erp-inv-totals-grid">
            <div>
              <div className="erp-form-row">
                <div className="erp-form-group">
                  <label>Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={discountPct}
                    onChange={(e) => {
                      setDiscountAmountOverride(null);
                      setDiscountPct(e.target.value);
                    }}
                  />
                </div>
                <div className="erp-form-group">
                  <label>Commercial GST (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={taxPct}
                    onChange={(e) => setTaxPct(e.target.value)}
                  />
                </div>
                <div className="erp-form-group">
                  <label>Shipping / COD</label>
                  <input
                    type="number"
                    min="0"
                    value={shipping}
                    onChange={(e) => setShipping(e.target.value)}
                  />
                </div>
              </div>
              <label className="erp-checkbox-label">
                <input
                  type="checkbox"
                  checked={deductStock}
                  onChange={(e) => setDeductStock(e.target.checked)}
                />
                <span>Automatically deduct items from Supabase stock when saving invoice</span>
              </label>
            </div>

            <div className="erp-inv-summary-box">
              <div className="erp-summary-row">
                <span>Subtotal</span>
                <span>{formatErpMoney(totals.subtotal, currency)}</span>
              </div>
              <div className="erp-summary-row">
                <span>Discount ({totals.disc}%)</span>
                <span>-{formatErpMoney(totals.discountAmount, currency)}</span>
              </div>
              <div className="erp-summary-row">
                <span>Shipping / COD</span>
                <span>{formatErpMoney(totals.ship, currency)}</span>
              </div>
              <div className="erp-summary-row">
                <span>Taxable Value</span>
                <span>{formatErpMoney(totals.taxableAmount, currency)}</span>
              </div>
              <div className="erp-summary-row">
                <span>CGST ({totals.cgstPct}%)</span>
                <span>{formatErpMoney(totals.cgstAmount, currency)}</span>
              </div>
              <div className="erp-summary-row">
                <span>SGST ({totals.sgstPct}%)</span>
                <span>{formatErpMoney(totals.sgstAmount, currency)}</span>
              </div>
              <div className="erp-summary-row grand">
                <span>Grand Total</span>
                <span>{formatErpMoney(totals.grandTotal, currency)}</span>
              </div>
            </div>
          </div>

          <div className="erp-inv-actions">
            <button
              type="button"
              className="erp-btn erp-btn-ghost"
              onClick={() => {
                setItems([]);
                setChannel('Offline Store');
                setOrderRef('');
                setPaymentMode('UPI / QR');
                setUpiTransactionId('');
                setCustomerName('');
                setCustomerPhone('');
                setCustomerAddress('');
                setDiscountPct(0);
                setDiscountAmountOverride(null);
                setTaxPct(erpSettings.defaultTax ?? 18);
                setTaxInclusive(true);
                setShipping(0);
                setDeductStock(true);
                setLinkedDispatchIds([]);
                setWebsiteOrderId(null);
              }}
            >
              Reset
            </button>
            <button
              type="button"
              disabled={saving}
              className="erp-btn erp-btn-secondary"
              onClick={() => handleSave(false)}
            >
              {saving ? 'Saving...' : 'Save Invoice'}
            </button>
            <button
              type="button"
              disabled={saving}
              className="erp-btn erp-btn-primary"
              onClick={() => handleSave(true)}
            >
              Save &amp; Print / PDF
            </button>
          </div>
        </div>

        <div className="erp-card">
          <div className="erp-card-header">
            <h3>All Invoices ({savedInvoices.length})</h3>
            <span className="erp-badge erp-badge-accent">Auto + Manual Sync</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            <input
              type="text"
              value={invSearch}
              onChange={(e) => setInvSearch(e.target.value)}
              placeholder="Search Invoice #, Order ID, Customer, Phone, or UPI Txn ID..."
              className="erp-search-input"
              style={{ width: '100%' }}
            />
            <div className="erp-preset-pills">
              {[
                { id: 'all', label: 'All' },
                { id: 'website', label: 'Website' },
                { id: 'offline', label: 'Offline' },
                { id: 'marketplace', label: 'Marketplaces' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`erp-preset-pill ${invChannelFilter === f.id ? 'active' : ''}`}
                  onClick={() => setInvChannelFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="erp-invoice-history-list">
            {filteredInvoices.length ? (
              filteredInvoices.map((inv) => {
                const gstSummary = computeCommercialGst({
                  subtotal: inv.subtotal,
                  discountPct: inv.discountPct,
                  discountAmount: inv.discountAmount > 0 ? inv.discountAmount : null,
                  shipping: inv.shipping,
                  taxPct: inv.taxPct,
                  taxInclusive: inv.taxInclusive !== false
                });
                return (
                  <div key={inv.id} className="erp-history-card">
                    <div className="erp-history-card-top">
                      <strong>
                        {inv.invoiceNumber} • {formatErpMoney(inv.grandTotal, currency)}
                      </strong>
                      <span className="erp-badge erp-badge-accent">{inv.channel}</span>
                    </div>
                    <div className="erp-history-card-meta">
                      {inv.customerName}
                      {inv.customerPhone ? ` · ${inv.customerPhone}` : ''} • {formatIST(inv.date)}
                      <br />
                      {inv.paymentMode}
                      {inv.orderRef ? ` • Order: ${inv.orderRef}` : ''}
                      {inv.upiTransactionId ? ` • UPI Txn: ${inv.upiTransactionId}` : ''}
                      <br />
                      Taxable: {formatErpMoney(inv.taxableAmount || gstSummary.taxableAmount, currency)} ·{' '}
                      CGST {gstSummary.cgstPct}%: {formatErpMoney(inv.cgstAmount || gstSummary.cgstAmount, currency)} ·{' '}
                      SGST {gstSummary.sgstPct}%: {formatErpMoney(inv.sgstAmount || gstSummary.sgstAmount, currency)}
                      {inv.createdById ? (
                        <>
                          <br />
                          <span className="erp-mono" style={{ fontSize: 11 }}>
                            Logged by: {inv.createdById}
                            {inv.createdByName ? ` (${inv.createdByName})` : ''}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <div className="erp-btn-group">
                      <button
                        type="button"
                        className="erp-btn erp-btn-secondary erp-btn-sm"
                        onClick={() => onPrintInvoice(inv)}
                      >
                        Print / PDF
                      </button>
                      {inv.orderRef && inv.channel === 'Website (Live)' && (
                        <a
                          href={`/invoice/${inv.orderRef}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="erp-btn erp-btn-ghost erp-btn-sm"
                          style={{ textDecoration: 'none' }}
                        >
                          Customer Link ↗
                        </a>
                      )}
                      <button
                        type="button"
                        className="erp-btn erp-btn-ghost erp-btn-sm"
                        onClick={() => handleDelete(inv.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="erp-empty-state">No invoices match your filter.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
