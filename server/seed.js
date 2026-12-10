import db from './db.js';
import { linkUnassignedOrders } from './customerAuth.js';
import {
  CATALOG_ATTARS,
  CATALOG_CAR_FRESHENERS,
  CATALOG_CONTACT_SETTINGS,
  CATALOG_HERO_BANNER
} from './catalogData.js';

const DEFAULT_SETTINGS = {
  box_price: '1999',
  box_size: '3',
  box_price_2: '1399',
  box_price_3: '1999',
  box_price_4: '2599',
  box_price_5: '3149',
  box_price_6: '3699',
  box_discount_2: '10',
  box_discount_3: '15',
  box_discount_4: '20',
  box_discount_5: '25',
  box_discount_6: '30',
  show_box_section: 'true',
  show_announcement_bar: 'true',
  announcement_text:
    '✨ Free Shipping above ₹1,999  •  🎁 Make Your Own 2–6 Scent Combo Box  •  🏷️ Use code WELCOME10 for 10% OFF on orders above ₹1,000  •  💧 Pure 6ml Attar at ₹70',
  free_shipping_threshold: '1999',
  shipping_fee: '79',
  whatsapp_number: CATALOG_CONTACT_SETTINGS.whatsapp_number,
  whatsapp_display: CATALOG_CONTACT_SETTINGS.whatsapp_display,
  contact_phones: CATALOG_CONTACT_SETTINGS.contact_phones,
  store_url: 'http://localhost:3001',
  courier_partner: 'The Professional Couriers',
  courier_tracking_url: 'https://www.tpcglobe.com/',
  courier_partners_list: 'The Professional Couriers, Blue Dart, Delhivery, DTDC',
  contact_email: CATALOG_CONTACT_SETTINGS.contact_email,
  store_address: CATALOG_CONTACT_SETTINGS.store_address,
  business_hours: CATALOG_CONTACT_SETTINGS.business_hours,
  instagram_handle: '@universalfragrance_',
  instagram_url: 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk',
  instagram_access_token: '',
  instagram_auto_sync: 'true',
  instagram_last_synced_at: '',
  facebook_url: 'https://facebook.com/universalfragrance',
  youtube_url: '',
  extra_link_label: 'Shop Combo Box (2–6 Scents)',
  extra_link_url: '/#box',
  label_thank_you_note:
    'Thank you for choosing UNIVERSAL FRAGRANCE! Handcrafted in small batches to linger with you. Scan the QR code to explore more scents & connect with us.',
  razorpay_key_id: '',
  razorpay_key_secret: '',
  razorpay_demo_mode: 'true',
  cod_enabled: 'true',
  store_tagline: 'Perfumes, attar, solid perfume and car fresheners — made to be remembered.'
};

const SEED_BANNERS = [
  CATALOG_HERO_BANNER,
  {
    eyebrow: 'THE PERFUME COLLECTION',
    title: 'Find the scent that feels like yours',
    subtitle: 'Long-lasting Eau de Parfum crafted in small batches with luminous florals, amber, and woods.',
    cta_text: 'Shop perfumes',
    cta_link: '/?type=perfume#shop',
    image_url: '/images/hero-perfume.jpg',
    is_active: 1,
    sort_order: 2
  },
  {
    eyebrow: 'PURE ATTAR · 6 ML ROLL-ON',
    title: 'Traditional oils, made to linger',
    subtitle: 'Alcohol-free concentrated 6 ml roll-on attars steeped in saffron, white oud, and warm sandalwood.',
    cta_text: 'Shop attar',
    cta_link: '/?type=attar#shop',
    image_url: '/images/hero-attar.jpg',
    is_active: 1,
    sort_order: 3
  },
  {
    eyebrow: 'MAKE YOUR OWN BOX',
    title: 'Build a combo, save up to 30%',
    subtitle: 'Mix any 2 to 6 scents across perfumes, 6 ml attar, solid balm, and car fresheners with automatic combo savings.',
    cta_text: 'Build your box',
    cta_link: '/#box',
    image_url: '/images/hero-box.jpg',
    is_active: 1,
    sort_order: 4
  }
];

const SEED_PRODUCTS = [
  {
    slug: 'serein',
    name: 'Serein',
    category: 'perfume',
    short_notes: 'Rose · sheer musk',
    description: 'A quiet rose at first light, warmed by skin-soft musk and a spark of pink pepper.',
    top_notes: 'Rose water · pink pepper · bergamot peel',
    heart_notes: 'Damask rose · peony · white tea',
    base_notes: 'White musk · blonde cedar · cashmere wood',
    feeling: 'Soft, luminous, close',
    format_label: 'Eau de Parfum',
    badge: 'Bestseller',
    occasions: 'Daily Wear, Office Wear, Gifting',
    image_url: '/images/serein.jpg',
    gallery_images: [
      '/images/serein.jpg',
      '/images/gallery-floral-notes.jpg',
      '/images/hero-perfume.jpg',
      '/images/gallery-packaging.jpg',
      '/images/afterglow.jpg'
    ],
    featured: 1,
    theme_preset: 'rose_champagne',
    theme_color: '#B56B63',
    sort_order: 1,
    variants: [
      { label: '15 ml', price: 990, compare_at_price: 1190, stock: 45, sku: 'UF-PER-SER-15' },
      { label: '50 ml', price: 2490, compare_at_price: 2790, stock: 38, sku: 'UF-PER-SER-50' },
      { label: '100 ml', price: 3890, compare_at_price: 4290, stock: 22, sku: 'UF-PER-SER-100' }
    ]
  },
  {
    slug: 'afterglow',
    name: 'Afterglow',
    category: 'perfume',
    short_notes: 'Fig · golden amber',
    description: 'Sun-ripened black fig melting into spiced cardamom, resinous labdanum, and warm golden amber.',
    top_notes: 'Black fig · green cardamom · mandarin',
    heart_notes: 'Roasted tonka · iris butter · wild honey',
    base_notes: 'Golden amber · sandalwood · benzoin',
    feeling: 'Warm, golden, enveloping',
    format_label: 'Eau de Parfum',
    badge: 'Signature',
    occasions: 'Wedding, Evening & Date, Festive',
    image_url: '/images/afterglow.jpg',
    gallery_images: [
      '/images/afterglow.jpg',
      '/images/gallery-amber-oud.jpg',
      '/images/hero-perfume.jpg',
      '/images/gallery-packaging.jpg',
      '/images/serein.jpg'
    ],
    featured: 1,
    theme_preset: 'amber_cognac',
    theme_color: '#B8651B',
    sort_order: 2,
    variants: [
      { label: '15 ml', price: 1090, compare_at_price: 1290, stock: 40, sku: 'UF-PER-AFT-15' },
      { label: '50 ml', price: 2790, compare_at_price: 3100, stock: 30, sku: 'UF-PER-AFT-50' },
      { label: '100 ml', price: 4290, compare_at_price: 4690, stock: 18, sku: 'UF-PER-AFT-100' }
    ]
  },
  {
    slug: 'velvet-moss',
    name: 'Velvet Moss',
    category: 'perfume',
    short_notes: 'Cypress · green vetiver',
    description: 'Cool monsoon forest air bottled: crisp crushed cypress needles resting over earthy Haitian vetiver.',
    top_notes: 'Crushed cypress · bitter petitgrain · rain accord',
    heart_notes: 'Clary sage · violet leaf · cardamom',
    base_notes: 'Green vetiver · oakmoss · dry cedar',
    feeling: 'Crisp, grounded, calm',
    format_label: 'Eau de Parfum',
    badge: 'New Arrival',
    occasions: 'Office Wear, Daily Wear',
    image_url: '/images/velvet-moss.jpg',
    gallery_images: [
      '/images/velvet-moss.jpg',
      '/images/gallery-botanical-woods.jpg',
      '/images/hero-perfume.jpg',
      '/images/gallery-packaging.jpg',
      '/images/serein.jpg'
    ],
    featured: 1,
    theme_preset: 'botanical_sage',
    theme_color: '#2F5E48',
    sort_order: 3,
    variants: [
      { label: '15 ml', price: 990, compare_at_price: null, stock: 36, sku: 'UF-PER-VEL-15' },
      { label: '50 ml', price: 2590, compare_at_price: 2890, stock: 28, sku: 'UF-PER-VEL-50' },
      { label: '100 ml', price: 3990, compare_at_price: null, stock: 16, sku: 'UF-PER-VEL-100' }
    ]
  },
  ...CATALOG_ATTARS,
  {
    slug: 'mysore-sandal-balm',
    name: 'Mysore Sandal Balm',
    category: 'solid_perfume',
    short_notes: 'Creamy sandalwood · vanilla · cedar',
    description: 'Pocket-ready solid perfume crafted with natural beeswax, jojoba oil, and aged sandalwood for effortless pulse-point touch-ups.',
    top_notes: 'Cardamom mist · almond blossom',
    heart_notes: 'Creamy Mysore sandalwood · heliotrope',
    base_notes: 'Madagascar vanilla · cedarwood · white musk',
    feeling: 'Intimate, comforting, travel-ready',
    format_label: 'Solid Perfume Balm',
    badge: 'Travel Ready',
    occasions: 'Office Wear, Daily Wear, Gifting',
    image_url: '/images/sandalwood-solid.jpg',
    gallery_images: [
      '/images/sandalwood-solid.jpg',
      '/images/gallery-botanical-woods.jpg',
      '/images/hero-box.jpg',
      '/images/gallery-packaging.jpg',
      '/images/gallery-amber-oud.jpg'
    ],
    featured: 1,
    theme_preset: 'sandal_espresso',
    theme_color: '#7A5438',
    sort_order: 38,
    variants: [
      { label: '12 gm', price: 799, compare_at_price: 949, stock: 58, sku: 'UF-SOL-MYS-12' }
    ]
  },
  ...CATALOG_CAR_FRESHENERS
];

const SEED_REELS = [];

export function seedIfEmpty() {
  const upsertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    upsertSetting.run(k, v);
  }

  // Remove old dummy AI placeholder reels (never leave AI dummy images in the Reels strip)
  db.prepare(
    "DELETE FROM reels WHERE video_url = '' AND external_id = '' AND poster_url LIKE '/images/%'"
  ).run();

  db.prepare(
    "UPDATE settings SET value = '@universalfragrance_' WHERE key = 'instagram_handle' AND value = '@universalfragrance'"
  ).run();
  db.prepare(
    "UPDATE settings SET value = 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk' WHERE key = 'instagram_url' AND value = 'https://instagram.com/universalfragrance'"
  ).run();

  const bannerCount = db.prepare('SELECT COUNT(*) AS count FROM banners').get().count;
  if (bannerCount === 0) {
    const insertBanner = db.prepare(`
      INSERT INTO banners (eyebrow, title, subtitle, cta_text, cta_link, image_url, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const b of SEED_BANNERS) {
      insertBanner.run(b.eyebrow, b.title, b.subtitle, b.cta_text, b.cta_link, b.image_url, b.is_active, b.sort_order);
    }
  }

  const promoCount = db.prepare('SELECT COUNT(*) AS count FROM promo_codes').get().count;
  if (promoCount === 0) {
    const insertPromo = db.prepare(`
      INSERT INTO promo_codes (
        code, kind, discount_type, discount_value, min_order_amount,
        max_discount, usage_limit, description, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insertPromo.run(
      'WELCOME10',
      'promo',
      'percent',
      10,
      1000,
      1000,
      null,
      '10% off on purchases of ₹1,000 or more'
    );
    insertPromo.run(
      'UFGIFT500',
      'gift_card',
      'fixed',
      500,
      0,
      null,
      5,
      '₹500 Universal Fragrance Gift Card'
    );
  }

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  const catalogSynced = db.prepare("SELECT value FROM settings WHERE key = 'catalog_2026_synced'").get();
  if (countRow.count > 0) {
    // One-time migration for existing store.db: replace dummy attar/car_freshener items with the 2026 PDF catalog,
    // add the catalog Page 1 home banner, and populate Page 41 Contact Us settings.
    if (!catalogSynced) {
      const insertProd = db.prepare(`
        INSERT OR REPLACE INTO products (
          slug, name, category, short_notes, description,
          top_notes, heart_notes, base_notes, feeling, format_label,
          badge, occasions, image_url, gallery_images, theme_preset, theme_color, featured, is_active, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `);
      const insertVar = db.prepare(`
        INSERT INTO product_variants (
          product_id, label, price, compare_at_price, stock, sku, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      const migrateTx = db.transaction(() => {
        // Remove old dummy attar and car_freshener items
        db.prepare("DELETE FROM products WHERE category IN ('attar', 'car_freshener')").run();

        for (const p of [...CATALOG_ATTARS, ...CATALOG_CAR_FRESHENERS]) {
          const res = insertProd.run(
            p.slug, p.name, p.category, p.short_notes, p.description,
            p.top_notes, p.heart_notes, p.base_notes, p.feeling, p.format_label,
            p.badge, p.occasions || '', p.image_url, JSON.stringify(p.gallery_images || [p.image_url]),
            p.theme_preset || 'auto', p.theme_color || '', p.featured, p.sort_order
          );
          const pid = res.lastInsertRowid;
          p.variants.forEach((v, idx) => {
            insertVar.run(pid, v.label, v.price, v.compare_at_price ?? null, v.stock, v.sku, idx + 1);
          });
        }

        // Add Catalog Page 1 Home Banner if not already present
        const hasCatalogBanner = db
          .prepare('SELECT id FROM banners WHERE image_url = ?')
          .get(CATALOG_HERO_BANNER.image_url);
        if (!hasCatalogBanner) {
          db.prepare('UPDATE banners SET sort_order = sort_order + 1').run();
          db.prepare(`
            INSERT INTO banners (eyebrow, title, subtitle, cta_text, cta_link, image_url, is_active, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            CATALOG_HERO_BANNER.eyebrow,
            CATALOG_HERO_BANNER.title,
            CATALOG_HERO_BANNER.subtitle,
            CATALOG_HERO_BANNER.cta_text,
            CATALOG_HERO_BANNER.cta_link,
            CATALOG_HERO_BANNER.image_url,
            CATALOG_HERO_BANNER.is_active,
            1
          );
        }

        // Clean old 12ml/15ml wording from older seeded banner & announcement if untouched
        db.prepare(
          "UPDATE banners SET eyebrow = 'PURE ATTAR · 6 ML ROLL-ON', subtitle = 'Alcohol-free concentrated 6 ml roll-on attars steeped in saffron, white oud, and warm sandalwood.' WHERE eyebrow LIKE 'PURE ATTAR%12 ML%'"
        ).run();
        db.prepare(
          "UPDATE settings SET value = ? WHERE key = 'announcement_text' AND value LIKE '%12ml · 15ml%'"
        ).run(DEFAULT_SETTINGS.announcement_text);

        // Apply Page 41 Contact Us details
        const upsertSet = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
        for (const [ck, cv] of Object.entries(CATALOG_CONTACT_SETTINGS)) {
          upsertSet.run(ck, cv);
        }
        upsertSet.run('catalog_2026_synced', 'v1');
      });
      migrateTx();
    }

    // Backfill gallery_images & theme presets for seeded products if still empty
    const updateGallery = db.prepare(
      "UPDATE products SET gallery_images = ? WHERE slug = ? AND (gallery_images = '[]' OR gallery_images = '')"
    );
    const updateTheme = db.prepare(
      "UPDATE products SET theme_preset = ?, theme_color = ? WHERE slug = ? AND (theme_preset = '' OR theme_preset = 'auto') AND theme_color = ''"
    );
    const updateOccasions = db.prepare(
      "UPDATE products SET occasions = ? WHERE slug = ? AND occasions = ''"
    );
    const updateNewArrivals = db.prepare(
      "UPDATE products SET badge = ? WHERE slug = ? AND badge = ''"
    );
    for (const p of SEED_PRODUCTS) {
      updateGallery.run(JSON.stringify(p.gallery_images || [p.image_url]), p.slug);
      if (p.theme_preset) {
        updateTheme.run(p.theme_preset, p.theme_color || '', p.slug);
      }
      if (p.occasions) {
        updateOccasions.run(p.occasions, p.slug);
      }
      if (p.badge) {
        updateNewArrivals.run(p.badge, p.slug);
      }
    }
    // Give multi-size Serein variants distinct sample bottle photos if still empty
    const prodRows = db.prepare('SELECT id, slug FROM products').all();
    const bySlug = Object.fromEntries(prodRows.map((r) => [r.slug, r.id]));
    const setVarImg = db.prepare(
      "UPDATE product_variants SET image_url = ? WHERE product_id = ? AND label = ? AND image_url = ''"
    );
    if (bySlug['serein']) {
      setVarImg.run('/images/hero-perfume.jpg', bySlug['serein'], '15 ml');
      setVarImg.run('/images/serein.jpg', bySlug['serein'], '50 ml');
      setVarImg.run('/images/gallery-packaging.jpg', bySlug['serein'], '100 ml');
    }
    db.prepare(
      "UPDATE orders SET payment_id = 'pay_demo_94827103', gateway_order_id = 'order_demo_104821' WHERE order_number = 'UF-104821' AND payment_id = ''"
    ).run();
    linkUnassignedOrders(db);
    return;
  }

  const insertProduct = db.prepare(`
    INSERT INTO products (
      slug, name, category, short_notes, description,
      top_notes, heart_notes, base_notes, feeling, format_label,
      badge, occasions, image_url, gallery_images, theme_preset, theme_color, featured, is_active, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const insertVariant = db.prepare(`
    INSERT INTO product_variants (
      product_id, label, price, compare_at_price, stock, sku, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

    const insertOrder = db.prepare(`
    INSERT INTO orders (
      order_number, customer_name, email, phone, address, city, state, pincode,
      items_json, subtotal, shipping, total, payment_method, payment_status,
      payment_id, gateway_order_id, order_status, tracking_id, tracking_url, courier_name, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const runSeed = db.transaction(() => {
    for (const p of SEED_PRODUCTS) {
      const res = insertProduct.run(
        p.slug, p.name, p.category, p.short_notes, p.description,
        p.top_notes, p.heart_notes, p.base_notes, p.feeling, p.format_label,
        p.badge, p.occasions || '', p.image_url, JSON.stringify(p.gallery_images || [p.image_url]),
        p.theme_preset || 'auto', p.theme_color || '', p.featured, p.sort_order
      );
      const productId = res.lastInsertRowid;
      p.variants.forEach((v, idx) => {
        insertVariant.run(
          productId, v.label, v.price, v.compare_at_price ?? null, v.stock, v.sku, idx + 1
        );
      });
    }

    insertOrder.run(
      'UF-104821',
      'Aarav Mehta',
      'aarav@example.com',
      '9876543210',
      '402, Heritage Residency, CG Road',
      'Ahmedabad',
      'Gujarat',
      '380009',
      JSON.stringify([
        {
          type: 'single',
          name: 'Serein',
          variantLabel: '50 ml',
          category: 'perfume',
          qty: 1,
          price: 2490,
          image_url: '/images/serein.jpg'
        },
        {
          type: 'single',
          name: 'Safed Oud',
          variantLabel: '15 ml',
          category: 'attar',
          qty: 1,
          price: 1249,
          image_url: '/images/safed-oud-attar.jpg'
        }
      ]),
      3739,
      0,
      3739,
      'UPI',
      'paid',
      'pay_demo_94827103',
      'order_demo_104821',
      'shipped',
      'TPC90481277IN',
      'https://www.tpcglobe.com/',
      'The Professional Couriers',
      'Gift wrap requested'
    );
  });

  runSeed();
  linkUnassignedOrders(db);
  console.log('Seeded Universal Fragrance database.');
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedIfEmpty();
}
