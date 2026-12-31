import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || err.status || 500;
  const isCorsError = typeof err.message === 'string' && err.message.startsWith('CORS blocked');

  const finalStatus = isCorsError ? 403 : statusCode;
  const message =
    finalStatus === 500 && env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Something went wrong';

  if (finalStatus >= 500) {
    console.error('❌ Server Error:', err);
  }

  return res.status(finalStatus).json({
    success: false,
    message,
    ...(env.NODE_ENV === 'development' && { stack: err.stack })
  });
}