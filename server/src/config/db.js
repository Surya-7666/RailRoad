import mongoose from 'mongoose';
import { env } from './env.js';

let listenersAttached = false;

export async function connectDB() {
  try {
    mongoose.set('strictQuery', true);

    if (!listenersAttached) {
      listenersAttached = true;
      mongoose.connection.on('disconnected', () => {
        console.warn('⚠️ MongoDB disconnected — driver will attempt automatic reconnect');
      });
      mongoose.connection.on('error', (err) => {
        console.error('❌ MongoDB runtime connection error:', err.message);
      });
    }

    const conn = await mongoose.connect(env.MONGODB_URI, {
      maxPoolSize: 20,
      minPoolSize: 2,
      maxIdleTimeMS: 30000,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }
}