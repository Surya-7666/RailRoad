import helmet from 'helmet';
import cors from 'cors';
import { env } from '../config/env.js';

const allowedOrigins = [
  env.CLIENT_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173'
];

export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
});

export const corsMiddleware = cors({
  origin(origin, callback) {
    // Allow requests with no origin (like Postman, curl, or mobile apps)
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
});