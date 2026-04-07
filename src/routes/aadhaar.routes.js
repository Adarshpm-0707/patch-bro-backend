import express from "express";
import {
startDigiLocker,
digiLockerCallback,
} from "../controllers/aadhaar.controller.js";

const router = express.Router();

// Redirect to DigiLocker
router.get("/verify", startDigiLocker);

// Callback from DigiLocker
router.get("/callback", digiLockerCallback);

export default router;
