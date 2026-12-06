import 'dotenv/config';
import express from 'express';
import http from 'http';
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

export async function createSahulatApp() {
  await connectDatabase();
  initCloudinary();
  await seedDatabase();

  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);

  const allowedOrigin = process.env.APP_URL || true;
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve confined local upload fallback & frontend visual assets
  app.use('/uploads', express.static(getUploadsDirectory()));
  app.use('/frontend/assets', express.static(path.join(rootDir, 'frontend', 'assets')));

  // Initialize JWT-authenticated Socket.IO server
  const io = new SocketIOServer(server, {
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

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Sahulat API' });
  });

  // Core API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/providers', providerRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);

  return { app, server, io, errorHandler };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const port = Number(process.env.PORT || 3000);
  createSahulatApp()
    .then(async ({ app, server, errorHandler: errMiddleware }) => {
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
          // Vite is omitted when backend runs completely standalone
        }
      } else if (process.env.NODE_ENV === 'production') {
        const distDir = path.join(rootDir, 'dist');
        app.use(express.static(distDir));
        app.get('*', (_req, res) => {
          res.sendFile(path.join(distDir, 'index.html'));
        });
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
