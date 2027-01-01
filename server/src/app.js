import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import routeRoutes from './routes/routeRoutes.js';

const app = express();

// Required behind Render / reverse proxies so express-rate-limit reads client IPs cleanly
app.set('trust proxy', 1);

const allowedOrigins = String(env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Security & CORS headers
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server / health checks with no Origin header, or whitelisted frontends
      if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true
  })
);

// Body parsing
app.use(express.json({ limit: '1mb' }));

// Health check placed before rate limiters so Better Stack keep-alive pings always succeed
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'RailRoad Multi-Modal Travel Rescue API',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// General read/search limiter (supports 100+ concurrent users on shared Wi-Fi/NAT IPs)
const standardApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 360,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again shortly.'
  }
});

// Stricter limiter only for cache-bypassing live refresh requests
const heavyLiveRefreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 35,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    const isRefreshEndpoint = req.path === '/routes/refresh-live';
    const isForceQuery = String(req.query?.forceRefresh || '').toLowerCase() === 'true';
    const isForceBody = Boolean(req.body?.forceRefresh);
    return !(isRefreshEndpoint || isForceQuery || isForceBody);
  },
  message: {
    success: false,
    message: 'Live refresh limit reached. Cached results remain available—please wait a moment before forcing a live sync.'
  }
});

app.use('/api', standardApiLimiter);
app.use('/api', heavyLiveRefreshLimiter);

// Guard active SSE streams to protect container memory under high concurrency
let activeSseStreams = 0;
const MAX_CONCURRENT_SSE_STREAMS = 100;

app.use('/api/routes/stream', (req, res, next) => {
  if (activeSseStreams >= MAX_CONCURRENT_SSE_STREAMS) {
    return res.status(503).json({
      success: false,
      message: 'Live stream busy—please retry in a few seconds.'
    });
  }

  activeSseStreams += 1;
  let decremented = false;
  const cleanup = () => {
    if (!decremented) {
      decremented = true;
      activeSseStreams = Math.max(0, activeSseStreams - 1);
    }
  };

  req.on('close', cleanup);
  res.on('finish', cleanup);
  return next();
});

// Cache static station, airport, and hub directory lookups in browser/CDN edge
app.use(['/api/routes/stations', '/api/routes/airports', '/api/routes/hubs'], (req, res, next) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  }
  return next();
});

// Multi-modal routing & hub discovery routes
app.use('/api/routes', routeRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('API Error:', err.message);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

export default app;