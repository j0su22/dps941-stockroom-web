import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
let connected = false;
export function firebaseServices() {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  if (!config.apiKey || !config.projectId || !config.appId)
    throw new Error("Configura las variables Firebase de .env.local o Vercel.");
  const app = getApps().length ? getApp() : initializeApp(config);
  const auth = getAuth(app),
    db = getFirestore(app);
  const host = process.env.NEXT_PUBLIC_EMULATOR_HOST;
  if (host && !connected && process.env.NODE_ENV === "development") {
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connected = true;
  }
  return { auth, db };
}
