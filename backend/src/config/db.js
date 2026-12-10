import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;
let dbMode = 'unconnected';

/**
 * Connects Mongoose to MongoDB.
 * In `auto` mode, attempts MONGO_URI first with a short timeout and falls back
 * to an embedded MongoMemoryServer so the platform runs cleanly with full MongoDB semantics.
 */
export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return { mode: dbMode, uri: mongoose.connection.host };
  }

  const forceMemory = env.useInMemoryDb === 'true';

  if (!forceMemory) {
    try {
      await mongoose.connect(env.mongoUri, {
        serverSelectionTimeoutMS: env.useInMemoryDb === 'false' ? 10000 : 2200,
      });
      dbMode = 'external-mongodb';
      console.log(`[DB] Connected to MongoDB at ${env.mongoUri}`);
      return { mode: dbMode, uri: env.mongoUri };
    } catch (err) {
      if (env.useInMemoryDb === 'false') {
        throw err;
      }
      console.warn(`[DB] External MongoDB unavailable (${err.message}). Starting embedded MongoDB...`);
    }
  }

  if (process.env.VERCEL && env.mongoUri.includes('127.0.0.1')) {
    throw new Error(
      'External MONGO_URI is required on Vercel serverless deployments (127.0.0.1 and embedded MongoDB cannot run in serverless functions).'
    );
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'resqflow' },
  });
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri);
  dbMode = 'embedded-mongodb';
  console.log(`[DB] Connected to embedded MongoDB instance`);
  return { mode: dbMode, uri: memUri };
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  dbMode = 'unconnected';
}

export function getDatabaseMode() {
  return dbMode;
}
