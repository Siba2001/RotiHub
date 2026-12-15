import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import authHandler from './api/auth.js';

function localVercelAuthPlugin() {
  return {
    name: 'local-vercel-auth-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, val] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }

      server.middlewares.use('/api/auth', async (req, res, next) => {
        try {
          await authHandler(req, res);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localVercelAuthPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
