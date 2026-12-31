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

// Rate limiting for API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again shortly.'
  }
});

app.use('/api', apiLimiter);

// Health check (for Render & UptimeRobot keep-alive pings)
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'RailRoad Multi-Modal Travel Rescue API',
    timestamp: new Date().toISOString()
  });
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