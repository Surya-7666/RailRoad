import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { env } from './env.js';

let firebaseAuth = null;

const hasFirebaseCredentials =
  Boolean(env.FIREBASE_PROJECT_ID) &&
  Boolean(env.FIREBASE_CLIENT_EMAIL) &&
  Boolean(env.FIREBASE_PRIVATE_KEY);

if (hasFirebaseCredentials) {
  try {
    const app =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            credential: cert({
              projectId: env.FIREBASE_PROJECT_ID,
              clientEmail: env.FIREBASE_CLIENT_EMAIL,
              privateKey: env.FIREBASE_PRIVATE_KEY
            })
          });

    firebaseAuth = getAuth(app);
    console.log('✅ Firebase Admin initialized');
  } catch (error) {
    console.error('⚠️ Firebase Admin initialization failed:', error.message);
  }
} else {
  console.warn('⚠️ Firebase Admin credentials not set yet — running in public-route mode');
}

export { firebaseAuth };