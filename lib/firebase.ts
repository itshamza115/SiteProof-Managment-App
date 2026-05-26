import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

if (typeof window !== 'undefined') {
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    if (args.some(arg => typeof arg === 'string' && arg.includes('Detected an update time that is in the future'))) {
      return;
    }
    originalConsoleError(...args);
  };
  
  const originalConsoleWarn = console.warn;
  console.warn = (...args: any[]) => {
    if (args.some(arg => typeof arg === 'string' && arg.includes('Detected an update time that is in the future'))) {
      return;
    }
    originalConsoleWarn(...args);
  };
}

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storage = getStorage(app);
