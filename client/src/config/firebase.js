import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserSessionPersistence,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Enforce tab-scoped session storage immediately on module load
const persistenceReady = setPersistence(auth, browserSessionPersistence).catch(() => {});

// Silent security limits: 15 min idle + 60 min max session
export const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
export const MAX_SESSION_MS = 60 * 60 * 1000;

const SESSION_START_KEY = 'railroad_auth_started_at';
const LAST_ACTIVE_KEY = 'railroad_auth_last_active_at';

let isLoggingIn = false;

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

function markSessionTimestamps(isNewLogin = false) {
  const now = Date.now();
  if (isNewLogin || !sessionStorage.getItem(SESSION_START_KEY)) {
    sessionStorage.setItem(SESSION_START_KEY, String(now));
  }
  sessionStorage.setItem(LAST_ACTIVE_KEY, String(now));
}

export function clearSessionTimestamps() {
  sessionStorage.removeItem(SESSION_START_KEY);
  sessionStorage.removeItem(LAST_ACTIVE_KEY);
}

export function touchSessionActivity() {
  if (!auth.currentUser) return;
  sessionStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
}

export function isSessionExpired() {
  const now = Date.now();
  const startedAt = Number(sessionStorage.getItem(SESSION_START_KEY) || 0);
  const lastActiveAt = Number(sessionStorage.getItem(LAST_ACTIVE_KEY) || 0);
  if (!startedAt || !lastActiveAt) return false;

  return now - lastActiveAt > IDLE_TIMEOUT_MS || now - startedAt > MAX_SESSION_MS;
}

export async function loginWithGoogle() {
  isLoggingIn = true;
  try {
    await persistenceReady;
    await setPersistence(auth, browserSessionPersistence);
    const result = await signInWithPopup(auth, googleProvider);
    markSessionTimestamps(true);
    return result.user;
  } finally {
    isLoggingIn = false;
  }
}

export async function logoutUser() {
  clearSessionTimestamps();
  await signOut(auth);
}

export function subscribeToAuth(callback) {
  let unsubscribe = () => {};

  persistenceReady.then(() => {
    unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Allow active popup sign-in to initialize the current tab session
        if (isLoggingIn) {
          markSessionTimestamps(true);
          callback(firebaseUser);
          return;
        }

        // Reject any legacy IndexedDB login that lacks a current-tab session timestamp
        const hasTabSession = Boolean(sessionStorage.getItem(SESSION_START_KEY));
        if (!hasTabSession || isSessionExpired()) {
          clearSessionTimestamps();
          await signOut(auth);
          callback(null);
          return;
        }
        markSessionTimestamps(false);
      } else {
        clearSessionTimestamps();
      }
      callback(firebaseUser);
    });
  });

  return () => unsubscribe();
}

export async function getIdToken(forceRefresh = false) {
  const user = auth.currentUser;
  if (!user) return null;

  if (isSessionExpired()) {
    await logoutUser();
    return null;
  }

  return user.getIdToken(forceRefresh);
}