// backend/src/config/firebase.config.js (FIXED: errorMiddleware removed)

import admin from "firebase-admin";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serviceAccountPath = path.join(
  __dirname,
  "serviceAccountKey.json" // MAKE SURE THIS PATH IS CORRECT
);

let serviceAccount;
try {
  serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
} catch (error) {
  console.error("Failed to load serviceAccountKey.json:", error.message);
  console.error("Please ensure 'serviceAccountKey.json' is in the 'backend/src/config/' directory and is a valid JSON file.");
  console.error("If you haven't, download it from Firebase Console -> Project settings -> Service accounts -> Generate new private key.");
  process.exit(1); // Exit if essential config is missing
}

const projectId = serviceAccount.project_id;
const storageBucketName = `${projectId}.appspot.com`;

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    storageBucket: storageBucketName,
  });
}

export const db = admin.firestore();
export const auth = admin.auth();
export const storageAdmin = admin.storage();
// --- The `errorMiddleware` was here, it has been removed. ---