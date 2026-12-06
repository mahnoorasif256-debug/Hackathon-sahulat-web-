import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  return {
    root: __dirname,
    plugins: [
      react(),
      tailwindcss(),
      // Copies frontend/assets into dist/frontend/assets so root-relative URLs like
      // "/frontend/assets/images/..." resolve cleanly in production builds.
      {
        name: 'serve-and-copy-frontend-assets',
        configureServer(server) {
          const frontendAssets = path.resolve(__dirname, 'assets');
          const mimeMap = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.webp': 'image/webp',
            '.svg': 'image/svg+xml',
            '.gif': 'image/gif',
          };
          server.middlewares.use('/frontend/assets', (req, res, next) => {
            const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
            const filePath = path.resolve(frontendAssets, '.' + cleanUrl);
            if (!filePath.startsWith(frontendAssets) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
              return next();
            }
            const ext = path.extname(filePath).toLowerCase();
            if (mimeMap[ext]) {
              res.setHeader('Content-Type', mimeMap[ext]);
            }
            fs.createReadStream(filePath).pipe(res);
          });
        },
        closeBundle(error) {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, '../dist');
          const frontendAssets = path.resolve(__dirname, 'assets');
          const distAssets = path.resolve(distDir, 'frontend', 'assets');
          if (fs.existsSync(distDir) && fs.existsSync(frontendAssets)) {
            fs.cpSync(frontendAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      outDir: path.resolve(__dirname, '../dist'),
      emptyOutDir: true,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '..'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true },
        '/uploads': { target: 'http://127.0.0.1:3000', changeOrigin: true },
        '/frontend/assets': { target: 'http://127.0.0.1:3000', changeOrigin: true },
        '/socket.io': {
          target: 'http://127.0.0.1:3000',
          ws: true,
          changeOrigin: true,
        },
      },
    },
  };
});