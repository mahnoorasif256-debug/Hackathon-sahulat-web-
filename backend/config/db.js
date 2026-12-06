import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer = null;
let isConnected = false;

async function startEmbeddedMongo() {
  if (!memoryServer) {
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'sahulat',
      },
    });
  }
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri, {
    dbName: 'sahulat',
    serverSelectionTimeoutMS: 10000,
  });
  console.log('[Sahulat DB] Using embedded MongoMemoryServer instance');
}

export async function connectDatabase() {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const rawUri = process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '';
  const isValidMongoScheme =
    rawUri.startsWith('mongodb://') || rawUri.startsWith('mongodb+srv://');

  if (isValidMongoScheme) {
    try {
      console.log('[Sahulat DB] Connecting to configured MONGODB_URI');
      await mongoose.connect(rawUri, {
        dbName: 'sahulat',
        serverSelectionTimeoutMS: 5000,
      });
      isConnected = true;
      return mongoose.connection;
    } catch (err) {
      console.warn(
        `[Sahulat DB] Configured MONGODB_URI unreachable (${err?.message || 'connection error'}). Falling back to embedded MongoMemoryServer.`
      );
      try {
        await mongoose.disconnect();
      } catch {
        // ignore cleanup error
      }
    }
  }

  await startEmbeddedMongo();
  isConnected = true;
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  isConnected = false;
}
