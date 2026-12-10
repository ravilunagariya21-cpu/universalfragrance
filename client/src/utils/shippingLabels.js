import QRCode from 'qrcode';
import { formatINR } from './format';

export async function generateBrandQrDataUrl(settings) {
  const baseUrl = (settings?.store_url || window.location.origin).replace(/\/$/, '');
  const targetUrl = `${baseUrl}/connect`;
  return QRCode.toDataURL(targetUrl, {
    width: 240,
    margin: 1,
    color: {
      dark: '#1E261B',
      light: '#FFFFFF'
    }
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function buildA4LabelsHtmlDocument(orders, settings) {
  if (!orders || orders.length === 0) return '';

  const qrDataUrl = await generateBrandQrDataUrl(settings);
  const storeUrl = (settings?.store_url || window.location.origin).replace(/\/$/, '');
  const whatsappDisplay = settings?.whatsapp_display || '+91 94292 35407';
  const instaHandle = settings?.instagram_handle || '@universalfragrance';
  const thankYouNote =
    settings?.label_thank_you_note ||
    'Thank you for choosing UNIVERSAL FRAGRANCE! Handcrafted in small batches. Scan QR to connect.';

  // 8 compact stickers per A4 sheet (2 columns x 4 rows)
  const pages = [];
  for (let i = 0; i < orders.length; i += 8) {
    pages.push(orders.slice(i, i + 8));
  }

  const renderSticker = (o) => {
    const isCod = o.payment_method === 'COD' || o.payment_status !== 'paid';
    const paymentBadgeText = isCod ? `COD · ${formatINR(o.total)}` : 'PREPAID';
    const items = o.items || [];
    const itemsRowsHtml = items
      .slice(0, 3)
      .map(
        (it) => `
          <div class="inv-row">
            <span class="inv-name">${escapeHtml(it.name)} (${escapeHtml(it.variantLabel)}) ×${it.qty}</span>
            <span class="inv-price">${escapeHtml(formatINR(it.price * it.qty))}</span>
          </div>
        `
      )
      .join('');

    return `
      <div class="sticker">
        <div class="sticker-top">
          <div class="brand-block">
            <div class="brand-title">UNIVERSAL FRAGRANCE</div>
            <div class="brand-sub">Scent Studio · WA ${escapeHtml(whatsappDisplay)}</div>
          </div>
          <div class="pay-box ${isCod ? 'pay-cod' : 'pay-prepaid'}">
            ${escapeHtml(paymentBadgeText)}
          </div>
        </div>

        <div class="deliver-box">
          <div class="deliver-head">
            <span class="deliver-label">DELIVER TO</span>
            <span class="order-num">#${escapeHtml(o.order_number)}</span>
          </div>
          <div class="cust-name">${escapeHtml(o.customer_name)} · <span class="mono">${escapeHtml(o.phone)}</span></div>
          <div class="cust-addr">${escapeHtml(o.address)}, ${escapeHtml(o.city)}, ${escapeHtml(o.state)} — PIN: ${escapeHtml(o.pincode)}</div>
        </div>

        <div class="invoice-split">
          <div class="inv-col">
            <div class="inv-head"><span>ITEM</span><span>AMOUNT</span></div>
            ${itemsRowsHtml}
            ${items.length > 3 ? `<div class="inv-more">+${items.length - 3} more item(s)</div>` : ''}
            <div class="inv-total">
              <span>Total</span>
              <span>${escapeHtml(formatINR(o.total))}</span>
            </div>
          </div>
          <div class="courier-space">
            <span>LOCAL COURIER /</span>
            <span>STICKER SPACE</span>
          </div>
        </div>

        <div class="sticker-footer">
          <div class="thank-block">
            <div class="thank-title">Thank You Note</div>
            <div class="thank-text">${escapeHtml(thankYouNote)}</div>
            <div class="social-line">${escapeHtml(storeUrl)} · IG: ${escapeHtml(instaHandle)}</div>
          </div>
          <div class="qr-block">
            <img src="${qrDataUrl}" alt="Universal Fragrance QR" class="qr-img" />
            <div class="qr-caption">Scan QR</div>
          </div>
        </div>
      </div>
    `;
  };

  return `<!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>A4 Compact 8-Up Shipping Labels (${orders.length} orders) — Universal Fragrance</title>
        <style>
          @page { size: A4 portrait; margin: 5mm; }
          * { box-sizing: border-box; }
          body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1E261B; background: #fff; }
          .sheet {
            width: 200mm;
            height: 285mm;
            margin: 0 auto;
            display: grid;
            grid-template-columns: 1fr 1fr;
            grid-template-rows: repeat(4, 69mm);
            gap: 2.5mm;
            page-break-after: always;
          }
          .sheet:last-child { page-break-after: auto; }
          .sticker {
            border: 1px dashed #8A8177;
            border-radius: 6px;
            padding: 6px 8px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            overflow: hidden;
          }
          .sticker-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; border-bottom: 1.2px solid #1E261B; padding-bottom: 3px; }
          .brand-title { font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; }
          .brand-sub { font-size: 8px; color: #5C534A; margin-top: 1px; }
          .pay-box { border: 1.5px solid #1E261B; border-radius: 4px; padding: 2px 6px; font-size: 9px; font-weight: 800; white-space: nowrap; }
          .pay-cod { background: #F7F5EF; color: #E8412C; border-color: #E8412C; }
          .pay-prepaid { background: #1E261B; color: #FFFFFF; }
          .deliver-box { padding: 4px 0; border-bottom: 1px solid #D5DEC9; }
          .deliver-head { display: flex; justify-content: space-between; align-items: center; }
          .deliver-label { font-size: 7.5px; font-weight: 800; letter-spacing: 0.14em; color: #E8412C; }
          .order-num { font-family: monospace; font-size: 8.5px; font-weight: 700; }
          .cust-name { font-size: 11px; font-weight: 800; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .mono { font-family: monospace; font-weight: 700; }
          .cust-addr { font-size: 9.8px; font-weight: 700; line-height: 1.26; margin-top: 1px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
          .invoice-split { display: grid; grid-template-columns: 7fr 5fr; gap: 6px; padding: 4px 0; border-bottom: 1px solid #D5DEC9; align-items: stretch; }
          .inv-col { font-size: 7.8px; line-height: 1.25; }
          .inv-head { display: flex; justify-content: space-between; font-size: 6.8px; font-weight: 700; color: #53604E; margin-bottom: 1px; }
          .inv-row { display: flex; justify-content: space-between; gap: 4px; }
          .inv-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .inv-price { font-weight: 600; white-space: nowrap; }
          .inv-more { font-size: 7px; color: #53604E; }
          .inv-total { display: flex; justify-content: space-between; border-top: 1px solid #E2E8DA; margin-top: 2px; padding-top: 2px; font-weight: 800; }
          .courier-space { border: 1px dashed #B8AFA4; border-radius: 4px; background: #F7F5EF; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; font-size: 6.8px; font-weight: 700; color: #8A8177; padding: 3px; min-height: 36px; }
          .sticker-footer { padding-top: 3px; display: flex; align-items: center; justify-content: space-between; gap: 6px; }
          .thank-block { flex: 1; min-width: 0; }
          .thank-title { font-size: 7.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #E8412C; }
          .thank-text { font-size: 7.6px; line-height: 1.2; color: #344030; margin-top: 1px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
          .social-line { font-size: 7.2px; font-weight: 700; color: #1E261B; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .qr-block { text-align: center; flex-shrink: 0; }
          .qr-img { width: 38px; height: 38px; display: block; border: 1px solid #D5DEC9; border-radius: 3px; }
          .qr-caption { font-size: 6px; font-weight: 700; margin-top: 1px; text-transform: uppercase; }
        </style>
      </head>
      <body onload="window.print()">
        ${pages.map((group) => `<div class="sheet">${group.map((o) => renderSticker(o)).join('')}</div>`).join('')}
      </body>
    </html>`;
}
