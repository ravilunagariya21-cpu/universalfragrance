import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import db from './db.js';
import { seedIfEmpty } from './seed.js';
import {
  findCustomerByContact,
  findCustomerByLoginIdentifier,
  findOrCreateCustomer,
  generateCustomerCode,
  generateReadablePassword,
  hashPassword,
  normalizePhone,
  sanitizeCustomerForAdmin,
  sanitizeCustomerForClient,
  signCustomerToken,
  verifyCustomerToken,
  verifyPassword
} from './customerAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

seedIfEmpty();

const app = express();
const PORT = process.env.PORT || 3001;
const ADMIN_PIN = process.env.ADMIN_PIN || 'UF-Admin@2025';
const ADMIN_TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET ||
  crypto.createHash('sha256').update(`uf-admin-session:${ADMIN_PIN}`).digest('hex');

function createAdminToken() {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || !String(token).includes('.')) return false;
  const parts = String(token).split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data?.role === 'admin' && Number(data?.exp || 0) > Date.now();
  } catch {
    return false;
  }
}

app.use(cors());
app.use(express.json({ limit: '5mb' }));

const bundledUploadsDir = path.join(__dirname, 'uploads');
let uploadsDir = bundledUploadsDir;
try {
  if (!fs.existsSync(bundledUploadsDir)) {
    fs.mkdirSync(bundledUploadsDir, { recursive: true });
  }
  const probe = path.join(bundledUploadsDir, `.probe-${process.pid}`);
  fs.writeFileSync(probe, 'ok');
  fs.unlinkSync(probe);
} catch {
  uploadsDir = '/tmp/uf_uploads';
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
}
app.use('/uploads', express.static(uploadsDir));
if (uploadsDir !== bundledUploadsDir && fs.existsSync(bundledUploadsDir)) {
  app.use('/uploads', express.static(bundledUploadsDir));
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    const base = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40);
    cb(null, `${Date.now()}-${base}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 150 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image or video files are allowed'));
    }
  }
});

function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

function hydrateProducts(products) {
  if (!products.length) return [];
  const variantRows = db
    .prepare('SELECT * FROM product_variants ORDER BY sort_order ASC, price ASC')
    .all();
  const byProduct = new Map();
  for (const v of variantRows) {
    if (!byProduct.has(v.product_id)) byProduct.set(v.product_id, []);
    byProduct.get(v.product_id).push(v);
  }
  return products.map((p) => {
    let parsedGallery = [];
    try {
      const raw = JSON.parse(p.gallery_images || '[]');
      if (Array.isArray(raw)) {
        parsedGallery = raw.filter(Boolean);
      }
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

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ error: 'Unauthorized admin session' });
  }
  next();
}

function getAuthenticatedCustomer(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  const cid = verifyCustomerToken(db, token);
  if (!cid) return null;
  const cust = db.prepare('SELECT * FROM customers WHERE id = ?').get(cid);
  if (!cust || !cust.is_active) return null;
  return cust;
}

function requireCustomer(req, res, next) {
  const cust = getAuthenticatedCustomer(req);
  if (!cust) {
    return res.status(401).json({ error: 'Please sign in to access your account.' });
  }
  req.customer = cust;
  next();
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------- PUBLIC STOREFRONT API ----------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'universal-fragrance-api' });
});

function getBoxPricesMap(map) {
  return {
    2: Number(map.box_price_2 || 1399),
    3: Number(map.box_price_3 || map.box_price || 1999),
    4: Number(map.box_price_4 || 2599),
    5: Number(map.box_price_5 || 3149),
    6: Number(map.box_price_6 || 3699)
  };
}

function getBoxDiscountsMap(map) {
  return {
    2: Number(map.box_discount_2 ?? 10),
    3: Number(map.box_discount_3 ?? 15),
    4: Number(map.box_discount_4 ?? 20),
    5: Number(map.box_discount_5 ?? 25),
    6: Number(map.box_discount_6 ?? 30)
  };
}

function evaluatePromoCode(rawCode, subtotal) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { error: 'Enter a promo code or gift card.' };

  const promo = db.prepare('SELECT * FROM promo_codes WHERE UPPER(code) = ?').get(code);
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

app.get('/api/settings', (_req, res) => {
  const map = getSettingsMap();
  res.json({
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
      map.instagram_access_token || process.env.INSTAGRAM_ACCESS_TOKEN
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
    razorpay_key_id: map.razorpay_key_id || process.env.RAZORPAY_KEY_ID || '',
    razorpay_demo_mode: false,
    razorpay_live_ready: Boolean(
      (map.razorpay_key_id || process.env.RAZORPAY_KEY_ID) &&
        (map.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET)
    ),
    cod_enabled: map.cod_enabled !== 'false',
    store_tagline: map.store_tagline || ''
  });
});

function computeVerifiedTotals(items, promoCode, settingsMap) {
  const boxDiscounts = getBoxDiscountsMap(settingsMap);
  const freeThreshold = Number(settingsMap.free_shipping_threshold || 1999);
  const shippingFee = Number(settingsMap.shipping_fee || 79);

  const findVariant = db.prepare(`
    SELECT pv.*, p.name AS product_name, p.category, p.image_url AS product_image_url, p.slug
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.id = ? AND p.is_active = 1
  `);

  const verifiedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.min(20, Number(item.qty) || 1));
    if (item.type === 'box') {
      const count = Array.isArray(item.boxItems) ? item.boxItems.length : 0;
      if (count < 2 || count > 6) {
        throw new Error('Custom box must contain between 2 and 6 items.');
      }
      const resolvedBoxItems = item.boxItems.map((bi) => {
        const v = findVariant.get(bi.variantId);
        if (!v) throw new Error('One of the items in your custom box is no longer available.');
        return {
          productId: v.product_id,
          variantId: v.id,
          name: v.product_name,
          variantLabel: v.label,
          category: v.category,
          image_url: v.image_url || v.product_image_url,
          individualPrice: v.price
        };
      });
      const itemsSum = resolvedBoxItems.reduce((sum, bi) => sum + (Number(bi.individualPrice) || 0), 0);
      const discountPct = Math.max(0, Math.min(90, Number(boxDiscounts[count] ?? 15)));
      const discountAmount = Math.round((itemsSum * discountPct) / 100);
      const linePrice = Math.max(0, itemsSum - discountAmount);
      subtotal += linePrice * qty;
      verifiedItems.push({
        type: 'box',
        name: `Make Your Own Box (${resolvedBoxItems.map((b) => b.name).join(' + ')})`,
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
      const v = findVariant.get(item.variantId);
      if (!v) throw new Error('Selected product variant is unavailable.');
      if (v.stock < qty) throw new Error(`Insufficient stock for ${v.product_name} (${v.label}).`);
      subtotal += v.price * qty;
      verifiedItems.push({
        type: 'single',
        productId: v.product_id,
        variantId: v.id,
        slug: v.slug,
        name: v.product_name,
        variantLabel: v.label,
        category: v.category,
        qty,
        price: v.price,
        image_url: v.image_url || v.product_image_url
      });
    }
  }

  let discount = 0;
  let appliedPromoCode = '';
  if (promoCode && String(promoCode).trim()) {
    const promoEval = evaluatePromoCode(promoCode, subtotal);
    if (promoEval.error) {
      throw new Error(promoEval.error);
    }
    discount = promoEval.discount;
    appliedPromoCode = promoEval.promo.code;
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const shipping = discountedSubtotal >= freeThreshold ? 0 : shippingFee;
  const total = discountedSubtotal + shipping;

  return { verifiedItems, subtotal, discount, appliedPromoCode, shipping, total };
}

app.post('/api/payments/razorpay/create-order', async (req, res) => {
  const { items, promo_code } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your bag is empty.' });
  }

  const map = getSettingsMap();
  let totals;
  try {
    totals = computeVerifiedTotals(items, promo_code, map);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const keyId = map.razorpay_key_id || process.env.RAZORPAY_KEY_ID || '';
  const keySecret = map.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET || '';

  if (!keyId || !keySecret) {
    return res.status(400).json({
      error:
        'Live Razorpay Key ID & Key Secret are not configured yet. Please add them in Admin → Settings & Backup.'
    });
  }

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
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
    return res.json({
      mode: 'live',
      key_id: keyId,
      razorpay_order_id: rzpData.id,
      amount: totals.total,
      amount_paise: totals.total * 100,
      currency: 'INR'
    });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Razorpay API unavailable' });
  }
});

app.post('/api/promos/validate', (req, res) => {
  const { code, subtotal } = req.body || {};
  const result = evaluatePromoCode(code, Number(subtotal) || 0);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  res.json(result);
});

let igSyncPromise = null;
const IG_SYNC_TTL_MS = 5 * 60 * 1000;

async function syncInstagramReelsFromApi({ force = false } = {}) {
  if (igSyncPromise) return igSyncPromise;

  const map = getSettingsMap();
  const token = String(map.instagram_access_token || process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  if (!token) {
    return { synced: false, count: 0, reason: 'missing_token' };
  }

  const lastSyncedMs = map.instagram_last_synced_at ? Date.parse(map.instagram_last_synced_at) : 0;
  if (!force && lastSyncedMs && Date.now() - lastSyncedMs < IG_SYNC_TTL_MS) {
    return { synced: false, count: 0, reason: 'cache_fresh' };
  }

  igSyncPromise = (async () => {
    const upsertSetting = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    try {
      const fields = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp';
      let handle = map.instagram_handle || '@universalfragrance_';
      let mediaData;

      if (token.startsWith('EAA')) {
        // Meta Business / Facebook Login Graph API token: resolve connected IG Business Account
        const acctRes = await fetch(
          `https://graph.facebook.com/v21.0/me/accounts?fields=name,instagram_business_account{id,username}&access_token=${encodeURIComponent(token)}`
        );
        const acctData = await acctRes.json();
        if (!acctRes.ok || acctData.error) {
          const msg = acctData?.error?.message || `Meta Graph API returned HTTP ${acctRes.status}`;
          upsertSetting.run('instagram_sync_error', msg);
          return { synced: false, count: 0, error: msg };
        }
        const pageWithIg = (acctData.data || []).find((p) => p.instagram_business_account?.id);
        if (!pageWithIg) {
          const msg =
            'No Instagram Business Account found linked to this Meta token. Ensure @universalfragrance_ is linked to your Facebook Page and grant instagram_basic + pages_show_list permissions.';
          upsertSetting.run('instagram_sync_error', msg);
          return { synced: false, count: 0, error: msg };
        }
        const igAcct = pageWithIg.instagram_business_account;
        if (igAcct.username) {
          handle = `@${String(igAcct.username).replace(/^@/, '')}`;
          upsertSetting.run('instagram_handle', handle);
        }
        const mediaRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(igAcct.id)}/media?fields=${fields}&limit=12&access_token=${encodeURIComponent(token)}`
        );
        mediaData = await mediaRes.json();
        if (!mediaRes.ok || mediaData.error) {
          const msg = mediaData?.error?.message || `Instagram Business API returned HTTP ${mediaRes.status}`;
          upsertSetting.run('instagram_sync_error', msg);
          return { synced: false, count: 0, error: msg };
        }
      } else {
        // Instagram API with Instagram Login token (IGAA... / IGQV...)
        const mediaRes = await fetch(
          `https://graph.instagram.com/me/media?fields=${fields}&limit=12&access_token=${encodeURIComponent(token)}`
        );
        mediaData = await mediaRes.json();
        if (!mediaRes.ok || mediaData.error) {
          const msg = mediaData?.error?.message || `Instagram API returned HTTP ${mediaRes.status}`;
          upsertSetting.run('instagram_sync_error', msg);
          return { synced: false, count: 0, error: msg };
        }

        try {
          const meRes = await fetch(
            `https://graph.instagram.com/me?fields=username&access_token=${encodeURIComponent(token)}`
          );
          if (meRes.ok) {
            const meData = await meRes.json();
            if (meData?.username) {
              handle = `@${String(meData.username).replace(/^@/, '')}`;
              upsertSetting.run('instagram_handle', handle);
            }
          }
        } catch {
          // ignore profile handle lookup failure
        }
      }

      const allItems = Array.isArray(mediaData.data) ? mediaData.data : [];
      const reelItems = allItems.filter(
        (m) => m.media_product_type === 'REELS' || m.media_type === 'VIDEO'
      );
      const selected = reelItems.length > 0 ? reelItems : allItems.slice(0, 8);

      const findByExt = db.prepare('SELECT id FROM reels WHERE external_id = ?');
      const updateReel = db.prepare(`
        UPDATE reels SET
          title = ?, handle = ?, caption = ?, video_url = ?, poster_url = ?, instagram_url = ?, source = 'instagram_api', is_active = 1
        WHERE id = ?
      `);
      const insertReel = db.prepare(`
        INSERT INTO reels (
          title, handle, caption, video_url, poster_url, instagram_url, external_id, source, product_slug, is_active, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'instagram_api', '', 1, ?)
      `);

      const tx = db.transaction(() => {
        selected.forEach((item, idx) => {
          const rawCaption = String(item.caption || '').trim();
          const firstLine = rawCaption
            .split('\n')
            .map((l) => l.trim())
            .find(Boolean);
          const cleanTitle = (firstLine || 'Universal Fragrance Reel').slice(0, 64);
          const cleanCaption = rawCaption.slice(0, 220);
          const videoUrl =
            item.media_type === 'VIDEO' || item.media_product_type === 'REELS'
              ? item.media_url || ''
              : '';
          const posterUrl =
            item.thumbnail_url ||
            (item.media_type === 'IMAGE' || item.media_type === 'CAROUSEL_ALBUM'
              ? item.media_url
              : '/images/serein.jpg');
          const permalink =
            item.permalink || map.instagram_url || 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk';
          const extId = String(item.id);

          const existing = findByExt.get(extId);
          if (existing) {
            updateReel.run(cleanTitle, handle, cleanCaption, videoUrl, posterUrl, permalink, existing.id);
          } else {
            insertReel.run(cleanTitle, handle, cleanCaption, videoUrl, posterUrl, permalink, extId, -100 + idx);
          }
        });
      });
      tx();

      const nowIso = new Date().toISOString();
      upsertSetting.run('instagram_last_synced_at', nowIso);
      upsertSetting.run('instagram_sync_error', '');
      return { synced: true, count: selected.length, synced_at: nowIso };
    } catch (err) {
      const msg = err.message || 'Failed to sync from Instagram Graph API';
      upsertSetting.run('instagram_sync_error', msg);
      return { synced: false, count: 0, error: msg };
    } finally {
      igSyncPromise = null;
    }
  })();

  return igSyncPromise;
}

app.get('/api/reels', async (_req, res) => {
  const map = getSettingsMap();
  const hasToken = Boolean(map.instagram_access_token || process.env.INSTAGRAM_ACCESS_TOKEN);
  if (hasToken && map.instagram_auto_sync !== 'false') {
    await syncInstagramReelsFromApi({ force: false });
  }
  const latestMap = getSettingsMap();
  const rows = db
    .prepare('SELECT * FROM reels WHERE is_active = 1 ORDER BY sort_order ASC, id DESC')
    .all();
  res.json({
    reels: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })),
    instagram_live_connected: hasToken,
    instagram_last_synced_at: latestMap.instagram_last_synced_at || ''
  });
});

app.get('/api/banners', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  res.json({
    banners: rows.map((b) => ({ ...b, is_active: Boolean(b.is_active) }))
  });
});

app.get('/api/products', (req, res) => {
  const { category, search, sort } = req.query;
  const rows = db
    .prepare('SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  let items = hydrateProducts(rows);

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

  const getMinPrice = (p) =>
    p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : 0;

  if (sort === 'price_asc') {
    items.sort((a, b) => getMinPrice(a) - getMinPrice(b));
  } else if (sort === 'price_desc') {
    items.sort((a, b) => getMinPrice(b) - getMinPrice(a));
  } else if (sort === 'newest') {
    items.sort((a, b) => b.id - a.id);
  }

  res.json({ products: items });
});

app.get('/api/products/:slug', (req, res) => {
  const row = db
    .prepare('SELECT * FROM products WHERE slug = ? AND is_active = 1')
    .get(req.params.slug);
  if (!row) {
    return res.status(404).json({ error: 'Product not found' });
  }
  const [product] = hydrateProducts([row]);
  res.json({ product });
});

app.post('/api/orders', (req, res) => {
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
  } = req.body || {};

  if (!customer_name || !phone || !address || !city || !state || !pincode) {
    return res.status(400).json({ error: 'Please complete all required delivery details.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your bag is empty.' });
  }

  const settings = getSettingsMap();
  const isCodOrder = String(payment_method || '').toUpperCase() === 'COD';
  if (isCodOrder && settings.cod_enabled === 'false') {
    return res
      .status(400)
      .json({ error: 'Cash on Delivery (COD) is currently turned off. Please pay online via Razorpay.' });
  }

  let totals;
  try {
    totals = computeVerifiedTotals(items, promo_code, settings);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const { verifiedItems, subtotal, discount, appliedPromoCode, shipping, total } = totals;
  const keySecret = settings.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET || '';

  if (!isCodOrder) {
    if (!keySecret) {
      return res.status(400).json({
        error:
          'Live Razorpay is not configured yet. Please add Razorpay keys in Admin Settings or select Cash on Delivery.'
      });
    }
    if (!razorpay_signature || !gateway_order_id || !payment_id) {
      return res
        .status(400)
        .json({ error: 'Razorpay payment confirmation is missing. Please complete online payment.' });
    }
    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${gateway_order_id}|${payment_id}`)
      .digest('hex');
    if (expectedSig !== razorpay_signature) {
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }
  }

  const orderNumber = `UF-${Math.floor(100000 + Math.random() * 900000)}`;
  const paymentStatus = isCodOrder ? 'pending' : 'paid';
  const initialStatus = isCodOrder ? 'placed' : 'confirmed';
  const finalPaymentId = isCodOrder ? '' : String(payment_id || '');
  const finalGatewayOrderId = isCodOrder ? '' : String(gateway_order_id || '');

  const decrementStock = db.prepare(
    'UPDATE product_variants SET stock = MAX(0, stock - ?) WHERE id = ?'
  );

  const incrementPromoUse = db.prepare(
    'UPDATE promo_codes SET used_count = used_count + 1 WHERE UPPER(code) = ?'
  );

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      order_number, customer_name, email, phone, address, city, state, pincode,
      items_json, subtotal, discount, promo_code, shipping, total, payment_method, payment_status,
      payment_id, gateway_order_id, customer_id, order_status, tracking_id, tracking_url, courier_name, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?)
  `);

  const signedInCustomer = getAuthenticatedCustomer(req);
  let accountResult = null;

  const createTx = db.transaction(() => {
    if (signedInCustomer) {
      db.prepare(`
        UPDATE customers SET
          name = COALESCE(NULLIF(?, ''), name),
          address = COALESCE(NULLIF(?, ''), address),
          city = COALESCE(NULLIF(?, ''), city),
          state = COALESCE(NULLIF(?, ''), state),
          pincode = COALESCE(NULLIF(?, ''), pincode),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        String(customer_name).trim(),
        String(address).trim(),
        String(city).trim(),
        String(state).trim(),
        String(pincode).trim(),
        signedInCustomer.id
      );
      accountResult = {
        customer: db.prepare('SELECT * FROM customers WHERE id = ?').get(signedInCustomer.id),
        isNew: false
      };
    } else {
      const existingMatch = findCustomerByContact(db, { email, phone });
      if (existingMatch) {
        accountResult = findOrCreateCustomer(db, {
          name: customer_name,
          email,
          phone,
          address,
          city,
          state,
          pincode
        });
      } else if (String(email || '').trim() || String(phone || '').trim()) {
        const chosen =
          account_password && String(account_password).trim().length >= 4
            ? String(account_password).trim()
            : '';
        accountResult = findOrCreateCustomer(
          db,
          {
            name: customer_name,
            email,
            phone,
            address,
            city,
            state,
            pincode
          },
          chosen
        );
      } else {
        accountResult = { customer: null, isNew: false };
      }
    }

    for (const vi of verifiedItems) {
      if (vi.type === 'single') {
        decrementStock.run(vi.qty, vi.variantId);
      } else if (vi.type === 'box') {
        for (const bi of vi.boxItems) {
          decrementStock.run(vi.qty, bi.variantId);
        }
      }
    }
    if (appliedPromoCode) {
      incrementPromoUse.run(appliedPromoCode);
    }
    insertOrder.run(
      orderNumber,
      String(customer_name).trim(),
      String(email || '').trim(),
      String(phone).trim(),
      String(address).trim(),
      String(city).trim(),
      String(state).trim(),
      String(pincode).trim(),
      JSON.stringify(verifiedItems),
      subtotal,
      discount,
      appliedPromoCode,
      shipping,
      total,
      payment_method || 'UPI',
      paymentStatus,
      finalPaymentId,
      finalGatewayOrderId,
      accountResult?.customer?.id || null,
      initialStatus,
      settings.courier_tracking_url || 'https://www.tpcglobe.com/',
      settings.courier_partner || 'The Professional Couriers',
      String(notes || '').trim()
    );
  });

  createTx();
  const created = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
  const accountPayload = accountResult?.isNew && accountResult?.customer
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
        token: signCustomerToken(db, accountResult.customer.id),
        customer: sanitizeCustomerForClient(accountResult.customer)
      }
    : accountResult?.customer
    ? {
        customer_code: accountResult.customer.customer_code,
        is_new: false
      }
    : null;

  res.status(201).json({
    order: {
      ...created,
      customer_code: accountResult?.customer?.customer_code || '',
      items: JSON.parse(created.items_json)
    },
    account: accountPayload
  });
});

app.get('/api/orders/track/:query', (req, res) => {
  const q = String(req.params.query || '').trim().toUpperCase();
  if (!q) return res.status(400).json({ error: 'Order number or tracking ID required.' });

  const order = db
    .prepare(
      'SELECT * FROM orders WHERE UPPER(order_number) = ? OR UPPER(tracking_id) = ?'
    )
    .get(q, q);

  if (!order) {
    return res.status(404).json({ error: 'No order found matching that order number or tracking ID.' });
  }

  res.json({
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
});

// ---------- CUSTOMER AUTH & ACCOUNT API ----------

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Enter your Customer ID, email, or phone and password.' });
  }

  const customer = findCustomerByLoginIdentifier(db, identifier);
  if (!customer) {
    return res.status(401).json({ error: 'No account found with that ID, email, or phone number.' });
  }
  if (!customer.is_active) {
    return res.status(403).json({ error: 'This account has been paused. Please contact support.' });
  }
  if (!verifyPassword(String(password).trim(), customer.password_hash)) {
    return res.status(401).json({ error: 'Incorrect password. Please try again.' });
  }

  const token = signCustomerToken(db, customer.id);
  res.json({
    token,
    customer: sanitizeCustomerForClient(customer)
  });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, phone, password, address, city, state, pincode } = req.body || {};
  if (!name || (!email && !phone)) {
    return res.status(400).json({ error: 'Name, email, and phone number are required.' });
  }
  const chosenPassword = String(password || '').trim();
  if (chosenPassword.length < 4) {
    return res.status(400).json({ error: 'Please create a password (at least 4 characters).' });
  }

  const existing = findCustomerByContact(db, { email, phone });
  if (existing) {
    return res.status(409).json({
      error: `An account (${existing.customer_code}) already exists for this email or phone. Please sign in instead.`
    });
  }

  const { customer } = findOrCreateCustomer(
    db,
    { name, email, phone, address, city, state, pincode },
    chosenPassword
  );
  // Link any earlier unlinked guest orders matching their email or phone
  const cleanEmail = String(email || '').trim().toLowerCase();
  const normPhone = normalizePhone(phone);
  const guestOrders = db.prepare('SELECT id, email, phone FROM orders WHERE customer_id IS NULL').all();
  const assignStmt = db.prepare('UPDATE orders SET customer_id = ? WHERE id = ?');
  for (const o of guestOrders) {
    if (
      (cleanEmail && String(o.email || '').trim().toLowerCase() === cleanEmail) ||
      (normPhone && normalizePhone(o.phone) === normPhone)
    ) {
      assignStmt.run(customer.id, o.id);
    }
  }

  const token = signCustomerToken(db, customer.id);
  res.status(201).json({
    token,
    customer: sanitizeCustomerForClient(customer)
  });
});

app.get('/api/account/me', requireCustomer, (req, res) => {
  const customer = req.customer;
  // Also ensure any unlinked orders matching this email/phone get attached
  const cleanEmail = String(customer.email || '').trim().toLowerCase();
  const normPhone = normalizePhone(customer.phone);
  const allUnlinked = db.prepare('SELECT id, email, phone FROM orders WHERE customer_id IS NULL').all();
  const attach = db.prepare('UPDATE orders SET customer_id = ? WHERE id = ?');
  for (const u of allUnlinked) {
    if (
      (cleanEmail && String(u.email || '').trim().toLowerCase() === cleanEmail) ||
      (normPhone && normalizePhone(u.phone) === normPhone)
    ) {
      attach.run(customer.id, u.id);
    }
  }

  const orderRows = db
    .prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC')
    .all(customer.id);
  const orders = orderRows.map((o) => ({
    ...o,
    items: JSON.parse(o.items_json || '[]')
  }));

  res.json({
    customer: sanitizeCustomerForClient(customer),
    orders
  });
});

app.put('/api/account/me', requireCustomer, (req, res) => {
  const customer = req.customer;
  const { name, email, phone, address, city, state, pincode, current_password, new_password } =
    req.body || {};

  let nextHash = customer.password_hash;
  let nextTemp = customer.temp_password;
  if (new_password && String(new_password).trim()) {
    const trimmedNew = String(new_password).trim();
    if (trimmedNew.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }
    if (current_password && !verifyPassword(String(current_password).trim(), customer.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    nextHash = hashPassword(trimmedNew);
    nextTemp = '';
  }

  db.prepare(`
    UPDATE customers SET
      name = ?, email = ?, phone = ?, address = ?, city = ?, state = ?, pincode = ?,
      password_hash = ?, temp_password = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    name !== undefined ? String(name).trim() : customer.name,
    email !== undefined ? String(email).trim() : customer.email,
    phone !== undefined ? String(phone).trim() : customer.phone,
    address !== undefined ? String(address).trim() : customer.address,
    city !== undefined ? String(city).trim() : customer.city,
    state !== undefined ? String(state).trim() : customer.state,
    pincode !== undefined ? String(pincode).trim() : customer.pincode,
    nextHash,
    nextTemp,
    customer.id
  );

  const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(customer.id);
  res.json({ customer: sanitizeCustomerForClient(updated) });
});

// ---------- ADMIN API ----------

app.post('/api/admin/login', (req, res) => {
  const { pin } = req.body || {};
  if (pin !== ADMIN_PIN) {
    return res.status(401).json({ error: 'Invalid admin password.' });
  }
  const token = createAdminToken();
  res.json({ token });
});

app.get('/api/admin/products', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY sort_order ASC, id DESC').all();
  res.json({ products: hydrateProducts(rows) });
});

app.post('/api/admin/upload', requireAdmin, upload.any(), (req, res) => {
  const file = req.file || (Array.isArray(req.files) ? req.files[0] : null);
  if (!file) {
    return res.status(400).json({ error: 'No media file provided.' });
  }
  const url = `/uploads/${file.filename}`;
  res.json({
    image_url: url,
    media_url: url,
    media_type: file.mimetype.startsWith('video/') ? 'video' : 'image'
  });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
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
  } = req.body || {};

  if (!name || !category || !Array.isArray(variants) || variants.length === 0) {
    return res.status(400).json({ error: 'Product name, category, and at least one size variant are required.' });
  }

  let finalSlug = slugify(slug || name);
  const existing = db.prepare('SELECT id FROM products WHERE slug = ?').get(finalSlug);
  if (existing) {
    finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
  }

  const cleanGallery = Array.isArray(gallery) ? gallery.filter(Boolean).slice(0, 6) : [];
  const mainImage = image_url || cleanGallery[0] || '/images/serein.jpg';
  if (mainImage && !cleanGallery.includes(mainImage)) {
    cleanGallery.unshift(mainImage);
  }

  const insertProd = db.prepare(`
    INSERT INTO products (
      slug, name, category, short_notes, description,
      top_notes, heart_notes, base_notes, feeling, format_label,
      badge, occasions, notes_image_url, image_url, gallery_images, video_url, theme_preset, theme_color, featured, is_active, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 99)
  `);

  const insertVar = db.prepare(`
    INSERT INTO product_variants (product_id, label, price, compare_at_price, stock, sku, image_url, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    const info = insertProd.run(
      finalSlug,
      name.trim(),
      category,
      short_notes || '',
      description || '',
      top_notes || '',
      heart_notes || '',
      base_notes || '',
      feeling || '',
      format_label || '',
      badge || '',
      occasions || '',
      notes_image_url || '',
      mainImage,
      JSON.stringify(cleanGallery),
      video_url || '',
      theme_preset || 'auto',
      theme_color || '',
      featured ? 1 : 0,
      is_active === false ? 0 : 1
    );
    const pid = info.lastInsertRowid;
    variants.forEach((v, idx) => {
      insertVar.run(
        pid,
        String(v.label).trim(),
        Number(v.price) || 0,
        v.compare_at_price ? Number(v.compare_at_price) : null,
        Number(v.stock) || 0,
        v.sku || '',
        v.image_url || '',
        idx + 1
      );
    });
    return pid;
  });

  const newId = tx();
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(newId);
  res.status(201).json({ product: hydrateProducts([row])[0] });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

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
  } = req.body || {};

  if (!name || !category || !Array.isArray(variants) || variants.length === 0) {
    return res.status(400).json({ error: 'Name, category, and at least one variant are required.' });
  }

  const cleanGallery = Array.isArray(gallery)
    ? gallery.filter(Boolean).slice(0, 6)
    : JSON.parse(existing.gallery_images || '[]');
  const mainImage =
    image_url !== undefined ? image_url || cleanGallery[0] || '' : existing.image_url;
  if (mainImage && !cleanGallery.includes(mainImage)) {
    cleanGallery.unshift(mainImage);
  }

  const updateProd = db.prepare(`
    UPDATE products SET
      name = ?, category = ?, short_notes = ?, description = ?,
      top_notes = ?, heart_notes = ?, base_notes = ?, feeling = ?, format_label = ?,
      badge = ?, occasions = ?, notes_image_url = ?, image_url = ?, gallery_images = ?, video_url = ?, theme_preset = ?, theme_color = ?, featured = ?, is_active = ?
    WHERE id = ?
  `);

  const deleteVars = db.prepare('DELETE FROM product_variants WHERE product_id = ?');
  const insertVar = db.prepare(`
    INSERT INTO product_variants (product_id, label, price, compare_at_price, stock, sku, image_url, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    updateProd.run(
      name.trim(),
      category,
      short_notes || '',
      description || '',
      top_notes || '',
      heart_notes || '',
      base_notes || '',
      feeling || '',
      format_label || '',
      badge || '',
      occasions !== undefined ? occasions || '' : existing.occasions || '',
      notes_image_url !== undefined ? notes_image_url || '' : existing.notes_image_url || '',
      mainImage,
      JSON.stringify(cleanGallery),
      video_url !== undefined ? video_url || '' : existing.video_url || '',
      theme_preset || 'auto',
      theme_color || '',
      featured ? 1 : 0,
      is_active === false ? 0 : 1,
      id
    );
    deleteVars.run(id);
    variants.forEach((v, idx) => {
      insertVar.run(
        id,
        String(v.label).trim(),
        Number(v.price) || 0,
        v.compare_at_price ? Number(v.compare_at_price) : null,
        Number(v.stock) || 0,
        v.sku || '',
        v.image_url || '',
        idx + 1
      );
    });
  });

  tx();
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ product: hydrateProducts([updated])[0] });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Product not found.' });
  res.json({ ok: true });
});

// Orders Admin
app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT o.*, c.customer_code AS customer_code, c.temp_password AS customer_temp_password
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      ORDER BY o.id DESC
    `)
    .all();
  res.json({
    orders: rows.map((o) => ({
      ...o,
      items: JSON.parse(o.items_json)
    }))
  });
});

// Customers Admin
app.get('/api/admin/customers', requireAdmin, (_req, res) => {
  const customers = db.prepare('SELECT * FROM customers ORDER BY id DESC').all();
  const orderRows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  const ordersByCust = new Map();
  for (const o of orderRows) {
    if (!o.customer_id) continue;
    if (!ordersByCust.has(o.customer_id)) ordersByCust.set(o.customer_id, []);
    ordersByCust.get(o.customer_id).push({
      ...o,
      items: JSON.parse(o.items_json || '[]')
    });
  }

  const hydrated = customers.map((c) => {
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

  res.json({ customers: hydrated });
});

app.post('/api/admin/customers', requireAdmin, (req, res) => {
  const { name, email, phone, address, city, state, pincode, password, notes, is_active } =
    req.body || {};
  if (!name || (!email && !phone)) {
    return res.status(400).json({ error: 'Customer name and email or phone are required.' });
  }
  const existing = findCustomerByContact(db, { email, phone });
  if (existing) {
    return res.status(409).json({
      error: `Customer ${existing.customer_code} already exists for this email or phone.`
    });
  }

  const code = generateCustomerCode(db);
  const rawPassword = String(password || '').trim() || generateReadablePassword(phone);
  const hash = hashPassword(rawPassword);

  const info = db
    .prepare(`
      INSERT INTO customers (
        customer_code, name, email, phone, address, city, state, pincode,
        password_hash, temp_password, is_active, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      code,
      String(name).trim(),
      String(email || '').trim(),
      String(phone || '').trim(),
      String(address || '').trim(),
      String(city || '').trim(),
      String(state || '').trim(),
      String(pincode || '').trim(),
      hash,
      rawPassword,
      is_active === false ? 0 : 1,
      String(notes || '').trim()
    );

  const created = db.prepare('SELECT * FROM customers WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ customer: sanitizeCustomerForAdmin(created) });
});

app.patch('/api/admin/customers/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Customer not found.' });

  const {
    name,
    email,
    phone,
    address,
    city,
    state,
    pincode,
    notes,
    is_active,
    new_password,
    generate_password
  } = req.body || {};

  let nextHash = existing.password_hash;
  let nextTemp = existing.temp_password;
  if (generate_password) {
    const fresh = generateReadablePassword(phone ?? existing.phone);
    nextHash = hashPassword(fresh);
    nextTemp = fresh;
  } else if (new_password && String(new_password).trim()) {
    const trimmed = String(new_password).trim();
    nextHash = hashPassword(trimmed);
    nextTemp = trimmed;
  }

  db.prepare(`
    UPDATE customers SET
      name = ?, email = ?, phone = ?, address = ?, city = ?, state = ?, pincode = ?,
      notes = ?, is_active = ?, password_hash = ?, temp_password = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    name !== undefined ? String(name).trim() : existing.name,
    email !== undefined ? String(email).trim() : existing.email,
    phone !== undefined ? String(phone).trim() : existing.phone,
    address !== undefined ? String(address).trim() : existing.address,
    city !== undefined ? String(city).trim() : existing.city,
    state !== undefined ? String(state).trim() : existing.state,
    pincode !== undefined ? String(pincode).trim() : existing.pincode,
    notes !== undefined ? String(notes).trim() : existing.notes,
    is_active === undefined ? existing.is_active : is_active ? 1 : 0,
    nextHash,
    nextTemp,
    id
  );

  const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  res.json({ customer: sanitizeCustomerForAdmin(updated) });
});

app.delete('/api/admin/customers/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const tx = db.transaction(() => {
    db.prepare('UPDATE orders SET customer_id = NULL WHERE customer_id = ?').run(id);
    return db.prepare('DELETE FROM customers WHERE id = ?').run(id);
  });
  const info = tx();
  if (info.changes === 0) return res.status(404).json({ error: 'Customer not found.' });
  res.json({ ok: true });
});

app.post('/api/admin/orders/bulk-status', requireAdmin, (req, res) => {
  const { ids, order_status } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0 || !order_status) {
    return res.status(400).json({ error: 'Order IDs and target status are required.' });
  }
  const update = db.prepare(
    'UPDATE orders SET order_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  );
  const tx = db.transaction(() => {
    for (const id of ids) {
      update.run(String(order_status), Number(id));
    }
  });
  tx();
  res.json({ ok: true, updated_count: ids.length, order_status });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  const {
    order_status,
    payment_status,
    tracking_id,
    tracking_url,
    courier_name,
    whatsapp_sent_at
  } = req.body || {};

  db.prepare(`
    UPDATE orders SET
      order_status = ?,
      payment_status = ?,
      tracking_id = ?,
      tracking_url = ?,
      courier_name = ?,
      whatsapp_sent_at = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    order_status ?? existing.order_status,
    payment_status ?? existing.payment_status,
    tracking_id ?? existing.tracking_id,
    tracking_url ?? existing.tracking_url,
    courier_name ?? existing.courier_name,
    whatsapp_sent_at ?? existing.whatsapp_sent_at,
    id
  );

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json({
    order: {
      ...updated,
      items: JSON.parse(updated.items_json)
    }
  });
});

// Banners Admin
app.get('/api/admin/banners', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM banners ORDER BY sort_order ASC, id ASC').all();
  res.json({
    banners: rows.map((b) => ({ ...b, is_active: Boolean(b.is_active) }))
  });
});

app.post('/api/admin/banners', requireAdmin, (req, res) => {
  const { eyebrow, title, subtitle, cta_text, cta_link, image_url, is_active } = req.body || {};
  if (!title || !image_url) {
    return res.status(400).json({ error: 'Banner title and image are required.' });
  }
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM banners').get().m;
  const info = db
    .prepare(`
      INSERT INTO banners (eyebrow, title, subtitle, cta_text, cta_link, image_url, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      eyebrow || '',
      title.trim(),
      subtitle || '',
      cta_text || '',
      cta_link || '/#shop',
      image_url,
      is_active === false ? 0 : 1,
      maxOrder + 1
    );
  const row = db.prepare('SELECT * FROM banners WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ banner: { ...row, is_active: Boolean(row.is_active) } });
});

app.put('/api/admin/banners/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM banners WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Banner not found.' });

  const { eyebrow, title, subtitle, cta_text, cta_link, image_url, is_active, sort_order } = req.body || {};
  db.prepare(`
    UPDATE banners SET
      eyebrow = ?, title = ?, subtitle = ?, cta_text = ?, cta_link = ?,
      image_url = ?, is_active = ?, sort_order = ?
    WHERE id = ?
  `).run(
    eyebrow ?? existing.eyebrow,
    (title ?? existing.title).trim(),
    subtitle ?? existing.subtitle,
    cta_text ?? existing.cta_text,
    cta_link ?? existing.cta_link,
    image_url ?? existing.image_url,
    is_active === undefined ? existing.is_active : is_active ? 1 : 0,
    sort_order ?? existing.sort_order,
    id
  );
  const updated = db.prepare('SELECT * FROM banners WHERE id = ?').get(id);
  res.json({ banner: { ...updated, is_active: Boolean(updated.is_active) } });
});

app.post('/api/admin/banners/reorder', requireAdmin, (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids array required' });
  const update = db.prepare('UPDATE banners SET sort_order = ? WHERE id = ?');
  const tx = db.transaction(() => {
    ids.forEach((id, idx) => update.run(idx + 1, id));
  });
  tx();
  res.json({ ok: true });
});

app.delete('/api/admin/banners/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM banners WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Banner not found.' });
  res.json({ ok: true });
});

// Promo Codes & Gift Cards Admin
app.get('/api/admin/promos', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM promo_codes ORDER BY id DESC').all();
  res.json({
    promos: rows.map((p) => ({ ...p, is_active: Boolean(p.is_active) }))
  });
});

app.post('/api/admin/promos', requireAdmin, (req, res) => {
  const {
    code,
    kind,
    discount_type,
    discount_value,
    min_order_amount,
    max_discount,
    usage_limit,
    description,
    expires_at,
    is_active
  } = req.body || {};

  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode || !discount_value) {
    return res.status(400).json({ error: 'Code and discount value are required.' });
  }

  const exists = db.prepare('SELECT id FROM promo_codes WHERE UPPER(code) = ?').get(cleanCode);
  if (exists) {
    return res.status(400).json({ error: `Code "${cleanCode}" already exists.` });
  }

  const info = db
    .prepare(`
      INSERT INTO promo_codes (
        code, kind, discount_type, discount_value, min_order_amount,
        max_discount, usage_limit, description, expires_at, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      cleanCode,
      kind || 'promo',
      discount_type || 'percent',
      Number(discount_value) || 0,
      Number(min_order_amount) || 0,
      max_discount ? Number(max_discount) : null,
      usage_limit ? Number(usage_limit) : null,
      description || '',
      expires_at || '',
      is_active === false ? 0 : 1
    );

  const created = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ promo: { ...created, is_active: Boolean(created.is_active) } });
});

app.put('/api/admin/promos/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Promo code not found.' });

  const {
    code,
    kind,
    discount_type,
    discount_value,
    min_order_amount,
    max_discount,
    usage_limit,
    description,
    expires_at,
    is_active
  } = req.body || {};

  const cleanCode = String(code ?? existing.code).trim().toUpperCase();
  db.prepare(`
    UPDATE promo_codes SET
      code = ?, kind = ?, discount_type = ?, discount_value = ?, min_order_amount = ?,
      max_discount = ?, usage_limit = ?, description = ?, expires_at = ?, is_active = ?
    WHERE id = ?
  `).run(
    cleanCode,
    kind ?? existing.kind,
    discount_type ?? existing.discount_type,
    discount_value !== undefined ? Number(discount_value) : existing.discount_value,
    min_order_amount !== undefined ? Number(min_order_amount) : existing.min_order_amount,
    max_discount !== undefined ? (max_discount ? Number(max_discount) : null) : existing.max_discount,
    usage_limit !== undefined ? (usage_limit ? Number(usage_limit) : null) : existing.usage_limit,
    description ?? existing.description,
    expires_at ?? existing.expires_at,
    is_active === undefined ? existing.is_active : is_active ? 1 : 0,
    id
  );

  const updated = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(id);
  res.json({ promo: { ...updated, is_active: Boolean(updated.is_active) } });
});

app.delete('/api/admin/promos/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM promo_codes WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Promo code not found.' });
  res.json({ ok: true });
});

// Reels Admin & Real-Time Instagram Sync
app.get('/api/admin/instagram-config', requireAdmin, (_req, res) => {
  const map = getSettingsMap();
  const token = String(map.instagram_access_token || process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  res.json({
    has_token: Boolean(token),
    token_preview: token ? `${token.slice(0, 6)}••••${token.slice(-4)}` : '',
    instagram_handle: map.instagram_handle || '@universalfragrance_',
    instagram_url:
      map.instagram_url || 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk',
    instagram_auto_sync: map.instagram_auto_sync !== 'false',
    instagram_last_synced_at: map.instagram_last_synced_at || '',
    instagram_sync_error: map.instagram_sync_error || ''
  });
});

app.put('/api/admin/instagram-config', requireAdmin, (req, res) => {
  const {
    instagram_handle,
    instagram_url,
    instagram_access_token,
    clear_token,
    instagram_auto_sync
  } = req.body || {};
  const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  db.transaction(() => {
    if (instagram_handle !== undefined) {
      upsert.run('instagram_handle', String(instagram_handle).trim() || '@universalfragrance_');
    }
    if (instagram_url !== undefined) {
      upsert.run(
        'instagram_url',
        String(instagram_url).trim() || 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk'
      );
    }
    if (instagram_auto_sync !== undefined) {
      upsert.run('instagram_auto_sync', instagram_auto_sync ? 'true' : 'false');
    }
    if (clear_token) {
      upsert.run('instagram_access_token', '');
      upsert.run('instagram_sync_error', '');
    } else if (instagram_access_token && String(instagram_access_token).trim()) {
      upsert.run('instagram_access_token', String(instagram_access_token).trim());
      upsert.run('instagram_sync_error', '');
    }
  })();
  res.json({ ok: true });
});

app.post('/api/admin/reels/sync-instagram', requireAdmin, async (_req, res) => {
  const result = await syncInstagramReelsFromApi({ force: true });
  const rows = db.prepare('SELECT * FROM reels ORDER BY sort_order ASC, id DESC').all();
  if (result.reason === 'missing_token') {
    return res.status(400).json({
      error:
        'Connect your Instagram Graph API Access Token first for automatic live fetching, or paste any @universalfragrance_ Reel URL in Add Reel.'
    });
  }
  if (result.error) {
    return res.status(502).json({
      error: result.error,
      reels: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
    });
  }
  res.json({
    ok: true,
    synced_count: result.count,
    synced_at: result.synced_at,
    reels: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
  });
});

app.get('/api/admin/reels', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM reels ORDER BY sort_order ASC, id DESC').all();
  res.json({ reels: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })) });
});

app.post('/api/admin/reels', requireAdmin, (req, res) => {
  const { title, handle, caption, video_url, poster_url, instagram_url, product_slug, is_active } =
    req.body || {};
  if (!title || (!video_url && !poster_url && !instagram_url)) {
    return res.status(400).json({ error: 'Reel title and a video, poster image, or Instagram URL are required.' });
  }
  const map = getSettingsMap();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM reels').get().m;
  const resolvedSource = instagram_url && !video_url ? 'instagram_url' : 'manual';
  const info = db
    .prepare(`
      INSERT INTO reels (title, handle, caption, video_url, poster_url, instagram_url, source, product_slug, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      title.trim(),
      (handle || map.instagram_handle || '@universalfragrance_').trim(),
      caption || '',
      video_url || '',
      poster_url || '',
      (instagram_url || '').trim(),
      resolvedSource,
      product_slug || '',
      is_active === false ? 0 : 1,
      maxOrder + 1
    );
  const created = db.prepare('SELECT * FROM reels WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ reel: { ...created, is_active: Boolean(created.is_active) } });
});

app.put('/api/admin/reels/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM reels WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Reel not found.' });
  const { title, handle, caption, video_url, poster_url, instagram_url, product_slug, is_active } =
    req.body || {};
  db.prepare(`
    UPDATE reels SET
      title = ?, handle = ?, caption = ?, video_url = ?, poster_url = ?, instagram_url = ?, product_slug = ?, is_active = ?
    WHERE id = ?
  `).run(
    title ?? existing.title,
    handle ?? existing.handle,
    caption ?? existing.caption,
    video_url ?? existing.video_url,
    poster_url ?? existing.poster_url,
    instagram_url !== undefined ? String(instagram_url).trim() : existing.instagram_url,
    product_slug ?? existing.product_slug,
    is_active === undefined ? existing.is_active : is_active ? 1 : 0,
    id
  );
  const updated = db.prepare('SELECT * FROM reels WHERE id = ?').get(id);
  res.json({ reel: { ...updated, is_active: Boolean(updated.is_active) } });
});

app.delete('/api/admin/reels/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM reels WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Reel not found.' });
  res.json({ ok: true });
});

// Settings Admin
app.put('/api/admin/settings', requireAdmin, (req, res) => {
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
    'instagram_auto_sync',
    'facebook_url',
    'youtube_url',
    'extra_link_label',
    'extra_link_url',
    'label_thank_you_note',
    'razorpay_key_id',
    'razorpay_demo_mode',
    'cod_enabled',
    'store_tagline'
  ];
  const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const tx = db.transaction(() => {
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        upsert.run(key, String(req.body[key]));
      }
    }
    // Only update secret if a non-empty new secret was entered
    if (req.body.razorpay_key_secret && String(req.body.razorpay_key_secret).trim()) {
      upsert.run('razorpay_key_secret', String(req.body.razorpay_key_secret).trim());
    }
  });
  tx();
  res.json({ ok: true });
});

app.post('/api/admin/razorpay/test', requireAdmin, async (req, res) => {
  const map = getSettingsMap();
  const keyId = String(req.body?.razorpay_key_id || map.razorpay_key_id || process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(
    req.body?.razorpay_key_secret || map.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET || ''
  ).trim();

  if (!keyId || !keySecret) {
    return res.status(400).json({ error: 'Please enter both Razorpay Key ID and Key Secret first.' });
  }

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      headers: { Authorization: `Basic ${auth}` }
    });
    const data = await rzpRes.json();
    if (!rzpRes.ok) {
      throw new Error(data?.error?.description || 'Invalid Razorpay Key ID or Key Secret');
    }
    res.json({
      ok: true,
      mode: keyId.startsWith('rzp_live_') ? 'live' : 'test',
      message: `Connected cleanly to Razorpay (${keyId.startsWith('rzp_live_') ? 'LIVE' : 'TEST'} keys verified).`
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not reach Razorpay API' });
  }
});

// Production static serving (local standalone server)
const distDir = path.join(__dirname, '..', 'client', 'dist');
if (
  process.env.NODE_ENV === 'production' &&
  !process.env.NETLIFY &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME &&
  fs.existsSync(distDir)
) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

if (!process.env.NETLIFY && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  app.listen(PORT, () => {
    console.log(`Universal Fragrance API running on http://localhost:${PORT}`);
  });
}

export { app };
export default app;
