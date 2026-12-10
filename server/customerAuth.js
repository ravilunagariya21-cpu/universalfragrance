import crypto from 'crypto';

const ALPHANUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain, stored) {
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

export function generateReadablePassword(phone = '') {
  const last4 = normalizePhone(phone).slice(-4) || String(Math.floor(1000 + Math.random() * 9000));
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += ALPHANUM[crypto.randomInt(0, ALPHANUM.length)];
  }
  return `UF-${last4}-${suffix}`;
}

export function generateCustomerCode(db) {
  const row = db.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM customers').get();
  let nextNum = 1001 + Number(row?.maxId || 0);
  while (true) {
    const candidate = `UF-U${nextNum}`;
    const exists = db.prepare('SELECT 1 FROM customers WHERE customer_code = ?').get(candidate);
    if (!exists) return candidate;
    nextNum += 1;
  }
}

export function findCustomerByContact(db, { email = '', phone = '', customerId = null } = {}) {
  if (customerId) {
    const byId = db.prepare('SELECT * FROM customers WHERE id = ?').get(Number(customerId));
    if (byId) return byId;
  }
  const cleanEmail = String(email || '').trim().toLowerCase();
  const normPhone = normalizePhone(phone);

  if (normPhone) {
    const allWithPhone = db.prepare("SELECT * FROM customers WHERE phone != ''").all();
    const phoneMatch = allWithPhone.find((c) => normalizePhone(c.phone) === normPhone);
    if (phoneMatch) return phoneMatch;
  }
  if (cleanEmail) {
    const emailMatch = db
      .prepare("SELECT * FROM customers WHERE LOWER(email) = ? AND email != ''")
      .get(cleanEmail);
    if (emailMatch) return emailMatch;
  }
  return null;
}

export function findCustomerByLoginIdentifier(db, identifier) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;

  // 1. Customer ID code match (UF-U1001)
  const upper = raw.toUpperCase();
  const byCode = db.prepare('SELECT * FROM customers WHERE UPPER(customer_code) = ?').get(upper);
  if (byCode) return byCode;

  // 2. Email match
  if (raw.includes('@')) {
    const byEmail = db
      .prepare('SELECT * FROM customers WHERE LOWER(email) = ?')
      .get(raw.toLowerCase());
    if (byEmail) return byEmail;
  }

  // 3. Phone match (normalized last 10 digits)
  const norm = normalizePhone(raw);
  if (norm.length >= 8) {
    const rows = db.prepare("SELECT * FROM customers WHERE phone != ''").all();
    const match = rows.find((c) => normalizePhone(c.phone) === norm);
    if (match) return match;
  }

  return null;
}

export function findOrCreateCustomer(
  db,
  { name, email = '', phone = '', address = '', city = '', state = '', pincode = '' },
  fixedPassword = ''
) {
  const existing = findCustomerByContact(db, { email, phone });
  const cleanEmail = String(email || '').trim();
  const cleanPhone = String(phone || '').trim();

  if (existing) {
    db.prepare(`
      UPDATE customers SET
        name = COALESCE(NULLIF(?, ''), name),
        email = COALESCE(NULLIF(?, ''), email),
        phone = COALESCE(NULLIF(?, ''), phone),
        address = COALESCE(NULLIF(?, ''), address),
        city = COALESCE(NULLIF(?, ''), city),
        state = COALESCE(NULLIF(?, ''), state),
        pincode = COALESCE(NULLIF(?, ''), pincode),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      String(name || '').trim(),
      cleanEmail,
      cleanPhone,
      String(address || '').trim(),
      String(city || '').trim(),
      String(state || '').trim(),
      String(pincode || '').trim(),
      existing.id
    );
    const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(existing.id);
    return { customer: updated, isNew: false, generatedPassword: null };
  }

  const code = generateCustomerCode(db);
  const generatedPassword = fixedPassword || generateReadablePassword(cleanPhone);
  const passwordHash = hashPassword(generatedPassword);

  const info = db
    .prepare(`
      INSERT INTO customers (
        customer_code, name, email, phone, address, city, state, pincode,
        password_hash, temp_password, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `)
    .run(
      code,
      String(name || 'Guest Customer').trim(),
      cleanEmail,
      cleanPhone,
      String(address || '').trim(),
      String(city || '').trim(),
      String(state || '').trim(),
      String(pincode || '').trim(),
      passwordHash,
      generatedPassword
    );

  const created = db.prepare('SELECT * FROM customers WHERE id = ?').get(info.lastInsertRowid);
  return { customer: created, isNew: true, generatedPassword };
}

export function linkUnassignedOrders(db) {
  const unassigned = db
    .prepare('SELECT * FROM orders WHERE customer_id IS NULL ORDER BY id ASC')
    .all();
  if (!unassigned.length) return;

  const updateOrder = db.prepare('UPDATE orders SET customer_id = ? WHERE id = ?');
  const tx = db.transaction(() => {
    for (const o of unassigned) {
      const fixedDemoPw = o.order_number === 'UF-104821' ? 'UF-3210-DEMO' : '';
      const { customer } = findOrCreateCustomer(
        db,
        {
          name: o.customer_name,
          email: o.email,
          phone: o.phone,
          address: o.address,
          city: o.city,
          state: o.state,
          pincode: o.pincode
        },
        fixedDemoPw
      );
      if (customer?.id) {
        updateOrder.run(customer.id, o.id);
      }
    }
  });
  tx();
}

function getTokenSecret(db) {
  const existing = db.prepare("SELECT value FROM settings WHERE key = 'customer_token_secret'").get();
  if (existing?.value) return existing.value;
  const fresh = crypto.randomBytes(32).toString('hex');
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('customer_token_secret', ?)").run(
    fresh
  );
  return fresh;
}

export function signCustomerToken(db, customerId) {
  const secret = getTokenSecret(db);
  const payload = {
    cid: Number(customerId),
    exp: Date.now() + 90 * 24 * 60 * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCustomerToken(db, token) {
  if (!token || !String(token).includes('.')) return null;
  try {
    const [encoded, sig] = String(token).split('.');
    const secret = getTokenSecret(db);
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload?.cid || (payload.exp && Date.now() > payload.exp)) return null;
    return Number(payload.cid);
  } catch {
    return null;
  }
}

export function sanitizeCustomerForClient(customer) {
  if (!customer) return null;
  const { password_hash: _ph, temp_password: _tp, ...safe } = customer;
  return {
    ...safe,
    is_active: Boolean(customer.is_active)
  };
}

export function sanitizeCustomerForAdmin(customer) {
  if (!customer) return null;
  const { password_hash: _ph, ...safe } = customer;
  return {
    ...safe,
    is_active: Boolean(customer.is_active)
  };
}
