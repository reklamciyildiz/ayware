/**
 * Ayware's Firebase project (`ayware`): the sign-in of every Ayware app. The Ayware backend accepts its ID tokens
 * (`apps/ayware/backend/lib/firebase.ts`, `FirebaseProjectId`).
 *
 * These values are public by design: they ship inside every web and phone build and only name the project. They live
 * in code, not in an .env, so every machine that builds (web, APK, OTA) gets the same ones (9 December 2026).
 *
 * No Analytics (`measurementId` left out): a children's app under Play's Families policy, and the privacy text
 * promises no tracking. Turning it on is a decision of its own, with the privacy text changed first.
 *
 * Phone: `android/app/google-services.json` and `ios/App/App/GoogleService-Info.plist` belong to the same project.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyBJxM-96-bO_iqlWx8Wb9XoOKCWDVaOgOI",
  authDomain: "ayware.firebaseapp.com",
  projectId: "ayware",
  storageBucket: "ayware.firebasestorage.app",
  messagingSenderId: "129407718371",
  appId: "1:129407718371:web:0ca8ba7db1afc1ad5186d6",
} as const;
