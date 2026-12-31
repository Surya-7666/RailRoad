import dns from 'node:dns';
import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { ensureTransferHubsSeeded } from './seeds/seedHubs.js';
import { RouteCache } from './models/RouteCache.js';

if (env.NODE_ENV !== 'production') {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
}

async function startServer() {
  try {
    await mongoose.connect(env.MONGODB_URI, {
      family: 4, // Prevents IPv6 TLS ECONNRESET on Windows / cloud containers
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000
    });
    console.log('✅ Connected to MongoDB');

    // Run seeding & cache cleanup safely so transient network resets never crash startup
    try {
      await ensureTransferHubsSeeded();
    } catch (seedErr) {
      console.warn('⚠️ Hub seeding skipped due to transient network error:', seedErr.message);
    }

    if (env.NODE_ENV !== 'production') {
      try {
        await RouteCache.deleteMany({});
        console.log('🧹 Cleared stale route cache for fresh live pricing');
      } catch (cacheErr) {
        console.warn('⚠️ Cache cleanup skipped:', cacheErr.message);
      }
    }

    const host = '0.0.0.0';
    app.listen(env.PORT, host, () => {
      console.log(`🚀 RailRoad Live API running on http://${host}:${env.PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();