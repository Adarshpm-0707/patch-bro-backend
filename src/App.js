import express from "express";
import cors from "cors";
import dotenv from "dotenv";

/* =================================================
LOAD ENV VARIABLES
================================================= */
dotenv.config();

/* =================================================
IMPORT ROUTES
================================================= */
import workerRoutes from "./routes/worker.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import superAdminRoutes from "./routes/superAdmin.routes.js";
import aadhaarRoutes from "./routes/aadhaar.routes.js";
import supportRoutes from "./routes/support.routes.js";
import bookingRoutes from "./routes/booking.routes.js";

/* =================================================
IMPORT ERROR HANDLER
================================================= */
import errorMiddleware from "./middleware/error.middleware.js";

/* =================================================
CREATE EXPRESS APP
================================================= */
const app = express();

/* =================================================
TRUST PROXY (for deployment like Render/Vercel)
================================================= */
app.set("trust proxy", 1);

/* =================================================
CORE MIDDLEWARE
================================================= */

// CORS
app.use(
cors({
origin:
process.env.NODE_ENV === "production"
? ["https://your-domain.com"]
: ["http://localhost:3000", "http://localhost:5173"],
credentials: true,
})
);

// Body parser
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));

/* =================================================
REQUEST LOGGER
================================================= */
app.use((req, res, next) => {
const time = new Date().toISOString();
console.log(`➡️ ${req.method} ${req.originalUrl} | ${time}`);
next();
});

/* =================================================
HEALTH CHECK
================================================= */
app.get("/", (req, res) => {
res.status(200).json({
success: true,
message: "Backend server running",
environment: process.env.NODE_ENV || "development",
uptime: Math.floor(process.uptime()) + " seconds",
timestamp: new Date().toISOString(),
});
});

/* =================================================
API ROUTES
================================================= */

// Worker APIs
app.use("/api/workers", workerRoutes);

// Admin APIs
app.use("/api/admin", adminRoutes);

// Super Admin APIs
app.use("/api/super-admin", superAdminRoutes);

// Aadhaar / DigiLocker APIs 🔥
app.use("/api/aadhaar", aadhaarRoutes);

// Support APIs
app.use("/api/support", supportRoutes);

// Booking APIs
app.use("/api/bookings", bookingRoutes);

/* =================================================
DEBUG UNKNOWN ROUTES (IMPORTANT)
================================================= */
app.use((req, res, next) => {
console.warn("❌ Route not found:", req.originalUrl);
next();
});

/* =================================================
404 HANDLER
================================================= */
app.use("*", (req, res) => {
res.status(404).json({
success: false,
message: "API route not found",
path: req.originalUrl,
});
});

/* =================================================
GLOBAL ERROR HANDLER
================================================= */
app.use(errorMiddleware);

/* =================================================
EXPORT APP
================================================= */
export default app;
