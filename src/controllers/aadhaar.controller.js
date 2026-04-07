import {
generateDigiLockerURL,
processDigiLockerCallback,
} from "../services/aadhaar.service.js";

// Step 1: Redirect user to DigiLocker
export const startDigiLocker = (req, res) => {
try {
const phone = req.query.phone;

if (!phone) {
  return res.status(400).json({ error: "Phone is required" });
}

const url = generateDigiLockerURL(phone);

return res.redirect(url);


} catch (err) {
console.error(err);
res.status(500).json({ error: "Failed to start DigiLocker" });
}
};

// Step 2: Handle callback
export const digiLockerCallback = async (req, res) => {
try {
const { code, state } = req.query;


const result = await processDigiLockerCallback(code, state);

if (result.success) {
  return res.redirect(
    "http://localhost:3000/verified?status=success"
  );
}

return res.redirect(
  "http://localhost:3000/verified?status=failed"
);


} catch (err) {
console.error(err);
return res.redirect(
"http://localhost:3000/verified?status=error"
);
}
};
