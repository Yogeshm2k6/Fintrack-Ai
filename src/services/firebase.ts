import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, indexedDBLocalPersistence, browserLocalPersistence, initializeAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBZV5Z1vRGp4GIGcbFSJjGPVgBQrqGUEFc",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "fin-track-44e3b.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "fin-track-44e3b",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "fin-track-44e3b.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "953135365778",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:953135365778:web:26d7d5b69a14cd19a2f04b",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-3RGBS62XYB",
};

const app = initializeApp(firebaseConfig);

// ── Auth: Use proper persistence for native platforms ──
let auth: ReturnType<typeof getAuth>;
if (Capacitor.isNativePlatform()) {
  // On native (Android/iOS), use indexedDB persistence via initializeAuth
  // This prevents the "auth/internal-error" issue in WebView
  auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  });
} else {
  auth = getAuth(app);
}

// ── Firestore: Enable long polling for Android WebView compatibility ──
// Android WebView does NOT support WebSockets properly, which causes
// Firestore to fail silently. experimentalAutoDetectLongPolling fixes this.
const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});

export { auth, db };
export const googleProvider = new GoogleAuthProvider();

export default app;
