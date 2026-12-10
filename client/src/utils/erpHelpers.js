export const ALL_PLATFORMS = [
  'Website (Live)',
  'Offline Store',
  'Amazon',
  'Flipkart',
  'Meesho',
  'Myntra',
  'WhatsApp / Direct'
];

export const PLATFORM_COLORS = {
  'Website (Live)': '#E8412C',
  'Offline Store': '#9CAF88',
  Amazon: '#5C724A',
  Flipkart: '#3b82f6',
  Meesho: '#f59e0b',
  Myntra: '#ec4899',
  'WhatsApp / Direct': '#06b6d4'
};

export function formatErpMoney(val, currency = '₹') {
  return (
    (currency || '₹') +
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  );
}

export function formatIST(dateInput, includeTime = true) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput || '');
  const opts = {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  };
  if (includeTime) {
    opts.hour = '2-digit';
    opts.minute = '2-digit';
    opts.second = '2-digit';
    opts.hour12 = true;
  }
  return `${new Intl.DateTimeFormat('en-IN', opts).format(d)} IST`;
}

export function getISTParts(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(d);
  const map = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });
  return {
    dateKey: `${map.year}-${map.month}-${map.day}`,
    shortDate: `${map.month}-${map.day}`,
    hour: `${map.hour}:00`
  };
}

export function playErpBeep(ok = true) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? 'sine' : 'sawtooth';
    osc.frequency.value = ok ? 920 : 220;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.11 : 0.24));
  } catch {
    // audio optional
  }
}

export function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

export function findSkuByCode(skus, rawCode) {
  const q = String(rawCode || '').trim().toLowerCase();
  if (!q) return null;
  return (
    skus.find(
      (s) =>
        String(s.barcode || '').toLowerCase() === q ||
        String(s.sku || '').toLowerCase() === q ||
        `${String(s.name || '').toLowerCase()} (${String(s.size || '').toLowerCase()})` === q ||
        (q.length >= 3 && String(s.name || '').toLowerCase() === q)
    ) || null
  );
}

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function computeCommercialGst({
  subtotal = 0,
  discountPct = 0,
  discountAmount = null,
  shipping = 0,
  taxPct = 18,
  taxInclusive = true
}) {
  const safeSubtotal = round2(Math.max(0, Number(subtotal || 0)));
  const computedDiscount =
    discountAmount !== null && discountAmount !== undefined
      ? Number(discountAmount || 0)
      : safeSubtotal * (Math.max(0, Math.min(100, Number(discountPct || 0))) / 100);
  const safeDiscount = round2(Math.max(0, Math.min(safeSubtotal, computedDiscount)));
  const safeShipping = round2(Math.max(0, Number(shipping || 0)));
  const safeRate = Math.max(0, Number(taxPct || 0));

  let taxableAmount = 0;
  let taxAmount = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let grandTotal = 0;

  if (taxInclusive) {
    grandTotal = round2(Math.max(0, safeSubtotal - safeDiscount + safeShipping));
    taxableAmount = safeRate > 0 ? round2(grandTotal / (1 + safeRate / 100)) : grandTotal;
    taxAmount = round2(grandTotal - taxableAmount);
    cgstAmount = round2(taxAmount / 2);
    sgstAmount = round2(taxAmount - cgstAmount);
  } else {
    taxableAmount = round2(Math.max(0, safeSubtotal - safeDiscount));
    cgstAmount = round2((taxableAmount * (safeRate / 2)) / 100);
    sgstAmount = round2((taxableAmount * (safeRate / 2)) / 100);
    taxAmount = round2(cgstAmount + sgstAmount);
    grandTotal = round2(taxableAmount + taxAmount + safeShipping);
  }

  return {
    subtotal: safeSubtotal,
    discountAmount: safeDiscount,
    taxPct: safeRate,
    taxInclusive: Boolean(taxInclusive),
    taxableAmount,
    cgstPct: round2(safeRate / 2),
    sgstPct: round2(safeRate / 2),
    cgstAmount,
    sgstAmount,
    taxAmount,
    shipping: safeShipping,
    grandTotal
  };
}

export function getCombinedSalesRecords(invoices = [], websiteOrders = []) {
  const invoicedWebOrderIds = new Set(
    (invoices || [])
      .filter((r) => r.recordType === 'invoice' && r.websiteOrderId)
      .map((r) => Number(r.websiteOrderId))
  );

  const invAndPack = (invoices || [])
    .filter((r) => r.recordType === 'invoice' || !r.invoiced)
    .map((r) => ({
      id: r.invoiceNumber || `ERP-${r.id}`,
      date: r.date,
      channel: r.channel || 'Offline Store',
      orderRef: r.orderRef || '',
      items: r.items || [],
      grandTotal: Number(r.grandTotal || 0),
      source: r.recordType === 'pack_dispatch' ? 'Pack & Scan' : 'Invoice'
    }));

  const web = (websiteOrders || [])
    .filter(
      (o) =>
        String(o.orderStatus || '').toLowerCase() !== 'cancelled' &&
        !invoicedWebOrderIds.has(Number(o.websiteOrderId))
    )
    .map((o) => ({
      id: o.orderNumber || o.id,
      date: o.date,
      channel: 'Website (Live)',
      orderRef: o.orderNumber || '',
      items: o.items || [],
      grandTotal: Number(o.grandTotal || 0),
      source: 'Website Order'
    }));

  return [...invAndPack, ...web].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}
