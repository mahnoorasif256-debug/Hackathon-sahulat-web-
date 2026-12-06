import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { fileURLToPath } from 'url';

import { connectDatabase } from './config/db.js';
import { getUploadsDirectory, initCloudinary } from './config/cloudinary.js';
import { seedDatabase } from './config/seed.js';
import { authenticateSocket } from './middleware/auth.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { setSocketServer } from './utils/notify.js';

import authRoutes from './routes/authRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';
import providerRoutes from './routes/providerRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const isServerless = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION
);

function buildCorsOrigin() {
  const raw = process.env.APP_URL ? process.env.APP_URL.trim() : '';
  if (!raw || raw === '*') return true;
  const list = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (!list.length) return true;
  return (origin, cb) => {
    if (!origin) return cb(null, true);
    const clean = origin.trim().replace(/\/+$/, '');
    return cb(null, list.includes(clean));
  };
}

export async function createSahulatApp(options = {}) {
  const { enableSockets = !isServerless } = options;

  await connectDatabase();
  initCloudinary();
  await seedDatabase();

  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  const allowedOrigin = buildCorsOrigin();

  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/uploads', express.static(getUploadsDirectory()));
  const frontendAssetsDir = path.join(rootDir, 'frontend', 'assets');
  if (fs.existsSync(frontendAssetsDir)) {
    app.use('/frontend/assets', express.static(frontendAssetsDir));
  }

  let io = null;
  if (enableSockets) {
    io = new SocketIOServer(server, {
      cors: {
        origin: allowedOrigin,
        credentials: true,
      },
    });

    io.use(authenticateSocket);

    io.on('connection', (socket) => {
      const userId = String(socket.user._id);
      socket.join(`user:${userId}`);
      socket.join(`role:${socket.user.role}`);

      socket.emit('socket:ready', {
        userId,
        role: socket.user.role,
      });
    });

    setSocketServer(io);
  }

  app.get('/', (_req, res) => {
    res.json({ status: 'ok', service: 'Sahulat API', health: '/api/health' });
  });

  app.get('/favicon.ico', (_req, res) => res.status(204).end());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Sahulat API' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/providers', providerRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, server, io, errorHandler };
}

let cachedAppPromise = null;

async function getServerlessApp() {
  if (!cachedAppPromise) {
    cachedAppPromise = createSahulatApp({ enableSockets: false })
      .then(({ app }) => app)
      .catch((err) => {
        cachedAppPromise = null;
        throw err;
      });
  }
  return cachedAppPromise;
}

export default async function handler(req, res) {
  try {
    const app = await getServerlessApp();
    return app(req, res);
  } catch (err) {
    console.error('[Sahulat] Serverless error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err?.message || 'Backend initialization failed' });
    }
  }
}

const isDirectRun =
  !isServerless &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const port = Number(process.env.PORT || 3000);
  createSahulatApp({ enableSockets: true })
    .then(async ({ app, server }) => {
      if (process.env.NODE_ENV !== 'production' && process.env.STANDALONE_BACKEND !== 'true') {
        try {
          const { createServer: createViteServer } = await import('vite');
          const vite = await createViteServer({
            configFile: path.join(rootDir, 'frontend', 'vite.config.js'),
            server: { middlewareMode: true },
            appType: 'spa',
          });
          app.use(vite.middlewares);
        } catch {
          // Standalone mode
        }
      } else if (process.env.NODE_ENV === 'production') {
        const distDir = path.join(rootDir, 'dist');
        if (fs.existsSync(distDir)) {
          app.use(express.static(distDir));
          app.get('*', (_req, res) => {
            res.sendFile(path.join(distDir, 'index.html'));
          });
        }
      }

      server.listen(port, '0.0.0.0', () => {
        console.log(`[Sahulat] Server running on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('[Sahulat] Failed to start server:', err);
      process.exit(1);
    });
}
