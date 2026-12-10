import React, { useEffect, useMemo, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { formatINR } from '../../utils/format';
import { buildA4LabelsHtmlDocument, generateBrandQrDataUrl } from '../../utils/shippingLabels';

export function LabelsPrintModal({ orders, settings, onClose, onPrinted }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [autoMoved, setAutoMoved] = useState(false);

  const pendingAcceptCount = useMemo(
    () =>
      orders.filter(
        (o) => o.order_status === 'placed' || o.order_status === 'confirmed'
      ).length,
    [orders]
  );

  const triggerPrintedCallback = () => {
    if (!autoMoved && typeof onPrinted === 'function') {
      setAutoMoved(true);
      onPrinted(orders);
    }
  };

  useEffect(() => {
    let active = true;
    generateBrandQrDataUrl(settings)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [settings]);

  // 8 compact stickers per A4 sheet (2 columns x 4 rows)
  const pages = useMemo(() => {
    const out = [];
    for (let i = 0; i < orders.length; i += 8) {
      out.push(orders.slice(i, i + 8));
    }
    return out;
  }, [orders]);

  const storeUrl = (settings?.store_url || window.location.origin).replace(/\/$/, '');
  const whatsappDisplay = settings?.whatsapp_display || '+91 94292 35407';
  const instaHandle = settings?.instagram_handle || '@universalfragrance';
  const thankYouNote =
    settings?.label_thank_you_note ||
    'Thank you for choosing UNIVERSAL FRAGRANCE! Handcrafted in small batches. Scan QR to connect.';

  const handleDownloadHtml = async () => {
    const html = await buildA4LabelsHtmlDocument(orders, settings);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `universal-fragrance-a4-8up-labels-${orders.length}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerPrintedCallback();
  };

  const handlePrintNow = () => {
    window.print();
    triggerPrintedCallback();
  };

  return (
    <div
      id="uf-a4-print-root"
      className="fixed inset-0 z-50 bg-[#1E261B]/55 backdrop-blur-xs flex flex-col overflow-hidden"
    >
      {/* Top Toolbar (hidden when printing) */}
      <div className="no-print bg-[#FCFBF7] border-b border-[#D5DEC9] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[#1E261B]">
            A4 Compact Shipping Labels (Up to 8 / A4 Page) · {orders.length} order{orders.length === 1 ? '' : 's'} ({pages.length} A4 sheet{pages.length === 1 ? '' : 's'})
          </h2>
          <p className="text-[11px] text-[#53604E]">
            Bold delivery address, invoice item pricing, local courier sticker space, COD/Prepaid box, Thank You note &amp; QR.
            {pendingAcceptCount > 0 && !autoMoved && (
              <span className="ml-2 font-bold text-[#E8412C]">
                · Printing auto-accepts {pendingAcceptCount} order{pendingAcceptCount === 1 ? '' : 's'} into To Pack
              </span>
            )}
            {autoMoved && (
              <span className="ml-2 font-bold text-emerald-700">
                · Moved printed orders to To Pack ✓
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D5DEC9] bg-white hover:bg-[#F7F5EF] text-xs font-semibold text-[#1E261B] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download A4 File
          </button>
          <button
            type="button"
            onClick={handlePrintNow}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-xs font-semibold text-white cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save A4 PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-[#53604E] hover:text-[#1E261B] hover:bg-[#D5DEC9]/40 cursor-pointer"
            aria-label="Close label preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Sheets Preview */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#EFE7DB] uf-a4-scroll">
        <div className="space-y-6 flex flex-col items-center">
          {pages.map((group, pageIdx) => (
            <div
              key={pageIdx}
              className="uf-a4-sheet bg-white text-[#1E261B] shadow-2xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 w-full max-w-[820px]"
            >
              {group.map((o) => {
                const isCod = o.payment_method === 'COD' || o.payment_status !== 'paid';
                const paymentBadge = isCod ? `COD · ${formatINR(o.total)}` : 'PREPAID';
                const items = o.items || [];

                return (
                  <div
                    key={o.id}
                    className="uf-a4-sticker border border-dashed border-[#8A8177] rounded-lg px-2.5 py-2 flex flex-col justify-between gap-1.5 bg-white"
                  >
                    {/* Top: Brand + Corner COD/Prepaid Box */}
                    <div className="flex items-start justify-between gap-1.5 pb-1 border-b border-[#1E261B]">
                      <div className="min-w-0 leading-tight">
                        <p className="text-[10.5px] font-extrabold tracking-[0.08em] text-[#1E261B]">
                          UNIVERSAL FRAGRANCE
                        </p>
                        <p className="text-[8px] text-[#5C534A] truncate">
                          Scent Studio · WA {whatsappDisplay}
                        </p>
                      </div>
                      <div
                        className={`px-2 py-0.5 rounded border-[1.5px] text-[9px] font-extrabold tracking-wide whitespace-nowrap shrink-0 ${
                          isCod
                            ? 'border-[#E8412C] bg-[#F7F5EF] text-[#E8412C]'
                            : 'border-[#1E261B] bg-[#1E261B] text-white'
                        }`}
                      >
                        {paymentBadge}
                      </div>
                    </div>

                    {/* Highlighted Bold DELIVER TO Block */}
                    <div className="pb-1.5 border-b border-[#D5DEC9] leading-tight space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[8px] font-extrabold tracking-[0.14em] uppercase text-[#E8412C]">
                          DELIVER TO
                        </span>
                        <span className="text-[8.5px] font-mono font-bold text-[#1E261B]">
                          #{o.order_number}
                        </span>
                      </div>
                      <p className="text-[11.5px] font-extrabold text-[#1E261B] truncate">
                        {o.customer_name} · <span className="font-mono">{o.phone}</span>
                      </p>
                      <p className="text-[10px] font-bold text-[#1E261B] leading-snug line-clamp-2">
                        {o.address}, {o.city}, {o.state} — PIN: {o.pincode}
                      </p>
                    </div>

                    {/* Mini Invoice Items + Local Courier Sticker Space */}
                    <div className="pb-1.5 border-b border-[#D5DEC9] grid grid-cols-12 gap-2 items-stretch">
                      {/* Invoice Table */}
                      <div className="col-span-7 text-[8px] leading-tight space-y-0.5">
                        <div className="flex justify-between font-bold text-[#53604E] uppercase tracking-wider text-[7px]">
                          <span>Item</span>
                          <span>Amount</span>
                        </div>
                        {items.slice(0, 3).map((it, idx) => (
                          <div key={idx} className="flex justify-between gap-1 text-[#1E261B]">
                            <span className="truncate">
                              {it.name} ({it.variantLabel}) ×{it.qty}
                            </span>
                            <span className="font-semibold tabular-nums shrink-0">
                              {formatINR(it.price * it.qty)}
                            </span>
                          </div>
                        ))}
                        {items.length > 3 && (
                          <p className="text-[7.5px] text-[#53604E]">
                            +{items.length - 3} more item(s)
                          </p>
                        )}
                        <div className="flex justify-between pt-0.5 border-t border-[#E2E8DA] font-extrabold text-[#1E261B]">
                          <span>Total{o.discount > 0 ? ' (after disc.)' : ''}</span>
                          <span className="tabular-nums">{formatINR(o.total)}</span>
                        </div>
                      </div>

                      {/* Blank Box for Local Courier Sticker / Stamp */}
                      <div className="col-span-5 rounded border border-dashed border-[#B8AFA4] bg-[#F7F5EF]/40 flex flex-col items-center justify-center p-1 text-center min-h-[42px]">
                        <span className="text-[7px] font-bold uppercase tracking-wider text-[#8A8177]">
                          Local Courier /
                        </span>
                        <span className="text-[7px] font-bold uppercase tracking-wider text-[#8A8177]">
                          Sticker Space
                        </span>
                      </div>
                    </div>

                    {/* Bottom: Compact Thank You + QR */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0 leading-tight">
                        <p className="text-[7.5px] font-extrabold uppercase tracking-[0.1em] text-[#E8412C]">
                          Thank You Note
                        </p>
                        <p className="text-[7.8px] text-[#344030] line-clamp-2 mt-0.5">
                          {thankYouNote}
                        </p>
                        <p className="text-[7.5px] font-bold text-[#1E261B] mt-0.5 truncate">
                          {storeUrl} · IG: {instaHandle}
                        </p>
                      </div>
                      <div className="text-center shrink-0">
                        {qrDataUrl && (
                          <img
                            src={qrDataUrl}
                            alt={`QR for ${o.order_number}`}
                            className="w-10 h-10 border border-[#D5DEC9] rounded bg-white p-0.5 mx-auto"
                          />
                        )}
                        <p className="text-[6px] font-bold uppercase tracking-wider text-[#1E261B]">
                          Scan QR
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
