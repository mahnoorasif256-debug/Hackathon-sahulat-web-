import mongoose from 'mongoose';

let memoryServer = null;
let connectionPromise = null;

function isServerlessRuntime() {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NOW_REGION
  );
}

function isLocalhostMongoUri(uri) {
  return /^mongodb(\+srv)?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(uri);
}

async function startEmbeddedMongo() {
  const pkgName = 'mongodb-memory-server';
  const { MongoMemoryServer } = await import(pkgName);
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
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    const rawUri = process.env.MONGODB_URI
      ? process.env.MONGODB_URI.trim().replace(/^['"]+|['"]+$/g, '').trim()
      : '';
    const isValidMongoScheme =
      rawUri.startsWith('mongodb://') || rawUri.startsWith('mongodb+srv://');
    const serverless = isServerlessRuntime();

    if (serverless) {
      if (!isValidMongoScheme || isLocalhostMongoUri(rawUri)) {
        throw new Error(
          'MONGODB_URI must be configured to a cloud MongoDB Atlas URI (mongodb+srv://...) in Vercel Environment Variables. Localhost and embedded MongoMemoryServer cannot run on Vercel.'
        );
      }
      console.log('[Sahulat DB] Connecting to configured cloud MONGODB_URI (serverless)');
      await mongoose.connect(rawUri, {
        dbName: 'sahulat',
        serverSelectionTimeoutMS: 10000,
      });
      return mongoose.connection;
    }

    if (isValidMongoScheme) {
      try {
        console.log('[Sahulat DB] Connecting to configured MONGODB_URI');
        await mongoose.connect(rawUri, {
          dbName: 'sahulat',
          serverSelectionTimeoutMS: 5000,
        });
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
    return mongoose.connection;
  })();

  try {
    return await connectionPromise;
  } catch (err) {
    connectionPromise = null;
    throw err;
  }
}

export async function disconnectDatabase() {
  connectionPromise = null;
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}