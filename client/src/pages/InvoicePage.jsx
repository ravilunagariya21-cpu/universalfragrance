import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, FileText, Printer, ShieldCheck } from 'lucide-react';
import { formatErpMoney, formatIST } from '../utils/erpHelpers';

export function InvoicePage() {
  const { orderNumber } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/orders/invoice/${encodeURIComponent(orderNumber || '')}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not load invoice.');
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    if (orderNumber) load();
    return () => {
      active = false;
    };
  }, [orderNumber]);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#53604E]">
        Loading commercial GST invoice…
      </main>
    );
  }

  if (error || !data?.invoice) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <FileText className="w-10 h-10 text-[#E8412C] mx-auto" />
        <h1 className="text-2xl font-bold text-[#1E261B]">Invoice not found</h1>
        <p className="text-sm text-[#53604E]">{error || 'Please check your order number and try again.'}</p>
        <Link
          to="/track"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1E261B] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Track Order
        </Link>
      </main>
    );
  }

  const { invoice: inv, business: biz } = data;
  const cur = biz?.currency || '₹';

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 print:p-0 print:max-w-none">
      {/* Screen Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print:hidden">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/track?order=${encodeURIComponent(inv.orderNumber)}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D5DEC9] bg-white hover:border-[#E8412C] text-xs font-bold text-[#1E261B]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Order #{inv.orderNumber}
          </Link>
          <Link
            to="/account"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:border-[#E8412C] text-xs font-semibold text-[#53604E]"
          >
            My Account
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D5DEC9] bg-white hover:bg-[#F7F5EF] text-xs font-bold text-[#1E261B] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Invoice link copied' : 'Copy Invoice Link'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-bold cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Download PDF Invoice
          </button>
        </div>
      </div>

      {/* Commercial GST Tax Invoice Sheet */}
      <section
        id="uf-invoice-print-root"
        className="rounded-3xl bg-white border border-[#D5DEC9] p-6 sm:p-10 shadow-sm space-y-7 print:shadow-none print:border-0 print:rounded-none print:p-2"
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b-2 border-[#1E261B]">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1E261B]">
              {biz?.bizName || 'UNIVERSAL FRAGRANCE'}
            </h1>
            {biz?.bizAddress && (
              <p className="text-xs text-[#53604E] max-w-sm leading-relaxed">{biz.bizAddress}</p>
            )}
            <p className="text-xs text-[#53604E]">
              {biz?.bizState ? `State: ${biz.bizState} · ` : ''}
              {biz?.bizPhone ? `Phone: ${biz.bizPhone}` : ''}
              {biz?.bizEmail ? ` · ${biz.bizEmail}` : ''}
            </p>
            <p className="text-xs font-bold text-[#1E261B] pt-1">
              GSTIN: <span className="font-mono">{biz?.bizTaxId || 'Pending Commercial Update'}</span>
            </p>
          </div>

          <div className="sm:text-right space-y-1">
            <span className="inline-block px-3 py-1 rounded-full bg-[#E7EDE0] text-[#1E261B] text-[10px] font-extrabold uppercase tracking-[0.2em] print:border print:border-[#1E261B]">
              Tax Invoice
            </span>
            <p className="text-lg font-extrabold font-mono text-[#1E261B] pt-1">
              {inv.invoiceNumber}
            </p>
            <p className="text-xs text-[#53604E]">Order ID: <strong>#{inv.orderNumber}</strong></p>
            <p className="text-xs text-[#53604E]">Channel: <strong>{inv.channel}</strong></p>
            <p className="text-xs text-[#53604E]">Date: {formatIST(inv.date)}</p>
          </div>
        </div>

        {/* Billing & Payment Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
          <div className="rounded-2xl bg-[#F7F5EF] border border-[#E2E8DA] p-4 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#53604E]">
              Billed &amp; Shipped To
            </p>
            <p className="text-sm font-bold text-[#1E261B]">{inv.customerName}</p>
            <p className="text-[#344030] leading-relaxed">{inv.customerAddress}</p>
            <p className="text-[#53604E]">
              {inv.customerPhone ? `Phone: ${inv.customerPhone}` : ''}
              {inv.customerEmail ? ` · ${inv.customerEmail}` : ''}
            </p>
            {inv.customerState && (
              <p className="text-[#53604E]">Place of Supply: <strong>{inv.customerState}</strong></p>
            )}
          </div>

          <div className="rounded-2xl bg-[#F7F5EF] border border-[#E2E8DA] p-4 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#53604E]">
              Payment &amp; Transaction Details
            </p>
            <div className="flex justify-between gap-2">
              <span className="text-[#53604E]">Payment Mode:</span>
              <strong className="text-[#1E261B]">{inv.paymentMode}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#53604E]">Payment Status:</span>
              <strong className={inv.paymentStatus === 'paid' ? 'text-emerald-700 uppercase' : 'text-amber-700 uppercase'}>
                {inv.paymentStatus}
              </strong>
            </div>
            {inv.upiTransactionId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#53604E]">UPI Transaction ID:</span>
                <strong className="font-mono text-[#1E261B]">{inv.upiTransactionId}</strong>
              </div>
            )}
            {inv.paymentId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#53604E]">Gateway Payment ID:</span>
                <span className="font-mono text-[#1E261B]">{inv.paymentId}</span>
              </div>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-y border-[#1E261B] bg-[#F7F5EF] text-[#1E261B] font-bold">
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">Item Description</th>
                <th className="py-2.5 px-3">SKU</th>
                <th className="py-2.5 px-3">HSN</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Unit Rate</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8DA]">
              {(inv.items || []).map((it, idx) => (
                <tr key={idx}>
                  <td className="py-3 px-3 text-[#53604E]">{idx + 1}</td>
                  <td className="py-3 px-3 font-semibold text-[#1E261B]">{it.name}</td>
                  <td className="py-3 px-3 font-mono text-[11px] text-[#53604E]">{it.sku || 'UF-ITEM'}</td>
                  <td className="py-3 px-3 font-mono text-[11px] text-[#53604E]">3303</td>
                  <td className="py-3 px-3 text-right tabular-nums">{it.qty}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatErpMoney(it.price, cur)}</td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">
                    {formatErpMoney(Number(it.qty || 1) * Number(it.price || 0), cur)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Commercial GST Summary */}
        <div className="flex flex-col sm:flex-row justify-between gap-6 pt-2">
          <div className="text-xs text-[#53604E] max-w-sm space-y-1.5">
            <p className="inline-flex items-center gap-1.5 font-bold text-[#1E261B]">
              <ShieldCheck className="w-4 h-4 text-[#9CAF88]" />
              Commercial GST Tax Breakdown ({inv.taxPct}% GST)
            </p>
            <p className="leading-relaxed">
              {inv.taxInclusive
                ? `Prices shown are GST-inclusive. Commercial tax is split equally into ${inv.cgstPct}% CGST and ${inv.sgstPct}% SGST.`
                : `GST is calculated at ${inv.cgstPct}% CGST + ${inv.sgstPct}% SGST on the taxable subtotal.`}
            </p>
          </div>

          <div className="w-full sm:w-80 rounded-2xl bg-[#F7F5EF] border border-[#D5DEC9] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#53604E]">Selling Subtotal</span>
              <span className="font-semibold tabular-nums">{formatErpMoney(inv.subtotal, cur)}</span>
            </div>
            {inv.discountAmount > 0 && (
              <div className="flex justify-between text-[#E8412C] font-semibold">
                <span>Discount {inv.promoCode ? `(${inv.promoCode})` : ''}</span>
                <span className="tabular-nums">-{formatErpMoney(inv.discountAmount, cur)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#53604E]">Shipping / Delivery</span>
              <span className="font-semibold tabular-nums">
                {inv.shipping > 0 ? formatErpMoney(inv.shipping, cur) : 'Free'}
              </span>
            </div>
            <div className="border-t border-[#D5DEC9] pt-2 flex justify-between">
              <span className="text-[#53604E]">Taxable Value (Excl. GST)</span>
              <span className="font-bold tabular-nums">{formatErpMoney(inv.taxableAmount, cur)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#53604E]">CGST ({inv.cgstPct}%)</span>
              <span className="font-semibold tabular-nums">{formatErpMoney(inv.cgstAmount, cur)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#53604E]">SGST ({inv.sgstPct}%)</span>
              <span className="font-semibold tabular-nums">{formatErpMoney(inv.sgstAmount, cur)}</span>
            </div>
            <div className="border-t-2 border-[#1E261B] pt-2.5 flex justify-between text-sm font-extrabold text-[#1E261B]">
              <span>Grand Total (INR)</span>
              <span className="tabular-nums">{formatErpMoney(inv.grandTotal, cur)}</span>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-center text-[#53604E] pt-4 border-t border-[#E2E8DA]">
          Thank you for choosing UNIVERSAL FRAGRANCE. This is a computer-generated GST Tax Invoice.
        </p>
      </section>
    </main>
  );
}
