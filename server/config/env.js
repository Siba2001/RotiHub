import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT_DIR = process.cwd();

function resolvePath(targetPath, fallbackRelative) {
  const raw = targetPath && targetPath.trim() ? targetPath.trim() : fallbackRelative;
  return path.isAbsolute(raw) ? raw : path.resolve(ROOT_DIR, raw);
}

function getOrCreateSessionSecret(dataDir) {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const keyFile = path.join(dataDir, '.session.key');
  if (fs.existsSync(keyFile)) {
    const existing = fs.readFileSync(keyFile, 'utf8').trim();
    if (existing.length >= 32) {
      return existing;
    }
  }

  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(keyFile, generated, { mode: 0o600 });
  return generated;
}

export function loadConfig(overrides = {}) {
  const dbPath = overrides.dbPath || resolvePath(process.env.DB_PATH, 'data/rotihub.db');
  const dataDir = path.dirname(dbPath);
  fs.mkdirSync(dataDir, { recursive: true });

  const port = Number.parseInt(overrides.port || process.env.PORT || '4000', 10);
  const nodeEnv = overrides.nodeEnv || process.env.NODE_ENV || 'development';
  const sessionSecret = overrides.sessionSecret || getOrCreateSessionSecret(dataDir);

  const allowedOriginsRaw = process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4000';
  const allowedOrigins = allowedOriginsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    port: Number.isFinite(port) ? port : 4000,
    nodeEnv,
    isProduction: nodeEnv === 'production',
    dbPath,
    dataDir,
    sessionSecret,
    allowedOrigins,
    adminBootstrap: {
      username: process.env.ADMIN_USERNAME?.trim() || '',
      password: process.env.ADMIN_PASSWORD || '',
    },
    initialShopSettings: {
      shop_name: process.env.DEFAULT_SHOP_NAME?.trim() || 'Roti Hub',
      tagline: process.env.DEFAULT_TAGLINE?.trim() || 'Fresh Homemade Roti & Curry • Home Delivery',
      whatsapp_number: (process.env.DEFAULT_WHATSAPP_NUMBER || '918328877683').replace(/\D/g, ''),
      display_phone: (process.env.DEFAULT_DISPLAY_PHONE || '8328877683').trim(),
      currency_symbol: process.env.DEFAULT_CURRENCY_SYMBOL?.trim() || '₹',
      min_order_amount: String(Math.max(0, Number(process.env.DEFAULT_MIN_ORDER_AMOUNT || 100))),
      delivery_fee: String(Math.max(0, Number(process.env.DEFAULT_DELIVERY_FEE || 0))),
      delivery_area: process.env.DEFAULT_DELIVERY_AREA?.trim() || 'Within Digapahandi',
      free_delivery_text: process.env.DEFAULT_FREE_DELIVERY_TEXT?.trim() || 'Free Delivery',
      opening_hours: process.env.DEFAULT_OPENING_HOURS?.trim() || 'Daily 6:30 PM – 10:30 PM',
      daily_notice:
        process.env.DEFAULT_DAILY_NOTICE?.trim() ||
        'Fresh hot rotis & homemade curries prepared daily for your family!',
      is_shop_open: 'true',
    },
  };
}
