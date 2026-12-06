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
import chatRoutes from './routes/chatRoutes.js';

const isServerless = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION
);

function parseAllowedOrigins() {
  const raw = process.env.APP_URL
    ? process.env.APP_URL.trim().replace(/^['"]+|['"]+$/g, '').trim()
    : '';
  if (!raw || raw === '*') {
    return null;
  }
  const list = raw
    .split(',')
    .map((item) => item.trim().replace(/^['"]+|['"]+$/g, '').replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length > 0 ? list : null;
}

function buildCorsOriginOption() {
  const allowedList = parseAllowedOrigins();
  if (!allowedList) {
    return true;
  }
  return (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.trim().replace(/\/+$/, '');
    return callback(null, allowedList.includes(normalized));
  };
}

function resolveAllowedCorsOrigin(requestOrigin) {
  if (!requestOrigin) return null;
  const normalizedOrigin = String(requestOrigin).trim().replace(/\/+$/, '');
  const allowedList = parseAllowedOrigins();
  if (!allowedList || allowedList.includes(normalizedOrigin)) {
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
      'Content-Type, Authorization, X-Requested-With, Cache-Control, Pragma, Idempotency-Key'
    );
  }
}

let initPromise = null;

async function ensureAppInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDatabase();
      initCloudinary();
      await seedDatabase();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

const app = express();
app.set('trust proxy', 1);

app.use((req, res, next) => {
  applyCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

app.use(
  cors({
    origin: buildCorsOriginOption(),
    credentials: true,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Cache-Control',
      'Pragma',
      'Idempotency-Key',
    ],
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', (req, res, next) => {
  try {
    return express.static(getUploadsDirectory())(req, res, next);
  } catch (err) {
    next(err);
  }
});

const frontendAssetsDir = path.join(rootDir, 'frontend', 'assets');
if (fs.existsSync(frontendAssetsDir)) {
  app.use('/frontend/assets', express.static(frontendAssetsDir));
}

app.get('/api/health', async (_req, res) => {
  try {
    await ensureAppInitialized();
    return res.json({ status: 'ok', service: 'Sahulat API', db: 'connected' });
  } catch (err) {
    console.error('[Sahulat] Healthcheck DB initialization error:', err);
    return res.status(500).json({
      status: 'error',
      service: 'Sahulat API',
      error: err?.message || 'Database initialization failed.',
    });
  }
});

app.use('/api', async (_req, _res, next) => {
  try {
    await ensureAppInitialized();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);

if (isServerless || process.env.STANDALONE_BACKEND === 'true') {
  app.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Sahulat API',
      health: '/api/health',
    });
  });
  app.get('/favicon.ico', (_req, res) => res.status(204).end());
  app.use(notFoundHandler);
  app.use(errorHandler);
}

export async function createSahulatApp(options = {}) {
  const { enableSockets = !isServerless } = options;
  await ensureAppInitialized();
  const server = http.createServer(app);
  let io = null;
  if (enableSockets) {
    io = new SocketIOServer(server, {
      cors: {
        origin: buildCorsOriginOption(),
        credentials: true,
      },
    });
    io.use(authenticateSocket);
    io.on('connection', (socket) => {
      const userId = String(socket.user._id);
      socket.join(`user:${userId}`);
      socket.join(`role:${socket.user.role}`);
      socket.emit('socket:ready', { userId, role: socket.user.role });
    });
    setSocketServer(io);
  }
  return { app, server, io, errorHandler };
}

export default app;

const isDirectRun =
  !isServerless &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const port = Number(process.env.PORT || 3000);
  const standalone = process.env.STANDALONE_BACKEND === 'true';

  createSahulatApp({ enableSockets: true })
    .then(async ({ server }) => {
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

      if (!standalone) {
        app.use(notFoundHandler);
        app.use(errorHandler);
      }

      server.listen(port, '0.0.0.0', () => {
        console.log(`[Sahulat] Full-stack server running on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('[Sahulat] Failed to start server:', err);
      process.exit(1);
    });
}