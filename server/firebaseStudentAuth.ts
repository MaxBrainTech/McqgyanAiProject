import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const projectId =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.VITE_FIREBASE_PROJECT_ID ||
  "mcqgyaanai";

const firebaseAdminApp = getApps()[0] || initializeApp({ projectId });

export async function verifyFirebaseIdToken(idToken: string) {
  return getAuth(firebaseAdminApp).verifyIdToken(idToken);
}

export async function verifyFirebaseStudentIdToken(idToken: string) {
  const decoded = await verifyFirebaseIdToken(idToken);
  if (!decoded.email || !decoded.email_verified) {
    throw new Error("A verified Firebase email address is required.");
  }
  return {
    uid: decoded.uid,
    email: decoded.email.trim().toLowerCase(),
    name: decoded.name || "",
  };
}
