/**
 * Ayware's Firebase project (`ayware`): the sign-in of every Ayware app, the panel's too. The Ayware backend accepts its
 * ID tokens (`backend/lib/firebase.ts`, `FirebaseProjectId`). Public by design: these only name the project (the same
 * values as Matemo's `frontend/lib/firebase-config.ts`). No Analytics.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyBJxM-96-bO_iqlWx8Wb9XoOKCWDVaOgOI",
  authDomain: "ayware.firebaseapp.com",
  projectId: "ayware",
  storageBucket: "ayware.firebasestorage.app",
  messagingSenderId: "129407718371",
  appId: "1:129407718371:web:0ca8ba7db1afc1ad5186d6",
} as const;
