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

export function getCombinedSalesRecords(invoices = [], websiteOrders = []) {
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
    .filter((o) => String(o.orderStatus || '').toLowerCase() !== 'cancelled')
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
