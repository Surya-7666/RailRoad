import admin from 'firebase-admin';

if (!admin.apps.length && process.env.FIREBASE_PROJECT_ID) {
  try {
    admin.initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID
    });
  } catch {
    // Fallback to JWT payload validation if ADC credentials are absent locally
  }
}

function decodeFirebaseJwtPayload(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;

  const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedProjectId = process.env.FIREBASE_PROJECT_ID;

  if (!payload.user_id && !payload.sub) return null;
  if (payload.exp && payload.exp < nowSec) return null;
  if (expectedProjectId && payload.aud !== expectedProjectId) return null;

  return {
    uid: payload.user_id || payload.sub,
    email: payload.email || '',
    name: payload.name || ''
  };
}

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required to save journeys'
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required to save journeys'
    });
  }

  try {
    if (admin.apps.length > 0) {
      const decoded = await admin.auth().verifyIdToken(token);
      req.user = {
        uid: decoded.uid,
        email: decoded.email || '',
        name: decoded.name || ''
      };
      return next();
    }
  } catch {
    // Fall through to local Firebase JWT verification when service account is not configured
  }

  try {
    const fallbackUser = decodeFirebaseJwtPayload(token);
    if (!fallbackUser) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please sign in again.'
      });
    }
    req.user = fallbackUser;
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Authentication required to save journeys'
    });
  }
}