import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const bundledDataDir = path.join(__dirname, 'data');
const bundledDbPath = path.join(bundledDataDir, 'store.db');

function canWriteDir(dir) {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const probe = path.join(dir, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || !canWriteDir(bundledDataDir)
);

let dbPath = bundledDbPath;
if (isServerless) {
  const tmpDbPath = '/tmp/uf_store.db';
  if (!fs.existsSync(tmpDbPath) && fs.existsSync(bundledDbPath)) {
    fs.copyFileSync(bundledDbPath, tmpDbPath);
  }
  dbPath = tmpDbPath;
}

function normalizeParams(args) {
  const flat = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
  return flat.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
}

async function createSqlJsWrapper(targetPath) {
  const initSqlJs = (await import('sql.js')).default;
  const candidates = [
    path.join(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(__dirname, '..', 'node_modules/sql.js/dist/sql-wasm.wasm')
  ];
  try {
    candidates.unshift(require.resolve('sql.js/dist/sql-wasm.wasm'));
  } catch {
    // ignore
  }
  const wasmPath = candidates.find((p) => p && fs.existsSync(p));
  const wasmBinary = wasmPath ? fs.readFileSync(wasmPath) : undefined;
  const SQL = await initSqlJs(wasmBinary ? { wasmBinary } : undefined);
  const initialBuf = fs.existsSync(targetPath) ? fs.readFileSync(targetPath) : null;
  const rawDb = initialBuf ? new SQL.Database(initialBuf) : new SQL.Database();

  let txDepth = 0;
  const persist = () => {
    if (txDepth > 0) return;
    try {
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(targetPath, Buffer.from(rawDb.export()));
    } catch (err) {
      console.error('SQLite persist warning:', err.message);
    }
  };

  return {
    pragma(stmt) {
      if (String(stmt).toLowerCase().includes('journal_mode')) return;
      rawDb.run(`PRAGMA ${stmt}`);
    },
    exec(sql) {
      rawDb.exec(sql);
      persist();
    },
    prepare(sql) {
      return {
        get(...args) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = normalizeParams(args);
            if (params.length) stmt.bind(params);
            return stmt.step() ? stmt.getAsObject() : undefined;
          } finally {
            stmt.free();
          }
        },
        all(...args) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = normalizeParams(args);
            if (params.length) stmt.bind(params);
            const rows = [];
            while (stmt.step()) {
              rows.push(stmt.getAsObject());
            }
            return rows;
          } finally {
            stmt.free();
          }
        },
        run(...args) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = normalizeParams(args);
            stmt.run(params);
          } finally {
            stmt.free();
          }
          const changes = rawDb.getRowsModified();
          const row = rawDb.exec('SELECT last_insert_rowid() AS id');
          const lastInsertRowid = Number(row?.[0]?.values?.[0]?.[0] ?? 0);
          persist();
          return { changes, lastInsertRowid };
        }
      };
    },
    transaction(fn) {
      return (...args) => {
        const outer = txDepth === 0;
        if (outer) rawDb.run('BEGIN');
        txDepth += 1;
        try {
          const out = fn(...args);
          txDepth -= 1;
          if (outer) {
            rawDb.run('COMMIT');
            persist();
          }
          return out;
        } catch (err) {
          txDepth -= 1;
          if (outer) {
            try {
              rawDb.run('ROLLBACK');
            } catch {
              // ignore rollback errors
            }
          }
          throw err;
        }
      };
    }
  };
}

let db;
let usingNative = false;
if (!process.env.FORCE_SQLJS) {
  try {
    const BetterSqlite3 = (await import('better-sqlite3')).default;
    const nativeDb = new BetterSqlite3(dbPath);
    if (!isServerless) {
      nativeDb.pragma('journal_mode = WAL');
    }
    nativeDb.pragma('foreign_keys = ON');
    db = nativeDb;
    usingNative = true;
  } catch (err) {
    console.warn('Native better-sqlite3 unavailable, switching to WASM SQLite:', err.message);
  }
}

if (!usingNative) {
  db = await createSqlJsWrapper(dbPath);
  db.pragma('foreign_keys = ON');
}

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      short_notes TEXT NOT NULL,
      description TEXT NOT NULL,
      top_notes TEXT NOT NULL DEFAULT '',
      heart_notes TEXT NOT NULL DEFAULT '',
      base_notes TEXT NOT NULL DEFAULT '',
      feeling TEXT NOT NULL DEFAULT '',
      format_label TEXT NOT NULL DEFAULT '',
      badge TEXT NOT NULL DEFAULT '',
      occasions TEXT NOT NULL DEFAULT '',
      notes_image_url TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      gallery_images TEXT NOT NULL DEFAULT '[]',
      video_url TEXT NOT NULL DEFAULT '',
      theme_preset TEXT NOT NULL DEFAULT 'auto',
      theme_color TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      price INTEGER NOT NULL,
      compare_at_price INTEGER,
      stock INTEGER NOT NULL DEFAULT 50,
      sku TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      discount INTEGER NOT NULL DEFAULT 0,
      promo_code TEXT NOT NULL DEFAULT '',
      shipping INTEGER NOT NULL,
      total INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'paid',
      payment_id TEXT NOT NULL DEFAULT '',
      gateway_order_id TEXT NOT NULL DEFAULT '',
      customer_id INTEGER,
      order_status TEXT NOT NULL DEFAULT 'placed',
      tracking_id TEXT NOT NULL DEFAULT '',
      tracking_url TEXT NOT NULL DEFAULT '',
      courier_name TEXT NOT NULL DEFAULT 'The Professional Couriers',
      whatsapp_sent_at TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eyebrow TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      cta_text TEXT NOT NULL DEFAULT '',
      cta_link TEXT NOT NULL DEFAULT '/#shop',
      image_url TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS promo_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      kind TEXT NOT NULL DEFAULT 'promo',
      discount_type TEXT NOT NULL DEFAULT 'percent',
      discount_value INTEGER NOT NULL,
      min_order_amount INTEGER NOT NULL DEFAULT 0,
      max_discount INTEGER,
      usage_limit INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '',
      pincode TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      temp_password TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      handle TEXT NOT NULL DEFAULT '@universalfragrance_',
      caption TEXT NOT NULL DEFAULT '',
      video_url TEXT NOT NULL DEFAULT '',
      poster_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      external_id TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'manual',
      product_slug TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Safe migrations for existing databases
  ensureColumn('products', 'gallery_images', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('products', 'video_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('products', 'occasions', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('products', 'notes_image_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('products', 'theme_preset', "TEXT NOT NULL DEFAULT 'auto'");
  ensureColumn('products', 'theme_color', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('product_variants', 'image_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'tracking_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'whatsapp_sent_at', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'discount', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('orders', 'promo_code', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'payment_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'gateway_order_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'customer_id', 'INTEGER');
  ensureColumn('orders', 'upi_transaction_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'auto_created_account', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('orders', 'invoice_number', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('reels', 'instagram_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('reels', 'external_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('reels', 'source', "TEXT NOT NULL DEFAULT 'manual'");
}

initSchema();

export default db;
