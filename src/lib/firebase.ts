import { initializeApp, getApps } from "firebase/app";
import { getDatabase, type Database } from "firebase/database";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(Boolean);

let database: Database | null = null;

export const FIREBASE_CONFIG_MISSING_MESSAGE =
  "لم يتم ضبط إعدادات Firebase. أضف متغيرات NEXT_PUBLIC_FIREBASE_* إلى ملف .env.local.";

export function getRealtimeDatabase() {
  if (!isFirebaseConfigured) {
    return null;
  }

  if (!database) {
    const app = getApps()[0] ?? initializeApp(firebaseConfig);
    database = getDatabase(app);
  }

  return database;
}

/**
 * Same as getRealtimeDatabase, but fails with an explicit Arabic message instead of the
 * generic "Firebase App '[DEFAULT]' has not been initialized" error when env vars are missing.
 */
export function requireRealtimeDatabase(): Database {
  const instance = getRealtimeDatabase();

  if (!instance) {
    throw new Error(FIREBASE_CONFIG_MISSING_MESSAGE);
  }

  return instance;
}
