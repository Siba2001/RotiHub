import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { loadConfig } from './config/env.js';
import { createDatabase } from './db/database.js';
import { createRepositories } from './db/repositories.js';
import { createRateLimiters } from './middleware/rateLimit.js';
import { createPublicRouter } from './routes/public.js';
import { createAdminRouter } from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

export function createApp(configOverrides = {}, options = {}) {
  const config = loadConfig(configOverrides);
  const db = createDatabase(config);
  const repos = createRepositories(db);
  const { authLimiter, orderLimiter } = createRateLimiters(Boolean(options.isTest));

  const app = express();
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // Strict origin check for state-changing requests
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && config.allowedOrigins.length > 0 && !config.allowedOrigins.includes(origin)) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return res.status(403).json({ error: 'Cross-origin request blocked.' });
      }
    }
    if (origin && config.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', createPublicRouter({ repos, orderLimiter }));
  app.use('/api/admin', createAdminRouter({ repos, config, authLimiter }));

  // Serve built React app in production (or whenever dist/ exists)
  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  // Centralized error handler (never leaks internals)
  app.use((err, _req, res, _next) => {
    const status = err.statusCode || 500;
    const message = status >= 500 && config.isProduction ? 'Internal server error.' : err.message || 'Server error.';
    if (status >= 500) {
      console.error('[ServerError]', err);
    }
    res.status(status).json({ error: message });
  });

  return { app, db, repos, config };
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMainModule) {
  const { app, config } = createApp();
  app.listen(config.port, () => {
    console.log(`Roti Hub API listening on http://localhost:${config.port}`);
  });
}
