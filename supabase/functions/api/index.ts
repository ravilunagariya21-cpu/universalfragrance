import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const ADMIN_PIN = Deno.env.get('ADMIN_PIN') || 'UF-Admin@2025';
const ADMIN_TOKEN_SECRET =
  Deno.env.get('ADMIN_TOKEN_SECRET') ||
  crypto.createHash('sha256').update(`uf-admin-session:${ADMIN_PIN}`).digest('hex');

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
};

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json'
    }
  });
}

function slugify(text: string) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const ALPHANUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function normalizePhone(phone: unknown) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function hashPassword(plain: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plain: string, stored: string) {
  if (!plain || !stored || !String(stored).includes(':')) return false;
  try {
    const [salt, expectedHex] = String(stored).split(':');
    const actualBuf = crypto.scryptSync(String(plain), salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

function generateReadablePassword(phone = '') {
  const last4 =
    normalizePhone(phone).slice(-4) || String(Math.floor(1000 + Math.random() * 9000));
  let suffix = '';
  for (let i = 0; i < 3; i += 1) {
    suffix += ALPHANUM[crypto.randomInt(0, ALPHANUM.length)];
  }
  return `UF-${last4}-${suffix}`;
}

function createAdminToken(actor: { adminCode: string; adminName: string; adminRole: string } = {
  adminCode: 'OWNER',
  adminName: 'Store Owner',
  adminRole: 'owner'
}) {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      adminCode: actor.adminCode,
      adminName: actor.adminName,
      adminRole: actor.adminRole,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminTokenData(token: string) {
  if (!token || !String(token).includes('.')) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data?.role !== 'admin' || Number(data?.exp || 0) <= Date.now()) return null;
    return {
      adminCode: String(data.adminCode || 'OWNER'),
      adminName: String(data.adminName || 'Store Owner'),
      adminRole: String(data.adminRole || 'owner')
    };
  } catch {
    return null;
  }
}

function verifyAdminToken(token: string) {
  return Boolean(verifyAdminTokenData(token));
}

function getAdminActor(req: Request) {
  return (
    verifyAdminTokenData(extractBearer(req)) || {
      adminCode: 'OWNER',
      adminName: 'Store Owner',
      adminRole: 'owner'
    }
  );
}

function extractBearer(req: Request) {
  const auth = req.headers.get('authorization') || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

function requireAdmin(req: Request) {
  const token = extractBearer(req);
  if (!verifyAdminToken(token)) {
    return json({ error: 'Unauthorized admin session' }, 401);
  }
  return null;
}

async function ensureOwnerAdminExists() {
  const { data: existing } = await supabase
    .from('admin_users')
    .select('id')
    .eq('admin_code', 'OWNER')
    .maybeSingle();
  if (!existing) {
    await supabase.from('admin_users').insert({
      admin_code: 'OWNER',
      display_name: 'Store Owner',
      role: 'owner',
      pin_hash: hashPassword(ADMIN_PIN),
      is_active: true,
      created_by: 'SYSTEM'
    });
  }
}

async function logAdminAudit(
  actor: { adminCode: string; adminName: string; adminRole: string },
  action: string,
  entityType = '',
  entityRef = '',
  summary = ''
) {
  try {
    await supabase.from('admin_audit_logs').insert({
      admin_code: String(actor.adminCode || 'OWNER'),
      admin_name: String(actor.adminName || 'Store Owner'),
      admin_role: String(actor.adminRole || 'owner'),
      action: String(action || ''),
      entity_type: String(entityType || ''),
      entity_ref: String(entityRef || ''),
      summary: String(summary || '')
    });
  } catch (err) {
    console.error('logAdminAudit error:', err);
  }
}

async function getSettingsMap(): Promise<Record<string, string>> {
  const { data, error } = await supabase.from('settings').select('key, value');
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const r of data || []) {
    map[r.key] = r.value;
  }
  return map;
}

async function upsertSetting(key: string, value: string) {
  const { error } = await supabase
    .from('settings')
    .upsert({ key, value: String(value) }, { onConflict: 'key' });
  if (error) throw error;
}

async function getCustomerTokenSecret() {
  const { data } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'customer_token_secret')
    .maybeSingle();
  if (data?.value) return data.value;
  const fresh = crypto.randomBytes(32).toString('hex');
  await upsertSetting('customer_token_secret', fresh);
  return fresh;
}

async function signCustomerToken(customerId: number) {
  const secret = await getCustomerTokenSecret();
  const payload = Buffer.from(
    JSON.stringify({ cid: Number(customerId), exp: Date.now() + 90 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

async function verifyCustomerToken(token: string) {
  if (!token || !String(token).includes('.')) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  try {
    const secret = await getCustomerTokenSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.cid || !data?.exp || Date.now() > Number(data.exp)) return null;
    return Number(data.cid);
  } catch {
    return null;
  }
}

function sanitizeCustomerForClient(c: any) {
  if (!c) return null;
  return {
    id: c.id,
    customer_code: c.customer_code,
    name: c.name,
    email: c.email,
    phone: c.phone,
    address: c.address,
    city: c.city,
    state: c.state,
    pincode: c.pincode,
    is_active: Boolean(c.is_active),
    created_at: c.created_at
  };
}

function sanitizeCustomerForAdmin(c: any) {
  if (!c) return null;
  return {
    ...sanitizeCustomerForClient(c),
    temp_password: c.temp_password || '',
    notes: c.notes || '',
    updated_at: c.updated_at
  };
}

async function generateCustomerCode() {
  const { data } = await supabase
    .from('customers')
    .select('id')
    .order('id', { ascending: false })
    .limit(1);
  let nextNum = 1001 + Number(data?.[0]?.id || 0);
  while (true) {
    const candidate = `UF-U${nextNum}`;
    const { data: exists } = await supabase
      .from('customers')
      .select('id')
      .eq('customer_code', candidate)
      .maybeSingle();
    if (!exists) return candidate;
    nextNum += 1;
  }
}

async function findCustomerByContact(email?: string, phone?: string) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const normPhone = normalizePhone(phone);
  const { data: all } = await supabase.from('customers').select('*').order('id', { ascending: true });
  for (const row of all || []) {
    if (cleanEmail && String(row.email || '').trim().toLowerCase() === cleanEmail) return row;
    if (normPhone && normalizePhone(row.phone) === normPhone) return row;
  }
  return null;
}

async function findCustomerByLoginIdentifier(identifier: string) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const { data: all } = await supabase.from('customers').select('*');
  const upper = raw.toUpperCase();
  const lower = raw.toLowerCase();
  const norm = normalizePhone(raw);
  for (const row of all || []) {
    if (String(row.customer_code || '').toUpperCase() === upper) return row;
    if (raw.includes('@') && String(row.email || '').trim().toLowerCase() === lower) return row;
    if (norm && normalizePhone(row.phone) === norm) return row;
    if (String(row.email || '').trim().toLowerCase() === lower) return row;
  }
  return null;
}

async function getAuthenticatedCustomer(req: Request) {
  const token = extractBearer(req);
  if (!token) return null;
  const cid = await verifyCustomerToken(token);
  if (!cid) return null;
  const { data: cust } = await supabase
    .from('customers')
    .select('*')
    .eq('id', cid)
    .maybeSingle();
  if (!cust || !cust.is_active) return null;
  return cust;
}

async function logStockMovement(entry: {
  product_id?: number | null;
  variant_id?: number | null;
  sku?: string;
  name?: string;
  size_label?: string;
  movement_type: 'PACK_SCAN' | 'INVOICE_SALE' | 'WEBSITE_ORDER' | 'RESTOCK' | 'ADJUSTMENT';
  delta: number;
  new_stock: number;
  channel?: string;
  note?: string;
  admin_code?: string;
  admin_name?: string;
}) {
  const { error } = await supabase.from('stock_logs').insert({
    product_id: entry.product_id ?? null,
    variant_id: entry.variant_id ?? null,
    sku: String(entry.sku || ''),
    name: String(entry.name || ''),
    size_label: String(entry.size_label || ''),
    movement_type: entry.movement_type,
    delta: Math.trunc(Number(entry.delta || 0)),
    new_stock: Math.max(0, Math.trunc(Number(entry.new_stock || 0))),
    channel: String(entry.channel || ''),
    note: String(entry.note || ''),
    admin_code: String(entry.admin_code || ''),
    admin_name: String(entry.admin_name || '')
  });
  if (error) console.error('logStockMovement error:', error);
}

async function generateNextInvoiceNumber() {
  const { data: row } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'erp_next_invoice_seq')
    .maybeSingle();
  const seq = Math.max(1001, parseInt(row?.value || '1001', 10) || 1001);
  await upsertSetting('erp_next_invoice_seq', String(seq + 1));
  return { invoiceNumber: `INV-${seq}`, nextSeq: seq + 1 };
}

function round2(n: number) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function computeCommercialGst({
  subtotal,
  discountAmount = 0,
  shipping = 0,
  taxPct = 18,
  taxInclusive = true
}: {
  subtotal: number;
  discountAmount?: number;
  shipping?: number;
  taxPct?: number;
  taxInclusive?: boolean;
}) {
  const safeSubtotal = round2(Math.max(0, Number(subtotal || 0)));
  const safeDiscount = round2(Math.max(0, Math.min(safeSubtotal, Number(discountAmount || 0))));
  const safeShipping = round2(Math.max(0, Number(shipping || 0)));
  const safeRate = Math.max(0, Number(taxPct || 0));
  const netBeforeTaxOrGross = round2(Math.max(0, safeSubtotal - safeDiscount + safeShipping));

  let taxableAmount = 0;
  let taxAmount = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let grandTotal = 0;

  if (taxInclusive) {
    grandTotal = netBeforeTaxOrGross;
    taxableAmount = safeRate > 0 ? round2(grandTotal / (1 + safeRate / 100)) : grandTotal;
    taxAmount = round2(grandTotal - taxableAmount);
    cgstAmount = round2(taxAmount / 2);
    sgstAmount = round2(taxAmount - cgstAmount);
  } else {
    const taxableBase = round2(Math.max(0, safeSubtotal - safeDiscount));
    taxableAmount = taxableBase;
    cgstAmount = round2((taxableBase * (safeRate / 2)) / 100);
    sgstAmount = round2((taxableBase * (safeRate / 2)) / 100);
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

async function fetchRazorpayPaymentMeta(paymentId: string, keyId: string, keySecret: string) {
  if (!paymentId || !keyId || !keySecret) {
    return { methodLabel: 'Razorpay', upiTxnId: '', vpa: '' };
  }
  try {
    const auth = btoa(`${keyId}:${keySecret}`);
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return { methodLabel: 'Razorpay', upiTxnId: '', vpa: '' };
    const p = await res.json();
    const rawMethod = String(p?.method || '').toLowerCase();
    const methodLabel =
      rawMethod === 'upi'
        ? 'Razorpay · UPI'
        : rawMethod === 'card'
        ? 'Razorpay · Card'
        : rawMethod === 'netbanking'
        ? 'Razorpay · NetBanking'
        : rawMethod === 'wallet'
        ? 'Razorpay · Wallet'
        : 'Razorpay';
    const upiTxnId = String(
      p?.acquirer_data?.upi_transaction_id ||
        p?.acquirer_data?.rrn ||
        p?.acquirer_data?.bank_transaction_id ||
        p?.acquirer_data?.auth_code ||
        ''
    ).trim();
    const vpa = String(p?.vpa || '').trim();
    return { methodLabel, upiTxnId, vpa };
  } catch {
    return { methodLabel: 'Razorpay', upiTxnId: '', vpa: '' };
  }
}

function normalizeMetaAdAccountId(raw: unknown) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('act_')) return trimmed;
  const digits = trimmed.replace(/[^0-9]/g, '');
  return digits ? `act_${digits}` : trimmed;
}

function extractMetaActionMetric(list: any[] | undefined, priorityTypes: string[]) {
  if (!Array.isArray(list)) return 0;
  for (const t of priorityTypes) {
    const match = list.find((a) => a?.action_type === t);
    if (match && match.value !== undefined) return Number(match.value || 0);
  }
  return 0;
}

function parseMetaInsightRow(row: any = {}) {
  const spend = Number(row?.spend || 0);
  const impressions = Number(row?.impressions || 0);
  const reach = Number(row?.reach || 0);
  const clicks = Number(row?.clicks || 0);
  const ctr = Number(row?.ctr || (impressions > 0 ? (clicks / impressions) * 100 : 0));
  const cpc = Number(row?.cpc || (clicks > 0 ? spend / clicks : 0));
  const cpm = Number(row?.cpm || (impressions > 0 ? (spend / impressions) * 1000 : 0));
  const purchaseTypes = ['purchase', 'omni_purchase', 'offsite_conversion.fb_pixel_purchase'];
  const purchases = extractMetaActionMetric(row?.actions, purchaseTypes);
  const purchaseValue = extractMetaActionMetric(row?.action_values, purchaseTypes);
  const roas = spend > 0 ? Number((purchaseValue / spend).toFixed(2)) : 0;
  const costPerPurchase = purchases > 0 ? Number((spend / purchases).toFixed(2)) : 0;
  return {
    spend: round2(spend),
    impressions: Math.round(impressions),
    reach: Math.round(reach),
    clicks: Math.round(clicks),
    ctr: Number(ctr.toFixed(2)),
    cpc: round2(cpc),
    cpm: round2(cpm),
    purchases: Math.round(purchases),
    purchaseValue: round2(purchaseValue),
    roas,
    costPerPurchase
  };
}

async function fetchMetaGraphJson(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) {
    throw new Error(
      data?.error?.message || `Meta Graph API returned HTTP ${res.status}`
    );
  }
  return data;
}

async function hydrateProducts(products: any[]) {
  if (!products.length) return [];
  const ids = products.map((p) => p.id);
  const { data: variantRows, error } = await supabase
    .from('product_variants')
    .select('*')
    .in('product_id', ids)
    .order('sort_order', { ascending: true })
    .order('price', { ascending: true });
  if (error) throw error;

  const byProduct = new Map<number, any[]>();
  for (const v of variantRows || []) {
    if (!byProduct.has(v.product_id)) byProduct.set(v.product_id, []);
    byProduct.get(v.product_id)!.push(v);
  }
  return products.map((p) => {
    let parsedGallery: string[] = [];
    try {
      const raw = JSON.parse(p.gallery_images || '[]');
      if (Array.isArray(raw)) parsedGallery = raw.filter(Boolean);
    } catch {
      parsedGallery = [];
    }
    if (p.image_url && !parsedGallery.includes(p.image_url)) {
      parsedGallery = [p.image_url, ...parsedGallery];
    }
    return {
      ...p,
      gallery: parsedGallery,
      featured: Boolean(p.featured),
      is_active: Boolean(p.is_active),
      variants: byProduct.get(p.id) || []
    };
  });
}

function getBoxPricesMap(map: Record<string, string>) {
  return {
    2: Number(map.box_price_2 || 1399),
    3: Number(map.box_price_3 || map.box_price || 1999),
    4: Number(map.box_price_4 || 2599),
    5: Number(map.box_price_5 || 3149),
    6: Number(map.box_price_6 || 3699)
  };
}

function getBoxDiscountsMap(map: Record<string, string>) {
  return {
    2: Number(map.box_discount_2 ?? 10),
    3: Number(map.box_discount_3 ?? 15),
    4: Number(map.box_discount_4 ?? 20),
    5: Number(map.box_discount_5 ?? 25),
    6: Number(map.box_discount_6 ?? 30)
  };
}

async function evaluatePromoCode(rawCode: string, subtotal: number) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { error: 'Enter a promo code or gift card.' };

  const { data: promos } = await supabase
    .from('promo_codes')
    .select('*')
    .ilike('code', code)
    .limit(1);
  const promo = promos?.[0];
  if (!promo || !promo.is_active) {
    return { error: 'Invalid or inactive promo code.' };
  }
  if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
    return { error: 'This promo code has expired.' };
  }
  if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
    return { error: 'This code has reached its redemption limit.' };
  }
  if (subtotal < (promo.min_order_amount || 0)) {
    return {
      error: `Minimum purchase of ₹${Number(promo.min_order_amount).toLocaleString('en-IN')} required for ${promo.code}.`
    };
  }

  let discount = 0;
  if (promo.discount_type === 'percent') {
    discount = Math.round((subtotal * promo.discount_value) / 100);
    if (promo.max_discount && promo.max_discount > 0) {
      discount = Math.min(discount, promo.max_discount);
    }
  } else {
    discount = Number(promo.discount_value) || 0;
  }
  discount = Math.max(0, Math.min(subtotal, discount));

  return {
    promo: {
      ...promo,
      is_active: Boolean(promo.is_active)
    },
    discount
  };
}

async function computeVerifiedTotals(
  items: any[],
  promoCode: string | undefined,
  settingsMap: Record<string, string>
) {
  const boxDiscounts = getBoxDiscountsMap(settingsMap);
  const freeThreshold = Number(settingsMap.free_shipping_threshold || 1999);
  const shippingFee = Number(settingsMap.shipping_fee || 79);

  const { data: variantRows } = await supabase
    .from('product_variants')
    .select('*, products!inner(id, name, category, image_url, slug, is_active)')
    .eq('products.is_active', true);

  const varById = new Map<number, any>();
  for (const row of variantRows || []) {
    varById.set(Number(row.id), row);
  }

  const verifiedItems: any[] = [];
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.min(20, Number(item.qty) || 1));
    if (item.type === 'box') {
      const count = Array.isArray(item.boxItems) ? item.boxItems.length : 0;
      if (count < 2 || count > 6) {
        throw new Error('Custom box must contain between 2 and 6 items.');
      }
      const resolvedBoxItems = item.boxItems.map((bi: any) => {
        const v = varById.get(Number(bi.variantId));
        if (!v) throw new Error('One of the items in your custom box is no longer available.');
        return {
          productId: v.product_id,
          variantId: v.id,
          sku: v.sku || `UF-VAR-${v.id}`,
          name: v.products.name,
          variantLabel: v.label,
          category: v.products.category,
          image_url: v.image_url || v.products.image_url,
          individualPrice: v.price
        };
      });
      const itemsSum = resolvedBoxItems.reduce(
        (sum: number, bi: any) => sum + (Number(bi.individualPrice) || 0),
        0
      );
      const discountPct = Math.max(
        0,
        Math.min(90, Number((boxDiscounts as Record<number, number>)[count] ?? 15))
      );
      const discountAmount = Math.round((itemsSum * discountPct) / 100);
      const linePrice = Math.max(0, itemsSum - discountAmount);
      subtotal += linePrice * qty;
      verifiedItems.push({
        type: 'box',
        name: `Make Your Own Box (${resolvedBoxItems.map((b: any) => b.name).join(' + ')})`,
        variantLabel: `${count} items · ${discountPct}% OFF${item.giftWrap ? ` · ${item.giftWrap}` : ''}`,
        boxNote: item.boxNote || '',
        qty,
        price: linePrice,
        itemsSum,
        discountPct,
        boxItems: resolvedBoxItems,
        image_url: resolvedBoxItems[0]?.image_url || '/images/hero-box.jpg'
      });
    } else {
      const v = varById.get(Number(item.variantId));
      if (!v) throw new Error('Selected product variant is unavailable.');
      if (v.stock < qty) {
        throw new Error(`Insufficient stock for ${v.products.name} (${v.label}).`);
      }
      subtotal += v.price * qty;
      verifiedItems.push({
        type: 'single',
        productId: v.product_id,
        variantId: v.id,
        sku: v.sku || `UF-VAR-${v.id}`,
        slug: v.products.slug,
        name: v.products.name,
        variantLabel: v.label,
        category: v.products.category,
        qty,
        price: v.price,
        image_url: v.image_url || v.products.image_url
      });
    }
  }

  let discount = 0;
  let appliedPromoCode = '';
  if (promoCode && String(promoCode).trim()) {
    const promoEval = await evaluatePromoCode(promoCode, subtotal);
    if ('error' in promoEval && promoEval.error) {
      throw new Error(promoEval.error);
    }
    if ('discount' in promoEval) {
      discount = promoEval.discount;
      appliedPromoCode = promoEval.promo.code;
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const shipping = discountedSubtotal >= freeThreshold ? 0 : shippingFee;
  const total = discountedSubtotal + shipping;

  return { verifiedItems, subtotal, discount, appliedPromoCode, shipping, total };
}

async function syncInstagramReelsFromApi({ force = false } = {}) {
  const map = await getSettingsMap();
  const token = String(
    map.instagram_access_token || Deno.env.get('INSTAGRAM_ACCESS_TOKEN') || ''
  ).trim();
  if (!token) {
    return { synced: false, count: 0, reason: 'missing_token' };
  }
  const lastSyncedMs = map.instagram_last_synced_at
    ? Date.parse(map.instagram_last_synced_at)
    : 0;
  if (!force && lastSyncedMs && Date.now() - lastSyncedMs < 5 * 60 * 1000) {
    return { synced: false, count: 0, reason: 'cache_fresh' };
  }

  try {
    const fields =
      'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp';
    let handle = map.instagram_handle || '@universalfragrance_';
    let mediaData: any;

    if (token.startsWith('EAA')) {
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=instagram_business_account{id,username}&access_token=${encodeURIComponent(token)}`
      );
      const pagesJson = await pagesRes.json();
      if (!pagesRes.ok) {
        throw new Error(pagesJson?.error?.message || 'Facebook Graph API rejected the token.');
      }
      const igBiz = (pagesJson.data || []).find((p: any) => p.instagram_business_account)
        ?.instagram_business_account;
      if (!igBiz?.id) {
        throw new Error(
          'No Instagram Business Account found linked to this Meta token. Ensure @universalfragrance_ is linked to your Facebook Page and grant instagram_basic + pages_show_list permissions.'
        );
      }
      if (igBiz.username) handle = `@${igBiz.username.replace(/^@/, '')}`;
      const mRes = await fetch(
        `https://graph.facebook.com/v21.0/${igBiz.id}/media?fields=${fields}&limit=25&access_token=${encodeURIComponent(token)}`
      );
      mediaData = await mRes.json();
      if (!mRes.ok) {
        throw new Error(mediaData?.error?.message || 'Failed to fetch Instagram media.');
      }
    } else {
      const profileRes = await fetch(
        `https://graph.instagram.com/v21.0/me?fields=id,username&access_token=${encodeURIComponent(token)}`
      );
      const profileJson = await profileRes.json();
      if (profileRes.ok && profileJson?.username) {
        handle = `@${profileJson.username.replace(/^@/, '')}`;
      }
      const mRes = await fetch(
        `https://graph.instagram.com/v21.0/me/media?fields=${fields}&limit=25&access_token=${encodeURIComponent(token)}`
      );
      mediaData = await mRes.json();
      if (!mRes.ok) {
        throw new Error(mediaData?.error?.message || 'Invalid Instagram Access Token.');
      }
    }

    const items = (mediaData?.data || []).filter(
      (m: any) =>
        m.media_type === 'VIDEO' ||
        m.media_product_type === 'REELS' ||
        m.media_type === 'IMAGE' ||
        m.media_type === 'CAROUSEL_ALBUM'
    );

    const syncedAt = new Date().toISOString();
    let count = 0;

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      const extId = String(item.id);
      const caption = String(item.caption || '').trim();
      const firstLine = caption
        .split(/\r?\n/)[0]
        .replace(/#\S+/g, '')
        .trim()
        .slice(0, 68);
      const title =
        firstLine ||
        (item.media_product_type === 'REELS'
          ? 'Instagram Reel'
          : 'Universal Fragrance Showcase');
      const isVid = item.media_type === 'VIDEO' || item.media_product_type === 'REELS';
      const videoUrl = isVid ? item.media_url || '' : '';
      const posterUrl = isVid
        ? item.thumbnail_url || ''
        : item.media_url || item.thumbnail_url || '';

      const { data: existing } = await supabase
        .from('reels')
        .select('id')
        .eq('external_id', extId)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('reels')
          .update({
            title,
            handle,
            caption,
            video_url: videoUrl,
            poster_url: posterUrl,
            instagram_url: item.permalink || ''
          })
          .eq('id', existing.id);
      } else {
        await supabase.from('reels').insert({
          title,
          handle,
          caption,
          video_url: videoUrl,
          poster_url: posterUrl,
          instagram_url: item.permalink || '',
          external_id: extId,
          source: 'instagram_api',
          product_slug: '',
          is_active: true,
          sort_order: idx + 1
        });
      }
      count += 1;
    }

    await upsertSetting('instagram_handle', handle);
    await upsertSetting('instagram_last_synced_at', syncedAt);
    await upsertSetting('instagram_sync_error', '');
    return { synced: true, count, synced_at: syncedAt, handle };
  } catch (err: any) {
    await upsertSetting('instagram_sync_error', String(err?.message || 'Instagram sync failed'));
    return { synced: false, count: 0, error: err?.message || 'Instagram sync failed' };
  }
}

async function readJsonBody(req: Request) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const url = new URL(req.url);
    let route = url.pathname
      .replace(/^\/functions\/v1\/api/, '')
      .replace(/^\/api/, '');
    if (!route.startsWith('/')) route = '/' + route;
    if (route.length > 1 && route.endsWith('/')) route = route.slice(0, -1);
    const method = req.method.toUpperCase();

    // ---------- HEALTH ----------
    if (method === 'GET' && route === '/health') {
      return json({ ok: true, service: 'universal-fragrance-supabase-api' });
    }

    // ---------- SETTINGS ----------
    if (method === 'GET' && route === '/settings') {
      const map = await getSettingsMap();
      return json({
        box_price: Number(map.box_price || 1999),
        box_size: Number(map.box_size || 3),
        box_prices: getBoxPricesMap(map),
        box_discounts: getBoxDiscountsMap(map),
        show_box_section: map.show_box_section !== 'false',
        show_announcement_bar: map.show_announcement_bar !== 'false',
        announcement_text:
          map.announcement_text ||
          '✨ Free Shipping above ₹1,999  •  🎁 Make Your Own 2–6 Scent Combo Box  •  🏷️ Use code WELCOME10 for 10% OFF on orders above ₹1,000',
        free_shipping_threshold: Number(map.free_shipping_threshold || 1999),
        shipping_fee: Number(map.shipping_fee || 79),
        whatsapp_number: map.whatsapp_number || '919429235407',
        whatsapp_display: map.whatsapp_display || '+91 94292 35407',
        store_url: map.store_url || 'http://localhost:3001',
        courier_partner: map.courier_partner || 'The Professional Couriers',
        courier_tracking_url: map.courier_tracking_url || 'https://www.tpcglobe.com/',
        courier_partners_list:
          map.courier_partners_list || 'The Professional Couriers, Blue Dart, Delhivery, DTDC',
        contact_email: map.contact_email || '',
        store_address: map.store_address || '',
        contact_phones: map.contact_phones || '',
        business_hours: map.business_hours || '',
        instagram_handle: map.instagram_handle || '@universalfragrance_',
        instagram_url:
          map.instagram_url || 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk',
        instagram_live_connected: Boolean(
          map.instagram_access_token || Deno.env.get('INSTAGRAM_ACCESS_TOKEN')
        ),
        instagram_auto_sync: map.instagram_auto_sync !== 'false',
        instagram_last_synced_at: map.instagram_last_synced_at || '',
        facebook_url: map.facebook_url || 'https://facebook.com/universalfragrance',
        youtube_url: map.youtube_url || '',
        extra_link_label: map.extra_link_label || 'Shop Combo Box (2–6 Scents)',
        extra_link_url: map.extra_link_url || '/#box',
        label_thank_you_note:
          map.label_thank_you_note ||
          'Thank you for choosing UNIVERSAL FRAGRANCE! Handcrafted in small batches to linger with you. Scan the QR code to explore more scents & connect with us.',
        razorpay_key_id: map.razorpay_key_id || Deno.env.get('RAZORPAY_KEY_ID') || '',
        razorpay_demo_mode: false,
        razorpay_live_ready: Boolean(
          (map.razorpay_key_id || Deno.env.get('RAZORPAY_KEY_ID')) &&
            (map.razorpay_key_secret || Deno.env.get('RAZORPAY_KEY_SECRET'))
        ),
        cod_enabled: map.cod_enabled !== 'false',
        store_tagline: map.store_tagline || '',
        meta_pixel_id: map.meta_pixel_id || ''
      });
    }

    // ---------- RAZORPAY CREATE ORDER ----------
    if (method === 'POST' && route === '/payments/razorpay/create-order') {
      const body = await readJsonBody(req);
      const { items, promo_code } = body;
      if (!Array.isArray(items) || items.length === 0) {
        return json({ error: 'Your bag is empty.' }, 400);
      }
      const map = await getSettingsMap();
      let totals;
      try {
        totals = await computeVerifiedTotals(items, promo_code, map);
      } catch (err: any) {
        return json({ error: err.message }, 400);
      }
      const keyId = map.razorpay_key_id || Deno.env.get('RAZORPAY_KEY_ID') || '';
      const keySecret = map.razorpay_key_secret || Deno.env.get('RAZORPAY_KEY_SECRET') || '';

      if (!keyId || !keySecret) {
        return json(
          {
            error:
              'Live Razorpay Key ID & Key Secret are not configured yet. Please add them in Admin → Settings & Backup.'
          },
          400
        );
      }

      try {
        const auth = btoa(`${keyId}:${keySecret}`);
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            amount: totals.total * 100,
            currency: 'INR',
            receipt: `uf_${Date.now()}`
          })
        });
        const rzpData = await rzpRes.json();
        if (!rzpRes.ok) {
          throw new Error(rzpData?.error?.description || 'Failed to create Razorpay order');
        }
        return json({
          mode: 'live',
          key_id: keyId,
          razorpay_order_id: rzpData.id,
          amount: totals.total,
          amount_paise: totals.total * 100,
          currency: 'INR'
        });
      } catch (err: any) {
        return json({ error: err.message || 'Razorpay API unavailable' }, 502);
      }
    }

    // ---------- PROMO VALIDATE ----------
    if (method === 'POST' && route === '/promos/validate') {
      const body = await readJsonBody(req);
      const result = await evaluatePromoCode(body.code, Number(body.subtotal) || 0);
      if ('error' in result) return json({ error: result.error }, 400);
      return json(result);
    }

    // ---------- PUBLIC REELS / BANNERS / PRODUCTS ----------
    if (method === 'GET' && route === '/reels') {
      const map = await getSettingsMap();
      const hasToken = Boolean(
        map.instagram_access_token || Deno.env.get('INSTAGRAM_ACCESS_TOKEN')
      );
      if (hasToken && map.instagram_auto_sync !== 'false') {
        await syncInstagramReelsFromApi({ force: false });
      }
      const latestMap = await getSettingsMap();
      const { data: rows } = await supabase
        .from('reels')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: false });
      return json({
        reels: (rows || []).map((r) => ({ ...r, is_active: Boolean(r.is_active) })),
        instagram_live_connected: hasToken,
        instagram_last_synced_at: latestMap.instagram_last_synced_at || ''
      });
    }

    if (method === 'GET' && route === '/banners') {
      const { data: rows } = await supabase
        .from('banners')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });
      return json({
        banners: (rows || []).map((b) => ({ ...b, is_active: Boolean(b.is_active) }))
      });
    }

    if (method === 'GET' && route === '/products') {
      const category = url.searchParams.get('category');
      const search = url.searchParams.get('search');
      const sort = url.searchParams.get('sort');

      const { data: rows, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });
      if (error) throw error;
      let items = await hydrateProducts(rows || []);

      if (category && category !== 'all') {
        items = items.filter((p) => p.category === category);
      }
      if (search && String(search).trim()) {
        const q = String(search).trim().toLowerCase();
        items = items.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.short_notes.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.top_notes.toLowerCase().includes(q) ||
            p.heart_notes.toLowerCase().includes(q) ||
            p.base_notes.toLowerCase().includes(q)
        );
      }
      const getMinPrice = (p: any) =>
        p.variants.length ? Math.min(...p.variants.map((v: any) => v.price)) : 0;
      if (sort === 'price_asc') items.sort((a, b) => getMinPrice(a) - getMinPrice(b));
      else if (sort === 'price_desc') items.sort((a, b) => getMinPrice(b) - getMinPrice(a));
      else if (sort === 'newest') items.sort((a, b) => b.id - a.id);

      return json({ products: items });
    }

    if (method === 'GET' && route.startsWith('/products/')) {
      const slug = decodeURIComponent(route.slice('/products/'.length));
      const { data: row } = await supabase
        .from('products')
        .select('*')
        .eq('slug', slug)
        .eq('is_active', true)
        .maybeSingle();
      if (!row) return json({ error: 'Product not found' }, 404);
      const [product] = await hydrateProducts([row]);
      return json({ product });
    }

    // ---------- ORDERS CREATE & TRACK ----------
    if (method === 'POST' && route === '/orders') {
      const body = await readJsonBody(req);
      const {
        customer_name,
        email,
        phone,
        address,
        city,
        state,
        pincode,
        items,
        payment_method,
        payment_id,
        gateway_order_id,
        razorpay_signature,
        promo_code,
        notes,
        account_password
      } = body;

      if (!customer_name || !phone || !address || !city || !state || !pincode) {
        return json({ error: 'Please complete all required delivery details.' }, 400);
      }
      if (!Array.isArray(items) || items.length === 0) {
        return json({ error: 'Your bag is empty.' }, 400);
      }

      const settings = await getSettingsMap();
      const isCodOrder = String(payment_method || '').toUpperCase() === 'COD';
      if (isCodOrder && settings.cod_enabled === 'false') {
        return json(
          {
            error:
              'Cash on Delivery (COD) is currently turned off. Please pay online via Razorpay.'
          },
          400
        );
      }

      let totals;
      try {
        totals = await computeVerifiedTotals(items, promo_code, settings);
      } catch (err: any) {
        return json({ error: err.message }, 400);
      }

      const { verifiedItems, subtotal, discount, appliedPromoCode, shipping, total } = totals;
      const keyId = settings.razorpay_key_id || Deno.env.get('RAZORPAY_KEY_ID') || '';
      const keySecret = settings.razorpay_key_secret || Deno.env.get('RAZORPAY_KEY_SECRET') || '';
      let resolvedPaymentMethod = isCodOrder ? 'COD' : String(payment_method || 'Razorpay');
      let upiTxnId = '';
      let paymentRef = '';

      if (!isCodOrder) {
        if (!keySecret) {
          return json(
            {
              error:
                'Live Razorpay is not configured yet. Please add Razorpay keys in Admin Settings or select Cash on Delivery.'
            },
            400
          );
        }
        if (!razorpay_signature || !gateway_order_id || !payment_id) {
          return json(
            {
              error: 'Razorpay payment confirmation is missing. Please complete online payment.'
            },
            400
          );
        }
        const expectedSig = crypto
          .createHmac('sha256', keySecret)
          .update(`${gateway_order_id}|${payment_id}`)
          .digest('hex');
        if (expectedSig !== razorpay_signature) {
          return json({ error: 'Payment signature verification failed.' }, 400);
        }

        const rzpMeta = await fetchRazorpayPaymentMeta(String(payment_id), keyId, keySecret);
        resolvedPaymentMethod = rzpMeta.methodLabel || resolvedPaymentMethod;
        upiTxnId = rzpMeta.upiTxnId || '';
        paymentRef = [
          upiTxnId ? `UPI Txn: ${upiTxnId}` : '',
          rzpMeta.vpa ? `VPA: ${rzpMeta.vpa}` : '',
          String(payment_id || '')
        ]
          .filter(Boolean)
          .join(' · ');
      }

      const orderNumber = `UF-${Math.floor(100000 + Math.random() * 900000)}`;
      const paymentStatus = isCodOrder ? 'pending' : 'paid';
      const initialStatus = isCodOrder ? 'placed' : 'confirmed';
      const finalPaymentId = isCodOrder ? '' : String(payment_id || '');
      const finalGatewayOrderId = isCodOrder ? '' : String(gateway_order_id || '');

      const signedInCustomer = await getAuthenticatedCustomer(req);
      let accountResult: { customer: any; isNew: boolean; generatedPassword?: string } = {
        customer: null,
        isNew: false
      };

      if (signedInCustomer) {
        await supabase
          .from('customers')
          .update({
            name: String(customer_name).trim(),
            address: String(address).trim(),
            city: String(city).trim(),
            state: String(state).trim(),
            pincode: String(pincode).trim(),
            updated_at: new Date().toISOString()
          })
          .eq('id', signedInCustomer.id);
        const { data: refreshed } = await supabase
          .from('customers')
          .select('*')
          .eq('id', signedInCustomer.id)
          .single();
        accountResult = { customer: refreshed, isNew: false };
      } else {
        const existingMatch = await findCustomerByContact(email, phone);
        if (existingMatch) {
          await supabase
            .from('customers')
            .update({
              name: String(customer_name).trim() || existingMatch.name,
              email: existingMatch.email || String(email || '').trim(),
              phone: existingMatch.phone || String(phone || '').trim(),
              address: String(address).trim() || existingMatch.address,
              city: String(city).trim() || existingMatch.city,
              state: String(state).trim() || existingMatch.state,
              pincode: String(pincode).trim() || existingMatch.pincode,
              updated_at: new Date().toISOString()
            })
            .eq('id', existingMatch.id);
          const { data: refreshed } = await supabase
            .from('customers')
            .select('*')
            .eq('id', existingMatch.id)
            .single();
          accountResult = { customer: refreshed, isNew: false };
        } else if (String(email || '').trim() || String(phone || '').trim()) {
          const code = await generateCustomerCode();
          const chosen =
            account_password && String(account_password).trim().length >= 4
              ? String(account_password).trim()
              : generateReadablePassword(String(phone || ''));
          const { data: createdCust, error: custErr } = await supabase
            .from('customers')
            .insert({
              customer_code: code,
              name: String(customer_name).trim() || 'Guest Customer',
              email: String(email || '').trim(),
              phone: String(phone || '').trim(),
              address: String(address).trim(),
              city: String(city).trim(),
              state: String(state).trim(),
              pincode: String(pincode).trim(),
              password_hash: hashPassword(chosen),
              temp_password: chosen,
              is_active: true
            })
            .select()
            .single();
          if (custErr) throw custErr;
          accountResult = { customer: createdCust, isNew: true, generatedPassword: chosen };
        }
      }

      // Decrement variant stocks & log movements
      for (const vi of verifiedItems) {
        if (vi.type === 'single') {
          const { data: vr } = await supabase
            .from('product_variants')
            .select('id, product_id, label, sku, stock')
            .eq('id', vi.variantId)
            .maybeSingle();
          if (vr) {
            const nextStock = Math.max(0, Number(vr.stock || 0) - vi.qty);
            await supabase
              .from('product_variants')
              .update({ stock: nextStock })
              .eq('id', vi.variantId);
            await logStockMovement({
              product_id: vr.product_id,
              variant_id: vr.id,
              sku: vr.sku || `UF-VAR-${vr.id}`,
              name: vi.name || 'Website Product',
              size_label: vr.label || vi.variantLabel || '',
              movement_type: 'WEBSITE_ORDER',
              delta: -vi.qty,
              new_stock: nextStock,
              channel: 'Website (Live)',
              note: `Website Order • ${orderNumber}`
            });
          }
        } else if (vi.type === 'box') {
          for (const bi of vi.boxItems) {
            const { data: vr } = await supabase
              .from('product_variants')
              .select('id, product_id, label, sku, stock')
              .eq('id', bi.variantId)
              .maybeSingle();
            if (vr) {
              const nextStock = Math.max(0, Number(vr.stock || 0) - vi.qty);
              await supabase
                .from('product_variants')
                .update({ stock: nextStock })
                .eq('id', bi.variantId);
              await logStockMovement({
                product_id: vr.product_id,
                variant_id: vr.id,
                sku: vr.sku || `UF-VAR-${vr.id}`,
                name: bi.name || vi.name || 'Custom Box Item',
                size_label: vr.label || bi.variantLabel || '',
                movement_type: 'WEBSITE_ORDER',
                delta: -vi.qty,
                new_stock: nextStock,
                channel: 'Website (Live)',
                note: `Custom Box • ${orderNumber}`
              });
            }
          }
        }
      }

      if (appliedPromoCode) {
        const { data: pr } = await supabase
          .from('promo_codes')
          .select('id, used_count')
          .eq('code', appliedPromoCode)
          .maybeSingle();
        if (pr) {
          await supabase
            .from('promo_codes')
            .update({ used_count: Number(pr.used_count || 0) + 1 })
            .eq('id', pr.id);
        }
      }

      const { data: createdOrder, error: orderErr } = await supabase
        .from('orders')
        .insert({
          order_number: orderNumber,
          customer_name: String(customer_name).trim(),
          email: String(email || '').trim(),
          phone: String(phone).trim(),
          address: String(address).trim(),
          city: String(city).trim(),
          state: String(state).trim(),
          pincode: String(pincode).trim(),
          items_json: JSON.stringify(verifiedItems),
          subtotal,
          discount,
          promo_code: appliedPromoCode,
          shipping,
          total,
          payment_method: resolvedPaymentMethod,
          payment_status: paymentStatus,
          payment_id: finalPaymentId,
          gateway_order_id: finalGatewayOrderId,
          upi_transaction_id: upiTxnId,
          auto_created_account: Boolean(accountResult?.isNew),
          customer_id: accountResult?.customer?.id || null,
          order_status: initialStatus,
          tracking_url: settings.courier_tracking_url || 'https://www.tpcglobe.com/',
          courier_name: settings.courier_partner || 'The Professional Couriers',
          notes: String(notes || '').trim()
        })
        .select()
        .single();
      if (orderErr) throw orderErr;

      // Auto-generate commercial 18% GST invoice (9% CGST + 9% SGST inclusive) in Supabase ERP
      let generatedInvoice: any = null;
      try {
        const { invoiceNumber } = await generateNextInvoiceNumber();
        const invoiceItems = verifiedItems.map((it: any) => ({
          productId: it.productId || null,
          variantId: it.variantId || null,
          sku: it.sku || (it.type === 'box' ? 'UF-BOX' : ''),
          name: it.variantLabel ? `${it.name} (${it.variantLabel})` : it.name,
          qty: Number(it.qty || 1),
          price: Number(it.price || 0)
        }));
        const defaultGstRate = Number(settings.erp_default_tax ?? 18);
        const gst = computeCommercialGst({
          subtotal,
          discountAmount: discount,
          shipping,
          taxPct: defaultGstRate,
          taxInclusive: true
        });
        const discountPctVal = subtotal > 0 ? round2((discount / subtotal) * 100) : 0;
        const fullAddr = [address, city, state, pincode].filter(Boolean).join(', ');
        const { data: invRow, error: invErr } = await supabase
          .from('erp_invoices')
          .insert({
            invoice_number: invoiceNumber,
            record_type: 'invoice',
            channel: 'Website (Live)',
            order_ref: orderNumber,
            payment_mode: resolvedPaymentMethod,
            payment_ref: paymentRef || finalPaymentId,
            upi_transaction_id: upiTxnId,
            customer_name: String(customer_name).trim() || 'Website Customer',
            customer_phone: String(phone).trim(),
            customer_address: fullAddr,
            items_json: JSON.stringify(invoiceItems),
            subtotal: gst.subtotal,
            discount_pct: discountPctVal,
            discount_amount: gst.discountAmount,
            tax_pct: gst.taxPct,
            tax_inclusive: true,
            taxable_amount: gst.taxableAmount,
            cgst_amount: gst.cgstAmount,
            sgst_amount: gst.sgstAmount,
            shipping: gst.shipping,
            grand_total: gst.grandTotal,
            deduct_stock: false,
            invoiced: true,
            website_order_id: createdOrder.id
          })
          .select()
          .single();
        if (!invErr && invRow) {
          await supabase
            .from('orders')
            .update({ invoice_number: invRow.invoice_number })
            .eq('id', createdOrder.id);
          createdOrder.invoice_number = invRow.invoice_number;
          generatedInvoice = {
            id: invRow.id,
            invoiceNumber: invRow.invoice_number,
            channel: invRow.channel,
            orderRef: invRow.order_ref,
            paymentMode: invRow.payment_mode,
            paymentRef: invRow.payment_ref,
            upiTransactionId: invRow.upi_transaction_id,
            ...gst
          };
        }
      } catch (autoInvErr) {
        console.error('Auto website invoice error:', autoInvErr);
      }

      const accountPayload =
        accountResult?.isNew && accountResult?.customer
          ? {
              customer_code: accountResult.customer.customer_code,
              username:
                accountResult.customer.email ||
                accountResult.customer.phone ||
                accountResult.customer.customer_code,
              temp_password: accountResult.generatedPassword || accountResult.customer.temp_password || '',
              email: accountResult.customer.email,
              phone: accountResult.customer.phone,
              is_new: true,
              token: await signCustomerToken(accountResult.customer.id),
              customer: sanitizeCustomerForClient(accountResult.customer)
            }
          : accountResult?.customer
          ? {
              customer_code: accountResult.customer.customer_code,
              is_new: false
            }
          : null;

      return json(
        {
          order: {
            ...createdOrder,
            customer_code: accountResult?.customer?.customer_code || '',
            items: JSON.parse(createdOrder.items_json)
          },
          account: accountPayload,
          invoice: generatedInvoice
        },
        201
      );
    }

    if (method === 'GET' && route.startsWith('/orders/invoice/')) {
      const orderNum = decodeURIComponent(route.slice('/orders/invoice/'.length)).trim().toUpperCase();
      if (!orderNum) return json({ error: 'Order number is required.' }, 400);

      const { data: ord } = await supabase
        .from('orders')
        .select('*')
        .ilike('order_number', orderNum)
        .limit(1)
        .maybeSingle();
      if (!ord) return json({ error: 'Invoice not found for that order number.' }, 404);

      const [{ data: inv }, map] = await Promise.all([
        supabase
          .from('erp_invoices')
          .select('*')
          .or(`website_order_id.eq.${ord.id},order_ref.ilike.${ord.order_number}`)
          .eq('record_type', 'invoice')
          .order('id', { ascending: false })
          .limit(1)
          .maybeSingle(),
        getSettingsMap()
      ]);

      const defaultRate = Number(inv?.tax_pct ?? map.erp_default_tax ?? 18);
      const gst = computeCommercialGst({
        subtotal: Number(inv?.subtotal ?? ord.subtotal ?? 0),
        discountAmount: Number(inv?.discount_amount ?? ord.discount ?? 0),
        shipping: Number(inv?.shipping ?? ord.shipping ?? 0),
        taxPct: defaultRate,
        taxInclusive: inv?.tax_inclusive !== false
      });

      const items = (() => {
        try {
          if (inv?.items_json) return JSON.parse(inv.items_json);
          return JSON.parse(ord.items_json || '[]').map((it: any) => ({
            productId: it.productId,
            variantId: it.variantId,
            sku: it.sku || '',
            name: it.variantLabel ? `${it.name} (${it.variantLabel})` : it.name,
            qty: Number(it.qty || 1),
            price: Number(it.price || 0)
          }));
        } catch {
          return [];
        }
      })();

      return json({
        invoice: {
          invoiceNumber: inv?.invoice_number || ord.invoice_number || `INV-${ord.id}`,
          orderNumber: ord.order_number,
          date: inv?.created_at || ord.created_at,
          channel: inv?.channel || 'Website (Live)',
          paymentMode: inv?.payment_mode || ord.payment_method || 'Razorpay',
          paymentStatus: ord.payment_status || 'paid',
          paymentId: ord.payment_id || '',
          upiTransactionId: inv?.upi_transaction_id || ord.upi_transaction_id || '',
          paymentRef: inv?.payment_ref || ord.upi_transaction_id || ord.payment_id || '',
          customerName: inv?.customer_name || ord.customer_name || '',
          customerPhone: inv?.customer_phone || ord.phone || '',
          customerEmail: ord.email || '',
          customerAddress:
            inv?.customer_address ||
            [ord.address, ord.city, ord.state, ord.pincode].filter(Boolean).join(', '),
          customerState: ord.state || '',
          promoCode: ord.promo_code || '',
          items,
          ...gst
        },
        business: {
          bizName: map.erp_biz_name || 'Universal Fragrance',
          bizAddress: map.erp_biz_address || map.store_address || '',
          bizState: map.erp_biz_state || '',
          bizPhone: map.erp_biz_phone || map.whatsapp_display || '',
          bizEmail: map.contact_email || '',
          bizTaxId: map.erp_biz_tax_id || '',
          currency: map.erp_currency || '₹'
        }
      });
    }

    if (method === 'GET' && route.startsWith('/orders/track/')) {
      const q = decodeURIComponent(route.slice('/orders/track/'.length)).trim().toUpperCase();
      if (!q) return json({ error: 'Order number or tracking ID required.' }, 400);

      const { data: matching } = await supabase
        .from('orders')
        .select('*')
        .or(`order_number.ilike.${q},tracking_id.ilike.${q}`)
        .limit(1);
      const order = matching?.[0];
      if (!order) {
        return json(
          { error: 'No order found matching that order number or tracking ID.' },
          404
        );
      }
      return json({
        order: {
          order_number: order.order_number,
          customer_name: order.customer_name,
          city: order.city,
          state: order.state,
          items: JSON.parse(order.items_json),
          subtotal: order.subtotal,
          shipping: order.shipping,
          total: order.total,
          payment_method: order.payment_method,
          payment_status: order.payment_status,
          order_status: order.order_status,
          tracking_id: order.tracking_id,
          tracking_url: order.tracking_url,
          courier_name: order.courier_name,
          created_at: order.created_at,
          updated_at: order.updated_at
        }
      });
    }

    // ---------- CUSTOMER AUTH & ACCOUNT ----------
    if (method === 'POST' && route === '/auth/login') {
      const { identifier, password } = await readJsonBody(req);
      if (!identifier || !password) {
        return json({ error: 'Enter your Customer ID, email, or phone and password.' }, 400);
      }
      const customer = await findCustomerByLoginIdentifier(identifier);
      if (!customer) {
        return json({ error: 'No account found with that ID, email, or phone number.' }, 401);
      }
      if (!customer.is_active) {
        return json({ error: 'This account has been paused. Please contact support.' }, 403);
      }
      if (!verifyPassword(String(password).trim(), customer.password_hash)) {
        return json({ error: 'Incorrect password. Please try again.' }, 401);
      }
      const token = await signCustomerToken(customer.id);
      return json({ token, customer: sanitizeCustomerForClient(customer) });
    }

    if (method === 'POST' && route === '/auth/register') {
      const { name, email, phone, password, address, city, state, pincode } =
        await readJsonBody(req);
      if (!name || (!email && !phone)) {
        return json({ error: 'Name, email, and phone number are required.' }, 400);
      }
      const chosenPassword = String(password || '').trim();
      if (chosenPassword.length < 4) {
        return json({ error: 'Please create a password (at least 4 characters).' }, 400);
      }
      const existing = await findCustomerByContact(email, phone);
      if (existing) {
        return json(
          {
            error: `An account (${existing.customer_code}) already exists for this email or phone. Please sign in instead.`
          },
          409
        );
      }
      const code = await generateCustomerCode();
      const { data: customer, error: custErr } = await supabase
        .from('customers')
        .insert({
          customer_code: code,
          name: String(name).trim(),
          email: String(email || '').trim(),
          phone: String(phone || '').trim(),
          address: String(address || '').trim(),
          city: String(city || '').trim(),
          state: String(state || '').trim(),
          pincode: String(pincode || '').trim(),
          password_hash: hashPassword(chosenPassword),
          temp_password: chosenPassword,
          is_active: true
        })
        .select()
        .single();
      if (custErr) throw custErr;

      // Link unlinked guest orders matching email/phone
      const cleanEmail = String(email || '').trim().toLowerCase();
      const normPhone = normalizePhone(phone);
      const { data: unlinked } = await supabase
        .from('orders')
        .select('id, email, phone')
        .is('customer_id', null);
      for (const o of unlinked || []) {
        if (
          (cleanEmail && String(o.email || '').trim().toLowerCase() === cleanEmail) ||
          (normPhone && normalizePhone(o.phone) === normPhone)
        ) {
          await supabase.from('orders').update({ customer_id: customer.id }).eq('id', o.id);
        }
      }

      const token = await signCustomerToken(customer.id);
      return json({ token, customer: sanitizeCustomerForClient(customer) }, 201);
    }

    if (method === 'GET' && route === '/account/me') {
      const customer = await getAuthenticatedCustomer(req);
      if (!customer) return json({ error: 'Please sign in to access your account.' }, 401);

      const cleanEmail = String(customer.email || '').trim().toLowerCase();
      const normPhone = normalizePhone(customer.phone);
      const { data: allUnlinked } = await supabase
        .from('orders')
        .select('id, email, phone')
        .is('customer_id', null);
      for (const u of allUnlinked || []) {
        if (
          (cleanEmail && String(u.email || '').trim().toLowerCase() === cleanEmail) ||
          (normPhone && normalizePhone(u.phone) === normPhone)
        ) {
          await supabase.from('orders').update({ customer_id: customer.id }).eq('id', u.id);
        }
      }

      const { data: orderRows } = await supabase
        .from('orders')
        .select('*')
        .eq('customer_id', customer.id)
        .order('id', { ascending: false });

      return json({
        customer: sanitizeCustomerForClient(customer),
        orders: (orderRows || []).map((o) => ({
          ...o,
          items: JSON.parse(o.items_json || '[]')
        }))
      });
    }

    if (method === 'PUT' && route === '/account/me') {
      const customer = await getAuthenticatedCustomer(req);
      if (!customer) return json({ error: 'Please sign in to access your account.' }, 401);

      const { name, email, phone, address, city, state, pincode, current_password, new_password } =
        await readJsonBody(req);

      let nextHash = customer.password_hash;
      let nextTemp = customer.temp_password;
      if (new_password && String(new_password).trim()) {
        const trimmedNew = String(new_password).trim();
        if (trimmedNew.length < 4) {
          return json({ error: 'New password must be at least 4 characters.' }, 400);
        }
        if (
          current_password &&
          !verifyPassword(String(current_password).trim(), customer.password_hash)
        ) {
          return json({ error: 'Current password is incorrect.' }, 400);
        }
        nextHash = hashPassword(trimmedNew);
        nextTemp = '';
      }

      const { data: updated, error: updErr } = await supabase
        .from('customers')
        .update({
          name: name !== undefined ? String(name).trim() : customer.name,
          email: email !== undefined ? String(email).trim() : customer.email,
          phone: phone !== undefined ? String(phone).trim() : customer.phone,
          address: address !== undefined ? String(address).trim() : customer.address,
          city: city !== undefined ? String(city).trim() : customer.city,
          state: state !== undefined ? String(state).trim() : customer.state,
          pincode: pincode !== undefined ? String(pincode).trim() : customer.pincode,
          password_hash: nextHash,
          temp_password: nextTemp,
          updated_at: new Date().toISOString()
        })
        .eq('id', customer.id)
        .select()
        .single();
      if (updErr) throw updErr;
      return json({ customer: sanitizeCustomerForClient(updated) });
    }

    // ---------- ADMIN API ----------
    if (method === 'POST' && route === '/admin/login') {
      const { pin, adminId } = await readJsonBody(req);
      const cleanPin = String(pin || '');
      const requestedCode = String(adminId || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '');

      await ensureOwnerAdminExists();
      const targetCode = requestedCode || 'OWNER';

      const { data: userRow } = await supabase
        .from('admin_users')
        .select('*')
        .eq('admin_code', targetCode)
        .maybeSingle();

      if (userRow) {
        if (!userRow.is_active) {
          return json({ error: 'This Admin ID is deactivated. Contact the Owner.' }, 403);
        }
        const okPin =
          verifyPassword(cleanPin, userRow.pin_hash) ||
          (userRow.admin_code === 'OWNER' && cleanPin === ADMIN_PIN);
        if (!okPin) {
          return json({ error: 'Invalid Admin ID or Password / PIN.' }, 401);
        }
        const actor = {
          adminCode: userRow.admin_code,
          adminName: userRow.display_name,
          adminRole: userRow.role || 'staff'
        };
        await supabase
          .from('admin_users')
          .update({ last_login_at: new Date().toISOString() })
          .eq('id', userRow.id);
        await logAdminAudit(actor, 'LOGIN', 'admin_user', actor.adminCode, `Signed in as ${actor.adminCode}`);
        return json({ token: createAdminToken(actor), admin: actor });
      }

      if (!requestedCode && cleanPin === ADMIN_PIN) {
        const actor = { adminCode: 'OWNER', adminName: 'Store Owner', adminRole: 'owner' };
        await logAdminAudit(actor, 'LOGIN', 'admin_user', 'OWNER', 'Signed in with Owner PIN');
        return json({ token: createAdminToken(actor), admin: actor });
      }
      return json({ error: 'Invalid Admin ID or Password / PIN.' }, 401);
    }

    if (route.startsWith('/admin/')) {
      const authFail = requireAdmin(req);
      if (authFail) return authFail;
      const actor = getAdminActor(req);

      if (method === 'GET' && route === '/admin/me') {
        return json({ admin: actor });
      }

      if (method === 'GET' && route === '/admin/users') {
        await ensureOwnerAdminExists();
        const [{ data: users, error: uErr }, { data: audits, error: aErr }] = await Promise.all([
          supabase
            .from('admin_users')
            .select('id, admin_code, display_name, role, is_active, created_by, last_login_at, created_at')
            .order('id', { ascending: true }),
          supabase
            .from('admin_audit_logs')
            .select('*')
            .order('id', { ascending: false })
            .limit(300)
        ]);
        if (uErr) throw uErr;
        if (aErr) throw aErr;
        return json({ users: users || [], auditLogs: audits || [], currentAdmin: actor });
      }

      if (method === 'POST' && route === '/admin/users') {
        if (actor.adminRole !== 'owner') {
          return json({ error: 'Only the Owner can create new Admin IDs.' }, 403);
        }
        const body = await readJsonBody(req);
        const adminCode = String(body.adminCode || body.admin_code || '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '');
        const displayName = String(body.displayName || body.display_name || '').trim();
        const role = ['owner', 'manager', 'staff'].includes(String(body.role || ''))
          ? String(body.role)
          : 'staff';
        const pin = String(body.pin || '').trim();

        if (!adminCode || adminCode.length < 2 || !displayName || pin.length < 4) {
          return json(
            { error: 'Admin ID (2+ chars), Name, and PIN (4+ chars) are required.' },
            400
          );
        }

        const { data: dup } = await supabase
          .from('admin_users')
          .select('id')
          .eq('admin_code', adminCode)
          .maybeSingle();
        if (dup) {
          return json({ error: `Admin ID "${adminCode}" already exists.` }, 409);
        }

        const { data: created, error } = await supabase
          .from('admin_users')
          .insert({
            admin_code: adminCode,
            display_name: displayName,
            role,
            pin_hash: hashPassword(pin),
            is_active: true,
            created_by: actor.adminCode
          })
          .select('id, admin_code, display_name, role, is_active, created_by, last_login_at, created_at')
          .single();
        if (error) throw error;

        await logAdminAudit(
          actor,
          'ADMIN_USER_CREATE',
          'admin_user',
          adminCode,
          `Created ${role} Admin ID ${adminCode} (${displayName})`
        );
        return json({ user: created }, 201);
      }

      if (method === 'PATCH' && route.startsWith('/admin/users/')) {
        if (actor.adminRole !== 'owner') {
          return json({ error: 'Only the Owner can update Admin IDs.' }, 403);
        }
        const id = Number(route.slice('/admin/users/'.length));
        const { data: existing } = await supabase
          .from('admin_users')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Admin ID not found.' }, 404);

        const body = await readJsonBody(req);
        const patch: Record<string, any> = {};
        if (body.displayName !== undefined || body.display_name !== undefined) {
          patch.display_name = String(body.displayName ?? body.display_name).trim() || existing.display_name;
        }
        if (body.role !== undefined && ['owner', 'manager', 'staff'].includes(String(body.role))) {
          patch.role = existing.admin_code === 'OWNER' ? 'owner' : String(body.role);
        }
        if (body.isActive !== undefined || body.is_active !== undefined) {
          const nextActive = Boolean(body.isActive ?? body.is_active);
          if (existing.admin_code === 'OWNER' && !nextActive) {
            return json({ error: 'Primary OWNER ID cannot be deactivated.' }, 400);
          }
          patch.is_active = nextActive;
        }
        if (body.pin && String(body.pin).trim().length >= 4) {
          patch.pin_hash = hashPassword(String(body.pin).trim());
        }

        const { data: updated, error } = await supabase
          .from('admin_users')
          .update(patch)
          .eq('id', id)
          .select('id, admin_code, display_name, role, is_active, created_by, last_login_at, created_at')
          .single();
        if (error) throw error;

        await logAdminAudit(
          actor,
          'ADMIN_USER_UPDATE',
          'admin_user',
          existing.admin_code,
          `Updated Admin ID ${existing.admin_code} (${updated.is_active ? 'active' : 'paused'})`
        );
        return json({ user: updated });
      }

      if (method === 'DELETE' && route.startsWith('/admin/users/')) {
        if (actor.adminRole !== 'owner') {
          return json({ error: 'Only the Owner can delete Admin IDs.' }, 403);
        }
        const id = Number(route.slice('/admin/users/'.length));
        const { data: existing } = await supabase
          .from('admin_users')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Admin ID not found.' }, 404);
        if (existing.admin_code === 'OWNER') {
          return json({ error: 'Primary OWNER account cannot be deleted.' }, 400);
        }
        const { error } = await supabase.from('admin_users').delete().eq('id', id);
        if (error) throw error;
        await logAdminAudit(
          actor,
          'ADMIN_USER_DELETE',
          'admin_user',
          existing.admin_code,
          `Deleted Admin ID ${existing.admin_code} (${existing.display_name})`
        );
        return json({ ok: true });
      }

      if (method === 'GET' && route === '/admin/audit-logs') {
        const filterCode = (url.searchParams.get('adminCode') || '').trim().toUpperCase();
        let q = supabase.from('admin_audit_logs').select('*').order('id', { ascending: false }).limit(300);
        if (filterCode) q = q.eq('admin_code', filterCode);
        const { data, error } = await q;
        if (error) throw error;
        return json({ auditLogs: data || [] });
      }

      if (method === 'POST' && route === '/admin/upload') {
        const formData = await req.formData();
        let file: File | null = null;
        for (const entry of formData.values()) {
          if (entry instanceof File) {
            file = entry;
            break;
          }
        }
        if (!file) {
          return json({ error: 'No media file provided.' }, 400);
        }
        const safeExt = (file.name.split('.').pop() || 'bin').replace(/[^a-zA-Z0-9]/g, '');
        const safeBase = slugify(file.name.replace(/\.[^.]+$/, '')) || 'media';
        const objectPath = `${Date.now()}-${safeBase}.${safeExt}`;
        const bytes = await file.arrayBuffer();

        const { error: upErr } = await supabase.storage
          .from('uf-media')
          .upload(objectPath, bytes, {
            contentType: file.type || 'application/octet-stream',
            upsert: false
          });
        if (upErr) throw upErr;

        const { data: pub } = supabase.storage.from('uf-media').getPublicUrl(objectPath);
        return json({
          image_url: pub.publicUrl,
          media_url: pub.publicUrl,
          media_type: file.type.startsWith('video/') ? 'video' : 'image'
        });
      }

      if (method === 'GET' && route === '/admin/products') {
        const { data: rows, error } = await supabase
          .from('products')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: false });
        if (error) throw error;
        return json({ products: await hydrateProducts(rows || []) });
      }

      if (method === 'POST' && route === '/admin/products') {
        const body = await readJsonBody(req);
        const {
          name,
          slug,
          category,
          short_notes,
          description,
          top_notes,
          heart_notes,
          base_notes,
          feeling,
          format_label,
          badge,
          occasions,
          notes_image_url,
          image_url,
          gallery,
          video_url,
          theme_preset,
          theme_color,
          featured,
          is_active,
          variants
        } = body;

        if (!name || !category || !Array.isArray(variants) || variants.length === 0) {
          return json(
            { error: 'Product name, category, and at least one size variant are required.' },
            400
          );
        }

        let finalSlug = slugify(slug || name);
        const { data: existingSlug } = await supabase
          .from('products')
          .select('id')
          .eq('slug', finalSlug)
          .maybeSingle();
        if (existingSlug) {
          finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
        }

        const cleanGallery = Array.isArray(gallery) ? gallery.filter(Boolean).slice(0, 6) : [];
        const mainImage = image_url || cleanGallery[0] || '/images/serein.jpg';
        if (mainImage && !cleanGallery.includes(mainImage)) {
          cleanGallery.unshift(mainImage);
        }

        const { data: inserted, error: insErr } = await supabase
          .from('products')
          .insert({
            slug: finalSlug,
            name: String(name).trim(),
            category,
            short_notes: short_notes || '',
            description: description || '',
            top_notes: top_notes || '',
            heart_notes: heart_notes || '',
            base_notes: base_notes || '',
            feeling: feeling || '',
            format_label: format_label || '',
            badge: badge || '',
            occasions: occasions || '',
            notes_image_url: notes_image_url || '',
            image_url: mainImage,
            gallery_images: JSON.stringify(cleanGallery),
            video_url: video_url || '',
            theme_preset: theme_preset || 'auto',
            theme_color: theme_color || '',
            featured: Boolean(featured),
            is_active: is_active !== false,
            sort_order: 99
          })
          .select()
          .single();
        if (insErr) throw insErr;

        const varRows = variants.map((v: any, idx: number) => ({
          product_id: inserted.id,
          label: String(v.label).trim(),
          price: Number(v.price) || 0,
          compare_at_price: v.compare_at_price ? Number(v.compare_at_price) : null,
          stock: Number(v.stock) || 0,
          sku: v.sku || '',
          barcode: v.barcode || '',
          cost_price: v.cost_price ? Number(v.cost_price) : Math.round((Number(v.price) || 0) * 0.45),
          low_stock_threshold: v.low_stock_threshold !== undefined ? Number(v.low_stock_threshold) : 10,
          batch_no: v.batch_no || 'UF-26A',
          image_url: v.image_url || '',
          sort_order: idx + 1
        }));
        const { data: insertedVars, error: varErr } = await supabase
          .from('product_variants')
          .insert(varRows)
          .select();
        if (varErr) throw varErr;
        for (const iv of insertedVars || []) {
          if (!iv.barcode || !iv.sku) {
            await supabase
              .from('product_variants')
              .update({
                barcode: iv.barcode || `890400${String(iv.id).padStart(6, '0')}`,
                sku: iv.sku || `UF-VAR-${iv.id}`
              })
              .eq('id', iv.id);
          }
        }

        await logAdminAudit(actor, 'PRODUCT_CREATE', 'product', finalSlug, `Added fragrance "${name}"`);
        return json({ product: (await hydrateProducts([inserted]))[0] }, 201);
      }

      if (method === 'PUT' && route.startsWith('/admin/products/')) {
        const id = Number(route.slice('/admin/products/'.length));
        const { data: existing } = await supabase
          .from('products')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Product not found.' }, 404);

        const body = await readJsonBody(req);
        const {
          name,
          category,
          short_notes,
          description,
          top_notes,
          heart_notes,
          base_notes,
          feeling,
          format_label,
          badge,
          occasions,
          notes_image_url,
          image_url,
          gallery,
          video_url,
          theme_preset,
          theme_color,
          featured,
          is_active,
          variants
        } = body;

        if (!name || !category || !Array.isArray(variants) || variants.length === 0) {
          return json({ error: 'Name, category, and at least one variant are required.' }, 400);
        }

        const cleanGallery = Array.isArray(gallery)
          ? gallery.filter(Boolean).slice(0, 6)
          : JSON.parse(existing.gallery_images || '[]');
        const mainImage =
          image_url !== undefined ? image_url || cleanGallery[0] || '' : existing.image_url;
        if (mainImage && !cleanGallery.includes(mainImage)) {
          cleanGallery.unshift(mainImage);
        }

        const { data: updated, error: updErr } = await supabase
          .from('products')
          .update({
            name: String(name).trim(),
            category,
            short_notes: short_notes || '',
            description: description || '',
            top_notes: top_notes || '',
            heart_notes: heart_notes || '',
            base_notes: base_notes || '',
            feeling: feeling || '',
            format_label: format_label || '',
            badge: badge || '',
            occasions: occasions !== undefined ? occasions || '' : existing.occasions || '',
            notes_image_url:
              notes_image_url !== undefined ? notes_image_url || '' : existing.notes_image_url || '',
            image_url: mainImage,
            gallery_images: JSON.stringify(cleanGallery),
            video_url: video_url !== undefined ? video_url || '' : existing.video_url || '',
            theme_preset: theme_preset || 'auto',
            theme_color: theme_color || '',
            featured: Boolean(featured),
            is_active: is_active !== false
          })
          .eq('id', id)
          .select()
          .single();
        if (updErr) throw updErr;

        const { data: oldVars } = await supabase
          .from('product_variants')
          .select('*')
          .eq('product_id', id);
        const oldByLabel = new Map<string, any>();
        for (const ov of oldVars || []) {
          oldByLabel.set(String(ov.label || '').trim().toLowerCase(), ov);
        }

        await supabase.from('product_variants').delete().eq('product_id', id);
        const varRows = variants.map((v: any, idx: number) => {
          const prev = oldByLabel.get(String(v.label || '').trim().toLowerCase());
          const unitPrice = Number(v.price) || 0;
          return {
            product_id: id,
            label: String(v.label).trim(),
            price: unitPrice,
            compare_at_price: v.compare_at_price ? Number(v.compare_at_price) : null,
            stock: Number(v.stock) || 0,
            sku: v.sku || prev?.sku || '',
            barcode: v.barcode || prev?.barcode || '',
            cost_price:
              v.cost_price !== undefined
                ? Number(v.cost_price)
                : prev?.cost_price
                ? Number(prev.cost_price)
                : Math.round(unitPrice * 0.45),
            low_stock_threshold:
              v.low_stock_threshold !== undefined
                ? Number(v.low_stock_threshold)
                : Number(prev?.low_stock_threshold ?? 10),
            batch_no: v.batch_no || prev?.batch_no || 'UF-26A',
            image_url: v.image_url || '',
            sort_order: idx + 1
          };
        });
        const { data: insertedVars, error: varErr } = await supabase
          .from('product_variants')
          .insert(varRows)
          .select();
        if (varErr) throw varErr;
        for (const iv of insertedVars || []) {
          if (!iv.barcode || !iv.sku) {
            await supabase
              .from('product_variants')
              .update({
                barcode: iv.barcode || `890400${String(iv.id).padStart(6, '0')}`,
                sku: iv.sku || `UF-VAR-${iv.id}`
              })
              .eq('id', iv.id);
          }
        }

        await logAdminAudit(actor, 'PRODUCT_UPDATE', 'product', existing.slug || String(id), `Updated fragrance "${name}"`);
        return json({ product: (await hydrateProducts([updated]))[0] });
      }

      if (method === 'DELETE' && route.startsWith('/admin/products/')) {
        const id = Number(route.slice('/admin/products/'.length));
        const { error, count } = await supabase
          .from('products')
          .delete({ count: 'exact' })
          .eq('id', id);
        if (error) throw error;
        if (!count) return json({ error: 'Product not found.' }, 404);
        return json({ ok: true });
      }

      if (method === 'GET' && route === '/admin/orders') {
        const { data: rows, error } = await supabase
          .from('orders')
          .select('*, customers(customer_code, temp_password)')
          .order('id', { ascending: false });
        if (error) throw error;
        return json({
          orders: (rows || []).map((o: any) => {
            const { customers: c, ...rest } = o;
            return {
              ...rest,
              customer_code: c?.customer_code || '',
              customer_temp_password: c?.temp_password || '',
              items: JSON.parse(o.items_json || '[]')
            };
          })
        });
      }

      if (method === 'POST' && route === '/admin/orders/bulk-status') {
        const { ids, order_status } = await readJsonBody(req);
        if (!Array.isArray(ids) || ids.length === 0 || !order_status) {
          return json({ error: 'Order IDs and target status are required.' }, 400);
        }
        const { error } = await supabase
          .from('orders')
          .update({
            order_status: String(order_status),
            updated_by_id: actor.adminCode,
            updated_by_name: actor.adminName,
            updated_at: new Date().toISOString()
          })
          .in('id', ids.map(Number));
        if (error) throw error;
        await logAdminAudit(
          actor,
          'ORDER_BULK_STATUS',
          'order',
          `${ids.length} orders`,
          `Bulk set ${ids.length} order(s) to ${order_status}`
        );
        return json({ ok: true, updated_count: ids.length, order_status });
      }

      if (method === 'PATCH' && route.startsWith('/admin/orders/')) {
        const id = Number(route.slice('/admin/orders/'.length));
        const { data: existing } = await supabase
          .from('orders')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Order not found.' }, 404);

        const body = await readJsonBody(req);
        const { data: updated, error } = await supabase
          .from('orders')
          .update({
            order_status: body.order_status ?? existing.order_status,
            payment_status: body.payment_status ?? existing.payment_status,
            tracking_id: body.tracking_id ?? existing.tracking_id,
            tracking_url: body.tracking_url ?? existing.tracking_url,
            courier_name: body.courier_name ?? existing.courier_name,
            whatsapp_sent_at: body.whatsapp_sent_at ?? existing.whatsapp_sent_at,
            updated_by_id: actor.adminCode,
            updated_by_name: actor.adminName,
            updated_at: new Date().toISOString()
          })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        await logAdminAudit(
          actor,
          'ORDER_UPDATE',
          'order',
          updated.order_number || String(id),
          `Order ${updated.order_number}: status=${updated.order_status}, payment=${updated.payment_status}`
        );
        return json({
          order: { ...updated, items: JSON.parse(updated.items_json || '[]') }
        });
      }

      if (method === 'GET' && route === '/admin/customers') {
        const [{ data: customers }, { data: orderRows }] = await Promise.all([
          supabase.from('customers').select('*').order('id', { ascending: false }),
          supabase.from('orders').select('*').order('id', { ascending: false })
        ]);
        const ordersByCust = new Map<number, any[]>();
        for (const o of orderRows || []) {
          if (!o.customer_id) continue;
          if (!ordersByCust.has(o.customer_id)) ordersByCust.set(o.customer_id, []);
          ordersByCust.get(o.customer_id)!.push({
            ...o,
            items: JSON.parse(o.items_json || '[]')
          });
        }
        const hydrated = (customers || []).map((c: any) => {
          const custOrders = ordersByCust.get(c.id) || [];
          const totalSpent = custOrders
            .filter((o) => o.order_status !== 'cancelled')
            .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
          return {
            ...sanitizeCustomerForAdmin(c),
            order_count: custOrders.length,
            total_spent: totalSpent,
            last_order_number: custOrders[0]?.order_number || '',
            last_order_at: custOrders[0]?.created_at || '',
            orders: custOrders
          };
        });
        return json({ customers: hydrated });
      }

      if (method === 'POST' && route === '/admin/customers') {
        const body = await readJsonBody(req);
        const { name, email, phone, address, city, state, pincode, password, notes, is_active } =
          body;
        if (!name || (!email && !phone)) {
          return json({ error: 'Customer name and email or phone are required.' }, 400);
        }
        const existing = await findCustomerByContact(email, phone);
        if (existing) {
          return json(
            { error: `Customer ${existing.customer_code} already exists for this email or phone.` },
            409
          );
        }
        const code = await generateCustomerCode();
        const rawPassword = String(password || '').trim() || generateReadablePassword(phone);
        const { data: created, error } = await supabase
          .from('customers')
          .insert({
            customer_code: code,
            name: String(name).trim(),
            email: String(email || '').trim(),
            phone: String(phone || '').trim(),
            address: String(address || '').trim(),
            city: String(city || '').trim(),
            state: String(state || '').trim(),
            pincode: String(pincode || '').trim(),
            password_hash: hashPassword(rawPassword),
            temp_password: rawPassword,
            is_active: is_active !== false,
            notes: String(notes || '').trim()
          })
          .select()
          .single();
        if (error) throw error;
        return json({ customer: sanitizeCustomerForAdmin(created) }, 201);
      }

      if (method === 'PATCH' && route.startsWith('/admin/customers/')) {
        const id = Number(route.slice('/admin/customers/'.length));
        const { data: existing } = await supabase
          .from('customers')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Customer not found.' }, 404);

        const body = await readJsonBody(req);
        let nextHash = existing.password_hash;
        let nextTemp = existing.temp_password;
        if (body.generate_password) {
          const fresh = generateReadablePassword(body.phone ?? existing.phone);
          nextHash = hashPassword(fresh);
          nextTemp = fresh;
        } else if (body.new_password && String(body.new_password).trim()) {
          const trimmed = String(body.new_password).trim();
          nextHash = hashPassword(trimmed);
          nextTemp = trimmed;
        }

        const { data: updated, error } = await supabase
          .from('customers')
          .update({
            name: body.name !== undefined ? String(body.name).trim() : existing.name,
            email: body.email !== undefined ? String(body.email).trim() : existing.email,
            phone: body.phone !== undefined ? String(body.phone).trim() : existing.phone,
            address: body.address !== undefined ? String(body.address).trim() : existing.address,
            city: body.city !== undefined ? String(body.city).trim() : existing.city,
            state: body.state !== undefined ? String(body.state).trim() : existing.state,
            pincode: body.pincode !== undefined ? String(body.pincode).trim() : existing.pincode,
            notes: body.notes !== undefined ? String(body.notes).trim() : existing.notes,
            is_active: body.is_active === undefined ? existing.is_active : Boolean(body.is_active),
            password_hash: nextHash,
            temp_password: nextTemp,
            updated_at: new Date().toISOString()
          })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        return json({ customer: sanitizeCustomerForAdmin(updated) });
      }

      if (method === 'DELETE' && route.startsWith('/admin/customers/')) {
        const id = Number(route.slice('/admin/customers/'.length));
        await supabase.from('orders').update({ customer_id: null }).eq('customer_id', id);
        const { error, count } = await supabase
          .from('customers')
          .delete({ count: 'exact' })
          .eq('id', id);
        if (error) throw error;
        if (!count) return json({ error: 'Customer not found.' }, 404);
        return json({ ok: true });
      }

      if (method === 'GET' && route === '/admin/banners') {
        const { data: rows } = await supabase
          .from('banners')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true });
        return json({
          banners: (rows || []).map((b) => ({ ...b, is_active: Boolean(b.is_active) }))
        });
      }

      if (method === 'POST' && route === '/admin/banners') {
        const body = await readJsonBody(req);
        if (!body.title || !body.image_url) {
          return json({ error: 'Banner title and image are required.' }, 400);
        }
        const { data: top } = await supabase
          .from('banners')
          .select('sort_order')
          .order('sort_order', { ascending: false })
          .limit(1);
        const maxOrder = Number(top?.[0]?.sort_order || 0);
        const { data: created, error } = await supabase
          .from('banners')
          .insert({
            eyebrow: body.eyebrow || '',
            title: String(body.title).trim(),
            subtitle: body.subtitle || '',
            cta_text: body.cta_text || '',
            cta_link: body.cta_link || '/#shop',
            image_url: body.image_url,
            is_active: body.is_active !== false,
            sort_order: maxOrder + 1
          })
          .select()
          .single();
        if (error) throw error;
        return json({ banner: { ...created, is_active: Boolean(created.is_active) } }, 201);
      }

      if (method === 'POST' && route === '/admin/banners/reorder') {
        const { ids } = await readJsonBody(req);
        if (!Array.isArray(ids)) return json({ error: 'ids array required' }, 400);
        for (let idx = 0; idx < ids.length; idx += 1) {
          await supabase.from('banners').update({ sort_order: idx + 1 }).eq('id', Number(ids[idx]));
        }
        return json({ ok: true });
      }

      if (method === 'PUT' && route.startsWith('/admin/banners/')) {
        const id = Number(route.slice('/admin/banners/'.length));
        const { data: existing } = await supabase
          .from('banners')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Banner not found.' }, 404);
        const body = await readJsonBody(req);
        const { data: updated, error } = await supabase
          .from('banners')
          .update({
            eyebrow: body.eyebrow ?? existing.eyebrow,
            title: String(body.title ?? existing.title).trim(),
            subtitle: body.subtitle ?? existing.subtitle,
            cta_text: body.cta_text ?? existing.cta_text,
            cta_link: body.cta_link ?? existing.cta_link,
            image_url: body.image_url ?? existing.image_url,
            is_active: body.is_active === undefined ? existing.is_active : Boolean(body.is_active),
            sort_order: body.sort_order ?? existing.sort_order
          })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        return json({ banner: { ...updated, is_active: Boolean(updated.is_active) } });
      }

      if (method === 'DELETE' && route.startsWith('/admin/banners/')) {
        const id = Number(route.slice('/admin/banners/'.length));
        const { error, count } = await supabase
          .from('banners')
          .delete({ count: 'exact' })
          .eq('id', id);
        if (error) throw error;
        if (!count) return json({ error: 'Banner not found.' }, 404);
        return json({ ok: true });
      }

      if (method === 'GET' && route === '/admin/promos') {
        const { data: rows } = await supabase
          .from('promo_codes')
          .select('*')
          .order('id', { ascending: false });
        return json({
          promos: (rows || []).map((p) => ({ ...p, is_active: Boolean(p.is_active) }))
        });
      }

      if (method === 'POST' && route === '/admin/promos') {
        const body = await readJsonBody(req);
        const cleanCode = String(body.code || '').trim().toUpperCase();
        if (!cleanCode || !body.discount_value) {
          return json({ error: 'Code and discount value are required.' }, 400);
        }
        const { data: exists } = await supabase
          .from('promo_codes')
          .select('id')
          .ilike('code', cleanCode)
          .maybeSingle();
        if (exists) return json({ error: `Code "${cleanCode}" already exists.` }, 400);

        const { data: created, error } = await supabase
          .from('promo_codes')
          .insert({
            code: cleanCode,
            kind: body.kind || 'promo',
            discount_type: body.discount_type || 'percent',
            discount_value: Number(body.discount_value) || 0,
            min_order_amount: Number(body.min_order_amount) || 0,
            max_discount: body.max_discount ? Number(body.max_discount) : null,
            usage_limit: body.usage_limit ? Number(body.usage_limit) : null,
            description: body.description || '',
            expires_at: body.expires_at || '',
            is_active: body.is_active !== false
          })
          .select()
          .single();
        if (error) throw error;
        return json({ promo: { ...created, is_active: Boolean(created.is_active) } }, 201);
      }

      if (method === 'PUT' && route.startsWith('/admin/promos/')) {
        const id = Number(route.slice('/admin/promos/'.length));
        const { data: existing } = await supabase
          .from('promo_codes')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Promo code not found.' }, 404);
        const body = await readJsonBody(req);
        const cleanCode = String(body.code ?? existing.code).trim().toUpperCase();
        const { data: updated, error } = await supabase
          .from('promo_codes')
          .update({
            code: cleanCode,
            kind: body.kind ?? existing.kind,
            discount_type: body.discount_type ?? existing.discount_type,
            discount_value:
              body.discount_value !== undefined
                ? Number(body.discount_value)
                : existing.discount_value,
            min_order_amount:
              body.min_order_amount !== undefined
                ? Number(body.min_order_amount)
                : existing.min_order_amount,
            max_discount:
              body.max_discount !== undefined
                ? body.max_discount
                  ? Number(body.max_discount)
                  : null
                : existing.max_discount,
            usage_limit:
              body.usage_limit !== undefined
                ? body.usage_limit
                  ? Number(body.usage_limit)
                  : null
                : existing.usage_limit,
            description: body.description ?? existing.description,
            expires_at: body.expires_at ?? existing.expires_at,
            is_active: body.is_active === undefined ? existing.is_active : Boolean(body.is_active)
          })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        return json({ promo: { ...updated, is_active: Boolean(updated.is_active) } });
      }

      if (method === 'DELETE' && route.startsWith('/admin/promos/')) {
        const id = Number(route.slice('/admin/promos/'.length));
        const { error, count } = await supabase
          .from('promo_codes')
          .delete({ count: 'exact' })
          .eq('id', id);
        if (error) throw error;
        if (!count) return json({ error: 'Promo code not found.' }, 404);
        return json({ ok: true });
      }

      if (method === 'GET' && route === '/admin/instagram-config') {
        const map = await getSettingsMap();
        const token = String(
          map.instagram_access_token || Deno.env.get('INSTAGRAM_ACCESS_TOKEN') || ''
        ).trim();
        return json({
          has_token: Boolean(token),
          token_preview: token ? `${token.slice(0, 6)}••••${token.slice(-4)}` : '',
          instagram_handle: map.instagram_handle || '@universalfragrance_',
          instagram_url:
            map.instagram_url || 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk',
          instagram_auto_sync: map.instagram_auto_sync !== 'false',
          instagram_last_synced_at: map.instagram_last_synced_at || '',
          instagram_sync_error: map.instagram_sync_error || ''
        });
      }

      if (method === 'PUT' && route === '/admin/instagram-config') {
        const body = await readJsonBody(req);
        if (body.instagram_handle !== undefined) {
          await upsertSetting(
            'instagram_handle',
            String(body.instagram_handle).trim() || '@universalfragrance_'
          );
        }
        if (body.instagram_url !== undefined) {
          await upsertSetting(
            'instagram_url',
            String(body.instagram_url).trim() ||
              'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk'
          );
        }
        if (body.instagram_auto_sync !== undefined) {
          await upsertSetting('instagram_auto_sync', body.instagram_auto_sync ? 'true' : 'false');
        }
        if (body.clear_token) {
          await upsertSetting('instagram_access_token', '');
          await upsertSetting('instagram_sync_error', '');
        } else if (body.instagram_access_token && String(body.instagram_access_token).trim()) {
          await upsertSetting('instagram_access_token', String(body.instagram_access_token).trim());
          await upsertSetting('instagram_sync_error', '');
        }
        return json({ ok: true });
      }

      if (method === 'POST' && route === '/admin/reels/sync-instagram') {
        const result = await syncInstagramReelsFromApi({ force: true });
        const { data: rows } = await supabase
          .from('reels')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: false });
        if (result.reason === 'missing_token') {
          return json(
            {
              error:
                'Connect your Instagram Graph API Access Token first for automatic live fetching, or paste any @universalfragrance_ Reel URL in Add Reel.'
            },
            400
          );
        }
        if ('error' in result && result.error) {
          return json(
            {
              error: result.error,
              reels: (rows || []).map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
            },
            502
          );
        }
        return json({
          ok: true,
          synced_count: result.count,
          synced_at: result.synced_at,
          reels: (rows || []).map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
        });
      }

      if (method === 'GET' && route === '/admin/reels') {
        const { data: rows } = await supabase
          .from('reels')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: false });
        return json({
          reels: (rows || []).map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
        });
      }

      if (method === 'POST' && route === '/admin/reels') {
        const body = await readJsonBody(req);
        if (!body.title || (!body.video_url && !body.poster_url && !body.instagram_url)) {
          return json(
            { error: 'Reel title and a video, poster image, or Instagram URL are required.' },
            400
          );
        }
        const map = await getSettingsMap();
        const { data: top } = await supabase
          .from('reels')
          .select('sort_order')
          .order('sort_order', { ascending: false })
          .limit(1);
        const maxOrder = Number(top?.[0]?.sort_order || 0);
        const resolvedSource =
          body.instagram_url && !body.video_url ? 'instagram_url' : 'manual';
        const { data: created, error } = await supabase
          .from('reels')
          .insert({
            title: String(body.title).trim(),
            handle: String(body.handle || map.instagram_handle || '@universalfragrance_').trim(),
            caption: body.caption || '',
            video_url: body.video_url || '',
            poster_url: body.poster_url || '',
            instagram_url: String(body.instagram_url || '').trim(),
            source: resolvedSource,
            product_slug: body.product_slug || '',
            is_active: body.is_active !== false,
            sort_order: maxOrder + 1
          })
          .select()
          .single();
        if (error) throw error;
        return json({ reel: { ...created, is_active: Boolean(created.is_active) } }, 201);
      }

      if (method === 'PUT' && route.startsWith('/admin/reels/')) {
        const id = Number(route.slice('/admin/reels/'.length));
        const { data: existing } = await supabase
          .from('reels')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!existing) return json({ error: 'Reel not found.' }, 404);
        const body = await readJsonBody(req);
        const { data: updated, error } = await supabase
          .from('reels')
          .update({
            title: body.title ?? existing.title,
            handle: body.handle ?? existing.handle,
            caption: body.caption ?? existing.caption,
            video_url: body.video_url ?? existing.video_url,
            poster_url: body.poster_url ?? existing.poster_url,
            instagram_url:
              body.instagram_url !== undefined
                ? String(body.instagram_url).trim()
                : existing.instagram_url,
            product_slug: body.product_slug ?? existing.product_slug,
            is_active: body.is_active === undefined ? existing.is_active : Boolean(body.is_active)
          })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        return json({ reel: { ...updated, is_active: Boolean(updated.is_active) } });
      }

      if (method === 'DELETE' && route.startsWith('/admin/reels/')) {
        const id = Number(route.slice('/admin/reels/'.length));
        const { error, count } = await supabase
          .from('reels')
          .delete({ count: 'exact' })
          .eq('id', id);
        if (error) throw error;
        if (!count) return json({ error: 'Reel not found.' }, 404);
        return json({ ok: true });
      }

      if (method === 'PUT' && route === '/admin/settings') {
        const body = await readJsonBody(req);
        const allowed = [
          'box_price',
          'box_size',
          'box_price_2',
          'box_price_3',
          'box_price_4',
          'box_price_5',
          'box_price_6',
          'box_discount_2',
          'box_discount_3',
          'box_discount_4',
          'box_discount_5',
          'box_discount_6',
          'show_box_section',
          'show_announcement_bar',
          'announcement_text',
          'free_shipping_threshold',
          'shipping_fee',
          'whatsapp_number',
          'whatsapp_display',
          'store_url',
          'courier_partner',
          'courier_tracking_url',
          'courier_partners_list',
          'contact_email',
          'store_address',
          'contact_phones',
          'business_hours',
          'instagram_handle',
          'instagram_url',
          'facebook_url',
          'youtube_url',
          'extra_link_label',
          'extra_link_url',
          'label_thank_you_note',
          'razorpay_key_id',
          'razorpay_demo_mode',
          'cod_enabled',
          'store_tagline',
          'meta_pixel_id'
        ];
        const rowsToUpsert = allowed
          .filter((key) => body[key] !== undefined)
          .map((key) => ({ key, value: String(body[key]) }));

        if (body.razorpay_key_secret && String(body.razorpay_key_secret).trim()) {
          rowsToUpsert.push({
            key: 'razorpay_key_secret',
            value: String(body.razorpay_key_secret).trim()
          });
        }
        if (rowsToUpsert.length > 0) {
          const { error } = await supabase
            .from('settings')
            .upsert(rowsToUpsert, { onConflict: 'key' });
          if (error) throw error;
          await logAdminAudit(
            actor,
            'SETTINGS_UPDATE',
            'settings',
            'store_settings',
            `Updated ${rowsToUpsert.length} storefront setting(s)`
          );
        }
        return json({ ok: true });
      }

      if (method === 'POST' && route === '/admin/razorpay/test') {
        const body = await readJsonBody(req);
        const map = await getSettingsMap();
        const keyId = String(
          body?.razorpay_key_id || map.razorpay_key_id || Deno.env.get('RAZORPAY_KEY_ID') || ''
        ).trim();
        const keySecret = String(
          body?.razorpay_key_secret ||
            map.razorpay_key_secret ||
            Deno.env.get('RAZORPAY_KEY_SECRET') ||
            ''
        ).trim();

        if (!keyId || !keySecret) {
          return json(
            { error: 'Please enter both Razorpay Key ID and Key Secret first.' },
            400
          );
        }

        try {
          const auth = btoa(`${keyId}:${keySecret}`);
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders?count=1', {
            headers: { Authorization: `Basic ${auth}` }
          });
          const data = await rzpRes.json();
          if (!rzpRes.ok) {
            throw new Error(data?.error?.description || 'Invalid Razorpay Key ID or Key Secret');
          }
          return json({
            ok: true,
            mode: keyId.startsWith('rzp_live_') ? 'live' : 'test',
            message: `Connected cleanly to Razorpay (${
              keyId.startsWith('rzp_live_') ? 'LIVE' : 'TEST'
            } keys verified).`
          });
        } catch (err: any) {
          return json({ error: err.message || 'Could not reach Razorpay API' }, 400);
        }
      }

      // ---------- ERP: STOCK, PACK & SCAN, INVOICES, ANALYTICS, LEDGER ----------
      if (method === 'GET' && route === '/admin/erp/overview') {
        const [{ data: prodRows }, { data: varRows }, { data: invRows }, { data: logRows }, { data: webOrders }, map] =
          await Promise.all([
            supabase.from('products').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
            supabase.from('product_variants').select('*').order('product_id', { ascending: true }).order('sort_order', { ascending: true }),
            supabase.from('erp_invoices').select('*').order('id', { ascending: false }).limit(500),
            supabase.from('stock_logs').select('*').order('id', { ascending: false }).limit(500),
            supabase.from('orders').select('*').order('id', { ascending: false }).limit(500),
            getSettingsMap()
          ]);

        const prodById = new Map<number, any>();
        for (const p of prodRows || []) prodById.set(p.id, p);

        const skus = (varRows || []).map((v: any) => {
          const p = prodById.get(v.product_id) || {};
          const price = Number(v.price || 0);
          return {
            variantId: v.id,
            productId: v.product_id,
            slug: p.slug || '',
            name: p.name || 'Fragrance',
            category: p.category || 'perfume',
            size: v.label || '',
            sku: v.sku || `UF-VAR-${v.id}`,
            barcode: v.barcode || `890400${String(v.id).padStart(6, '0')}`,
            price,
            cost: Number(v.cost_price || Math.round(price * 0.45)),
            stock: Number(v.stock || 0),
            lowThreshold: Number(v.low_stock_threshold ?? 10),
            batch: v.batch_no || 'UF-26A',
            notes: p.short_notes || '',
            formatLabel: p.format_label || '',
            imageUrl: v.image_url || p.image_url || '',
            isActive: p.is_active !== false
          };
        });

        const invoices = (invRows || []).map((r: any) => {
          const fallbackGst = computeCommercialGst({
            subtotal: Number(r.subtotal || 0),
            discountAmount:
              r.discount_amount !== undefined && r.discount_amount !== null && Number(r.discount_amount) > 0
                ? Number(r.discount_amount)
                : round2(Number(r.subtotal || 0) * (Number(r.discount_pct || 0) / 100)),
            shipping: Number(r.shipping || 0),
            taxPct: Number(r.tax_pct ?? 18),
            taxInclusive: r.tax_inclusive !== false
          });
          const taxableAmount =
            Number(r.taxable_amount || 0) > 0 ? Number(r.taxable_amount) : fallbackGst.taxableAmount;
          const cgstAmount =
            Number(r.cgst_amount || 0) > 0 ? Number(r.cgst_amount) : fallbackGst.cgstAmount;
          const sgstAmount =
            Number(r.sgst_amount || 0) > 0 ? Number(r.sgst_amount) : fallbackGst.sgstAmount;
          return {
            id: r.id,
            invoiceNumber: r.invoice_number,
            recordType: r.record_type || 'invoice',
            channel: r.channel || 'Offline Store',
            orderRef: r.order_ref || '',
            paymentMode: r.payment_mode || 'UPI / QR',
            paymentRef: r.payment_ref || '',
            upiTransactionId: r.upi_transaction_id || '',
            customerName: r.customer_name || 'Walk-in Customer',
            customerPhone: r.customer_phone || '',
            customerAddress: r.customer_address || '',
            items: (() => {
              try {
                return JSON.parse(r.items_json || '[]');
              } catch {
                return [];
              }
            })(),
            subtotal: Number(r.subtotal || 0),
            discountPct: Number(r.discount_pct || 0),
            discountAmount: Number(r.discount_amount || fallbackGst.discountAmount || 0),
            taxPct: Number(r.tax_pct || 0),
            taxInclusive: r.tax_inclusive !== false,
            taxableAmount,
            cgstAmount,
            sgstAmount,
            shipping: Number(r.shipping || 0),
            grandTotal: Number(r.grand_total || 0),
            deductStock: Boolean(r.deduct_stock),
            invoiced: Boolean(r.invoiced),
            websiteOrderId: r.website_order_id || null,
            createdById: r.created_by_id || '',
            createdByName: r.created_by_name || '',
            date: r.created_at
          };
        });

        const mappedWebsiteOrders = (webOrders || []).map((o: any) => ({
          id: `WEB-${o.id}`,
          websiteOrderId: o.id,
          orderNumber: o.order_number,
          invoiceNumber: o.invoice_number || '',
          updatedById: o.updated_by_id || '',
          updatedByName: o.updated_by_name || '',
          date: o.created_at,
          channel: 'Website (Live)',
          orderRef: o.order_number,
          paymentMode: o.payment_method || 'UPI',
          paymentStatus: o.payment_status || 'paid',
          paymentId: o.payment_id || '',
          upiTransactionId: o.upi_transaction_id || '',
          orderStatus: o.order_status || 'placed',
          customerName: o.customer_name || '',
          customerPhone: o.phone || '',
          customerAddress: [o.address, o.city, o.state, o.pincode].filter(Boolean).join(', '),
          items: (() => {
            try {
              return JSON.parse(o.items_json || '[]').map((it: any) => ({
                productId: it.productId,
                variantId: it.variantId,
                sku: it.sku || '',
                name: it.variantLabel ? `${it.name} (${it.variantLabel})` : it.name,
                qty: Number(it.qty || 1),
                price: Number(it.price || it.unitPrice || 0)
              }));
            } catch {
              return [];
            }
          })(),
          subtotal: Number(o.subtotal || 0),
          discount: Number(o.discount || 0),
          shipping: Number(o.shipping || 0),
          grandTotal: Number(o.total || 0),
          source: 'Website Order'
        }));

        return json({
          skus,
          invoices,
          logs: logRows || [],
          websiteOrders: mappedWebsiteOrders,
          erpSettings: {
            bizName: map.erp_biz_name || 'Universal Fragrance',
            bizAddress: map.erp_biz_address || map.store_address || '',
            bizState: map.erp_biz_state || '',
            bizPhone: map.erp_biz_phone || map.whatsapp_display || '',
            bizTaxId: map.erp_biz_tax_id || '',
            currency: map.erp_currency || '₹',
            defaultTax: Number(map.erp_default_tax ?? 18),
            nextInvoiceSeq: Number(map.erp_next_invoice_seq || 1001)
          }
        });
      }

      if (method === 'PATCH' && route.startsWith('/admin/erp/variant/')) {
        const variantId = Number(route.slice('/admin/erp/variant/'.length));
        const { data: existing } = await supabase
          .from('product_variants')
          .select('*, products(name)')
          .eq('id', variantId)
          .maybeSingle();
        if (!existing) return json({ error: 'Variant SKU not found.' }, 404);

        const body = await readJsonBody(req);
        const nextStock =
          body.stock !== undefined
            ? Math.max(0, parseInt(String(body.stock), 10) || 0)
            : Number(existing.stock || 0);
        const nextSku = body.sku !== undefined ? String(body.sku).trim() : existing.sku;
        const nextBarcode = body.barcode !== undefined ? String(body.barcode).trim() : existing.barcode;
        const { data: updated, error } = await supabase
          .from('product_variants')
          .update({
            sku: nextSku || existing.sku,
            barcode: nextBarcode || existing.barcode,
            price: body.price !== undefined ? Number(body.price) || 0 : existing.price,
            cost_price:
              body.cost !== undefined ? Number(body.cost) || 0 : Number(existing.cost_price || 0),
            stock: nextStock,
            low_stock_threshold:
              body.lowThreshold !== undefined
                ? Math.max(0, parseInt(String(body.lowThreshold), 10) || 0)
                : Number(existing.low_stock_threshold ?? 10),
            batch_no: body.batch !== undefined ? String(body.batch).trim() : existing.batch_no
          })
          .eq('id', variantId)
          .select()
          .single();
        if (error) throw error;

        const delta = nextStock - Number(existing.stock || 0);
        if (delta !== 0) {
          await logStockMovement({
            product_id: existing.product_id,
            variant_id: variantId,
            sku: updated.sku || `UF-VAR-${variantId}`,
            name: existing.products?.name || 'Fragrance',
            size_label: existing.label || '',
            movement_type: delta > 0 ? 'RESTOCK' : 'ADJUSTMENT',
            delta,
            new_stock: nextStock,
            channel: 'ERP Edit',
            note: String(body.note || 'SKU stock edited'),
            admin_code: actor.adminCode,
            admin_name: actor.adminName
          });
        }
        await logAdminAudit(
          actor,
          'SKU_EDIT',
          'variant',
          updated.sku || `UF-VAR-${variantId}`,
          `Edited ${existing.products?.name || 'SKU'} (${existing.label || ''}) -> stock=${nextStock}, price=₹${updated.price}`
        );
        return json({ variant: updated });
      }

      if (method === 'POST' && route === '/admin/erp/restock') {
        const body = await readJsonBody(req);
        const variantId = Number(body.variantId);
        const qty = Math.max(1, parseInt(String(body.qty || '1'), 10) || 1);
        const type = body.type === 'ADJUSTMENT' ? 'ADJUSTMENT' : 'RESTOCK';
        const note = String(body.note || type).trim();

        const { data: existing } = await supabase
          .from('product_variants')
          .select('*, products(name)')
          .eq('id', variantId)
          .maybeSingle();
        if (!existing) return json({ error: 'Variant not found.' }, 404);

        const curStock = Number(existing.stock || 0);
        const delta = type === 'RESTOCK' ? qty : -Math.min(curStock, qty);
        const newStock = curStock + delta;

        const { error } = await supabase
          .from('product_variants')
          .update({ stock: newStock })
          .eq('id', variantId);
        if (error) throw error;

        await logStockMovement({
          product_id: existing.product_id,
          variant_id: variantId,
          sku: existing.sku || `UF-VAR-${variantId}`,
          name: existing.products?.name || 'Fragrance',
          size_label: existing.label || '',
          movement_type: type,
          delta,
          new_stock: newStock,
          channel: 'Inventory',
          note,
          admin_code: actor.adminCode,
          admin_name: actor.adminName
        });
        await logAdminAudit(
          actor,
          'STOCK_RESTOCK',
          'variant',
          existing.sku || `UF-VAR-${variantId}`,
          `${type} ${delta > 0 ? '+' + delta : delta} for ${existing.products?.name || 'SKU'} (${existing.label || ''}) -> ${newStock}`
        );
        return json({ ok: true, variantId, delta, newStock });
      }

      if (method === 'POST' && route === '/admin/erp/pack-scan') {
        const body = await readJsonBody(req);
        const rawCode = String(body.code || '').trim();
        const variantIdParam = body.variantId ? Number(body.variantId) : null;
        const qty = Math.max(1, parseInt(String(body.qty || '1'), 10) || 1);
        const channel = String(body.channel || 'Offline Store').trim();
        const orderRef = String(body.orderRef || '').trim();
        const existingDispatchId = body.existingDispatchId ? Number(body.existingDispatchId) : null;

        const { data: allVars } = await supabase
          .from('product_variants')
          .select('*, products(id, name, category, slug, image_url)');

        const qLower = rawCode.toLowerCase();
        const matched = (allVars || []).find((v: any) => {
          if (variantIdParam && Number(v.id) === variantIdParam) return true;
          const sku = String(v.sku || `UF-VAR-${v.id}`).toLowerCase();
          const bar = String(v.barcode || `890400${String(v.id).padStart(6, '0')}`).toLowerCase();
          const pName = String(v.products?.name || '').toLowerCase();
          const fullName = `${pName} (${String(v.label || '').toLowerCase()})`;
          return (
            bar === qLower ||
            sku === qLower ||
            fullName === qLower ||
            (qLower.length >= 3 && pName === qLower)
          );
        });

        if (!matched) {
          return json({ error: `Unknown Code: "${rawCode}" did not match any SKU or barcode.` }, 404);
        }
        const curStock = Number(matched.stock || 0);
        if (curStock < qty) {
          return json(
            {
              error: `Insufficient Stock: ${matched.products?.name || matched.sku} (${matched.label}) only has ${curStock} left.`
            },
            400
          );
        }

        const newStock = curStock - qty;
        const { error: updErr } = await supabase
          .from('product_variants')
          .update({ stock: newStock })
          .eq('id', matched.id);
        if (updErr) throw updErr;

        const prodName = matched.products?.name || 'Fragrance';
        const skuVal = matched.sku || `UF-VAR-${matched.id}`;
        const note = orderRef ? `${channel} • ${orderRef}` : channel;
        await logStockMovement({
          product_id: matched.product_id,
          variant_id: matched.id,
          sku: skuVal,
          name: prodName,
          size_label: matched.label || '',
          movement_type: 'PACK_SCAN',
          delta: -qty,
          new_stock: newStock,
          channel,
          note,
          admin_code: actor.adminCode,
          admin_name: actor.adminName
        });
        await logAdminAudit(
          actor,
          'PACK_SCAN',
          'variant',
          skuVal,
          `Packed -${qty} ${prodName} (${matched.label || ''}) on ${channel}${orderRef ? ' #' + orderRef : ''}`
        );

        let dispatchId = existingDispatchId;
        const unitPrice = Number(matched.price || 0);
        if (dispatchId) {
          const { data: dispRow } = await supabase
            .from('erp_invoices')
            .select('*')
            .eq('id', dispatchId)
            .maybeSingle();
          if (dispRow && !dispRow.invoiced) {
            const curItems = JSON.parse(dispRow.items_json || '[]');
            if (curItems[0]) {
              curItems[0].qty = Number(curItems[0].qty || 0) + qty;
            }
            const total = curItems.reduce(
              (s: number, it: any) => s + Number(it.qty || 0) * Number(it.price || 0),
              0
            );
            await supabase
              .from('erp_invoices')
              .update({
                items_json: JSON.stringify(curItems),
                subtotal: total,
                grand_total: total,
                created_at: new Date().toISOString()
              })
              .eq('id', dispatchId);
          } else {
            dispatchId = null;
          }
        }

        if (!dispatchId) {
          const packCode = `PK-${Date.now()}-${crypto.randomInt(100, 999)}`;
          const lineItem = {
            productId: matched.product_id,
            variantId: matched.id,
            sku: skuVal,
            name: `${prodName} (${matched.label})`,
            qty,
            price: unitPrice
          };
          const { data: createdDisp, error: dispErr } = await supabase
            .from('erp_invoices')
            .insert({
              invoice_number: packCode,
              record_type: 'pack_dispatch',
              channel,
              order_ref: orderRef,
              payment_mode: 'Pack & Scan',
              customer_name: orderRef ? `${channel} (${orderRef})` : channel,
              items_json: JSON.stringify([lineItem]),
              subtotal: qty * unitPrice,
              grand_total: qty * unitPrice,
              deduct_stock: true,
              invoiced: false,
              created_by_id: actor.adminCode,
              created_by_name: actor.adminName
            })
            .select()
            .single();
          if (dispErr) throw dispErr;
          dispatchId = createdDisp.id;
        }

        return json({
          ok: true,
          dispatchId,
          newStock,
          skuItem: {
            variantId: matched.id,
            productId: matched.product_id,
            sku: skuVal,
            barcode: matched.barcode || `890400${String(matched.id).padStart(6, '0')}`,
            name: prodName,
            size: matched.label || '',
            price: unitPrice,
            stock: newStock
          }
        });
      }

      if (method === 'POST' && route === '/admin/erp/pack-undo') {
        const body = await readJsonBody(req);
        const variantId = Number(body.variantId);
        const qty = Math.max(1, parseInt(String(body.qty || '1'), 10) || 1);
        const dispatchId = body.dispatchId ? Number(body.dispatchId) : null;

        const { data: existing } = await supabase
          .from('product_variants')
          .select('*, products(name)')
          .eq('id', variantId)
          .maybeSingle();
        if (!existing) return json({ error: 'Variant not found.' }, 404);

        const newStock = Number(existing.stock || 0) + qty;
        await supabase.from('product_variants').update({ stock: newStock }).eq('id', variantId);

        await logStockMovement({
          product_id: existing.product_id,
          variant_id: variantId,
          sku: existing.sku || `UF-VAR-${variantId}`,
          name: existing.products?.name || 'Fragrance',
          size_label: existing.label || '',
          movement_type: 'ADJUSTMENT',
          delta: qty,
          new_stock: newStock,
          channel: 'Pack & Scan',
          note: 'Undo last pack scan',
          admin_code: actor.adminCode,
          admin_name: actor.adminName
        });
        await logAdminAudit(
          actor,
          'PACK_UNDO',
          'variant',
          existing.sku || `UF-VAR-${variantId}`,
          `Undid pack scan (+${qty}) for ${existing.products?.name || 'SKU'}`
        );

        if (dispatchId) {
          const { data: dispRow } = await supabase
            .from('erp_invoices')
            .select('*')
            .eq('id', dispatchId)
            .maybeSingle();
          if (dispRow && !dispRow.invoiced) {
            const curItems = JSON.parse(dispRow.items_json || '[]');
            if (curItems[0]) {
              curItems[0].qty = Number(curItems[0].qty || 0) - qty;
              if (curItems[0].qty <= 0) {
                await supabase.from('erp_invoices').delete().eq('id', dispatchId);
              } else {
                const total = curItems[0].qty * Number(curItems[0].price || 0);
                await supabase
                  .from('erp_invoices')
                  .update({
                    items_json: JSON.stringify(curItems),
                    subtotal: total,
                    grand_total: total
                  })
                  .eq('id', dispatchId);
              }
            }
          }
        }

        return json({ ok: true, variantId, newStock });
      }

      if (method === 'POST' && route === '/admin/erp/invoices') {
        const body = await readJsonBody(req);
        const items = Array.isArray(body.items) ? body.items : [];
        if (!items.length) return json({ error: 'Add at least one fragrance to the invoice.' }, 400);

        const deductStock = body.deductStock !== false;
        const variantIds = items.map((i: any) => Number(i.variantId)).filter(Boolean);
        const { data: varRows } = variantIds.length
          ? await supabase.from('product_variants').select('*, products(name)').in('id', variantIds)
          : { data: [] };
        const varById = new Map<number, any>();
        for (const v of varRows || []) varById.set(v.id, v);

        if (deductStock) {
          for (const line of items) {
            const vr = varById.get(Number(line.variantId));
            const qty = Math.max(1, parseInt(String(line.qty || '1'), 10) || 1);
            if (vr && Number(vr.stock || 0) < qty) {
              return json(
                {
                  error: `Not enough stock for ${vr.products?.name || line.name} (Available: ${vr.stock})`
                },
                400
              );
            }
          }
        }

        const subtotal = items.reduce(
          (s: number, it: any) => s + Number(it.qty || 0) * Number(it.price || 0),
          0
        );
        const discPct = Math.max(0, Math.min(100, Number(body.discountPct || 0)));
        const explicitDiscountAmt = Number(body.discountAmount || 0);
        const discountAmt =
          explicitDiscountAmt > 0 ? explicitDiscountAmt : round2(subtotal * (discPct / 100));
        const taxPct = Math.max(0, Number(body.taxPct ?? 18));
        const taxInclusive = body.taxInclusive !== false;
        const shipping = Math.max(0, Number(body.shipping || 0));
        const gst = computeCommercialGst({
          subtotal,
          discountAmount: discountAmt,
          shipping,
          taxPct,
          taxInclusive
        });
        const finalDiscPct = subtotal > 0 ? round2((gst.discountAmount / subtotal) * 100) : discPct;

        const { invoiceNumber } = await generateNextInvoiceNumber();
        const channel = String(body.channel || 'Offline Store').trim();

        if (deductStock) {
          for (const line of items) {
            const vr = varById.get(Number(line.variantId));
            const qty = Math.max(1, parseInt(String(line.qty || '1'), 10) || 1);
            if (vr) {
              const nextStock = Math.max(0, Number(vr.stock || 0) - qty);
              await supabase.from('product_variants').update({ stock: nextStock }).eq('id', vr.id);
              await logStockMovement({
                product_id: vr.product_id,
                variant_id: vr.id,
                sku: vr.sku || `UF-VAR-${vr.id}`,
                name: vr.products?.name || line.name || 'Fragrance',
                size_label: vr.label || '',
                movement_type: 'INVOICE_SALE',
                delta: -qty,
                new_stock: nextStock,
                channel,
                note: `${channel} • ${invoiceNumber}`,
                admin_code: actor.adminCode,
                admin_name: actor.adminName
              });
            }
          }
        }

        const upiTxnId = String(body.upiTransactionId || '').trim();
        const paymentRef = String(body.paymentRef || upiTxnId || '').trim();

        const { data: created, error } = await supabase
          .from('erp_invoices')
          .insert({
            invoice_number: invoiceNumber,
            record_type: 'invoice',
            channel,
            order_ref: String(body.orderRef || '').trim(),
            payment_mode: String(body.paymentMode || 'UPI / QR').trim(),
            payment_ref: paymentRef,
            upi_transaction_id: upiTxnId,
            customer_name: String(body.customerName || 'Walk-in Customer').trim() || 'Walk-in Customer',
            customer_phone: String(body.customerPhone || '').trim(),
            customer_address: String(body.customerAddress || '').trim(),
            items_json: JSON.stringify(items),
            subtotal: gst.subtotal,
            discount_pct: finalDiscPct,
            discount_amount: gst.discountAmount,
            tax_pct: gst.taxPct,
            tax_inclusive: gst.taxInclusive,
            taxable_amount: gst.taxableAmount,
            cgst_amount: gst.cgstAmount,
            sgst_amount: gst.sgstAmount,
            shipping: gst.shipping,
            grand_total: gst.grandTotal,
            deduct_stock: deductStock,
            invoiced: true,
            website_order_id: body.websiteOrderId ? Number(body.websiteOrderId) : null,
            created_by_id: actor.adminCode,
            created_by_name: actor.adminName
          })
          .select()
          .single();
        if (error) throw error;

        if (body.websiteOrderId) {
          await supabase
            .from('orders')
            .update({ invoice_number: created.invoice_number })
            .eq('id', Number(body.websiteOrderId));
        }

        if (Array.isArray(body.linkedDispatchIds) && body.linkedDispatchIds.length > 0) {
          await supabase
            .from('erp_invoices')
            .update({ invoiced: true })
            .in('id', body.linkedDispatchIds.map(Number));
        }

        await logAdminAudit(
          actor,
          'INVOICE_CREATE',
          'invoice',
          created.invoice_number,
          `Created invoice ${created.invoice_number} (${created.channel}) • ₹${created.grand_total} for ${created.customer_name}`
        );

        return json(
          {
            invoice: {
              id: created.id,
              invoiceNumber: created.invoice_number,
              recordType: 'invoice',
              channel: created.channel,
              orderRef: created.order_ref,
              paymentMode: created.payment_mode,
              paymentRef: created.payment_ref || '',
              upiTransactionId: created.upi_transaction_id || '',
              customerName: created.customer_name,
              customerPhone: created.customer_phone,
              customerAddress: created.customer_address,
              items,
              subtotal: Number(created.subtotal),
              discountPct: Number(created.discount_pct),
              discountAmount: Number(created.discount_amount || gst.discountAmount),
              taxPct: Number(created.tax_pct),
              taxInclusive: Boolean(created.tax_inclusive),
              taxableAmount: Number(created.taxable_amount || gst.taxableAmount),
              cgstAmount: Number(created.cgst_amount || gst.cgstAmount),
              sgstAmount: Number(created.sgst_amount || gst.sgstAmount),
              shipping: Number(created.shipping),
              grandTotal: Number(created.grand_total),
              createdById: created.created_by_id || actor.adminCode,
              createdByName: created.created_by_name || actor.adminName,
              date: created.created_at
            }
          },
          201
        );
      }

      if (method === 'DELETE' && route.startsWith('/admin/erp/invoices/')) {
        const id = Number(route.slice('/admin/erp/invoices/'.length));
        const { data: invRow } = await supabase
          .from('erp_invoices')
          .select('invoice_number')
          .eq('id', id)
          .maybeSingle();
        const { error, count } = await supabase
          .from('erp_invoices')
          .delete({ count: 'exact' })
          .eq('id', id);
        if (error) throw error;
        if (!count) return json({ error: 'Invoice not found.' }, 404);
        await logAdminAudit(
          actor,
          'INVOICE_DELETE',
          'invoice',
          invRow?.invoice_number || String(id),
          `Deleted invoice ${invRow?.invoice_number || id}`
        );
        return json({ ok: true });
      }

      if (method === 'PUT' && route === '/admin/erp/settings') {
        const body = await readJsonBody(req);
        const mapping: Record<string, string> = {
          bizName: 'erp_biz_name',
          bizAddress: 'erp_biz_address',
          bizState: 'erp_biz_state',
          bizPhone: 'erp_biz_phone',
          bizTaxId: 'erp_biz_tax_id',
          currency: 'erp_currency',
          defaultTax: 'erp_default_tax'
        };
        const rows = Object.entries(mapping)
          .filter(([k]) => body[k] !== undefined)
          .map(([k, dbKey]) => ({ key: dbKey, value: String(body[k]) }));
        if (rows.length > 0) {
          const { error } = await supabase.from('settings').upsert(rows, { onConflict: 'key' });
          if (error) throw error;
          await logAdminAudit(
            actor,
            'ERP_SETTINGS_UPDATE',
            'settings',
            'erp_profile',
            `Updated ERP business & GST profile (${body.bizName || ''})`
          );
        }
        return json({ ok: true });
      }

      // ---------- META ADS (FACEBOOK & INSTAGRAM MARKETING API) ----------
      if (method === 'GET' && route === '/admin/meta-ads/config') {
        const map = await getSettingsMap();
        const token = String(
          map.meta_ads_access_token || Deno.env.get('META_ADS_ACCESS_TOKEN') || ''
        ).trim();
        return json({
          ad_account_id: normalizeMetaAdAccountId(map.meta_ad_account_id || ''),
          has_token: Boolean(token),
          token_preview: token ? `${token.slice(0, 6)}••••${token.slice(-4)}` : '',
          pixel_id: map.meta_pixel_id || '',
          last_synced_at: map.meta_ads_last_synced_at || '',
          last_error: map.meta_ads_last_error || ''
        });
      }

      if (method === 'PUT' && route === '/admin/meta-ads/config') {
        const body = await readJsonBody(req);
        if (body.ad_account_id !== undefined) {
          await upsertSetting('meta_ad_account_id', normalizeMetaAdAccountId(body.ad_account_id));
        }
        if (body.pixel_id !== undefined) {
          await upsertSetting('meta_pixel_id', String(body.pixel_id || '').trim());
        }
        if (body.clear_token) {
          await upsertSetting('meta_ads_access_token', '');
          await upsertSetting('meta_ads_last_error', '');
        } else if (body.access_token && String(body.access_token).trim()) {
          await upsertSetting('meta_ads_access_token', String(body.access_token).trim());
          await upsertSetting('meta_ads_last_error', '');
        }
        await logAdminAudit(
          actor,
          'META_ADS_CONFIG',
          'meta_ads',
          String(body.ad_account_id || 'config'),
          body.clear_token ? 'Disconnected Meta Ads token' : 'Saved Meta Ads account & Pixel configuration'
        );
        return json({ ok: true });
      }

      if (method === 'POST' && route === '/admin/meta-ads/test') {
        const body = await readJsonBody(req);
        const map = await getSettingsMap();
        const actId = normalizeMetaAdAccountId(body?.ad_account_id || map.meta_ad_account_id || '');
        const token = String(
          body?.access_token || map.meta_ads_access_token || Deno.env.get('META_ADS_ACCESS_TOKEN') || ''
        ).trim();

        if (!actId || !token) {
          return json(
            { error: 'Please enter both your Meta Ad Account ID (act_...) and Access Token.' },
            400
          );
        }

        try {
          const accUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(actId)}?fields=id,name,currency,account_status,amount_spent&access_token=${encodeURIComponent(token)}`;
          const account = await fetchMetaGraphJson(accUrl);
          await upsertSetting('meta_ads_last_error', '');
          return json({
            ok: true,
            account: {
              id: account.id,
              name: account.name || actId,
              currency: account.currency || 'INR',
              status: account.account_status,
              amountSpent: Number(account.amount_spent || 0) / 100
            },
            message: `Connected cleanly to Meta Ad Account "${account.name || actId}" (${account.currency || 'INR'}).`
          });
        } catch (err: any) {
          const msg = err?.message || 'Could not reach Meta Marketing API';
          await upsertSetting('meta_ads_last_error', msg);
          return json({ error: msg }, 400);
        }
      }

      if (method === 'GET' && route === '/admin/meta-ads/insights') {
        const map = await getSettingsMap();
        const actId = normalizeMetaAdAccountId(map.meta_ad_account_id || '');
        const token = String(
          map.meta_ads_access_token || Deno.env.get('META_ADS_ACCESS_TOKEN') || ''
        ).trim();
        const allowedPresets = new Set([
          'today',
          'yesterday',
          'last_7d',
          'last_14d',
          'last_30d',
          'this_month',
          'maximum'
        ]);
        const rawPreset = String(url.searchParams.get('preset') || 'last_7d');
        const preset = allowedPresets.has(rawPreset) ? rawPreset : 'last_7d';

        if (!actId || !token) {
          return json({
            connected: false,
            preset,
            ad_account_id: actId,
            has_token: Boolean(token),
            pixel_id: map.meta_pixel_id || '',
            today: parseMetaInsightRow(),
            range: parseMetaInsightRow(),
            daily: [],
            campaigns: []
          });
        }

        try {
          const insightFields = 'spend,impressions,reach,clicks,ctr,cpc,cpm,actions,action_values';
          const encTok = encodeURIComponent(token);
          const encAct = encodeURIComponent(actId);

          const [accData, todayData, rangeData, dailyData, campInsightData, campListData] =
            await Promise.all([
              fetchMetaGraphJson(
                `https://graph.facebook.com/v21.0/${encAct}?fields=id,name,currency,account_status,amount_spent&access_token=${encTok}`
              ),
              fetchMetaGraphJson(
                `https://graph.facebook.com/v21.0/${encAct}/insights?date_preset=today&fields=${insightFields}&access_token=${encTok}`
              ),
              fetchMetaGraphJson(
                `https://graph.facebook.com/v21.0/${encAct}/insights?date_preset=${preset}&fields=${insightFields}&access_token=${encTok}`
              ),
              fetchMetaGraphJson(
                `https://graph.facebook.com/v21.0/${encAct}/insights?date_preset=${preset}&time_increment=1&fields=spend,impressions,clicks,actions&limit=60&access_token=${encTok}`
              ),
              fetchMetaGraphJson(
                `https://graph.facebook.com/v21.0/${encAct}/insights?date_preset=${preset}&level=campaign&fields=campaign_id,campaign_name,${insightFields}&limit=30&access_token=${encTok}`
              ),
              fetchMetaGraphJson(
                `https://graph.facebook.com/v21.0/${encAct}/campaigns?fields=id,name,effective_status,daily_budget,lifetime_budget,objective&limit=30&access_token=${encTok}`
              )
            ]);

          const today = parseMetaInsightRow(todayData?.data?.[0] || {});
          const range = parseMetaInsightRow(rangeData?.data?.[0] || {});
          const daily = (dailyData?.data || []).map((d: any) => ({
            date: d.date_start,
            label: String(d.date_start || '').slice(5),
            spend: round2(Number(d.spend || 0)),
            impressions: Math.round(Number(d.impressions || 0)),
            clicks: Math.round(Number(d.clicks || 0)),
            purchases: Math.round(
              extractMetaActionMetric(d.actions, [
                'purchase',
                'omni_purchase',
                'offsite_conversion.fb_pixel_purchase'
              ])
            )
          }));

          const campMetaById = new Map<string, any>();
          for (const c of campListData?.data || []) {
            campMetaById.set(String(c.id), c);
          }
          const campInsightById = new Map<string, any>();
          for (const ci of campInsightData?.data || []) {
            campInsightById.set(String(ci.campaign_id), ci);
          }

          const allIds = new Set<string>([...campMetaById.keys(), ...campInsightById.keys()]);
          const campaigns = Array.from(allIds)
            .map((cid) => {
              const meta = campMetaById.get(cid) || {};
              const ins = campInsightById.get(cid) || {};
              const parsed = parseMetaInsightRow(ins);
              return {
                id: cid,
                name: ins.campaign_name || meta.name || `Campaign ${cid}`,
                status: meta.effective_status || 'UNKNOWN',
                objective: meta.objective || '',
                dailyBudget: meta.daily_budget ? round2(Number(meta.daily_budget) / 100) : 0,
                lifetimeBudget: meta.lifetime_budget ? round2(Number(meta.lifetime_budget) / 100) : 0,
                ...parsed
              };
            })
            .sort((a, b) => b.spend - a.spend || b.impressions - a.impressions);

          const syncedAt = new Date().toISOString();
          await upsertSetting('meta_ads_last_synced_at', syncedAt);
          await upsertSetting('meta_ads_last_error', '');

          return json({
            connected: true,
            preset,
            ad_account_id: actId,
            pixel_id: map.meta_pixel_id || '',
            last_synced_at: syncedAt,
            account: {
              id: accData.id || actId,
              name: accData.name || actId,
              currency: accData.currency || 'INR',
              status: accData.account_status,
              lifetimeSpent: round2(Number(accData.amount_spent || 0) / 100)
            },
            today,
            range,
            daily,
            campaigns
          });
        } catch (err: any) {
          const msg = err?.message || 'Could not load Meta Ads insights';
          await upsertSetting('meta_ads_last_error', msg);
          return json({
            connected: true,
            error: msg,
            preset,
            ad_account_id: actId,
            has_token: true,
            pixel_id: map.meta_pixel_id || '',
            today: parseMetaInsightRow(),
            range: parseMetaInsightRow(),
            daily: [],
            campaigns: []
          });
        }
      }
    }

    return json({ error: `Route not found: ${method} ${route}` }, 404);
  } catch (err: any) {
    console.error('Edge API Error:', err);
    return json({ error: err?.message || 'Internal server error' }, 500);
  }
});
