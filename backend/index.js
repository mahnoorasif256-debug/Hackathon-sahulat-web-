import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(rootDir, '.env') });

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

const isServerless = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION
);

function buildCorsOriginOption() {
  const raw = process.env.APP_URL
    ? process.env.APP_URL.trim().replace(/^['"]+|['"]+$/g, '').trim()
    : '';
  if (!raw || raw === '*') {
    return true;
  }

  const allowedList = raw
    .split(',')
    .map((item) => item.trim().replace(/^['"]+|['"]+$/g, '').replace(/\/+$/, ''))
    .filter(Boolean);

  if (allowedList.length === 0) {
    return true;
  }

  return (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.trim().replace(/\/+$/, '');
    if (allowedList.includes(normalized)) {
      return callback(null, true);
    }
    return callback(null, false);
  };
}

export async function createSahulatApp(options = {}) {
  const { enableSockets = !isServerless, mountStandaloneRoot = false } = options;

  await connectDatabase();
  initCloudinary();
  await seedDatabase();

  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  const allowedOrigin = buildCorsOriginOption();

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

  if (mountStandaloneRoot) {
    app.get('/', (_req, res) => {
      res.json({
        status: 'ok',
        service: 'Sahulat API',
        health: '/api/health',
      });
    });
    app.get('/favicon.ico', (_req, res) => res.status(204).end());
  }

  app.use(notFoundHandler);

  return { app, server, io, errorHandler };
}

let cachedServerlessAppPromise = null;

async function getServerlessApp() {
  if (!cachedServerlessAppPromise) {
    cachedServerlessAppPromise = createSahulatApp({
      enableSockets: false,
      mountStandaloneRoot: true,
    })
      .then(({ app, errorHandler: errMiddleware }) => {
        app.use(errMiddleware);
        return app;
      })
      .catch((err) => {
        cachedServerlessAppPromise = null;
        throw err;
      });
  }
  return cachedServerlessAppPromise;
}

function resolveAllowedCorsOrigin(requestOrigin) {
  if (!requestOrigin) return null;
  const normalizedOrigin = String(requestOrigin).trim().replace(/\/+$/, '');
  const raw = process.env.APP_URL
    ? process.env.APP_URL.trim().replace(/^['"]+|['"]+$/g, '').trim()
    : '';
  if (!raw || raw === '*') {
    return normalizedOrigin;
  }
  const allowedList = raw
    .split(',')
    .map((item) => item.trim().replace(/^['"]+|['"]+$/g, '').replace(/\/+$/, ''))
    .filter(Boolean);
  if (allowedList.length === 0 || allowedList.includes(normalizedOrigin)) {
    return normalizedOrigin;
  }
  return null;
}

function applyCorsHeaders(req, res) {
  const allowedOrigin = resolveAllowedCorsOrigin(req.headers?.origin);
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Requested-With, Cache-Control, Pragma'
    );
  }
}

export default async function handler(req, res) {
  applyCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const app = await getServerlessApp();
    return app(req, res);
  } catch (err) {
    console.error('[Sahulat] Serverless invocation error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        error: err?.message || 'Backend initialization failed.',
      });
    }
  }
}

const isDirectRun =
  !isServerless &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const port = Number(process.env.PORT || 3000);
  const standalone = process.env.STANDALONE_BACKEND === 'true';

  createSahulatApp({ mountStandaloneRoot: standalone })
    .then(async ({ app, server, errorHandler: errMiddleware }) => {
      if (process.env.NODE_ENV !== 'production' && !standalone) {
        try {
          const vitePkg = 'vite';
          const { createServer: createViteServer } = await import(vitePkg);
          const vite = await createViteServer({
            configFile: path.join(rootDir, 'frontend', 'vite.config.js'),
            server: { middlewareMode: true },
            appType: 'spa',
          });
          app.use(vite.middlewares);
        } catch {
          // Vite is omitted when backend runs completely standalone
        }
      } else if (process.env.NODE_ENV === 'production' && !standalone) {
        const distDir = path.join(rootDir, 'dist');
        if (fs.existsSync(distDir)) {
          app.use(express.static(distDir));
          app.get('*', (_req, res) => {
            res.sendFile(path.join(distDir, 'index.html'));
          });
        }
      }

      app.use(errMiddleware);

      server.listen(port, '0.0.0.0', () => {
        console.log(`[Sahulat] Full-stack server running on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('[Sahulat] Failed to start server:', err);
      process.exit(1);
    });
}