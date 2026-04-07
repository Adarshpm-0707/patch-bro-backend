import axios from "axios";
import admin from "firebase-admin";
import { parseStringPromise } from "xml2js";

const db = admin.firestore();

// 🔗 Step 1: Generate DigiLocker URL
export const generateDigiLockerURL = (phone) => {
return `https://api.digitallocker.gov.in/public/oauth2/1/authorize?response_type=code&client_id=${process.env.CLIENT_ID}&redirect_uri=${process.env.REDIRECT_URI}&state=${phone}`;
};

// 🔐 Step 2: Handle DigiLocker callback
export const processDigiLockerCallback = async (code, phone) => {
try {
// 1. Exchange code → access token
const tokenRes = await axios.post(
"https://api.digitallocker.gov.in/public/oauth2/1/token",
{
code,
client_id: process.env.CLIENT_ID,
client_secret: process.env.CLIENT_SECRET,
grant_type: "authorization_code",
redirect_uri: process.env.REDIRECT_URI,
}
);


const accessToken = tokenRes.data.access_token;

// 2. Get documents
const docsRes = await axios.get(
  "https://api.digitallocker.gov.in/public/api/1/documents",
  {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  }
);

const documents = docsRes.data.items;

const aadhaarDoc = documents.find(
  (doc) => doc.doc_type === "AADHAAR"
);

if (!aadhaarDoc) {
  return { success: false };
}

// 3. Download Aadhaar XML
const xmlRes = await axios.get(aadhaarDoc.uri, {
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
});

const xml = xmlRes.data;

// 4. Parse XML
const parsed = await parseStringPromise(xml);

const user = parsed?.AadhaarData?.UidData?.[0]?.Poi?.[0]?.$ || {};

const userData = {
  name: user.name || "",
  dob: user.dob || "",
  gender: user.gender || "",
  aadhaarMasked: user.uid
    ? `XXXX-XXXX-${user.uid.slice(-4)}`
    : "",
  verified: true,
};

// 5. Save to Firebase
await db.collection("users").doc(phone).set(
  {
    phone,
    aadhaarVerified: true,
    aadhaarData: userData,
    verifiedAt: new Date(),
  },
  { merge: true }
);

return { success: true };


} catch (err) {
console.error("DigiLocker Error:", err.message);
return { success: false };
}
};
