import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import authHandler from './api/auth.js';
import storefrontHandler from './api/storefront.js';
import ordersHandler from './api/orders.js';
import adminHandler from './api/admin.js';

function localVercelApiPlugin() {
  const routes = new Map([
    ['/api/auth', authHandler],
    ['/api/storefront', storefrontHandler],
    ['/api/orders', ordersHandler],
    ['/api/admin', adminHandler],
  ]);

  return {
    name: 'local-vercel-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, val] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        const handler = routes.get(pathname);
        if (!handler) return next();
        try {
          await handler(req, res);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localVercelApiPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
